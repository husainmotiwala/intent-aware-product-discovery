'use strict';
const base = require('./dist/demo/engine.js');
const {createHash}=require('node:crypto');
const model='gemini-embedding-001';
const dim=256;
const {catalog}=require('./catalog.cjs');
const {readConstraints,checkExtra}=require('./hard-constraints.cjs');
const endpoint='https://generativelanguage.googleapis.com/v1beta/models';
const document = p => [
  p.form && `${p.form} headphones`,
  typeof p.wireless === 'boolean' && (p.wireless ? 'Bluetooth, cordless listening' : 'wired audio cable; no Bluetooth'),
  p.multi===true && 'multipoint Bluetooth; can switch between two connected devices',
  p.mic>=4 && 'clear outgoing speech for work calls and videoconferencing',
  p.transparency===true && 'transparency mode; electronic ambient sound passthrough',
  p.openEar===true && 'open-ear fit; ears remain physically unobstructed',
  p.micNoiseSuppression===true && 'microphone noise suppression for the other person on a call',
  p.anc>=4 && 'strong active noise cancellation for background noise',
  p.comfort>=4 && 'high synthetic comfort rating for long listening sessions',
  p.portable>=4 && 'compact and easy to carry between locations',
  p.battery>=30 && 'long wireless battery life, at least 30 hours',
].filter(Boolean).join('. ');
function fingerprint(items=catalog,describe=document){return createHash('sha256').update(JSON.stringify(items.map(p=>[p.n,describe(p)]))).digest('hex');}
function unit(v){if(!Array.isArray(v)||v.length!==dim||!v.every(Number.isFinite))throw Error('Invalid embedding returned');let n=Math.hypot(...v);if(!n)throw Error('Empty embedding returned');return v.map(x=>x/n);}
const requestFor=(text,type)=>({model:`models/${model}`,content:{parts:[{text}]},taskType:type,outputDimensionality:dim});
function gemini({key=process.env.GEMINI_API_KEY,fetcher=fetch}={}){
 async function request(method,payload){
  if(!key)throw Error('GEMINI_API_KEY is not configured');
  const r=await fetcher(`${endpoint}/${model}:${method}`,{method:'POST',headers:{'content-type':'application/json','x-goog-api-key':key},body:JSON.stringify(payload),signal:AbortSignal.timeout(5000)});
  if(!r.ok)throw Error(`Gemini embedding request failed (HTTP ${r.status})`);
  return r.json();
 }
 return {
  async index(items=catalog,describe=document){
   const docs=items.map(p=>requestFor(describe(p),'RETRIEVAL_DOCUMENT'));
   const r=await request('batchEmbedContents',{requests:docs});
   if(r.embeddings?.length!==items.length)throw Error('Incomplete catalog embedding response');
   return {model,dim,catalogHash:fingerprint(items,describe),vectors:Object.fromEntries(items.map((p,i)=>[p.n,unit(r.embeddings[i].values)]))};
  },
  async query(text){return unit((await request('embedContent',requestFor(text,'RETRIEVAL_QUERY'))).embedding?.values);}
 };
}
const strictExtra=[
 [/\b(?:must|require|need|only)\b.{0,65}\b(?:fast charging|quick charge|replaceable ear pads)\b/i,'charging or replaceable pad specifications']
];
function needsTransparency(text){
 return /\b(?:must(?: have)?|requires?|needs?(?: to)?|only(?: want)?|required)\b[^.!?]{0,65}\b(?:transparency mode|ambient mode|hear (?:train |station |airport )?announcements\b[^.!?]{0,60}\bwithout (?:taking|removing))\b/i.test(text)
 || /\b(?:mandatory|non[- ]negotiable|essential)\s+(?:transparency|ambient) mode\b/i.test(text)
 || /\b(?:transparency mode|ambient mode)\b[^.!?]{0,25}\b(?:is a must|required|only)\b/i.test(text);
}
const satisfies=(p,requirements)=>base.violations(p,requirements).length===0 && (!requirements.transparency || p.transparency===true) && checkExtra(p,requirements.extraHard);
function prepare(query,items=catalog,{distinguishListeningModes=false}={}){
 const text=String(query??'').trim();
 if(!text||text.length>350)throw Error('Enter a headphone search of 1–350 characters');
 const extra=strictExtra.find(([p])=>p.test(text)),transparency=needsTransparency(text);
 const {changes,constraints}=readConstraints(text,base.parse(text));
 const eligible=items.filter(p=>(!transparency||p.transparency===true)&&checkExtra(p,constraints));
 const switchAudio=distinguishListeningModes&&/\bswitch(?:ing)?\s+(?:(?:listening|audio|noise[ -]control)\s+)?modes\b/i.test(text);
 const explicitDevice=/\b(?:multipoint|two devices|switch(?:ing)? (?:between )?(?:devices|phone|laptop))\b|laptop.*phone|phone.*laptop/i.test(text);
 const legacy=base.discover(text,{catalog:eligible,choices:{...(switchAudio&&!explicitDevice?{multi:false}:{}),...changes}});

 legacy.requirements.transparency=transparency;
 legacy.requirements.extraHard=constraints;
 if(constraints.unknown)return {text,legacy:{...legacy,status:'unsupported',message:'The sample catalog cannot verify '+constraints.unknown+'.',ranked:[]}};
 if(extra)return {text,legacy:{...legacy,status:'unsupported',message:'The sample catalog cannot verify '+extra[1]+'.',ranked:[]}};
 if(transparency&&legacy.status==='no-match')legacy.message='No headphone with verified transparency mode meets all your firm requirements.';
 return {text,legacy};
}
function blend(legacy,queryVector,index,items=catalog,{semanticWeight=1,featurePromotion,describe=document}={}){
 if(!Number.isFinite(semanticWeight)||semanticWeight<0||semanticWeight>1)throw Error('Semantic weight must be between 0 and 1');
 if(legacy.status!=='results')return legacy;
 if(index.model!==model||index.dim!==dim||index.catalogHash!==fingerprint(items,describe))throw Error('Catalog index is stale or incompatible');
 const q=unit(queryVector);
 const eligible=items.filter(p=>satisfies(p,legacy.requirements));
 const rows=eligible.map(product=>{
  const parts=base.components(product,legacy.requirements);
  const rule=parts.reduce((n,x)=>n+x.points,0)/100;
  const v=index.vectors[product.n];if(!v||v.length!==dim||!v.every(Number.isFinite))throw Error('Catalog index is incomplete');
  const semantic=q.reduce((n,x,i)=>n+x*v[i],0);
  return {product,parts,rule,semantic,evidence:describe(product)};
 });
 const tie=(a,b)=>a.product.p-b.product.p||a.product.n.localeCompare(b.product.n);
 const ordering=(key)=>new Map([...rows].sort((a,b)=>b[key]-a[key]||tie(a,b)).map((r,i)=>[r.product.n,i+1]));
 const sr=ordering('semantic'),rr=ordering('rule');
 for(const r of rows)r.fusion=semanticWeight/(10+sr.get(r.product.n))+(1-semanticWeight)/(10+rr.get(r.product.n));
 return {...legacy,ranked:rows.sort((a,b)=>(featurePromotion?.(a,b)||0)||b.fusion-a.fusion||tie(a,b)).slice(0,3),mode:featurePromotion?'explicit-feature-then-semantic':semanticWeight===1?'semantic-ranked':'blended'};
}
async function search(text,{client=gemini(),index,items=catalog,semanticWeight=1}={}){
 const {text:q,legacy}=prepare(text,items);
 if(legacy.status!=='results')return {...legacy,mode:'rules'};
 if(!index)return {...legacy,mode:'rules-fallback',notice:'Semantic index not available; showing the rules baseline.'};
 try{return blend(legacy,await client.query(q),index,items,{semanticWeight});}
 catch{return {...legacy,mode:'rules-fallback',notice:'Semantic search unavailable; showing the rules baseline.'};}
}
module.exports={catalog,model,dim,document,fingerprint,gemini,prepare,blend,search};

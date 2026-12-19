'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),{randomUUID}=require('node:crypto');
const sem=require('../semantic.cjs'),{catalog}=require('../catalog.cjs');
const {assess}=require('../launch-gate/experiment.cjs'),{validate}=require('../provisional-budget/validate.cjs');
const {schema,instruction}=require('../intent-retest/contract.cjs');
const m='gemini-3.1-flash-lite';
const port=Number(process.env.PREVIEW_PORT||8789);
const hosts=new Set(['127.0.0.1:'+port,'localhost:'+port]);
const feature={
 anc:['Strong noise cancellation',p=>p.anc==null?null:p.anc>=4],
 awareness:['Hear surrounding sounds',p=>p.transparency===true||p.openEar===true?true:p.transparency===false&&p.openEar===false?false:null],
 compact:['Compact enough to pack',p=>p.portable==null?null:p.portable>=4],
 mic:['Clear outgoing speech',p=>p.mic==null?null:p.mic>=4],
 mic_suppression:['Less background noise for callers',p=>p.micNoiseSuppression],
 comfort:['Comfort for longer wear',p=>p.comfort==null?null:p.comfort>=4],
 long_battery:['At least 30 hours of battery',p=>p.battery==null?null:p.battery>=30],
 bold_color:['Bold color',p=>p.boldColor]
};
function firmLabel(x){
 return {cap:()=>('At most $'+x.value+' USD'),connection:()=>({wired:'Wired audio only',wireless:'Wireless audio only',conflict:'Conflicting audio connection requirements'}[x.value]),form:()=>x.value+' fit',exclude_form:()=> 'Exclude '+x.value,battery:()=>x.value+' hours of battery minimum',transparency:()=> 'Electronic transparency mode',open_fit:()=> 'Physically open ear fit',awareness:()=> 'Hear surrounding sounds',no_anc:()=> 'No strong ANC (catalog threshold)',multi:()=> 'Two simultaneous devices',strong_anc:()=> 'Strong noise cancellation',strong_mic:()=> 'Clear outgoing speech',unsupported:()=> 'Required spec not verifiable',clarify:()=> 'Requirement needs clarification'}[x.key]?.()??x.key;
}
function qFor(v,raw){
 const x=v.clarificationKind?{kind:v.clarificationKind}:raw.clarification?.find(t=>v.firm.some(f=>f.key==='clarify'&&f.quote===t.quote));
 return x?.kind==='currency'?'What currency is your firm limit in?':x?.kind==='amount'?'What is the confirmed maximum you want to spend?':'Can you make the unresolved must-have more specific?';
}
async function extract(query){
 const key=process.env.GEMINI_API_KEY;
 if(!key||process.env.GEMINI_FREE_TIER_CONFIRMED!=='yes')throw Error('Free-tier connection unavailable.');
 const resp=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+m+':generateContent',{method:'POST',headers:{'content-type':'application/json','x-goog-api-key':key},body:JSON.stringify({systemInstruction:{parts:[{text:instruction}]},contents:[{parts:[{text:query}]}],generationConfig:{temperature:0,maxOutputTokens:1024,thinkingConfig:{thinkingLevel:'MINIMAL'},responseMimeType:'application/json',responseSchema:schema}}),signal:AbortSignal.timeout(14000)});
 if(!resp.ok)throw Error('Model returned HTTP '+resp.status);
 const j=await resp.json();
 return JSON.parse(j.candidates?.[0]?.content?.parts?.filter(p=>!p.thought).map(p=>p.text??'').join('')??'');
}
function interpret(query,raw,items=catalog) {
 const v=validate(query,raw);
 // The catalog's ANC score does not certify absence of active cancellation.
 if(v.firm.some(x=>x.key==='no_anc'))v.disposition='unsupported';
 const childUse=query.match(/\bfor\s+(?:(?:my|our|a|the)\s+)?(?:kids?|children|child|(?:[1-9]|1[0-7]|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen)[ -]year[ -]old)\b/i)?.[0];
 const requiredColor=query.match(/(?:^|[.!?;,]|\bbut)\s*((?:must have\s+(?:a\s+)?(?:bold|unusual|bright) colou?rs?\b)|(?:(?:a\s+)?(?:bold|unusual|bright) colou?rs?\s+(?:is|are)\s+(?:a must(?:-have)?|mandatory|required|non-negotiable)\b))(?=\s*(?:[.!?;,]|$))/i)?.[1];
 const preferredColor=/\b(?:(?:prefer(?:ably)?|ideally)(?:\s+in)?\s+(?:a\s+)?(?:bold|unusual|bright) colou?rs?\b|(?:a\s+)?(?:bold|unusual|bright) colou?rs?\s+(?:would be|is|are)\s+(?:nice|a bonus)\b)/i.test(query);
 if(requiredColor&&['evaluate','unsupported'].includes(v.disposition)){
  if(!v.firm.some(x=>x.key==='unsupported'&&/\bcolou?rs?\b/i.test(x.quote))){
   v.firm.push({key:'unsupported',value:true,quote:requiredColor});
  }
  v.disposition='unsupported';
 }else if(preferredColor){
  v.soft=[...new Set([...v.soft,'bold_color'])];
 }
 const noBuiltInMic=query.match(/\b(?:no built[- ]in mic(?:rophone)?\s+(?:is\s+)?(?:needed|required)|(?:a\s+)?built[- ]in mic(?:rophone)?\s+(?:is\s+unnecessary|isn't\s+(?:needed|required)))\b/i)?.[0];
 if(noBuiltInMic&&!raw.preferences.some(x=>x.key==='mic'&&/\b(?:prefer|want|like)\b/i.test(x.quote??'')&&!x.quote.includes(noBuiltInMic))){
  v.soft=v.soft.filter(key=>key!=='mic');
 }
 const leadingConnection=query.match(/^(wired|wireless) headphones(?=\s+(?:under|below|at most)\s+\$\d+(?:\.\d{1,2})?(?:\s*(?:[.!?;,]|$)))/i);
 if(leadingConnection&&!/\b(?:wired|wireless)\b/i.test(query.slice(leadingConnection[0].length))&&!v.firm.some(x=>x.key==='connection')){
  v.firm.push({key:'connection',value:leadingConnection[1].toLowerCase(),quote:leadingConnection[0]});
 }
 const notices=[];
 if(/\b(?:trail cycling|(?:trail|mountain) bik(?:e|ing)|cycling (?:on|over) trails)\b/i.test(query)){
  notices.push('Trail suitability is unverified. Catalog matches do not establish suitability for trail cycling.');
 }
 if(v.soft.includes('bold_color')&&!items.some(p=>p.boldColor===true)){
  notices.push('Bold color options are unverified in this catalog.');
 }
 if(v.firm.some(x=>x.key==='unsupported'&&/\b(?:colou?r|neon)\b/i.test(x.quote))){
  notices.push('The catalog cannot verify the required color. Change it to a preference if you want to review other matches.');
 }
 return evaluate(v,raw,childUse,items,notices);
}
function evaluate(v,raw,childUse,items=catalog,notices=[]){
 const candidates=v.disposition==='evaluate'?items.filter(p=>assess(p,v.firm)):[];
 const eligible=childUse?candidates.filter(p=>p.childSuitable===true):candidates;
 const status=v.disposition==='evaluate'?(eligible.length?'ready':'no-match'):v.disposition;
 const cap=v.firm.find(x=>x.key==='cap');
 const issues=[];
 let budgetEdit=null;
 if(childUse&&status==='no-match'){
  if(!candidates.length&&cap&&items.some(p=>assess(p,v.firm.filter(x=>x.key!=='cap')))){
   const connection=v.firm.find(x=>x.key==='connection')?.value;
   const type=connection==='wireless'?' wireless':connection==='wired'?' wired':'';
   issues.push(`Budget: No${type} headphones meet the other confirmed catalog filters at or below $${cap.value} USD.`);
   if(!v.provisionalBudget&&v.firm.filter(x=>x.key==='cap').length===1)budgetEdit=Number(cap.value);
  }
  const comparable=candidates.length?candidates:items.filter(p=>assess(p,v.firm.filter(x=>x.key!=='cap')));
  if(!comparable.length||comparable.some(p=>p.childSuitable==null)){
   issues.push('Child suitability: The catalog does not have enough verified evidence to recommend a match for kids.');
  }
 }
 const firm=v.firm.map(x=>({label:firmLabel(x),evidence:x.quote}));
 if(childUse)firm.push({label:'Verified suitability for kids',evidence:childUse});
 return {v,eligible,childUse,view:{status,provisionalBudget:v.provisionalBudget??null,question:status==='clarify'?qFor(v,raw):null,firm,preferences:v.soft.map(k=>feature[k][0]),mode:v.mode,count:eligible.length,issues,notices,budgetEdit}};
}
function ranked(query,vector,index,v,eligible){
 const allowed=new Set(eligible);
 const n=p=>v.soft.filter(k=>feature[k][1](p)===true).length;
 const scores=p=>v.mode==='either'?Number(n(p)>0):n(p);
 const results=sem.blend({status:'results',requirements:{},ranked:[]},vector,index,catalog,{featurePromotion:(a,b)=>Number(allowed.has(b.product))-Number(allowed.has(a.product))||scores(b.product)-scores(a.product)}).ranked.filter(r=>allowed.has(r.product)).map(({product:p})=>({
  name:p.n,price:p.p,connection:p.wireless===false?'Wired':p.wireless===true?'Wireless':'Connection unverified',
  fit:p.form??'Fit unverified',
  full:v.soft.length?(v.mode==='either'?n(p)>0:n(p)===v.soft.length):null,
  matched:v.soft.filter(k=>feature[k][1](p)===true).map(k=>feature[k][0]),
  missing:v.soft.filter(k=>feature[k][1](p)===false).map(k=>feature[k][0]),
  unverified:v.soft.filter(k=>feature[k][1](p)==null).map(k=>feature[k][0])
 }));
 return {status:'results',results,noFull:!!v.soft.length&&!results.some(p=>p.full)};
}
const failure={status:'unavailable',message:'Live search could not verify your request. No products were shown. Please try again in a moment.'};
const html=fs.readFileSync(path.join(__dirname,'index.html'));
function serve({reader=extract,embed=query=>sem.gemini().query(query),index=JSON.parse(fs.readFileSync(path.join(__dirname,'../headphone-index.local.json')))}={}){
 const cache=new Map();let uses=[],busy=false;
 return http.createServer(async(req,res)=>{
  const send=(status,obj)=>{res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'});res.end(JSON.stringify(obj));};
  if(!hosts.has(req.headers.host)||req.headers.origin&&!hosts.has(req.headers.origin.replace(/^http:\/\//,'')))return send(403,{status:'forbidden'});
  if(req.url==='/'&&req.method==='GET'){res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','content-security-policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; form-action 'self'; frame-ancestors 'none'"});return res.end(html);}
  if(req.url==='/health'&&req.method==='GET')return send(200,{status:'local-only'});
  if(req.method!=='POST'||!['/interpret','/rank','/budget'].includes(req.url)||req.headers['content-type']!=='application/json')return send(404,{status:'not-found'});
  let bytes='',total=0;
  for await(const chunk of req){total+=chunk.length;if(total>1800)return send(413,{status:'too-long'});bytes+=chunk;}
  let body;try{body=JSON.parse(bytes);}catch{return send(400,{status:'invalid'});}
  if(!body||typeof body!=='object')return send(400,{status:'invalid'});
  const now=Date.now();
  for(const [id,s] of cache)if(s.until<now)cache.delete(id);
  if(busy)return send(429,{status:'busy',message:'A request is already running. Try again shortly.'});
  const remember=(result,query)=>{
   if(result.view.status==='ready'||result.view.budgetEdit!==null){
    if(cache.size>=100)cache.delete(cache.keys().next().value);
    const id=randomUUID();
    cache.set(id,{...result,query,until:now+900000});
    result.view.id=id;
   }
   return result.view;
  };
  if(req.url==='/budget'){
   const s=cache.get(body.id);
   if(!s||s.view.budgetEdit===null)return send(409,{message:'Review your search again before editing the budget.'});
   const amount=String(body.amount??'');
   if(!/^\d{1,6}(?:\.\d{1,2})?$/.test(amount)||Number(amount)<=0)return send(400,{message:'Enter a positive USD amount with up to two decimal places.'});
   const v={...s.v,firm:s.v.firm.map(x=>x.key==='cap'?{...x,value:String(Number(amount)),quote:`Updated budget: $${amount} USD`}:x)};
   return send(200,remember(evaluate(v,null,s.childUse,catalog,s.view.notices),s.query));
  }
  if(req.url==='/rank'){
   const s=cache.get(body.id);
   if(!s||s.view.status!=='ready')return send(409,{status:'expired',message:'Review your search again.'});
   if(s.response)return send(200,s.response);
   busy=true;
   try{s.response=ranked(s.query,await embed(s.query),index,s.v,s.eligible);return send(200,s.response);}
   catch{return send(503,failure);}finally{busy=false;}
  }
  const query=String(body.query??'').trim();
  if(!query||query.length>350)return send(400,{status:'invalid',message:'Enter 1–350 characters.'});
  uses=uses.filter(t=>now-t<3600000);
  if(uses.length>=15||uses.some(t=>now-t<6000))return send(429,{status:'limited',message:'Preview limit reached. Wait a few seconds between searches; the cap is 15 per hour.'});
  uses.push(now);busy=true;
  try{
   return send(200,remember(interpret(query,await reader(query)),query));
  }catch{return send(503,failure);}finally{busy=false;}
 });
}
if(require.main===module)serve().listen(port,'127.0.0.1',()=>console.log('Private V3 preview: http://127.0.0.1:'+port));
module.exports={interpret,ranked,serve};

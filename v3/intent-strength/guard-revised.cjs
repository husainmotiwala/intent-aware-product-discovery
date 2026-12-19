'use strict';
const contract=require('../intent-retest/contract.cjs');
const toPref={strong_anc:'anc',strong_mic:'mic',transparency:'awareness',awareness:'awareness'};
const normalize=s=>s.toLowerCase().replace(/[’‘]/g,"'");
const soft=/\b(?:i(?:'d| would) (?:like|prefer|rather)|i (?:like|prefer|value|want)|would be (?:ideal|nice|a bonus)|nice (?:to have|extra)|bonus|ideally|prefer(?:ably|red)?|not (?:essential|required|a dealbreaker|a must)|can (?:live|do) without|open to (?:them|it)|either is fine)\b/i;
const firm=/\b(?:must(?:[ -]have)?|mandatory|non[ -]negotiable|required|require[sd]?|need(?:s|ed)?|only|[a-z]+ has to|have to|can(?:not|'t) (?:use|wear|buy)|won't (?:use|wear|buy)|refuse|out of the question|nonstarter|nothing (?:that|but)|dealbreaker|cannot compromise)\b/i;
const uncertainty=/\b(?:don't know|not sure|not (?:yet )?(?:known|confirmed|decided)|haven't (?:confirmed|decided)|need to confirm|(?:awaiting|pending|depends on) (?:an? |which )?(?:approval|allowance|decision)|not certain)\b/i;
const scopeBoundaries=/(?:[.!?;]+\s+|[,;]?\s+\b(?:but|while|though|although|however)\b\s+|[,;]?\s+\band\s+(?=(?:i(?:'d| would| need| want| prefer)|must|please)\b))/gi;
function clause(query,quote){
 const start=query.indexOf(quote);
 if(start<0)return '';
 const b=[...query.matchAll(scopeBoundaries)];
 const end=start+quote.trimEnd().replace(/[.!?;]+$/,'').length;
 const left=b.filter(x=>x.index+x[0].length<=start).at(-1);
 const right=b.find(x=>x.index>=end);
 let s=query.slice(left?left.index+left[0].length:0,right?right.index:query.length);
 // A coordinated continuation can qualify a preference in the preceding segment.
 if(right&&/^\s*,?\s*(?:but|though|although)\s+(?:i (?:am open|can live|can do|am happy)|it is (?:fine|optional)|they are an option)/i.test(query.slice(right.index)))s+=query.slice(right.index).split(/[.!?;]/)[0];
 return s.trim();
}
function strength(query,quote){
 if(typeof quote!=='string'||quote.trim().length<3||!query.includes(quote))return 'invalid';
 const s=normalize(clause(query,quote));
 if(soft.test(s))return 'preference';
 const directOpenFit=/^(?:keep|leave)\s+(?:it|them|(?:my|the) ear canals?)\s+(?:physically )?(?:open|unobstructed)\b/i;
 return firm.test(s)||directOpenFit.test(s)?'firm':'unclear';
}
function validate(query,raw){
 const guard={demoted:[],kept:[],ignoredClarifications:[],supplemented:[]};
 const preferences=[...raw.preferences], req=[];
 for(const x of raw.requiredFeatures){
  const level=strength(query,x.quote);
  if(level==='firm'||level==='invalid'){req.push(x);if(level==='firm')guard.kept.push({key:x.key,obligationEvidence:clause(query,x.quote)});}
  else{
   guard.demoted.push({key:x.key,reason:level,clause:clause(query,x.quote)});
   if(toPref[x.key]&&!preferences.some(p=>p.key===toPref[x.key]))preferences.push({key:toPref[x.key],quote:x.quote});
  }
 }
 const unverifiedRequirements=raw.unverifiedRequirements.filter(x=>{
  const level=strength(query,x.quote);
  if(level==='firm'||level==='invalid'){if(level==='firm')guard.kept.push({key:'unsupported',obligationEvidence:clause(query,x.quote)});return true;}
  guard.demoted.push({key:'unsupported',reason:level,clause:clause(query,x.quote)});return false;
 });
 // Leave ordinary unqualified format and connection requests to the typed reader.
 // Override only positively evidenced optionality; never turn it into an alternate hard format.
 const retainUnlessOptional=(key,items)=>items.filter(x=>{
  if(strength(query,x.quote)!=='preference')return true;
  guard.demoted.push({key,reason:'preference',clause:clause(query,x.quote)});return false;
 });
 const clarification=raw.clarification.filter(x=>{
  if(typeof x.quote!=='string'||!query.includes(x.quote))return true; // existing validation handles malformed evidence
  if(uncertainty.test(normalize(query)))return true;
  guard.ignoredClarifications.push(x.kind);return false;
 });
 const output=contract.validate(query,{...raw,preferences,requiredFeatures:req,form:retainUnlessOptional('form',raw.form),connection:retainUnlessOptional('connection',raw.connection),clarification,unverifiedRequirements});
 output.guard=guard;
 return output;
}
module.exports={validate,strength,clause};

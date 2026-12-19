'use strict';
const previous=require('../launch-post-fix/remediation-next.cjs');
const {strength}=require('../intent-strength/guard-revised.cjs');
const {moneyWithSpokenCents,simultaneousCount}=require('./quantities.cjs');
const norm=x=>x.toLowerCase().replace(/[’‘]/g,"'");
const anchored=(q,x)=>typeof x?.quote==='string'&&x.quote.trim().length>=3&&q.includes(x.quote);
const explicitlyFlexible=/\b(?:target|goal|guideline)\b.{0,24}\bnot\s+(?:(?:my|a|the|an|strict|hard)\s+){0,3}(?:limit|cap|ceiling)\b|\bnot\s+(?:(?:my|a|the|an|strict|hard)\s+){0,3}(?:limit|cap|ceiling)\b|\b(?:could|can)\s+(?:pay|spend)\s+(?:a little |a bit )?more\b/;
const unsettled=/\b(?:but |still )?(?:unconfirmed|pending|waiting|haven't decided|can't (?:confirm|tell)|don't know|not sure)\b|\b(?:currency|CAD|USD|euros?)\b.{0,12}\bor\b/i;
function validate(query,raw){
 if(!raw||!Array.isArray(raw.numeric)||!Array.isArray(raw.requiredFeatures)||!Array.isArray(raw.clarification)||!Array.isArray(raw.unverifiedRequirements))return previous.validate(query,raw);
 const decisions=[];
 const n=norm(query);
 const raw2={...raw,requiredFeatures:[...raw.requiredFeatures],unverifiedRequirements:[...raw.unverifiedRequirements]};
 raw2.clarification=raw.clarification.filter(x=>{
  if(x.kind!=='amount'||!anchored(query,x)||unsettled.test(n)||!explicitlyFlexible.test(n))return true;
  // Only suppress a clarification when its own evidence is flexible or fails to point to an actual unresolved alternative.
  if(!explicitlyFlexible.test(norm(x.quote))&&/\b(?:hard|firm|strict)\s+(?:cap|limit|ceiling)\b/.test(norm(x.quote)))return true;
  decisions.push({change:'explicit price target is not a hard limit',quote:x.quote});return false;
 });
 for(const clause of query.split(/(?<=[.!?;])\s+/)){
  const count=simultaneousCount(clause);
  if(count===null||count<=2||strength(query,clause)!=='firm')continue;
  raw2.requiredFeatures=raw2.requiredFeatures.filter(x=>x.key!=='multi'||!anchored(query,x)||!clause.includes(x.quote));
  if(!raw2.unverifiedRequirements.some(x=>anchored(query,x)&&clause.includes(x.quote)))raw2.unverifiedRequirements.push({specification:count+' simultaneous device connections',quote:clause});
  decisions.push({change:'exact simultaneous connections not verifiable in this catalog',count,quote:clause});
 }
 const verified=raw.numeric.filter(x=>x.key==='cap'&&anchored(query,x)&&moneyWithSpokenCents(x.quote,x.value));
 raw2.numeric=raw.numeric.filter(x=>!verified.includes(x));
 const result=previous.validate(query,raw2);
 if(!result.needsReview&&result.disposition!=='clarify'&&verified.length){
  const byValue=new Set([...result.firm.filter(x=>x.key==='cap').map(x=>x.value),...verified.map(x=>String(x.value))]);
  if(byValue.size!==1){
   result.needsReview=true;result.disposition='invalid';
   decisions.push({change:'conflicting amounts withheld'});
  }else if(!result.firm.some(x=>x.key==='cap')){
   const x=verified[0];result.firm.push({key:'cap',value:String(x.value),quote:x.quote});
   decisions.push({change:'matched dollars and cents against the original words',quote:x.quote});
  }
 }
 result.hardening=decisions;
 return result;
}
module.exports={validate};

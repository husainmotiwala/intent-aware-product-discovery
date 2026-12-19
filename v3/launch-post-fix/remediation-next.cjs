'use strict';
const old=require('../intent-strength/guard-revised.cjs');
const norm=s=>s.toLowerCase().replace(/[’‘]/g,"'");
const anchor=(q,s)=>typeof s==='string'&&s.trim().length>=3&&q.includes(s);
const flexible=/\b(?:flexible|not a hard cap|open to(?: spending)? more|can go higher|(?:comfortable|happy|willing|fine|okay) (?:with )?(?:to (?:spend|pay)(?:ing)?|spending|paying) (?:a bit |a little )?more|up to me|can add as much)\b/i;
const connectionOptional=/\b(?:whenever possible|if possible|(?:is|are) (?:fine|acceptable|an option)|either is fine|can use either|can (?:take|use) (?:a )?cable|would prefer)\b/i;
const requestedDevices=/\b(three|four|five|six|seven|eight|nine|ten|\d{1,3})(?:\s+or more)?\s+(?:bluetooth\s+)?devices\b/i;
const simultaneous=/\b(?:simultaneous(?:ly)?|at (?:once|the same time)|concurrent(?:ly)?)\b/i;
const number={three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10};
function restoreQuote(query,quote){
 if(anchor(query,quote)||typeof quote!=='string')return quote;
 const sides=quote.split(/\s*(?:\.{3}|…)\s*/);
 if(sides.length!==2||sides.some(s=>s.trim().length<4))return quote;
 const [start,end]=sides;
 const matches=[];
 for(let i=query.indexOf(start);i>=0;i=query.indexOf(start,i+1)){
  const j=query.indexOf(end,i+start.length);
  if(j>=0){
   const middle=query.slice(i+start.length,j);
   if(middle.length<=65&&!/[.!?;\n]/.test(middle))matches.push(query.slice(i,j+end.length));
  }
 }
 return matches.length===1?matches[0]:quote;
}
function validate(query,raw){
 const changes=[];
 const fix=x=>{
  const quote=restoreQuote(query,x.quote);
  if(quote!==x.quote)changes.push({change:'restored an exact source span',quote});
  return {...x,quote};
 };
 const work={...raw};
 for(const k of ['numeric','connection','form','requiredFeatures','unverifiedRequirements','clarification','preferences'])
  if(Array.isArray(work[k]))work[k]=work[k].map(fix);
 if(!Array.isArray(work.requiredFeatures)||!Array.isArray(work.connection)||!Array.isArray(work.unverifiedRequirements)||!Array.isArray(work.clarification))return old.validate(query,work);
 work.connection=work.connection.filter(x=>{
  if(!anchor(query,x.quote))return true;
  const c=old.clause(query,x.quote);
  if(connectionOptional.test(norm(c))&&old.strength(query,x.quote)!=='firm'){
   changes.push({change:'allowed a connection alternative',quote:c});return false;
  }
  return true;
 });
 // Two-device support is not proof of a demand for three or more simultaneous connections.
 for(const segment of query.split(/(?<=[.!?;])\s+/)){
  const m=segment.match(requestedDevices);
  if(!m||!simultaneous.test(segment)||(number[m[1].toLowerCase()]??Number(m[1]))<=2)continue;
  if(old.strength(query,segment)!=='firm')continue;
  work.requiredFeatures=work.requiredFeatures.filter(x=>x.key!=='multi'||!anchor(query,x.quote)||!segment.includes(x.quote));
  if(!work.unverifiedRequirements.some(x=>anchor(query,x.quote)&&segment.includes(x.quote)))
   work.unverifiedRequirements.push({specification:'at least '+m[1]+' simultaneous devices',quote:segment});
  changes.push({change:'kept the higher device count as unverified',quote:segment});
 }
 const result=old.validate(query,work);
 // A quoted pending firm amount/currency is not proof of a resolved budget. Preserve
 // the model's clarification when there is no positive evidence of flexibility.
 if(!result.needsReview&&!result.firm.some(x=>x.key==='clarify')){
  const cues=work.clarification.filter(x=>anchor(query,x.quote)&&['currency','amount','other'].includes(x.kind));
  const keep=cues.find(x=>!flexible.test(norm(x.quote))&&!(x.kind==='amount'&&flexible.test(norm(query))&&!/\b(?:firm|hard|non[- ]negotiable|ceiling|strict)\b/i.test(query)));
  if(keep){
   if(keep.kind==='currency'||keep.kind==='amount')result.firm=result.firm.filter(x=>x.key!=='cap');
   result.firm.push({key:'clarify',value:'yes',quote:keep.quote});
   result.disposition='clarify';
   changes.push({change:'preserved unresolved requirement',quote:keep.quote});
  }
 }
 result.remediation=changes;
 return result;
}
module.exports={validate,restoreQuote};

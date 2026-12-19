'use strict';
const prior=require('../budget-clarification/validate.cjs');
const normalize=s=>s.toLowerCase().replace(/[’‘]/g,"'");
const qty='(?:[0-9]{1,3}(?:,[0-9]{3})+|[0-9]{1,6})(?:\\.[0-9]{1,2})?';
const pair=new RegExp('(?:USD\\s*\\$?|\\$)\\s*('+qty+')\\s+or\\s+(?:USD\\s*\\$?|\\$)\\s*('+qty+')(?![0-9]|[.,][0-9])','gi');
const allPrices=new RegExp('(?:USD\\s*\\$?|\\$)\\s*('+qty+')(?![0-9]|[.,][0-9])','gi');
const pending=/\b(?:wait(?:ing)? (?:on|for)|not (?:yet )?(?:approved|decided|confirmed)|(?:haven't|hasn't|can't|cannot|not sure) (?:yet )?(?:approved|decided|confirmed|confirm|know|tell)|pending|unconfirmed|awaiting|depending on (?:which|the)|(?:nobody|no one) has confirmed)\b/i;
const budgetContext=/\b(?:cap|ceiling|limit|budget|allowance|how much)\b/i;
const denyDisplay=/\b(?:don't|do not|never|please don't|must not)\s+(?:(?:search|show|suggest|recommend|return|list)\b|\w+\s+(?:search|show|suggest|recommend|return|list)\b)[^.?!;]{0,60}\b(?:until|before|without)\b|\b(?:wait|hold off)\s+(?:before|until|on showing)\b/i;
const budgetLink=/\b(?:cap|ceiling|limit|budget|allowance|amount|approval|approved|authorization|finance|decide|decided|decision|confirmed)\b/i;
const unsupportedCurrency=/\b(?:cad|eur|gbp|aud|inr|canadian dollars?|australian dollars?|euros?|pounds sterling|rupees|yen)\b|[€£₹]/i;
const explicitlySoft=/\b(?:not (?:a|my|the) (?:limit|cap|ceiling|maximum)|just a target|merely a target|price is flexible|happy to spend more)\b/i;
function budgetAlternative(query,raw){
 const s=normalize(query),firm=prior.classifyBudget(query).firm;
 // Keep the local scope when locating the amounts; only the directly following
 // sentence may supply approval language for that same price decision.
 const sentences=query.split(/(?<=[.?!])\s+/);
 const c=sentences.flatMap((sentence,i)=>{
  const matches=[...sentence.matchAll(pair)];
  if(!matches.length||!budgetContext.test(sentence)||explicitlySoft.test(normalize(sentence)))return [];
  if([...sentence.matchAll(allPrices)].length!==2)return [];
  const next=sentences[i+1]??'';
  const related=next&&budgetLink.test(next)&&pending.test(normalize(next));
  return matches.map(m=>({match:m,evidence:related?sentence+' '+next:sentence,hasPending:pending.test(normalize(sentence))||related}));
 });
 const rawAmount=(raw?.clarification??[]).find(t=>t.kind==='amount'&&typeof t.quote==='string'&&query.includes(t.quote));
 const tied=c.filter(x=>x.hasPending||rawAmount&&pending.test(normalize(rawAmount.quote))&&budgetLink.test(rawAmount.quote));
 if(!firm||tied.length!==1)return null;
 const x=tied[0];
 // Any identified currency ambiguity or non-USD denomination must not be compared.
 const currencyQuestion=(raw?.clarification??[]).some(t=>t.kind==='currency'&&typeof t.quote==='string'&&query.includes(t.quote));
 const values=x.match.slice(1).map(v=>Number(v.replaceAll(',','')));
 if(values.some(v=>!Number.isFinite(v)||v<=0)||values[0]===values[1])return null;
 if(unsupportedCurrency.test(s)||currencyQuestion)return {reason:'currency',evidence:x.evidence};
 if(denyDisplay.test(s))return {reason:'amount',evidence:x.evidence};
 values.sort((a,b)=>a-b);
 return {min:values[0],max:values[1],currency:'USD',evidence:x.evidence};
}
function validate(query,raw){
 const normal=prior.validate(query,raw);
 const pair=budgetAlternative(query,raw);
 if(!pair||normal.needsReview)return normal;
 const anyOtherQuestion=(raw?.clarification??[]).some(x=>x.kind!=='amount'&&x.kind!=='currency'&&typeof x.quote==='string'&&query.includes(x.quote));
 if(anyOtherQuestion||['unsupported','conflict','invalid'].includes(normal.disposition))return normal;
 if(pair.reason){
  const saved=normal.firm.find(x=>x.key==='clarify');
  const keep=normal.firm.filter(x=>x.key!=='cap'&&x.key!=='clarify');
  return {...normal,firm:[...keep,saved??{key:'clarify',value:'yes',quote:pair.evidence}],disposition:'clarify',clarificationKind:pair.reason};
 }
 // A third, independently recognized, stricter limit must never be loosened.
 const priorCaps=normal.firm.filter(f=>f.key==='cap').map(f=>Number(f.value));
 const enforced=Math.min(pair.min,...priorCaps);
 const evidence=normal.firm.find(f=>f.key==='cap'&&Number(f.value)===enforced)?.quote??pair.evidence;
 const firm=normal.firm.filter(x=>x.key!=='cap'&&x.key!=='clarify');
 return {...normal,firm:[...firm,{key:'cap',value:String(enforced),quote:evidence}],disposition:'evaluate',provisionalBudget:{...pair,enforced}};
}
module.exports={validate,budgetAlternative};

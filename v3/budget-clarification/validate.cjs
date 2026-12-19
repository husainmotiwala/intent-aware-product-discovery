'use strict';
const previous=require('../launch-hardening/validate.cjs');
const kinds=new Set(['currency','amount']);
const norm=s=>s.toLowerCase().replace(/[’‘]/g,"'");
const anchor=(q,t)=>typeof t?.quote==='string'&&t.quote.trim().length>=3&&q.includes(t.quote);
const limitCue=/\b(?:cap|ceiling|maximum|(?:(?:firm|strict|hard|absolute|fixed)\s+)(?:limit|budget)|(?:cannot|can't|won't|will not)\s+(?:pay|spend|go)\s+(?:more|above|over|higher)|(?:must|have to)\s+(?:stay|keep)(?:\s+\w+){0,2}\s+(?:under|below)|(?:at most|no more than|not above|cannot exceed))\b/g;
const notFirm=/\b(?:not|isn't|wasn't|no)\s+(?:(?:really|actually|an?|the|my|any|strict|hard|firm|absolute)\s+)*$/;
const laterNegation=/^\s*(?:does not apply|isn['’]t binding|is not binding|is only a target|is flexible)/;
const unknown=/\b(?:need(?:s)? to confirm|(?:can't|cannot|can not) (?:confirm|tell|determine)|(?:do not|don't) know|not (?:yet )?(?:known|confirmed|decided|sure|told)|(?:hasn't|haven't|has not|have not) (?:confirmed|decided|told|been told)|none (?:is|are) confirmed|waiting (?:on|for)|pending|depending on|unconfirmed|awaiting|nobody has confirmed)\b/i;
const currencyValues=/\b(?:usd|cad|eur|gbp|american|canadian|us(?=\s+or\s+canadian\s+dollars?)|us dollars?|u\.s\. dollars?|euros?|sterling|british pounds?)\b/gi;
const moneyMark=/(?:\$\s*\d+(?:[.,]\d+)?|\b(?:usd|cad|eur|gbp)\s*\d+(?:[.,]\d+)?|\b\d+(?:[.,]\d+)?\s*(?:dollars?|euros?|pounds?)\b)/gi;
function firmCap(text){
 const q=norm(text);
 return [...q.matchAll(limitCue)].some(m=>{
  const start=m.index,end=start+m[0].length;
  const prefix=q.slice(Math.max(0,start-48),start).split(/[.!?;,:]/).at(-1);
  return !notFirm.test(prefix)&&!laterNegation.test(q.slice(end,end+28));
 });
}
function classifyBudget(q){
 if(!firmCap(q))return {firm:false,amount:false,currency:false};
 const s=norm(q);
 // Evidence must speak about a currency or amount, not an unrelated unresolved feature.
 const chunks=s.split(/(?<=[.!?])\s+/);
 const currency=chunks.some(c=>{
  if(!unknown.test(c))return false;
  const choices=new Set(c.match(currencyValues)??[]);
  return /\bcurrency\b/.test(c)||(choices.size>=2&&/\b(?:or|versus|which|whether|if)\b/.test(c));
 });
 const amount=chunks.some(c=>{
  if(!unknown.test(c))return false;
  const amounts=new Set(c.match(moneyMark)??[]);
  const budgetUndecided=/\b(?:amount|budget|cap|ceiling|maximum|figure|limit)\b.{0,38}\b(?:not (?:yet )?(?:confirmed|set|decided|known)|pending|unconfirmed|to be determined|unknown)\b|\b(?:don't know|can't confirm|waiting for|awaiting|need to confirm)\b.{0,28}\b(?:amount|budget|cap|ceiling|maximum|figure|limit)\b/.test(c);
  return amounts.size>=2&&/\b(?:or|which|either|whether|depending)\b/.test(c)||budgetUndecided;
 });
 return {firm:true,amount,currency};
}
function validate(query,raw){
 if(!raw||!Array.isArray(raw.clarification))return previous.validate(query,raw);
 const budget=classifyBudget(query),asked=raw.clarification.filter(t=>kinds.has(t.kind));
 const admitted=asked.filter(t=>anchor(query,t)&&budget.firm&&budget[t.kind]);
 // Keep malformed evidence in the preexisting validator's fail-closed path;
 // do not turn unsupported guesses into new requirements.
 const clarification=raw.clarification.filter(t=>!kinds.has(t.kind)||!anchor(query,t)||admitted.includes(t));
 const result=previous.validate(query,{...raw,clarification});
 if(!result.needsReview&&admitted.length&&!result.firm.some(t=>t.key==='clarify')){
  result.firm=result.firm.filter(t=>t.key!=='cap');
  result.firm.push({key:'clarify',value:'yes',quote:admitted[0].quote});
  result.disposition='clarify';
 }
 result.budgetReview={...budget,admitted:admitted.map(t=>t.kind),suppressed:asked.filter(t=>anchor(query,t)&&!admitted.includes(t)).map(t=>t.kind)};
 return result;
}
module.exports={validate,classifyBudget};

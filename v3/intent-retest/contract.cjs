'use strict';
const legacy=require('../intent-extraction/experiment.cjs');
const hardEnum={connection:['wired','wireless','conflict'],form:['in-ear','on-ear','over-ear','open-ear'],exclude_form:['in-ear','on-ear','over-ear','open-ear']};
const flags=['transparency','open_fit','awareness','no_anc','multi','strong_anc','strong_mic'];
const prefs=['anc','awareness','compact','mic','mic_suppression','comfort','long_battery'];
const clarify=['currency','amount','other'], control=['all','either'];
const str={type:'STRING'}, number={type:'NUMBER'}, en=(values)=>({type:'STRING',enum:values});
const shape=(properties)=>({type:'OBJECT',properties,required:Object.keys(properties)});
const list=(properties)=>({type:'ARRAY',items:shape({...properties,quote:str})});
const schema=shape({numeric:list({key:en(['cap','battery']),value:number}),
 connection:list({value:en(hardEnum.connection)}), form:list({key:en(['form','exclude_form']),value:en(hardEnum.form)}),
 requiredFeatures:list({key:en(flags)}), unverifiedRequirements:list({specification:str}),
 clarification:list({kind:en(clarify)}), preferences:list({key:en(prefs)}), preferenceMode:en(control)});
const instruction=`Read a US synthetic headphone-shop query. Do not recommend products or infer product facts. Return the typed fields requested. Supply a verbatim quote for each item including strength cues (e.g. “is a bonus” vs “must”); for numbers quote the actual amount and ceiling/minimum context.
Numeric cap is an inclusive USD limit. Hard limits may be implied by “won’t go past”, “cannot exceed”, etc. A past price, flexible target or reimbursement alone is not a cap. Unresolved currency or alternative unconfirmed ceilings need clarification; do not emit any cap when its amount or currency is unresolved. Numeric battery is a minimum in hours.
Wired refers to the audio connection, not charging. If the request strictly excludes both wired and wireless, use conflict. If both are acceptable, omit connection. Form can be excluded without selecting a replacement. A desire to leave the ear canal physically open is the open_fit flag; don't infer an additional form factor unless separately stated. Required electronic pass-through is transparency, distinct from generally hearing surroundings (awareness). Use no_anc only when ANC is rejected, not simply unnecessary. Multi is two simultaneous devices.
For unknown or unverified specifications (for example official Teams certification, USB-C audio input, certified water resistance, or a hardware mute switch), use unverifiedRequirements ONLY if the specification is a must-have. Do not surface an optional unknown feature as a requirement, or ask about one. Phrases such as “bonus”, “nice extra”, “ideally”, “prefer”, “not a dealbreaker”, “happy to skip”, or “fine without” in the relevant clause indicate a preference, not a restriction. A nearby “must” about a different feature does not change this. “Either X or Y is sufficient” means preferenceMode either, never require both. Use all for jointly desired preferences. Preferences only use the supported keys. Distinguish listener noise reduction (anc), hearing ambient sounds (awareness), voice clarity (mic) and removal of background noise for the people on the other end (mic_suppression). Keep each preference tied to its own source span. Do not put qualified competing requirements into both required and preference lists without direct textual support.`;
const optional=/\b(?:bonus|nice (?:extra|to have)|ideally|prefer(?:ably)?|not (?:essential|required|a dealbreaker)|(?:fine|happy|okay) (?:to skip|without)|could skip|not necessary)\b/i;
function validate(query,raw){
 if(!raw||!control.includes(raw.preferenceMode))throw Error('Invalid preference mode');
 for(const k of ['numeric','connection','form','requiredFeatures','unverifiedRequirements','clarification','preferences'])if(!Array.isArray(raw[k]))throw Error('Invalid typed response');
 const rejected=[], discardedOptional=[], firm=[];
 const anchor=x=>typeof x?.quote==='string'&&x.quote.trim().length>=3&&query.includes(x.quote);
 const keep=(x,valid,term)=>{if(anchor(x)&&valid)firm.push({...term,quote:x.quote});else rejected.push(x);};
 const uncertainty=raw.clarification.filter(x=>anchor(x)&&clarify.includes(x.kind));
 for(const x of raw.clarification)keep(x,clarify.includes(x.kind),{key:'clarify',value:'yes'});
 for(const x of raw.numeric){
  if(x.key==='cap'&&uncertainty.some(x=>['currency','amount'].includes(x.kind)))continue;
  keep(x,['cap','battery'].includes(x.key)&&typeof x.value==='number'&&Number.isFinite(x.value)&&x.value>0&&legacy.numericEvidence(x.quote??'',x.value),{key:x.key,value:String(x.value)});
 }
 for(const x of raw.connection)keep(x,hardEnum.connection.includes(x.value),{key:'connection',value:x.value});
 for(const x of raw.form)keep(x,['form','exclude_form'].includes(x.key)&&hardEnum.form.includes(x.value),{key:x.key,value:x.value});
 for(const x of raw.requiredFeatures)keep(x,flags.includes(x.key),{key:x.key,value:'yes'});
 for(const x of raw.unverifiedRequirements){
  if(anchor(x)&&optional.test(x.quote)){discardedOptional.push(x);continue;}
  keep(x,typeof x.specification==='string'&&x.specification.trim().length>=3,{key:'unsupported',value:'yes'});
 }
 const v=legacy.validate(query,{firm,preferences:raw.preferences,preferenceMode:raw.preferenceMode});
 v.rejected.push(...rejected);v.needsReview=v.needsReview||rejected.length>0;
 v.discardedOptional=discardedOptional;
 v.disposition=v.needsReview?'invalid':v.firm.some(t=>t.key==='clarify')?'clarify':v.firm.some(t=>t.key==='unsupported')?'unsupported':v.firm.some(t=>t.key==='connection'&&t.value==='conflict')?'conflict':'evaluate';
 return v;
}
module.exports={schema,instruction,validate};

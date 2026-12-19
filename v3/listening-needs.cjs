'use strict';
const {wantsExplicitAnc,compareExplicitAnc,strongAnc}=require('./exact-feature.cjs');
const hearsOutside=p=>p.transparency===true||p.openEar===true;
function classify(text){
 const q=text.toLowerCase().replace(/[’‘]/g,"'");
 const ambient=/\b(?:hear|catch|follow|listen(?: to)?|stay aware of|keep hearing|pick up)\b[^.!?;]{0,56}\b(?:announcements?|boarding calls?|gate calls?|conductor|public.address system|(?:outside|surrounding|ambient) (?:sounds?|noise|voices)|voice on the (?:intercom|speaker)|pa system)\b/.test(q);
 const negative=/\b(?:don't (?:want|need)|do not (?:want|need)|not interested in|avoid|can ignore|tune out|block out|drown out|shut out)\b[^,;.!?]{0,36}\b(?:hearing|hear|catch|listen|announcements?|boarding calls?|outside sounds?|transparency)\b/.test(q);
 if(!ambient||negative||/\b(?:either|or)\b/.test(q))return 'semantic';
 const reduce=/\b(?:block(?: out)?|cut(?: out| down)?|reduce|dampen|muffle|take the edge off|filter out|less)\b[^,.!?;]{0,40}\b(?:hum|drone|roar|rumble|background noise)\b/.test(q)||/\b(?:with|need|want|prefer)\s+(?:active\s+)?(?:noise cancellation|anc)\b/.test(q);
 return reduce?'both':'awareness';
}
function evidenceLevel(p,kind){
 if(kind==='awareness')return Number(hearsOutside(p));
 if(kind==='both')return Number(hearsOutside(p))+Number(strongAnc(p));
 return 0;
}
const forQuery=(query,{listening=true}={})=>{
 const kind=listening?classify(query):'semantic';
 if(kind==='semantic')return {kind,compare:wantsExplicitAnc(query)?compareExplicitAnc:undefined};
 return {kind,compare:(a,b)=>evidenceLevel(b.product,kind)-evidenceLevel(a.product,kind)};
};
module.exports={classify,hearsOutside,evidenceLevel,forQuery};

'use strict';
// Conservative scope: only a plainly stated listening-noise preference.
// No inference from scenes and no promotion for ambiguous, negative or mixed goals.
function wantsExplicitAnc(query){
 const q=query.toLowerCase().replace(/[’‘]/g,"'");
 const stated=/\b(?:with|want|need|prefer|prioriti[sz]e|looking for|including|have)\s+(?:good\s+|active\s+|strong\s+|built-in\s+)?(?:active noise cancellation|noise cancellation|anc)\b/.test(q);
 const ambiguous=/\b(?:no|not|don't|doesn't|without|avoid|skip|either|or|optional|instead|only if|versus|vs|but|only|if|would rather|call|calls|microphone|mic|transparency|ambient|announcements|adaptive)\b/.test(q.replace(/\bno more than\b/g,''));
 return stated&&!ambiguous;
}
const strongAnc=p=>Number.isFinite(p.anc)&&p.anc>=4;
const compareExplicitAnc=(a,b)=>Number(strongAnc(b.product))-Number(strongAnc(a.product));
module.exports={wantsExplicitAnc,compareExplicitAnc,strongAnc};

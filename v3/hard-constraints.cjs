'use strict';
const normalize=text=>text.toLowerCase().replace(/[’‘]/g,"'").replace(/[‐‑–—]/g,'-');
const num='([0-9]{1,6}(?:\\.[0-9]{1,2})?)(?!\\d|\\.\\d)';
const caps=[
 new RegExp('\\b(?:under|below|less than|at most|up to|no more than|at or below|not above|not exceed|maximum|max|(?:hard |total )?budget(?: of| is)?|(?:cannot|can not|can\\x27t|won\\x27t|will not) (?:spend|pay|go)(?: a cent)? (?:over|above|more than))\\s*(?:usd\\s*|\\$\\s*)?'+num,'g'),
 new RegExp('(?:\\$\\s*'+num+'|\\b'+num+'\\s*(?:usd|dollars?))\\s*(?:(?:is (?:the|my)|my|total|hard|absolute|absolute budget)\\s+)?(?:max(?:imum)?|budget|limit|cap|ceiling)\\b','g'),
 new RegExp('\\b'+num+'\\s+bucks\\s*(?:(?:is (?:the|my)|my|total|hard|absolute|absolute budget)\\s+)?(?:max(?:imum)?|budget|limit|cap|ceiling)\\b','g'),
 new RegExp('(?:\\$\\s*'+num+'|\\b'+num+'\\s*(?:usd|dollars?))\\s+or\\s+(?:less|below|under)\\b','g'),
];
const noWired=/\b(?:not buying|not getting|not looking for|not interested in|don't (?:want|buy|like)|do not (?:want|buy|like)|nothing|no|avoid|without)\s+(?:any\s+)?(?:a\s+)?wired\b/;
const noWireless=/\b(?:not buying|not getting|not looking for|not interested in|don't (?:want|buy|like)|do not (?:want|buy|like)|nothing|no|avoid|without)\s+(?:any\s+)?(?:a\s+)?(?:wireless|bluetooth)\b/;
const negForm=/\b(?:don't (?:want|like)|do not (?:want|like)|not buying|no|avoid|without)\s+(?:any\s+)?(?:a\s+)?(in[- ]ear|earbuds|on[- ]ear|over[- ]ear|open[- ]ear)\b/g;
const noAnc=/\b(?:please )?(?:don't (?:give me|want)|do not (?:give me|want)|avoid|exclude|without|no)\s+(?:headphones with\s+)?(?:active\s+)?(?:noise cancellation|anc)\b/;
const openFit=/\b(?:no (?:headphones|earbuds) that seal|(?:must|need|only)\s+(?:be\s+|have\s+)?open[- ]ear|want (?:them|my ears) (?:left )?physically open|(?:keep|leave|let) my ear canals (?:stay |remain )?unobstructed)\b/;
const capLanguage=/\b(?:won't|will not|cannot|can't|can not)\s+(?:pay|spend|go)\s+(?:any\s+)?(?:more than|over|above)\s*\$?\s*(\d+(?:\.\d{1,2})?)(?!\d|\.\d)/g;
const absoluteCap=/\$\s*(\d+(?:\.\d{1,2})?)\s+(?:(?:absolute|strict|firm)\s+)?budget\s+(?:ceiling|limit|cap)\b/g;
const ambient=/\b(?:hear|catch|follow|listen to)\b[^,.;!?]{0,28}\b(?:announcements?|boarding calls?|cabin crew|conductor|intercom)\b/;
const excludeAmbient=/\b(?:don't|do not|never)\s+(?:want|need)\s+to\s+(?:hear|catch|follow|listen)\b/;
const unknown=[
 [/\busb[- ]?c\s+(?:wired\s+)?(?:audio(?: input)?|listening|headphone connection)\b|\baudio (?:input )?(?:through|over|via)\s+usb[- ]?c\b/,'USB-C audio input'],
 [/\b(?:automatically|automatic(?:ally)?|auto[- ]?)\s*(?:detect|recogniz\w*|identify|pass through|let in|amplif\w*)\b[^.!?]{0,65}\b(?:announcements?|boarding calls?|intercom)\b/,'automatic announcement detection or passthrough'],
 [/\b(?:certified (?:for|by) (?:microsoft )?teams|(?:microsoft )?teams certifi\w*|dedicated (?:microsoft )?teams button|teams[- ]certified)\b/,'Microsoft Teams certification or dedicated button'],
 [/\b(?:aptx|ldac|lossless codec|ipx[0-9]|ip[0-9][0-9]|waterproof|water[- ]resistan\w*|replaceable (?:ear )?(?:pads|cushions)|fast charging|quick charge)\b/,'the requested technical specification'],
];
function readConstraints(text,known){
 const q=normalize(text);
 const capList=[...caps,capLanguage,absoluteCap].flatMap(r=>[...q.matchAll(r)].map(m=>Number(m.slice(1).find(x=>x!==undefined)))).filter(Number.isFinite);
 const cap=capList.length?Math.min(...capList,known.budgetType==='hard'?known.budget:Infinity):null;
 const changes={}, constraints={excludedForms:[...new Set([...q.matchAll(negForm)].map(m=>m[1]==='earbuds'?'in-ear':m[1].replace(' ','-')))]};
 if(cap!==null)Object.assign(changes,{budget:cap,budgetType:'hard'});
 if(noWired.test(q))Object.assign(changes,{wired:false,wireless:true});
 if(noWireless.test(q))Object.assign(changes,{wireless:false,wired:true});
 if(noWired.test(q)&&noWireless.test(q))Object.assign(changes,{wired:true,wireless:true});
 if(constraints.excludedForms.includes(known.form))changes.form=null;
 constraints.noStrongAnc=noAnc.test(q);
 if(constraints.noStrongAnc){changes.noisy=false;changes.noAnc=true;changes.minAnc=null;if(known.priority==='anc')changes.priority=null;}
 constraints.openFit=openFit.test(q);
 const battery=q.match(/\b(?:at least|minimum(?: of)?|no less than)\s+(\d+)\s*[- ]?hours?(?:\s+of)?\s+(?:battery|per charge|playback)\b|\b(\d+)\s*[- ]?hours?\s+(?:battery|playback)\s+(?:minimum|required|or more)\b/);
 constraints.minBattery=battery?Number(battery[1]??battery[2]):null;
 const firm=/\b(?:must|need(?:s)?|requires?|required|guaranteed|non[- ]negotiable|only|verified|documented|dealbreaker|has to|have to)\b/.test(q);
 const compoundFirm=/\b(?:i need|must|required|non[- ]negotiable|has to)\b/.test(q);
 constraints.awareness=compoundFirm&&!excludeAmbient.test(q)&&ambient.test(q)&&/\bwithout (?:taking|removing|pulling|lifting)\b/.test(q);
 const autoAnnouncement=/\b(?:recogniz\w*|detect\w*|identify|pick up)\b[^.!?]{0,45}\b(?:announcements?|boarding calls?|intercom)\b[^.!?]{0,25}\bautomatically\b/.test(q);
 constraints.unknown=firm?(autoAnnouncement?'automatic announcement detection or passthrough':unknown.find(([pattern])=>pattern.test(q))?.[1]??null):null;
 return {changes,constraints};
}
function checkExtra(p,c){
 if(!c)return true;
 if(c.excludedForms.includes(p.form)||c.excludedForms.length&&!p.form)return false;
 if(c.noStrongAnc&&(!Number.isFinite(p.anc)||p.anc>=4))return false;
 if(c.openFit&&p.openEar!==true)return false;
 if(c.minBattery!==null&&!(p.battery>=c.minBattery))return false;
 if(c.awareness&&p.transparency!==true&&p.openEar!==true)return false;
 return !c.unknown;
}
module.exports={readConstraints,checkExtra};

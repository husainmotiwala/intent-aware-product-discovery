'use strict';
const ones=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen'];
const tens=['','','twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety'];
const words=[...ones,...tens.filter(Boolean),'a','hundred','thousand','and'];
const part='(?:'+words.join('|')+'|[0-9]{1,6})';
const expression=part+'(?:[ -]'+part+'){0,8}';
function parseInteger(text){
 const s=text.toLowerCase().trim().replaceAll('-',' ');
 if(/^\d{1,6}$/.test(s))return Number(s);
 const xs=s.split(/\s+/);
 const t=xs.indexOf('thousand'),h=xs.indexOf('hundred');
 if(t>=0){
  const left=parseInteger(xs.slice(0,t).join(' ')),tail=xs.slice(t+1).join(' ').replace(/^and /,'');
  const right=tail?parseInteger(tail):0;
  return left>=1&&left<=999&&right>=0&&right<1000?left*1000+right:NaN;
 }
 if(h===1){
  const left=xs[0]==='a'?1:ones.indexOf(xs[0]),tail=xs.slice(2).join(' ').replace(/^and /,'');
  const right=tail?parseInteger(tail):0;
  return left>=1&&left<=9&&right>=0&&right<100?100*left+right:NaN;
 }
 if(xs.length===1)return xs[0]==='a'?1:(ones.includes(xs[0])?ones.indexOf(xs[0]):tens.includes(xs[0])?10*tens.indexOf(xs[0]):NaN);
 if(xs.length===2&&tens.indexOf(xs[0])>=2&&ones.indexOf(xs[1])>=1&&ones.indexOf(xs[1])<=9)return 10*tens.indexOf(xs[0])+ones.indexOf(xs[1]);
 return NaN;
}
function moneyWithSpokenCents(quote,value){
 if(typeof quote!=='string'||typeof value!=='number'||!Number.isFinite(value)||!/\bcents?\b/i.test(quote))return false;
 const re=new RegExp('\\b('+expression+')\\s+dollars?\\s+(?:and\\s+)?('+expression+')\\s+cents?\\b','gi');
 return [...quote.matchAll(re)].some(m=>{
  const dollars=parseInteger(m[1]),cents=parseInteger(m[2]);
  return Number.isInteger(dollars)&&Number.isInteger(cents)&&cents>=0&&cents<100&&dollars*100+cents===Math.round(value*100)&&Math.abs(value*100-Math.round(value*100))<1e-6;
 });
}
function simultaneousCount(text){
 const before=new RegExp('\\b('+expression+')\\s+(?:or more\\s+)?(?:simultaneous(?:ly)?|concurrent)\\s+(?:(?:bluetooth|active)\\s+)?(?:device(?:\\s+connections?)?|connections?)\\b','i');
 const after=new RegExp('\\b('+expression+')\\s+(?:or more\\s+)?(?:bluetooth\\s+)?devices?\\b[^.!?;]{0,45}\\b(?:simultaneous(?:ly)?|at (?:once|the same time)|concurrent(?:ly)?)\\b','i');
 for(const r of [before,after]){const m=r.exec(text);if(m){const n=parseInteger(m[1]);if(Number.isInteger(n)&&n>0)return n;}}
 return null;
}
module.exports={parseInteger,moneyWithSpokenCents,simultaneousCount};

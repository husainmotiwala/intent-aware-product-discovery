'use strict';
const fs=require('node:fs'); const path=require('node:path'); const core=require('./semantic.cjs');
const baseline=require('./dist/demo/engine.js'); const file=path.join(__dirname,'headphone-index.local.json');
const index=()=>fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):null;
const display=r=>({status:r.status,mode:r.mode||'rules',notice:r.notice||r.message,shortlist:r.ranked.map(x=>({name:x.product.n,price:x.product.p,evidence:x.evidence||core.document(x.product)}))});
(async()=>{
 const [action,...args]=process.argv.slice(2);
 const live=process.env.GEMINI_FREE_TIER_CONFIRMED==='yes';
 if(action==='index'){
   if(!live||!process.env.GEMINI_API_KEY)throw Error('Verify the AI Studio project is on Free tier and supply the key privately.');
   const data=await core.gemini().index();fs.writeFileSync(file,JSON.stringify(data),{mode:0o600});console.log('Indexed '+Object.keys(data.vectors).length+' headphones.');return;
 }
 if(action==='search'){
   const q=args.join(' ');const ix=live?index():null; const provider=core.gemini();
   let shared; const client={query:text=>shared??=(provider.query(text))};
   const pure=await core.search(q,{index:ix,client});
   const hybrid=await core.search(q,{index:ix,client,semanticWeight:0.6});
   console.log(JSON.stringify({baseline:display(baseline.discover(q)),rulesOnExpandedCatalog:display(baseline.discover(q,{catalog:core.catalog})),v3RulesWithSameHardFilters:display(core.prepare(q).legacy),semanticAfterHardFilters:display(pure),hybrid60_40:display(hybrid)},null,2)); return;
 }
 throw Error('Use index or search <headphone query>.');
})().catch(e=>{console.error(e.message);process.exitCode=1;});

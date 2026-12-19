'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {interpret}=require('./server.cjs');

const query='Wireless noise-cancelling headphones for kids under $35';
const raw={
 numeric:[{key:'cap',value:35,quote:'under $35'}],
 connection:[{value:'wireless',quote:'Wireless'}],
 form:[],requiredFeatures:[{key:'strong_anc',quote:'noise-cancelling'}],
 unverifiedRequirements:[],clarification:[],preferences:[],preferenceMode:'all'
};
const product={n:'Synthetic candidate',p:34.99,wireless:true,anc:4,form:'over-ear'};

test('the preview explains the price and evidence gaps separately',()=>{
 const {view}=interpret(query,raw);
 assert.equal(view.status,'no-match');
 assert.equal(view.count,0);
 assert.equal(view.budgetEdit,35);
 assert.match(view.issues[0],/^Budget:/);
 assert.match(view.issues[1],/^Child suitability:/);
});

test('only a verified child-suitable product can pass the under-budget gate',()=>{
 const verified={...product,n:'Verified synthetic candidate',childSuitable:true};
 const {view,eligible}=interpret(query,raw,[product,verified,{...verified,p:35.01},{...verified,wireless:false}]);
 assert.equal(view.status,'ready');
 assert.deepEqual(eligible,[verified]);
 assert.deepEqual(view.preferences,['Strong noise cancellation']);
 const unknown=interpret(query,raw,[product]).view;
 assert.equal(unknown.status,'no-match');
 assert.deepEqual(unknown.issues.map(x=>x.split(':')[0]),['Child suitability']);
});

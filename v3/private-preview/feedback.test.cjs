'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {interpret}=require('./server.cjs');

const empty={numeric:[],connection:[],form:[],requiredFeatures:[],unverifiedRequirements:[],clarification:[],preferences:[],preferenceMode:'all'};

test('trail cycling preserves the cap and discloses missing trail evidence',()=>{
 const query='Headphones for trail cycling under $45';
 const {view,eligible}=interpret(query,{...empty,numeric:[{key:'cap',value:45,quote:'under $45'}]});
 assert.equal(eligible.length,2);
 assert.ok(eligible.every(p=>p.p<=45));
 assert.match(view.notices[0],/^Trail suitability is unverified/);
});

test('a bold-color preference preserves eligible unknown colors and wireless audio',()=>{
 const query='Wireless headphones under $100, preferably in a bold color';
 const {view,eligible}=interpret(query,{
  ...empty,numeric:[{key:'cap',value:100,quote:'under $100'}]
 });
 assert.ok(eligible.length>0);
 assert.ok(eligible.every(p=>p.wireless===true&&p.p<=100));
 assert.deepEqual(view.preferences,['Bold color']);
 assert.match(view.notices[0],/^Bold color options are unverified/);
});

test('required neon remains unavailable and the review names the color gap',()=>{
 const query='Wireless headphones under $100. Neon green is a must.';
 const {view}=interpret(query,{
  ...empty,unverifiedRequirements:[{specification:'neon green',quote:'Neon green is a must'}]
 });
 assert.equal(view.status,'unsupported');
 assert.equal(view.count,0);
 assert.match(view.notices[0],/cannot verify the required color/);
});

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

test('a separate fit preference cannot demote the leading audio requirement',()=>{
 const query='Wireless headphones under $100, preferably over-ear';
 const {view,eligible}=interpret(query,{
  ...empty,numeric:[{key:'cap',value:100,quote:'under $100'}],
  connection:[{value:'wireless',quote:'Wireless headphones'}]
 });
 assert.equal(view.status,'ready');
 assert.ok(eligible.length>0&&eligible.every(p=>p.wireless===true&&p.p<=100));
});

test('an explicit child age requires verified child suitability',()=>{
 for(const age of ['7-year-old','eight-year-old']){
  const query=`Headphones for my ${age} under $35`;
  const {view}=interpret(query,{...empty,numeric:[{key:'cap',value:35,quote:'under $35'}]});
  assert.equal(view.status,'no-match');
  assert.match(view.issues[0],/^Child suitability:/);
 }
});

test('color wording preserves preference, rejection and a mandatory unverified spec',()=>{
 const query='Wireless headphones under $100. A bold color would be nice.';
 const {view}=interpret(query,empty);
 assert.deepEqual(view.preferences,['Bold color']);
 assert.deepEqual(interpret('Wired headphones under $100, ideally comfortable, but no bold colors',empty).view.preferences,[]);
 const required=interpret('Wireless headphones under $100, must have a bold color, preferably over-ear',empty).view;
 assert.equal(required.status,'unsupported');
 assert.equal(required.count,0);
 assert.deepEqual(required.preferences,[]);
 assert.match(required.notices[0],/cannot verify the required color/);
});

test('an expressly unnecessary built-in mic does not rank as a preference',()=>{
 const quote='no built-in mic is needed';
 const query=`Headphones for podcast playback; I already use an external mic, so ${quote}.`;
 const {view}=interpret(query,{...empty,preferences:[{key:'mic',quote}]});
 assert.equal(view.status,'ready');
 assert.equal(view.count,60);
 assert.deepEqual(view.preferences,[]);
});

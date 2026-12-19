'use strict';
const {products}=require('./dist/demo/engine.js');
// All feature labels are synthetic, not claims about real products. null means unknown.
const fixtures=[
 ['Platform Hear 110',110,'over-ear',true,4,4,true,false,false],
 ['Metro Quiet 109',109,'over-ear',true,5,4,false,false,false],
 ['Platform Hear 159',159,'over-ear',true,4,4,true,false,false],
 ['Aware Clip 85',85,'open-ear',true,0,3,false,true,false],
 ['Station Buds 79',79,'in-ear',true,3,3,null,false,false],
 ['Cable Monitor 82',82,'over-ear',false,0,3,false,false,false],
 ['Terminal Wired ANC',124,'over-ear',false,4,3,false,false,false],
 ['City Voice 95',95,'over-ear',true,1,5,false,false,true],
 ['City Voice 135',135,'over-ear',true,2,5,true,false,true],
 ['Gate Listener 119',119,'in-ear',true,0,3,true,false,false],
 ['Deep Cabin 145',145,'over-ear',true,5,3,false,false,false],
 ['Trail Open 109',109,'open-ear',true,0,4,false,true,false],
 ['Commuter Plain 89',89,'on-ear',true,2,3,false,false,null],
 ['Station Wired Aware',149,'over-ear',false,3,3,true,false,false],
 ['Team Desk Cable',69,'over-ear',false,0,5,false,false,true],
 ['Work Lounge 189',189,'over-ear',true,4,5,true,false,true],
 ['Breeze Buds 55',55,'in-ear',true,0,2,null,null,null],
 ['Transit Fit 99',99,'on-ear',true,4,4,true,false,false],
];
const featureShape={transparency:null,openEar:null,micNoiseSuppression:null};
const catalog=[
 ...products.map(p=>({...p,...featureShape})),
 ...fixtures.map(([n,p,form,wireless,anc,mic,transparency,openEar,micNoiseSuppression])=>({
   n,p,form,wireless,anc,mic,transparency,openEar,micNoiseSuppression
 }))
];
module.exports={catalog};

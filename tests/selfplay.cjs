'use strict';
const assert=require('node:assert/strict');
const {ai,game}=require('../training/arena.cjs');
const {start,evolve}=require('../training/learn.cjs');
const seed=require('../training/checkpoint.json');
const pool=require('../data/cards.json');
assert(ai.adopt(seed));
assert(!ai.adopt({...seed,generation:seed.generation+1,policies:{}}));
assert(!ai.adopt(start()));
require('./expert_ai.cjs');
const weights=Array(8).fill(0);
let i=0;
for(const race of ai.races){
 const trained=ai.build(pool,race,'進化野人');
 assert.deepEqual(trained.profile.weights,seed.policies[race]);
 const j=(i+7)%19;
 const args=[i,j,seed.policies[race],weights,70200+i,i%2];
 const result=game(...args);
 assert([0,1].includes(result)); assert.equal(game(...args),result);
 i++;
}
const a=evolve(seed,[0]);
assert.equal(a.generation,seed.generation+1);
assert(a.games>seed.games);
assert.deepEqual(a,evolve(seed,[0]));
console.log('Reproducible rollouts, checkpoint and promotion checks passed');

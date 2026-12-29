const {local,format,nextTarget}=require('./clock.js');
const assert=require('node:assert/strict');
const t=Date.parse('2026-12-29T02:00:00Z');
assert.equal(format(local(t,true)),'10:00:00');
for(const p of [1,5,10,30,60]){
  assert.equal(nextTarget(t-18500,true,p*60000,0,0),t);
  assert.equal(nextTarget(t-150,true,p*60000,0,200),t+p*60000);
}
assert.equal(nextTarget(t-200,true,0,36000000,200),t+86400000);
assert.equal(nextTarget(t-201,true,0,36000000,200),t);
assert.equal(format(local(t+14*3600000,true)),'00:00:00');
assert.equal(format(local(nextTarget(t,false,0,36781000,0),false)),'10:13:01');
console.log('Passed: period boundaries, lead, midnight and local time');

import {distance,flux,observations,period} from '../site/physics/earth/cosmos/cepheid.js';
import assert from 'node:assert/strict';
assert.equal(observations.length,64);
for(let i=0;i<64;i++){
 const {day,light}=observations[i];
 assert.ok(light>.5&&light<1.5);
 assert.ok(Math.abs(flux(day+period)-flux(day))<1e-10);
 if(i)assert.ok(day>observations[i-1].day);
}
const d=distance(period,.2);
assert.ok(Math.abs(d.years-2510328)<1);
for(let i=0;i<=200;i++){
 const p=22+i/10;
 assert.ok(distance(p,0).parsecs>distance(p,.2).parsecs);
 assert.ok(distance(p,.2).parsecs>distance(p,.4).parsecs);
 assert.ok(distance(p+.1,.2).years>distance(p,.2).years);
}
console.log('64 observations and 201 distance estimates OK');

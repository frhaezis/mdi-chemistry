import {radialDistribution} from '../site/physics-radial.js';
import assert from 'node:assert/strict';
const ground=radialDistribution(1,0);
assert.ok(Math.abs(ground.mode-1)<1e-6);
assert.ok(Math.abs(ground.inside(1)-(1-5*Math.exp(-2)))<1e-6);
assert.ok(Math.abs(radialDistribution(2,0).nodes[0]-2)<1e-7);
for(let n=1;n<=8;n++)for(let l=0;l<=Math.min(2,n-1);l++){
 const d=radialDistribution(n,l);
 assert.equal(d.nodes.length,n-l-1);
 for(const r of d.nodes)assert.ok(d.density(r)<1e-15);
 let integral=0,mean=0;
 const dr=d.limit/8192;
 for(let i=0;i<32768;i++){
   const r=(i+.5)*dr,v=d.density(r)*dr;
   integral+=v;mean+=v*r;
 }
 assert.ok(Math.abs(integral-1)<1e-6);
 assert.ok(Math.abs(mean-(3*n*n-l*(l+1))/2)<.00001);
}

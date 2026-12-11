import test from 'node:test';
import assert from 'node:assert/strict';
import {study,demo,validate,area,total,intersectRings,setbacks} from '../src/model.js';

test('street-width break points and private wall height thresholds',()=>{
  assert.equal(setbacks(8,4).front,4);
  assert.equal(setbacks(8,10).front,1);
  assert.equal(setbacks(12,18).front,1.8);
  assert.equal(setbacks(8,26).front,2);
  assert.equal(setbacks(9,10).side,2);
  assert.equal(setbacks(9.01,10).side,3);
  assert.equal(setbacks(16,10).front,2);
});
test('valid concave and reverse-order parcels retain physically supported plates',()=>{
  for(const [p,i] of [[demo(),0],[demo().reverse(),5]]){
    for(const type of ['apartment','office']){
      const r=study(p,i,8,type);assert.equal(r.error,undefined);
      for(const d of r.alternatives){
        assert.ok(d?.passed);assert.equal(d.sizes.length,d.count);
        assert.ok(Math.abs(d.gfa-d.plates.reduce((s,f)=>s+area(f),0))<.0001);
        assert.ok(d.gfa<= (d.height>=15?999:1999));
        assert.ok(d.open>=r.program.open*r.parcel-.01);
        const [a,b]=[p[i],p[(i+1)%p.length]],len=Math.hypot(b[0]-a[0],b[1]-a[1]);
        d.plates.forEach((plate,k)=>{
          const supported=k?d.plates[k-1]:p;
          assert.ok(Math.abs(total(intersectRings([plate],[supported]))-area(plate))<.09);
          for(const v of plate){
            const distance=Math.abs((b[0]-a[0])*(v[1]-a[1])-(b[1]-a[1])*(v[0]-a[0]))/len;
            assert.ok(2*(8+distance)+.01>=(k+1)*r.program.floor);
          }
        });
      }
      assert.notDeepEqual(r.alternatives[0].plates,r.alternatives[1].plates);
    }
  }
});
test('narrow road and changes of use affect geometric capacity',()=>{
  const p=[[0,0],[20,0],[20,12],[0,12]];
  const narrow=study(p,0,2,'apartment'),wide=study(p,0,20,'apartment');
  assert.ok(total(narrow.envelope.at(-1))<total(wide.envelope.at(-1)));
  assert.notDeepEqual(wide.alternatives[0].sizes,study(p,0,20,'office').alternatives[0].sizes);
});
test('invalid, tiny and infeasible plots explicitly fail',()=>{
  assert.ok(validate([[0,0],[10,10],[0,10],[10,0]]));
  assert.ok(validate([[0,0],[0,0],[20,10],[0,10]]));
  assert.ok(validate([[0,0],[1,0],[0,1]]));
  assert.ok(study(demo(),2,8,'office').error);
  assert.ok(study(demo(),0,NaN,'office').error);
  assert.deepEqual(study([[0,0],[20,0],[20,1],[0,1]],0,8,'office').alternatives,[null,null]);
});


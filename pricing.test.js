import test from 'node:test';import assert from 'node:assert/strict';
import {priceCents,parseQty,toLkrCents,fmt} from '../lib/pricing.js';
test('spec table',()=>{
  for(const [n,t] of [[1,'99.00'],[2,'196.02'],[3,'294.03'],[4,'392.04'],[5,'490.05'],[10,'980.10']])
    assert.equal(fmt(priceCents(n).total),t);
});
test('discount only when n>1',()=>{assert.equal(priceCents(1).discount,0);assert.equal(fmt(priceCents(2).discount),'1.98');});
test('invalid qty',()=>{for(const v of [0,-1,1.5,'abc',null,'',1001])assert.equal(parseQty(v),null);assert.equal(parseQty('3'),3);});
test('LKR at 300',()=>{assert.equal(fmt(toLkrCents(priceCents(2).total,300)),'58806.00');});

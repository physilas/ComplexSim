const assert=require("node:assert/strict");global.window=global;
require("../data.js");require("../finance.js");require("../government.js");require("../model.js");
const W=WSL,F=W.F,G=W.Gov,close=(a,b)=>assert(Math.abs(a-b)<1e-8*Math.max(1,Math.abs(a),Math.abs(b)),a+" != "+b);
function verify(s){
 let paid=0,received=0;
 for(const r of s.regions){
  const f=r.finance,l=f.last,p=F.total(f);assert(F.valid(f,s.q),r.id);close(p,F.nominal(r)*r.debt/100);close(W.sum(F.creditors(r),x=>x.amount),p);
  close(l.closing,l.opening+l.issued-l.repaid-(l.haircut||0));
  close(l.closing-l.opening,W.sum(Object.values(l.expenses))+l.interest-l.receipts+l.cashChange-(l.haircut||0));
  close(l.haircut||0,W.sum(l.lossTo||[],row=>W.sum(row)));close(l.rescue||0,W.sum(l.supportFrom||[],row=>W.sum(row)));
  paid+=l.interest*4;received+=W.sum(F.assets(s,r.id),x=>x.interest);
  assert(Number.isFinite(r.gov.stress)&&r.gov.stress>=0&&r.gov.stress<=1);
 }
 close(paid,received);
}
const baseline=W.create();const b=W.fork(baseline,"test","b");W.step(b,80);verify(b);assert(b.regions.every(r=>r.gdp>0&&Number.isFinite(r.gdp)));assert(b.regions.find(r=>r.id==="JPN").debt<250);
const crisis=W.create(),target=()=>crisis.regions.find(x=>x.id==="JPN");target().debt=700;delete target().finance;F.ensure(crisis);Object.assign(target().policy,{tax:12,spend:53,rate:20});
const clone=W.clone(crisis);let losses=0,rescue=0,contagion=false,emergency=0,foreignLoss=false;
for(let i=0;i<80;i++){W.step(crisis);verify(crisis);const f=target().finance.last;losses+=f.haircut||0;rescue+=f.rescue||0;emergency+=f.emergency||0;foreignLoss ||= f.lossTo?.some((row,j)=>W.D[j].id!=="JPN"&&W.sum(row)>0);contagion ||= crisis.regions.some(r=>r.id!=="JPN"&&r.gov.lossGDP>0);}
assert(losses>0&&rescue>0&&emergency>0&&foreignLoss&&contagion);assert(target().debt<250, "Crisis recovery under autonomous stabilization");assert(target().gov.projection);
W.step(clone,80);assert.deepEqual(clone,crisis);
const manual=W.create();W.policy(manual,"EUR","tax",15);W.step(manual,24);assert.equal(manual.regions.find(r=>r.id==="EUR").policy.tax,15);assert.equal(manual.regions.find(r=>r.id==="EUR").gov.mode,"manual");
console.log("Passed: autonomous recovery from 700% debt, rescue loans, emergency financing, restructurings/creditor losses, contagion, exact stock-flow identities, manual overrides, determinism.");

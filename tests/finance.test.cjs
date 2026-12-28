const assert=require("node:assert/strict");global.window=global;
require("../data.js");require("../finance.js");require("../model.js");
const W=WSL,F=W.F,close=(a,b,msg)=>assert(Math.abs(a-b)<1e-8*Math.max(1,Math.abs(a),Math.abs(b)),msg+" "+a+" != "+b);
function accounting(s){
 let worldwide=0,assets=0,paid=0,received=0;
 for(const r of s.regions){
  let f=r.finance,l=f.last,p=F.total(f);assert(F.valid(f,s.q),r.id+" invalid");
  close(p,F.nominal(r)*r.debt/100,"Ratio identity");close(p,W.sum(F.creditors(r),x=>x.amount),"Creditors");
  const a=F.assets(s,r.id);worldwide+=p;assets+=W.sum(a,x=>x.amount);paid+=l.interest*4;received+=W.sum(a,x=>x.interest);
  close(l.interest,W.sum(l.interestTo,row=>W.sum(row)),"Interest paid");
  if(!l.initial){const deficit=W.sum(Object.values(l.expenses))+l.interest-l.receipts;close(l.closing-l.opening,deficit+l.cashChange,"Fiscal stock-flow");close(l.closing,l.opening+l.issued-l.repaid,"Issuance/repayment");}
  assert(f.cash>=0);assert(F.householdStats(s,r.id).participation<=65);
 }
 close(worldwide,assets,"World assets");close(paid,received,"World interest");
}
let s=W.create();accounting(s);for(let n=0;n<120;n++){W.step(s);accounting(s);}
let r=s.regions.find(x=>x.id==="EUR"), old=r.finance.cohorts.map(x=>({...x})),prior=F.coupon(r.finance);r.policy.rate=25;W.step(s);r=s.regions.find(x=>x.id==="EUR");close(r.finance.last.interest,prior,"Old coupons unaffected by rate change");assert(r.finance.cohorts.some(x=>x.rate!==old[0].rate));
let migrated=W.clone(s),q=s.q,history=JSON.stringify(s.history);for(let x of migrated.regions)delete x.finance;
F.ensure(migrated);assert.equal(migrated.q,q);assert.equal(JSON.stringify(migrated.history),history);accounting(migrated);W.step(migrated);accounting(migrated);
let rich=W.create(), x=rich.regions.find(x=>x.id==="EUR");x.policy.tax=60;x.policy.spend=10;x.policy.invest=0;x.policy.transition=0;W.step(rich,80);accounting(rich);assert(x.id==="EUR");assert(rich.regions.find(x=>x.id==="EUR").finance.cash>0,"Surplus reserve after debt repayment");
let stress=W.create();let z=stress.regions.find(x=>x.id==="JPN");z.policy.tax=10;z.policy.spend=60;z.policy.rate=25;W.step(stress,120);accounting(stress);assert(stress.regions.find(x=>x.id==="JPN").debt>700,"No artificial 700% debt cap");
console.log("Passed: stock-flow accounting, all holders, worldwide interest transfers, fixed coupons, old-save migration, surplus reserve, no debt clamp.");

const assert=require("node:assert/strict");global.window=global;
require("../data.js");require("../finance.js");require("../government.js");require("../trade.js");require("../model.js");
const W=WSL,T=W.T,F=W.F,close=(a,b)=>assert(Math.abs(a-b)<1e-8*Math.max(1,Math.abs(a),Math.abs(b)),a+" != "+b);
function verify(s){
 const t=W.tradeCalc(s);close(W.sum(s.regions,r=>t.exports[r.id]),W.sum(s.regions,r=>t.imports[r.id]));
 for(const r of s.regions){
  let l=r.finance.last;assert(F.valid(r.finance,s.q));close(F.total(r.finance),W.sum(F.creditors(r),c=>c.amount));
  close(l.closing-l.opening,W.sum(Object.values(l.expenses))+l.interest-l.receipts+l.cashChange-(l.haircut||0));
  close(l.receipts,l.customs+l.otherReceipts);close(t.customs[r.id],W.sum(t.flows.filter(x=>x.to===r.id),x=>x.value*x.duty/100));
 }
}
const s=W.create(),before=W.tradeCalc(s),flow=(t,a,b)=>t.flows.find(x=>x.from===a&&x.to===b).value;
const e=T.evaluate(s,"EUR","USA",before);assert(e.accepted&&e.volume>0);const snapshot=JSON.stringify(s.diplomacy);T.evaluate(s,"EUR","USA");assert.equal(JSON.stringify(s.diplomacy),snapshot,"Counterfactual has no side effects");
assert(T.propose(s,"EUR","USA").accepted);const after=W.tradeCalc(s);assert(flow(after,"USA","EUR")>flow(before,"USA","EUR"));assert(flow(after,"EUR","USA")>flow(before,"EUR","USA"));
T.setExtra(s,"EUR","USA",40);assert(!T.pair(s,"EUR","USA").agreement);assert(T.link(s,"EUR","USA").manual);const shock=W.tradeCalc(s);assert(flow(shock,"USA","EUR")<flow(after,"USA","EUR"));assert.equal(shock.flows.find(x=>x.from==="USA"&&x.to==="EUR").duty,43);
W.step(s,5);assert(T.link(s,"USA","EUR").extra>0,"Exposed partner can retaliate");assert.equal(T.link(s,"EUR","USA").extra,40);verify(s);
const a=W.create(),b=W.clone(a);W.step(a,80);W.step(b,80);assert.deepEqual(a,b);verify(a);assert(Object.values(a.diplomacy.pairs).filter(x=>x.agreement).length>5);
const migration=W.clone(a),q=a.q,h=JSON.stringify(a.history);delete migration.diplomacy;for(const r of migration.regions){delete r.customs;delete r.customsRef;delete r.avgDuty;}T.ensure(migration);W.updateTrade(migration);assert.equal(migration.q,q);assert.equal(JSON.stringify(migration.history),h);W.step(migration);verify(migration);
const crisis=W.create(),target=()=>crisis.regions.find(x=>x.id==="JPN");target().debt=700;delete target().finance;F.ensure(crisis);Object.assign(target().policy,{tax:12,spend:53,rate:20});let loss=0;for(let i=0;i<80;i++){W.step(crisis);verify(crisis);loss+=target().finance.last.haircut;}assert(loss>0&&target().debt<300);
console.log("Passed: bilateral trade diversion, agreements, rejection/counterfactual isolation, retaliation, customs accounting, manual links, autonomous trade, migration, crisis stability, determinism.");

const assert=require("node:assert/strict");global.window=global;
for(const m of ["data","finance","government","trade","structure-data","demography-data","demography","structure","politics","geopolitics","migration","currency","model"])require("../"+m+".js");
const W=WSL,S=W.S,F=W.F,P=W.P,region=(s,id)=>s.regions.find(r=>r.id===id);
const close=(a,b,tol=1e-8)=>assert(Math.abs(a-b)<tol*Math.max(1,Math.abs(a),Math.abs(b)),a+" != "+b);
function testState(s){
 const t=W.tradeCalc(s);close(W.sum(s.regions,r=>r.exports),W.sum(s.regions,r=>r.imports));
 for(const r of s.regions){
  let m=r.structure,l=r.finance.last;
  assert(r.gdp>0&&r.pop>0&&Number.isFinite(r.gdp/r.pop));
  assert(m.age.every(x=>Number.isFinite(x)&&x>=0));close(S.ageTotals(m.age).total,r.pop);
  close(S.unitGDP(r,m),r.gdp);
  assert(m.health>=0&&m.health<=1&&m.innovation<=1&&m.institution<=1&&m.infra<=1&&m.human<=1);
  assert(r.exports<=t.capacity[r.id]+1e-7*Math.max(1,r.exports));assert(F.valid(r.finance,s.q));
  if(!m.initial){close(W.sum(Object.values(m.contrib)),r.growth,1e-7);const spending=W.sum(Object.values(l.expenses))+l.interest;assert(Math.abs(l.closing-l.opening-spending+l.receipts-l.cashChange+(l.haircut||0))<1e-8*Math.max(1,l.closing,l.opening,spending,l.receipts));}
 }
}
const s=W.create(),copy=W.clone(s),pop0=W.aggregate(s).pop,neu0=region(s,"NEU").pop,jpn0=region(s,"JPN").pop;
assert(region(s,"RUS").trade<25);testState(s);
assert.equal(W.Geo.relation(s,"RUS","UKR").phase,"conflict");
for(let i=0;i<800;i++){let p=s.regions.map(r=>r.pop);W.step(s);for(let j=0;j<s.regions.length;j++){let r=s.regions[j],m=r.structure;close(r.pop,p[j]+m.births-m.deaths+m.migration);}if(i%20===0)testState(s);}
testState(s);W.step(copy,800);assert.deepEqual(s,copy);assert(W.aggregate(s).pop<pop0*2.5);assert(region(s,"NEU").pop>neu0*.2);assert(region(s,"JPN").pop<jpn0);assert(region(s,"NEU").gdp/region(s,"NEU").pop<1e6);assert.equal(W.Geo.relation(s,"RUS","UKR").phase,"peace");
const both=W.clone(s);W.step(both,992);testState(both);assert(region(both,"NEU").pop>1);
const base=W.create(),under=W.clone(base);
for(const world of [base,under]){const r=region(world,"USA");r.gov.mode="manual";r.civic.budgetMode="manual";}
const low=region(under,"USA");low.finance.weights={social:0,pension:0,health:0,education:0,research:100,infra:0,defense:0,admin:0};
W.step(base,80);W.step(under,80);let a=region(base,"USA").structure,b=region(under,"USA").structure;
for(const k of ["social","pension","health","human","infra","defense","institution"])assert(b[k]<a[k],k+" must degrade without funding");
assert(b.innovation>a.innovation);assert(S.taxFactor(region(under,"USA"))<S.taxFactor(region(base,"USA")));
const pworld=W.create(),r=region(pworld,"USA");r.civic.support=.1;for(const g of Object.values(r.civic.groups))g.satisfaction=.1;r.civic.review=pworld.q+1;const profile=r.civic.profile;W.step(pworld);assert.notEqual(region(pworld,"USA").civic.profile,profile);
const pair=P.relation(pworld,"USA","CHN");pair.conflict=.5;pair.tension=.9;const start=pair.diplomacy;P.dialogue(pworld,"USA","CHN");assert(pair.diplomacy>start);W.step(pworld);assert(region(pworld,"USA").civic.conflict>0);
const old=W.create();delete old.security;delete old.structureVersion;delete old.carbonStock;for(const x of old.regions){delete x.structure;delete x.civic;}const debts=old.regions.map(x=>F.total(x.finance)),pops=old.regions.map(x=>x.pop),gdps=old.regions.map(x=>x.gdp);S.ensure(old);P.ensure(old);assert.deepEqual(old.regions.map(x=>F.total(x.finance)),debts);assert.deepEqual(old.regions.map(x=>x.pop),pops);assert.deepEqual(old.regions.map(x=>x.gdp),gdps);
console.log("Passed: 200- and 448-year trajectories, deterministic cohorts and growth attribution, exact trade and fiscal balance, zero-budget decay, political transition, conflict exposure and mediation, old-save stock preservation.");

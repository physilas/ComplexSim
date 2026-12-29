const assert=require("node:assert/strict");global.window=global;
for(const m of ["data","finance","government","trade","structure-data","demography-data","demography","structure","politics","geopolitics","migration","currency","model"])require("../"+m+".js");
const W=WSL,P=W.P,F=W.F,get=(s,id)=>s.regions.find(x=>x.id===id);
const sum=x=>x.reduce((a,b)=>a+b,0),close=(a,b)=>assert(Math.abs(a-b)<1e-8*Math.max(1,Math.abs(a),Math.abs(b)),a+" != "+b);
function verify(s){
 for(const r of s.regions){
  let c=r.civic;
  close(sum(Object.values(c.polls)),1);close(sum(Object.values(c.groups).map(g=>g.share)),1);
  assert.equal(sum(Object.values(c.seats)),100);
  if(c.lastVotes)close(sum(Object.values(c.lastVotes)),1);
  assert(c.coalition.includes(c.profile));assert(c.review>s.q||c.review===s.q);
  if(c.system==="central")assert.equal(c.coalition.length,1);
  for(const k of ["accountability","ruleLaw","integrity","legitimacy","support","unrest","stability"])assert(Number.isFinite(c[k])&&c[k]>=0&&c[k]<=1,k);
  for(const g of Object.values(c.groups))assert(g.satisfaction>=0&&g.satisfaction<=1&&P.ISSUES[g.priority]);
  if(r.gov.analysis){assert(r.gov.analysis.alternatives.length>0&&r.gov.analysis.selected<=r.gov.analysis.baseline+1e-8);assert(r.gov.analysis.goals.length===3);}
  assert(F.valid(r.finance,s.q));
 }
}
const initial=W.create();
assert.equal(get(initial,"USA").civic.system,"pluralist");
assert.equal(get(initial,"CHN").civic.system,"central");
assert.equal(get(initial,"AFR").civic.system,"hybrid");
assert(get(initial,"JPN").civic.groups.retired.share>get(initial,"AFR").civic.groups.retired.share);
verify(initial);
const baseline=W.clone(initial),repeat=W.clone(initial);W.step(baseline,400);W.step(repeat,400);assert.deepEqual(baseline,repeat);verify(baseline);
assert(baseline.regions.some(r=>r.civic.turnovers>0),"There must be meaningful autonomous course changes.");
assert(new Set(baseline.regions.map(r=>r.civic.system)).size>1,"No universal political convergence after 100 years.");
// Identical economic starting world with different manual political mandates;
// macro and spending autonomy remain active, not forced to manual.
const social=W.clone(initial),market=W.clone(initial),green=W.clone(initial);
for(const [s,k] of [[social,"social"],[market,"market"],[green,"green"]]){const r=get(s,"USA");P.setCourse(s,r,k);assert.equal(r.gov.mode,"auto");assert.equal(r.civic.budgetMode,"auto");}
W.step(social,100);W.step(market,20);W.step(green,20);
assert(get(green,"USA").policy.transition>get(market,"USA").policy.transition,"Green mandate must accelerate transition spending early");
W.step(market,80);W.step(green,80);
const a=get(social,"USA"),b=get(market,"USA"),gr=get(green,"USA");
assert.equal(a.civic.profile,"social");assert.equal(b.civic.profile,"market");assert.equal(gr.civic.profile,"green");
assert(F.shares(a.finance.weights).social>F.shares(b.finance.weights).social);
assert(F.shares(b.finance.weights).research>F.shares(a.finance.weights).research);
assert(gr.clean>b.clean+2,"Earlier climate investment must leave a durable clean-energy advantage, even if budget rates converge");
assert(a.gov.analysis.goals.includes("Staatsleistungen"));assert(b.gov.analysis.goals.includes("Wachstum"));assert(gr.gov.analysis.goals.includes("Klimaschutz"));
verify(social);verify(market);verify(green);
// Institution reform takes decades and changes political and economic outcomes.
const checks=W.clone(initial),central=W.clone(initial);
P.setReform(checks,get(checks,"AFR"),"checks");P.setReform(central,get(central,"AFR"),"executive");
const before=get(checks,"AFR").civic.accountability;W.step(checks);assert(Math.abs(get(checks,"AFR").civic.accountability-before)<.01);
W.step(checks,199);W.step(central,200);
assert(get(checks,"AFR").civic.accountability>get(central,"AFR").civic.accountability+.30);
assert.notEqual(get(checks,"AFR").civic.system,get(central,"AFR").civic.system);
assert(get(checks,"AFR").civic.ruleLaw>get(central,"AFR").civic.ruleLaw);
assert(get(checks,"AFR").civic.integrity>get(central,"AFR").civic.integrity);
verify(checks);verify(central);
// A central leadership review must not pretend to be a parliamentary election.
const review=W.clone(initial),rc=get(review,"CHN");rc.civic.review=1;W.step(review);assert.equal(get(review,"CHN").civic.lastVotes,null);assert(get(review,"CHN").civic.lastReview===1);
// A dissatisfied incumbent loses its mandate; votes and seat counts stay normalized.
const election=W.clone(initial),us=get(election,"USA");us.civic.support=.10;for(const g of Object.values(us.civic.groups))g.satisfaction=.10;us.civic.review=1;
W.step(election);const after=get(election,"USA");assert.notEqual(after.civic.profile,"market");assert.equal(after.civic.lastReview,1);assert(after.civic.lastVotes);assert(P.mandate(after).majority>=.51);
// Manual fiscal/budget choices survive profile changes and reviews.
const manual=W.clone(initial),mr=get(manual,"USA");W.policy(manual,"USA","tax",17);mr.civic.budgetMode="manual";const weights=JSON.stringify(mr.finance.weights);P.setCourse(manual,mr,"green");W.step(manual,32);
assert.equal(get(manual,"USA").policy.tax,17);assert.equal(JSON.stringify(get(manual,"USA").finance.weights),weights);assert.equal(get(manual,"USA").civic.profile,"green");
// v1.5 state migration, preserving legacy dates, financial/structural stocks and course.
const old=W.clone(initial),oldR=get(old,"JPN");W.step(old,20);const state=get(old,"JPN"),oldProfile=state.civic.profile,oldDate=old.q,oldDebt=state.debt,oldGdp=state.gdp,oldPop=state.pop,oldWeights=JSON.stringify(state.finance.weights);
const domesticKeys=["domesticVersion","accountability","ruleLaw","baseRuleLaw","integrity","baseIntegrity","system","reform","reformDirection","politicalMode","culture","coalition","seats","groups","issues","polls","lastVotes","lastReview","turnovers","termsInOffice","crisisQ","reviewNote","legitimacy"];
for(const r of old.regions)for(const k of domesticKeys)delete r.civic[k];
P.ensure(old);assert.equal(old.q,oldDate);assert.equal(get(old,"JPN").civic.profile,oldProfile);assert.equal(get(old,"JPN").debt,oldDebt);assert.equal(get(old,"JPN").gdp,oldGdp);assert.equal(get(old,"JPN").pop,oldPop);assert.equal(JSON.stringify(get(old,"JPN").finance.weights),oldWeights);verify(old);
console.log("Passed: group and election conservation, nonidentical mandates, coalition, course change, 100y determinism, long-run regime reform, independent controls and v1.5 migration.");

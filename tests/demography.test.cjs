const assert=require("node:assert/strict"),fs=require("node:fs"),z=require("node:zlib");global.window=global;
for(const m of ["data","finance","government","trade","structure-data","demography-data","demography","structure","politics","geopolitics","migration","currency","model"])require("../"+m+".js");
const W=WSL,D=W.Dem,S=W.S,F=W.F,get=(s,id)=>s.regions.find(r=>r.id===id),sum=(a)=>a.reduce((x,y)=>x+y,0),close=(a,b,tol=1e-8)=>assert(Math.abs(a-b)<tol*Math.max(1,Math.abs(a),Math.abs(b)),a+" != "+b);
function verify(s,previous){
 let net=0,worldChange=0,worldNatural=0;
 for(const r of s.regions){
  const x=r.demography,m=r.structure;
  assert.equal(x.female.length,401);assert.equal(x.male.length,401);
  assert(x.female.every(v=>Number.isFinite(v)&&v>=0));assert(x.male.every(v=>Number.isFinite(v)&&v>=0));
  close(sum(x.female)+sum(x.male),r.pop);close(sum(m.age),r.pop);close(S.unitGDP(r,m),r.gdp);
  close(sum(Object.values(x.lastIn)),x.incoming);close(sum(Object.values(x.lastFlows)),x.outgoing);
  close(m.migration,x.incoming-x.outgoing);net+=m.migration;
  for(const a of s.regions)close(x.lastFlows[a.id],a.demography.lastIn[r.id]);
  assert(x.infant>0&&x.infant<1000&&m.life>=45&&m.life<=96&&m.fertility>0);
  assert(F.valid(r.finance,s.q));
  if(previous){const old=previous.find(a=>a.id===r.id);close(r.pop,old.pop+m.births-m.deaths+m.migration);worldChange+=r.pop-old.pop;worldNatural+=m.births-m.deaths;}
 }
 close(net,0);if(previous)close(worldChange,worldNatural); 
}
const s=W.create(),j=get(s,"JPN"),a=get(s,"AFR");
assert(a.structure.fertility>4&&j.structure.fertility<1.5);
assert(D.stats(j).elderly>28&&D.stats(a).elderly<4);
assert(D.sexGroups(j).slice(13).reduce((n,x)=>n+x[0]-x[1],0)>0);
close(sum(D.DATA.JPN.bands.flat()),1,1e-7);
// With immigration blocked everywhere, the newborn cohort shifts precisely one
// quarter at a time instead of leaking gradually into the next age band.
const cohorts=W.create();for(const r of cohorts.regions){r.demography.mode="manual";r.demography.openness=0;}
W.step(cohorts);const prev=get(cohorts,"EUR").demography.female[0];
W.step(cohorts);const er=get(cohorts,"EUR");assert(er.demography.female[1]>0&&er.demography.female[1]<prev);close(er.structure.migration,0);
const before=W.clone(s);W.step(s,1);verify(s,before.regions);
let base=W.clone(s),family=W.clone(s),closed=W.clone(s),healthy=W.clone(s),unhealthy=W.clone(s);
for(const world of [base,family,closed,healthy,unhealthy]){const r=get(world,"JPN");r.gov.mode="manual";r.civic.budgetMode="manual";D.setPolicy(world,r,"mode","manual");}
D.setPolicy(base,get(base,"JPN"),"familyShare",0);D.setPolicy(family,get(family,"JPN"),"familyShare",75);
const high=get(healthy,"JPN"),low=get(unhealthy,"JPN");high.finance.weights.health=100;low.finance.weights.health=0;
D.setPolicy(closed,get(closed,"JPN"),"openness",0);
for(const w of [base,family,closed,healthy,unhealthy])W.step(w,100);
assert(get(family,"JPN").structure.fertility>get(base,"JPN").structure.fertility+.35,"family funding must meaningfully change fertility");
assert(get(family,"JPN").structure.social<get(base,"JPN").structure.social,"family spending trades off against general social support");
assert(get(healthy,"JPN").structure.life>get(unhealthy,"JPN").structure.life+2,"health budget must change life expectancy");
assert(get(healthy,"JPN").demography.infant<get(unhealthy,"JPN").demography.infant);
assert.equal(get(closed,"JPN").demography.incoming,0);
assert(get(family,"JPN").demography.incoming>0);
const rich=W.clone(s),poor=W.clone(s);get(rich,"AFR").gdp*=10;get(poor,"AFR").gdp*=.5;
assert(D.drivers(get(poor,"AFR"),get(poor,"AFR").demography).fertility>D.drivers(get(rich,"AFR"),get(rich,"AFR").demography).fertility);
const old=JSON.parse(z.gunzipSync(fs.readFileSync(__dirname+"/fixtures/v1.8-save.json.gz"))).scenarios[0],original=W.clone(old);assert(D.migrate(old));assert.equal(old.q,original.q);assert.equal(old.demography.startQ,old.q);assert.deepEqual(old.history.slice(0,-1),original.history.slice(0,-1));for(const r of old.regions){const b=get(original,r.id);assert.equal(r.gdp,b.gdp);assert.equal(r.pop,b.pop);assert.deepEqual(r.structure.age,b.structure.age);assert.deepEqual(r.fx,b.fx);assert.deepEqual(r.finance,b.finance);assert.deepEqual(r.policy,b.policy);}
W.step(old);verify(old,original.regions);D.ensure(old);
const duplicate=W.clone(s);let maxPop=0;
for(let i=0;i<1791;i++){const last=s.regions.map(r=>({id:r.id,pop:r.pop}));W.step(s);if(i%10===0||i===1790)verify(s,last);maxPop=Math.max(maxPop,W.aggregate(s).pop);}
assert(maxPop>9500&&maxPop<14000,"plausible illustrative baseline population peak");assert(get(s,"JPN").pop<j.pop);assert(get(s,"AFR").structure.fertility<3);
W.step(duplicate,1791);assert.deepEqual(s,duplicate);D.ensure(s);
console.log("Passed: sex/age cohorts, population balance, paired international migration, family-budget tradeoff, health effects, closed admission, income effect, historical save migration, 448-year deterministic trajectory.");

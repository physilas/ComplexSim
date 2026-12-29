const assert=require("node:assert/strict"),fs=require("fs"),z=require("zlib");global.window=global;
for(const m of ["data","finance","government","trade","structure-data","demography-data","demography","structure","politics","geopolitics","migration","currency","model"])require("../"+m+".js");
const W=WSL,X=W.FX,F=W.F,get=(s,id)=>s.regions.find(r=>r.id===id),sum=(s,f)=>W.sum(s.regions,f),close=(a,b,scale=1)=>assert(Math.abs(a-b)<1e-8*Math.max(1,scale,Math.abs(a),Math.abs(b)),a+" != "+b);
function verify(s){
 const total= sum(s,r=>F.usd(r,F.total(r.finance)));
 const assets=sum(s,r=>W.sum(F.assets(s,r.id),a=>a.amount));
 close(assets,total);
 close(sum(s,r=>W.sum(F.assets(s,r.id),a=>a.interest)),sum(s,r=>F.usd(r,4*r.finance.last.interest,true)));
 for(const key of ["trade","interest","aid","current","bonds","portfolio","net"]){
  const values=s.regions.map(r=>r.fx.flows[key]);close(W.sum(values),0, W.sum(values,Math.abs));
 }
 for(const r of s.regions){
  let x=r.fx,l=r.finance.last;assert(F.valid(r.finance,s.q));assert(x.value>0&&Number.isFinite(x.value)&&x.reserves>=0&&Number.isFinite(x.reserves));assert(x.real>0&&x.effective>0&&x.months>=0);
  close(r.debt,F.total(r.finance)/F.nominal(r)*100);
  if(l.netByHolder){close(W.sum(l.netByHolder),l.issued-l.repaid,Math.max(l.issued,l.repaid, F.total(r.finance)));close(l.receipts,l.customs+l.otherReceipts+l.aidReceived);}
  close(x.flows.current,x.flows.trade+x.flows.interest+x.flows.aid);
  if(r.id==="USA")assert.equal(x.value,1);
 }
 close(X.quote(get(s,"EUR"),get(s,"JPN"))*X.quote(get(s,"JPN"),get(s,"EUR")),1);
 close(X.quote(get(s,"EUR"),get(s,"JPN"))*X.quote(get(s,"JPN"),get(s,"CAN")),X.quote(get(s,"EUR"),get(s,"CAN")));
 close(sum(s,r=>F.usd(r,r.finance.last.aidReceived||0,true)),sum(s,r=>F.usd(r,r.finance.last.expenses.aid||0,true)));
}
const s=W.create(),eur=get(s,"EUR"),us=get(s,"USA");assert.equal(us.fx.value,1);close(X.quote(eur,us),1/.924839558470698);
const p=F.total(eur.finance),ratio=eur.debt;eur.fx.value=.7;close(F.total(eur.finance),p);close(eur.debt,ratio);close(F.usd(eur,p),p*.7);eur.fx.value=1;
verify(s);const deterministic=W.clone(s);
for(let i=0;i<800;i++){const previous=s.regions.map(r=>r.fx.reserves);W.step(s);for(let j=0;j<s.regions.length;j++)close(s.regions[j].fx.reserves,previous[j]+s.regions[j].fx.flows.intervention);if(i%20===0)verify(s);}
verify(s);W.step(deterministic,800);assert.deepEqual(s,deterministic);
console.log("200-year deterministic currency path, reserves and USD accounting passed.");
const peg=W.create(),pr=get(peg,"UKR");X.setRegime(peg,pr,"peg");pr.fx.reserves=0;X.target(peg,pr,20);W.step(peg,4);
assert.equal(get(peg,"UKR").fx.regime,"float");assert(peg.currency.events.some(e=>e.msg.includes("Kursbindung im Modell aufgegeben")));
const supported=W.create(),can=get(supported,"CAN");X.setRegime(supported,can,"peg");can.fx.reserves=1000;const anchor=can.fx.target;W.step(supported,4);assert.equal(get(supported,"CAN").fx.regime,"peg");close(get(supported,"CAN").fx.value,anchor,1);assert(get(supported,"CAN").fx.reserves!==1000);
const lower=W.create(),higher=W.clone(lower);
for(const [w,v] of [[lower,0],[higher,15]]){const r=get(w,"EUR");X.setRegime(w,r,"float");X.setRate(w,r,v);assert.equal(r.gov.mode,"auto");}
W.step(lower,16);W.step(higher,16);assert.equal(get(lower,"EUR").policy.rate,0);assert.equal(get(higher,"EUR").policy.rate,15);assert(get(higher,"EUR").fx.value>get(lower,"EUR").fx.value);
const weak=W.create(),strong=W.clone(weak),w=get(weak,"EUR"),t=get(strong,"EUR");w.fx.value=.70;w.fx.real=.70;t.fx.value=1.30;t.fx.real=1.30;
assert(X.tradePrice(w,get(weak,"USA"))<X.tradePrice(t,get(strong,"USA")));
const wt=W.tradeCalc(weak),st=W.tradeCalc(strong);const bilateral=(t,a,b)=>t.flows.find(f=>f.from===a&&f.to===b).value;assert(bilateral(wt,"EUR","USA")>bilateral(st,"EUR","USA"));
const legacy=JSON.parse(z.gunzipSync(fs.readFileSync(__dirname+"/fixtures/v1.7-save.json.gz"))).scenarios[0],before=W.clone(legacy);assert(X.migrate(legacy));verify(legacy);
assert.equal(legacy.q,before.q);assert.equal(legacy.currency.startQ,before.q);assert.equal(get(legacy,"EUR").policy.tax,29);assert.deepEqual(legacy.history.slice(0,-1),before.history.slice(0,-1));for(const r of legacy.regions){const b=get(before,r.id);assert.equal(r.gdp,b.gdp);assert.equal(r.pop,b.pop);assert.equal(F.total(r.finance),F.total(b.finance));assert.deepEqual(r.finance.holdings,b.finance.holdings);}
W.step(legacy,100);verify(legacy);const intervention=W.create(),ir=get(intervention,"CAN"),beforeRes=ir.fx.reserves;X.setRegime(intervention,ir,"float");X.setIntervention(intervention,ir,2);W.step(intervention);let now=get(intervention,"CAN");assert(now.fx.reserves>beforeRes&&now.fx.liquidityImpulse>0);const midRes=now.fx.reserves;X.setIntervention(intervention,now,-2);W.step(intervention);now=get(intervention,"CAN");assert(now.fx.reserves<midRes&&now.fx.liquidityImpulse<0);
console.log("Peg intervention & failure, monetary/fiscal independence, trade competitiveness, authentic v1.7 migration passed.");

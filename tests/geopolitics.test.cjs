const assert=require("node:assert/strict");global.window=global;
for(const m of ["data","finance","government","trade","structure-data","demography-data","demography","structure","politics","geopolitics","migration","currency","model"])require("../"+m+".js");
const W=WSL,G=W.Geo,F=W.F,get=(s,id)=>s.regions.find(r=>r.id===id),sum=(s,f)=>W.sum(s.regions,f),close=(a,b)=>assert(Math.abs(a-b)<1e-8*Math.max(1,Math.abs(a),Math.abs(b)),a+" != "+b);
const s=W.create(),u=get(s,"UKR"),rus=get(s,"RUS"),neu=get(s,"NEU");
assert.equal(s.regions.length,19);assert.equal(Object.keys(s.geo.links).length,342);assert.equal(G.relation(s,"RUS","UKR").phase,"conflict");assert.equal(G.relation(s,"RUS","NEU").conflict,0);assert(u.civic.conflict>neu.civic.conflict);assert(rus.geo.financialIsolation>u.geo.financialIsolation);assert.equal(G.relation(s,"USA","EUR").pact,"defense");assert(G.link(s,"EUR","RUS").sanction>0);
const free=W.clone(s),restricted=W.clone(s);
G.setMode(free,"EUR","manual");G.setMode(restricted,"EUR","manual");G.setSanction(free,"EUR","RUS",0);G.setSanction(restricted,"EUR","RUS",100);
assert(G.tradeBarrier(restricted,"EUR","RUS")<G.tradeBarrier(free,"EUR","RUS"));assert(G.creditAccess(restricted,"EUR","RUS")<G.creditAccess(free,"EUR","RUS"));assert(G.blockedAgreement(restricted,"EUR","RUS"));
assert.equal(G.propose(s,"RUS","UKR","cooperation").accepted,false);
G.setAid(s,"EUR","UKR",1);
const dup=W.clone(s);let sawGrants=false,sawCeasefire=false;
for(let i=0;i<200;i++){
 W.step(s);for(const r of s.regions){const e=r.finance.last;close(e.aidReceived,e.expenses.reconstruction);close(e.receipts,e.otherReceipts+e.customs+e.aidReceived);assert(F.valid(r.finance,s.q));}
 close(sum(s,r=>F.usd(r,r.finance.last.aidReceived,true)),sum(s,r=>F.usd(r,r.finance.last.expenses.aid,true)));close(s.geo.grantTotal,sum(s,r=>F.usd(r,r.geo.grantIn,true)));
 if(get(s,"UKR").geo.grantIn>0)sawGrants=true;if(G.relation(s,"RUS","UKR").phase==="ceasefire")sawCeasefire=true;
}
assert(sawGrants&&sawCeasefire);assert.equal(G.relation(s,"RUS","UKR").phase,"peace");assert(get(s,"UKR").geo.backlog<.05);assert.equal(G.link(s,"EUR","UKR").aidTarget,1);
W.step(dup,200);assert.deepEqual(s,dup);
const d=W.create();const p=G.relation(d,"EUR","UKR");p.trust=.85;p.tension=.14;assert(G.propose(d,"EUR","UKR","defense").accepted);assert(G.endPact(d,"EUR","UKR"));assert(G.dialogue(d,"RUS","UKR"));assert(!G.dialogue(d,"RUS","UKR"));
console.log("Passed: separate Ukraine, initial exposure, bilateral sanctions/trade/credit, defensive pact consent, matched grants, ceasefire and rebuilding, deterministic future.");

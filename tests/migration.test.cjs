const assert=require("node:assert/strict"),fs=require("fs"),z=require("zlib");global.window=global;
for(const m of ["data","finance","government","trade","structure-data","structure","politics","geopolitics","migration","model"])require("../"+m+".js");
const W=WSL,F=W.F,get=(s,id)=>s.regions.find(r=>r.id===id),sum=(s,f)=>W.sum(s.regions,f),close=(a,b)=>assert(Math.abs(a-b)<1e-8*Math.max(1,Math.abs(a),Math.abs(b)),a+" != "+b);
const obj=process.env.WSL_LEGACY_SAVE?JSON.parse(fs.readFileSync(process.env.WSL_LEGACY_SAVE)):JSON.parse(z.gunzipSync(fs.readFileSync(__dirname+"/fixtures/v1.6-save.json.gz")));
const s=obj.scenarios?.[0]||obj,old=W.clone(s),i=old.regions.findIndex(r=>r.id==="NEU"),keys=["gdp","pop","emissions"];
assert(W.M.expand(s));W.T.ensure(s);F.ensure(s);W.Gov.ensure(s);W.S.ensure(s);W.P.ensure(s);W.Geo.ensure(s);W.M.finish(s);assert.equal(s.q,old.q);assert.equal(s.regions.length,19);assert.equal(s.regionSplitQ,s.q);assert.equal(get(s,"EUR").policy.tax,29);assert.equal(get(s,"EUR").gov.mode,"manual");assert.deepEqual(s.history.slice(0,-1),old.history.slice(0,-1));
for(const k of keys)close(sum(s,r=>r[k]),sum(old,r=>r[k]));close(sum(s,r=>F.total(r.finance)),sum(old,r=>F.total(r.finance)));close(sum(s,r=>r.finance.cash),sum(old,r=>r.finance.cash));
for(const a of old.regions)for(let b=0;b<18;b++)for(let t=0;t<F.TYPES.length;t++){
 const newIssuers=a.id==="NEU"?[get(s,"NEU"),get(s,"UKR")]:[get(s,a.id)];
 const rows=b===i?[i,18]:[b];let value=0;for(const r of newIssuers)for(const j of rows)value+=r.finance.holdings[j][t];
 close(a.finance.holdings[b][t],value);
}
for(const r of s.regions){assert(F.valid(r.finance,s.q));close(W.S.unitGDP(r,r.structure),r.gdp);}
assert(!W.M.expand(s));W.step(s,100);for(const r of s.regions){assert(F.valid(r.finance,s.q));close(W.S.unitGDP(r,r.structure),r.gdp);}
console.log("Passed: authentic v1.6 region schema, all bilateral creditor balances and world stocks conserved, manual policy/history retained, 100 quarters after migration.");

const assert = require("node:assert/strict");
global.window=global;require("../data.js");require("../finance.js");require("../model.js");
const W=global.WSL;
const base=W.create(), initial=W.aggregate(base);
assert.equal(base.regions.length,18);
assert.equal(W.quarter(0),"2023 · Q4");
assert.equal(W.quarter(1),"2024 · Q1");
assert(initial.gdp>90000&&initial.gdp<130000);
const snapshot=JSON.stringify(base);
const a=W.fork(base,"baseline","a"), b=W.fork(base,"energy shock","b");
b.globals.energy=60;
W.step(a,12);W.step(b,12);
assert.equal(JSON.stringify(base),snapshot,"Fork must not alter parent");
assert(b.energyPrice>a.energyPrice,"Energy shortage should raise price");
assert(W.aggregate(b).gdp<W.aggregate(a).gdp,"Energy shortage should reduce GDP");
for(const s of [a,b]) {
 assert(Math.abs(W.sum(s.regions,r=>r.exports-r.imports))<1e-7,"Trade accounting");
 assert(s.q===12);
 assert(s.history.length===13);
 assert(s.regions.every(r=>r.gdp>0&&r.pop>0&&Object.values(r.policy).every(Number.isFinite)));
}
const c=W.fork(base,"technology","c");c.globals.tech=2;W.step(c,12);assert(W.aggregate(c).gdp>W.aggregate(a).gdp);
const d=W.fork(base,"carbon","d");d.globals.carbon=150;W.step(d,40);const e=W.fork(base,"baseline","e");W.step(e,40);assert(W.aggregate(d).emissions<W.aggregate(e).emissions);
const x=W.create(),y=W.create();W.step(x,80);W.step(y,80);assert.deepEqual(x,y,"Deterministic");
for(const s of [x,y,d,e])assert(s.regions.every(r=>["gdp","pop","growth","inflation","emissions","debt","trade"].every(k=>Number.isFinite(r[k]))));
console.log("Passed: region initialization, quarter calendar, isolated forks, trade balance, energy & technology effects, climate policy, deterministic and stable 20-year runs.");
console.log("20-year baseline:",W.aggregate(x));

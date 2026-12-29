/* v1.7 region schema: add Ukraine as the final matrix index, preserving every
   old sovereign balance sheet and world total. Historical regional values are
   not retrospectively fabricated. */
(function(G){
"use strict";
const D=G.REGIONS,oldIds=D.filter(d=>d.id!=="UKR").map(d=>d.id),uk=D.find(d=>d.id==="UKR"),neu=D.find(d=>d.id==="NEU"),neuIndex=oldIds.indexOf("NEU");
const gShare=uk.gdp/(uk.gdp+neu.gdp),pShare=uk.pop/(uk.pop+neu.pop);
const clone=o=>JSON.parse(JSON.stringify(o));
const scaleNumbers=(obj,keys,factor)=>{for(const k of keys)if(typeof obj[k]==="number")obj[k]*=factor;};
function splitMatrix(m,issuerShare=1){
 if(!Array.isArray(m)||m.length!==oldIds.length||m.some(row=>!Array.isArray(row)))throw Error("Ungültige Gläubigermatrix im Altstand");
 const rows=m.map((row,i)=>row.map(x=>x*issuerShare*(i===neuIndex?1-gShare:1)));
 rows.push(m[neuIndex].map(x=>x*issuerShare*gShare));
 return rows;
}
function migrateFinance(f,g=1){
 if(!f)return;
 f.holdings=splitMatrix(f.holdings,g);
 f.cohorts=f.cohorts.map(c=>({...c,p:c.p*g}));
 f.cash*=g;
 if(f.last){
  const l=f.last;
  if(l.netByHolder){const row=l.netByHolder; l.netByHolder=row.map((x,i)=>x*g*(i===neuIndex?1-gShare:1));l.netByHolder.push(row[neuIndex]*g*gShare);}
  scaleNumbers(l,["gdp","receipts","customs","otherReceipts","interest","principal","issued","repaid","opening","closing","cashChange","haircut","rescue","emergency","aidReceived"],g);
  for(const k of Object.keys(l.expenses||{}))l.expenses[k]*=g;
  for(const k of ["interestTo","lossTo","supportFrom"])if(l[k]!==undefined)l[k]=splitMatrix(l[k],g);
 }
}
function splitRegion(r,id,g,p){
 const out=clone(r),d=id==="UKR"?uk:neu;
 out.id=id;scaleNumbers(out,["gdp","emissions","imports","exports","customs"],g);out.pop*=p;
 if(out.sector)for(const k of Object.keys(out.sector))out.sector[k]*=g;
 out.gdpIndex=out.gdp/d.gdp*100;
 // Real production uses K^0.33 * (H*L)^0.67. Rescale A and its baseline
 // with the distinct population/GDP split to preserve exact GDP and indices.
 if(out.structure){
  const m=out.structure;m.age=m.age.map(x=>x*p);
  scaleNumbers(m,["K","baseK","potential"],g);
  scaleNumbers(m,["workers","baseLabor","births","deaths","migration"],p);
  const a=Math.pow(g/p,.67);m.tech*=a;m.baseA*=a;
 }
 migrateFinance(out.finance,g);
 if(id==="UKR"){
  // Do not assume the player wanted to control the newly separate region.
  if(out.gov){out.gov.mode="auto";out.gov.lastDecision=-4;out.gov.decision="Neue Modellregion · übernommener fiskalischer Ausgangszustand";delete out.gov.analysis;delete out.gov.projection;}
  delete out.civic;
 }
 return out;
}
function expand(s){
 if(s.regions?.length===D.length){
  if(new Set(s.regions.map(r=>r.id)).size!==D.length||D.some(d=>!s.regions.some(r=>r.id===d.id)))throw Error("Ungültige Regionen");
  s.regions=D.map(d=>s.regions.find(r=>r.id===d.id));
  return false;
 }
 if(!Array.isArray(s.regions)||s.regions.length!==oldIds.length||!oldIds.every((id,i)=>s.regions[i]?.id===id))throw Error("Unbekanntes Regionsformat");
 const original=s.regions[neuIndex];
 if(!Number.isFinite(original.gdp)||original.gdp<=0||!Number.isFinite(original.pop)||original.pop<=0||!s.reference?.NEU)throw Error("Ungültiger Europa-Altstand");
 const result=s.regions.map((r,i)=>{
  if(i===neuIndex)return splitRegion(r,"NEU",1-gShare,1-pShare);
  const x=clone(r);migrateFinance(x.finance);return x;
 });
 result.push(splitRegion(original,"UKR",gShare,pShare));
 s.regions=result;s.reference.UKR=clone(s.reference.NEU);
 s.regionVersion=2;s.regionSplitQ=s.q;
 return true;
}
function finish(s){
 const W=G.WSL;
 // The trade network has a new node; rebasing at the migration year avoids
 // treating the statistical split itself as an economic shock.
 W.updateTrade(s);
 for(const r of s.regions){r.customsRef=r.customs/r.gdp*100;s.reference[r.id].trade=r.trade;s.reference[r.id].importShare=r.imports/r.gdp;}
 const u=s.regions.find(x=>x.id==="UKR");
 if(u.civic){u.civic.budgetMode="auto";u.civic.politicalMode="auto";}
 const row=W.rowSnapshot(s);
 if(s.history.length&&s.history[s.history.length-1].q===s.q)s.history[s.history.length-1]=row;else s.history.push(row);
 W.log(s,"Regionsreform · Ukraine aus Übrigem Europa ausgegliedert. Bestände und Weltwerte wurden erhalten; neue Regionalhistorie ab diesem Quartal.");
}
G.WSLMigration={expand,finish,gShare,pShare,oldIds};
})(window);

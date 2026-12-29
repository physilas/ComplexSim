"use strict";
const APP_VERSION="1.9.0";
const W=window.WSL,D=W.D,$=id=>document.getElementById(id);
const COLORS=["#178779","#417fb2","#c27b3f","#8256a5","#be5668","#747e43","#438eaa","#986b51"];
const NAV=[["overview","Übersicht","<path d='M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'/>"],["economy","Regionen","<circle cx='12' cy='12' r='9'/><path d='M3 12h18M12 3c5 4 5 14 0 18M12 3c-5 4-5 14 0 18'/>"],["finance","Finanzen","<path d='M3 9h18M4 20h16M6 9v8m6-8v8m6-8v8M2 7l10-4 10 4'/>"],["lab","Labor","<path d='M9 3h6M10 3v7L4 20a1 1 0 001 1h14a1 1 0 001-1l-6-10V3M7 15h10'/>"],["compare","Vergleich","<path d='M4 20V4m0 16h16M8 16l4-6 4 3 4-7M8 10l4 4 4-8 4 4'/>"],["model","Modell","<path d='M4 5a3 3 0 013-2h5v17H7a3 3 0 00-3 1zM20 5a3 3 0 00-3-2h-5v17h5a3 3 0 013 1z'/>"]];
const escapeHTML=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const f=(n,d=1)=>Number(n).toLocaleString("de-DE",{minimumFractionDigits:d,maximumFractionDigits:d});
const money=n=>{if(!Number.isFinite(n))return "—";const a=Math.abs(n);return a>=1e9?f(n/1e9,2)+" Trill. $":a>=1e6?f(n/1e6,2)+" Billiarden $":a>=1000?f(n/1000,2)+" Bio. $":f(n,0)+" Mrd. $"};
const pct=n=>f(n,1)+" %", signed=(n,d=1)=> (n>0?"+":"")+f(n,d);
const cls=(v,reverse=false)=>Math.abs(v)<.00001?"muted":(reverse?-v:v)>0?"positive":"negative";
const colorFor=id=>COLORS[Math.max(0,db.scenarios.findIndex(s=>s.id===id))%COLORS.length];
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
let db={version:1,scenarios:[W.create()],active:"base",settings:{offlineHours:24},savedAt:Date.now(),carry:0};
let page="overview",selected="EUR",mapMetric="gdpPC",chartScope="world",chartMetrics={world:"gdp",region:"gdp"},comparisonMetric="gdp",compareA="base",compareB=null,sort={key:"gdp",dir:-1},search="",playing=false,timer=null,speed=1,zoom=1,center=[0,12],mapPaths=[],saveTimer=null,storage=null,saveQueue=Promise.resolve(),toastTimer=null,hiddenAt=null,drawPending=false;
let backupRaw=null,backup17Raw=null,backup19Raw=null,saveBlocked=false;
let mapTipState=null,mapTipTimer=null;
const A=()=>db.scenarios.find(s=>s.id===db.active)||db.scenarios[0];
const R=()=>A().regions.find(r=>r.id===selected)||A().regions[0];
const getS=id=>db.scenarios.find(x=>x.id===id);
const METRICS={
 nominalUSD:{name:"Nominales BIP (aktuelle USD)",unit:"Bio. USD",val:x=>x.nominalUSD/1000,fmt:x=>money(x.nominalUSD)},
 reservesUSD:{name:"Devisenreserven weltweit",unit:"Bio. USD",val:x=>x.reservesUSD/1000,fmt:x=>money(x.reservesUSD)},
 gdp:{name:"Reales BIP",unit:"Bio. $",val:x=>x.gdp/1000,fmt:x=>money(x.gdp)},
 growth:{name:"BIP-Wachstum",unit:"%",val:x=>x.growth,fmt:x=>pct(x.growth)},
 inflation:{name:"Inflation",unit:"%",val:x=>x.inflation,fmt:x=>pct(x.inflation)},
 unemployment:{name:"Arbeitslosigkeit",unit:"%",val:x=>x.unemployment,fmt:x=>pct(x.unemployment)},
 debt:{name:"Staatsschulden / BIP",unit:"%",val:x=>x.debt,fmt:x=>pct(x.debt)},
 trade:{name:"Globale Exporte",unit:"Bio. $",val:x=>x.trade/1000,fmt:x=>money(x.trade)},
 emissions:{name:"CO₂-Emissionen",unit:"Gt/Jahr",val:x=>x.emissions,fmt:x=>f(x.emissions,1)+" Gt"},
 clean:{name:"Saubere Energie",unit:"%",val:x=>x.clean,fmt:x=>pct(x.clean)},
 energyPrice:{name:"Energiepreisindex",unit:"Index",val:x=>x.energyPrice,fmt:x=>f(x.energyPrice,1)},
 foodPrice:{name:"Nahrungsmittelpreisindex",unit:"Index",val:x=>x.foodPrice,fmt:x=>f(x.foodPrice,1)},
 temp:{name:"Erwärmung (Modell)",unit:"°C",val:x=>x.temp,fmt:x=>"+"+f(x.temp,3)+" °C"},
 gdpPC:{name:"BIP pro Kopf",unit:"$",val:x=>x.gdpPC??x.gdp/x.pop*1000,fmt:x=>f(x.gdpPC??x.gdp/x.pop*1000,0)+" $"},
 pop:{name:"Bevölkerung",unit:"Mio.",val:x=>x.pop,fmt:x=>f(x.pop,1)+" Mio."},
 popGrowth:{name:"Bevölkerungswachstum",unit:"%",val:x=>x.popGrowth,fmt:x=>pct(x.popGrowth)},
 fertility:{name:"Fertilität (gewichtet)",unit:"Kinder/Frau",val:x=>x.fertility,fmt:x=>f(x.fertility,2)},
 elderly:{name:"Bevölkerung ab 65",unit:"%",val:x=>x.elderly,fmt:x=>pct(x.elderly)},
 birthRate:{name:"Geburten je 1.000 Einwohner",unit:"‰/Jahr",val:x=>x.birthRate,fmt:x=>f(x.birthRate,1)+" ‰"},
 deathRate:{name:"Sterbefälle je 1.000 Einwohner",unit:"‰/Jahr",val:x=>x.deathRate,fmt:x=>f(x.deathRate,1)+" ‰"}
};
const REGION_METRICS={
 nominalUSD:{name:"Nominales BIP (aktuelle USD)",unit:"Bio. USD",val:x=>(x.fx?W.FX.usdGDP(x):x.nominalUSD)/1000,fmt:x=>money(x.fx?W.FX.usdGDP(x):x.nominalUSD)},
 fxIndex:{name:"Währungswert ggü. USD",unit:"Index",val:x=>x.fx?100*x.fx.value:x.fxIndex,fmt:x=>f(x.fx?100*x.fx.value:x.fxIndex,1)},
 fxReal:{name:"Realer effektiver Wechselkurs",unit:"Index",val:x=>x.fx?100*x.fx.effective:x.fxReal,fmt:x=>f(x.fx?100*x.fx.effective:x.fxReal,1)},
 fxReserves:{name:"Devisenreserven",unit:"Bio. USD",val:x=>(x.fx?x.fx.reserves:x.fxReserves)/1000,fmt:x=>money(x.fx?x.fx.reserves:x.fxReserves)},
 fxMonths:{name:"Importdeckung der Reserven",unit:"Monate",val:x=>x.fx?x.fx.months:x.fxMonths,fmt:x=>f(x.fx?x.fx.months:x.fxMonths,1)+" Mon."},
 fxCurrent:{name:"Modell-Leistungsbilanz / BIP",unit:"%",val:x=>x.fx?400*x.fx.flows.current/(x.finance.last.gdp*W.FX.flowRate(x)):x.fxCurrent,fmt:x=>pct(x.fx?400*x.fx.flows.current/(x.finance.last.gdp*W.FX.flowRate(x)):x.fxCurrent)},
 fxChange:{name:"Währungsveränderung (bis 1 J.)",unit:"%",val:x=>x.fx?W.FX.change(x):x.fxChange,fmt:x=>signed(x.fx?W.FX.change(x):x.fxChange)+" %"},
 geoConflict:{name:"Konfliktbelastung",unit:"%",val:x=>x.civic?x.civic.conflict*100:x.geoConflict,fmt:x=>pct(x.civic?x.civic.conflict*100:x.geoConflict)},geoIsolation:{name:"Finanzielle Isolation",unit:"%",val:x=>x.geo?x.geo.financialIsolation*100:x.geoIsolation,fmt:x=>pct(x.geo?x.geo.financialIsolation*100:x.geoIsolation)},geoBacklog:{name:"Wiederaufbaubedarf",unit:"%",val:x=>x.geo?x.geo.backlog*100:x.geoBacklog,fmt:x=>pct(x.geo?x.geo.backlog*100:x.geoBacklog)},
 gdp:METRICS.gdp,gdpPC:METRICS.gdpPC,
 pop:{name:"Bevölkerung",unit:"Mio.",val:x=>x.pop,fmt:x=>f(x.pop,1)+" Mio."},
 growth:METRICS.growth,inflation:METRICS.inflation,unemployment:METRICS.unemployment,debt:METRICS.debt,
 balance:{name:"Haushaltssaldo / BIP",unit:"%",val:x=>x.balance,fmt:x=>pct(x.balance)},
 trade:{name:"Handelsbilanz / BIP",unit:"%",val:x=>x.trade,fmt:x=>pct(x.trade)},
 interestGDP:{name:"Zinsausgaben / BIP",unit:"%",val:x=>x.finance?W.F.stats(x).interestGDP:x.interestGDP,fmt:x=>pct(x.finance?W.F.stats(x).interestGDP:x.interestGDP)},
 coupon:{name:"Durchschnittlicher Anleihekupon",unit:"%",val:x=>x.finance?W.F.stats(x).coupon:x.coupon,fmt:x=>pct(x.finance?W.F.stats(x).coupon:x.coupon)},
 emissions:METRICS.emissions,clean:METRICS.clean,
 workers:{name:"Erwerbstätige (Modell)",unit:"Mio.",val:x=>x.structure?.workers??x.workers,fmt:x=>f(x.structure?.workers??x.workers,1)+" Mio."},
 fertility:{name:"Fertilität",unit:"Kinder/Frau",val:x=>x.structure?.fertility??x.fertility,fmt:x=>f(x.structure?.fertility??x.fertility,2)},
 life:{name:"Lebenserwartung",unit:"Jahre",val:x=>x.structure?.life??x.life,fmt:x=>f(x.structure?.life??x.life,1)+" J."},
 ...Object.fromEntries(["popGrowth","elderly","birthRate","deathRate","netRate","infant","oldRatio"].map(k=>{const m=METRICS[k]||({netRate:{name:"Nettozuwanderung je 1.000",unit:"‰/Jahr",fmt:v=>signed(v)+" ‰"},infant:{name:"Säuglingssterblichkeit",unit:"je 1.000",fmt:v=>f(v,1)+" ‰"},oldRatio:{name:"65+ je 100 im Erwerbsalter",unit:"je 100",fmt:v=>f(v,1)}}[k]);const val=x=>x.demography?W.Dem.stats(x)[k]:x[k];return [k,{...m,val,fmt:x=>METRICS[k]?METRICS[k].fmt({[k]:val(x)}):m.fmt(val(x))}]})),
 wellbeing:{name:"Lebensqualität (Modell)",unit:"%",val:x=>x.structure?x.structure.wellbeing*100:x.wellbeing,fmt:x=>pct(x.structure?x.structure.wellbeing*100:x.wellbeing)},
 innovation:{name:"Innovationskraft (Modell)",unit:"%",val:x=>x.structure?x.structure.innovation*100:x.innovation,fmt:x=>pct(x.structure?x.structure.innovation*100:x.innovation)},
 politicalSupport:{name:"Zufriedenheit (Modell)",unit:"%",val:x=>x.civic?x.civic.support*100:x.politicalSupport,fmt:x=>pct(x.civic?x.civic.support*100:x.politicalSupport)},
 politicalUnrest:{name:"Gesellschaftliche Spannungen",unit:"%",val:x=>x.civic?x.civic.unrest*100:x.politicalUnrest,fmt:x=>pct(x.civic?x.civic.unrest*100:x.politicalUnrest)},
 politicalStability:{name:"Politische Stabilität",unit:"%",val:x=>x.civic?x.civic.stability*100:x.politicalStability,fmt:x=>pct(x.civic?x.civic.stability*100:x.politicalStability)},
 accountability:{name:"Politische Kontrolle & Wettbewerb",unit:"%",val:x=>x.civic?x.civic.accountability*100:x.accountability,fmt:x=>pct(x.civic?x.civic.accountability*100:x.accountability)},
 ruleLaw:{name:"Rechtsstaatlichkeit (Modell)",unit:"%",val:x=>x.civic?x.civic.ruleLaw*100:x.ruleLaw,fmt:x=>pct(x.civic?x.civic.ruleLaw*100:x.ruleLaw)},
 integrity:{name:"Institutionelle Integrität",unit:"%",val:x=>x.civic?x.civic.integrity*100:x.integrity,fmt:x=>pct(x.civic?x.civic.integrity*100:x.integrity)}
};
const chartMetricSet=()=>chartScope==="region"?REGION_METRICS:METRICS;
const MAPS={fertility:{name:"Fertilität (Kinder/Frau)",val:r=>r.structure.fertility,fmt:v=>f(v,2)},life:{name:"Lebenserwartung",val:r=>r.structure.life,fmt:v=>f(v,1)+" J."},elderly:{name:"Anteil Bevölkerung 65+",val:r=>W.Dem.stats(r).elderly,fmt:pct},popGrowth:{name:"Bevölkerungswachstum",val:r=>W.Dem.stats(r).popGrowth,fmt:pct,div:true},netRate:{name:"Nettozuwanderung je 1.000",val:r=>W.Dem.stats(r).netRate,fmt:v=>signed(v)+" ‰",div:true},infant:{name:"Säuglingssterblichkeit",val:r=>r.demography.infant,fmt:v=>f(v,1)+" ‰"},fxIndex:{name:"Währungswert ggü. USD",val:r=>r.fx.value*100,fmt:v=>f(v,1),log:true},fxReal:{name:"Realer effektiver Wechselkurs",val:r=>r.fx.effective*100,fmt:v=>f(v,1)},fxMonths:{name:"Devisenreserven (Importmonate)",val:r=>r.fx.months,fmt:v=>f(v,1)+" Mon."},nominalUSD:{name:"Nominales BIP (aktuelle USD)",val:r=>W.FX.usdGDP(r),fmt:money,log:true},geoConflict:{name:"Konfliktbelastung",val:r=>r.civic.conflict*100,fmt:pct},geoIsolation:{name:"Finanzielle Isolation",val:r=>r.geo.financialIsolation*100,fmt:pct},geoBacklog:{name:"Wiederaufbaubedarf (Index)",val:r=>r.geo.backlog*100,fmt:pct},politicalSupport:{name:"Politische Zufriedenheit",val:r=>r.civic.support*100,fmt:pct},politicalUnrest:{name:"Gesellschaftliche Spannungen",val:r=>r.civic.unrest*100,fmt:pct},ruleLaw:{name:"Rechtsstaatlichkeit",val:r=>r.civic.ruleLaw*100,fmt:pct},accountability:{name:"Politischer Wettbewerb",val:r=>r.civic.accountability*100,fmt:pct},stress:{name:"Finanzierungsstress",val:r=>r.gov.stress*100,fmt:pct},gdpPC:{name:"BIP pro Kopf",val:r=>r.gdp/r.pop*1000,fmt:v=>f(v,0)+" $",log:true},gdp:{name:"BIP",val:r=>r.gdp,fmt:money,log:true},growth:{name:"BIP-Wachstum",val:r=>r.growth,fmt:pct,div:true},inflation:{name:"Inflation",val:r=>r.inflation,fmt:pct},debt:{name:"Staatsschulden / BIP",val:r=>r.debt,fmt:pct},unemployment:{name:"Arbeitslosigkeit",val:r=>r.unemployment,fmt:pct},clean:{name:"Saubere Energie",val:r=>r.clean,fmt:pct},emissions:{name:"CO₂ pro Kopf",val:r=>r.emissions/r.pop*1000,fmt:v=>f(v,1)+" t"},trade:{name:"Handelsbilanz / BIP",val:r=>r.trade,fmt:pct,div:true},flows:{name:"Handelsverbindungen",val:r=>r.gdp/r.pop*1000,fmt:v=>f(v,0)+" $",log:true}};
function notify(msg){$("toast").textContent=msg;$("toast").classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>$("toast").classList.remove("show"),3100)}
function openStore(){return new Promise((resolve,reject)=>{if(!window.indexedDB)return reject(Error("IndexedDB unavailable"));let q=indexedDB.open("world-systems-lab",1);q.onupgradeneeded=()=>q.result.createObjectStore("save");q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);})}
function readStore(key="world"){return new Promise((resolve,reject)=>{let r=storage.transaction("save","readonly").objectStore("save").get(key);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
async function saveBackup(raw,key="pre-1.8"){
 if(storage)await new Promise((res,rej)=>{const tx=storage.transaction("save","readwrite");tx.objectStore("save").put(raw,key);tx.oncomplete=res;tx.onerror=()=>rej(tx.error);tx.onabort=()=>rej(tx.error)});
 else localStorage.setItem("wsl-v1-"+key,raw);
 if(key==="pre-1.9")backup19Raw=raw;else backupRaw=raw;
}
function persist(){
 clearTimeout(saveTimer);if(saveBlocked){$("save-status").textContent="Altstand geschützt";return Promise.resolve(false)}db.savedAt=Date.now();const value=JSON.stringify(db);
 const write=async()=>{try{
  if(storage)await new Promise((res,rej)=>{const tx=storage.transaction("save","readwrite");tx.objectStore("save").put(value,"world");tx.oncomplete=res;tx.onerror=()=>rej(tx.error);tx.onabort=()=>rej(tx.error)});
  else localStorage.setItem("wsl-v1",value);
  $("save-status").innerHTML="<i></i> Lokal gespeichert";return true;
 }catch(e){$("save-status").textContent="Speichern fehlgeschlagen";notify("Speichern fehlgeschlagen – bitte exportieren.");return false;}};
 saveQueue=saveQueue.then(write,write);return saveQueue;
}
function saveSoon(){if(saveBlocked)return;clearTimeout(saveTimer);saveTimer=setTimeout(persist,180);$("save-status").textContent="Speichert …"}
function valid(data){
 if(!data||data.version!==1||!Array.isArray(data.scenarios)||!data.scenarios.length||data.scenarios.length>8||!data.settings||!Number.isFinite(data.savedAt))throw Error("Ungültiges Spielstandformat");
 const ids=new Set();
 for(const s of data.scenarios){
  if(typeof s.id!=="string"||ids.has(s.id)||typeof s.name!=="string"||!Number.isInteger(s.q)||s.q<0||!s.globals||!s.reference||!Array.isArray(s.history)||!s.history.length||!Array.isArray(s.events)||!Array.isArray(s.regions))throw Error("Ungültige Zeitlinie");
  ids.add(s.id);const expanded=W.M.expand(s);
  for(const d of D){const r=s.regions.find(x=>x.id===d.id);if(!r||!r.policy||!s.reference[d.id]||["gdp","pop","growth","inflation","debt","clean","productivity","competitiveness","priceLevel","emissions","unemployment","effRate","capital","balance"].some(k=>!Number.isFinite(r[k]))||r.gdp<=0||r.pop<=0||W.POLICY_FIELDS.some(k=>!Number.isFinite(r.policy[k.key])))throw Error("Ungültige Region");}
  const migratingTrade=!s.diplomacy;W.T.ensure(s);if(migratingTrade)W.updateTrade(s);W.F.ensure(s);W.Gov.ensure(s);const migratingStructure=s.regions.some(r=>!r.structure);W.S.ensure(s);W.P.ensure(s);W.Geo.ensure(s);if(expanded)W.M.finish(s);else if(migratingStructure){W.updateTrade(s);for(const r of s.regions){s.reference[r.id].trade=r.trade;s.reference[r.id].importShare=r.imports/r.gdp;}}
  W.FX.migrate(s);W.Dem.migrate(s);
  if(["energyPrice","foodPrice","temp","cumulative"].some(k=>!Number.isFinite(s[k]))||W.GLOBAL_FIELDS.some(k=>!Number.isFinite(s.globals[k.key]))||!Number.isFinite(s.reference.fossil)||!Number.isFinite(s.reference.food))throw Error("Ungültiger Weltzustand");
 }
 if(!ids.has(data.active))data.active=data.scenarios[0].id;
 if(![0,1,6,24,168].includes(data.settings.offlineHours))data.settings.offlineHours=24;return data;
}
function catchup(from){const hours=db.settings.offlineHours;if(!hours||!from)return 0;let delta=Math.max(0,Date.now()-from)+Math.max(0,db.carry||0),n=Math.min(40,Math.floor(delta/(hours*3600000)));db.carry=delta%(hours*3600000);if(n){W.step(A(),n);W.log(A(),"Offline-Fortschritt: "+n+" Quartale.");}return n;}
async function boot(){
 let raw=null;
 try{storage=await openStore()}catch(e){storage=null}
 try{
  raw=storage?await readStore():localStorage.getItem("wsl-v1");
  if(storage&&!raw)raw=localStorage.getItem("wsl-v1");
  backup17Raw=storage?await readStore("pre-1.7"):localStorage.getItem("wsl-v1-pre-1.7");
  backupRaw=storage?await readStore("pre-1.8"):localStorage.getItem("wsl-v1-pre-1.8");
  backup19Raw=storage?await readStore("pre-1.9"):localStorage.getItem("wsl-v1-pre-1.9");
  if(raw){const parsed=JSON.parse(raw),legacy=parsed.scenarios?.some(s=>!s.currency||s.regions?.length===18),legacy19=parsed.scenarios?.some(s=>!s.demography);const migrated=valid(parsed);if(legacy&&!backupRaw)await saveBackup(raw);if(legacy19)await saveBackup(raw,"pre-1.9");db=migrated;}
 }catch(e){if(raw)backup19Raw=raw;saveBlocked=true;console.error("Spielstand konnte nicht geladen werden",e);}
 compareA=db.scenarios[0].id;compareB=db.scenarios[1]?.id||null;
 let n=saveBlocked?0:catchup(db.savedAt);bindStatic();render();persist();if(n)notify(n+" Quartale seit deinem letzten Besuch simuliert.");
 if(saveBlocked)dialog('<h2>Altstand geschützt</h2><p>Der bisherige Spielstand konnte nicht sicher geladen werden. Die Vorschau überschreibt ihn nicht. Bitte exportiere den Altstand in den Einstellungen oder importiere einen gültigen Spielstand.</p><div class="dialog-actions"><button class="btn" data-close>Schließen</button><button class="btn primary" id="settings-btn">Einstellungen</button></div>');
 initUpdates();
}
function icon(p){return "<svg viewBox='0 0 24 24' aria-hidden='true'>"+p+"</svg>"}
function renderNav(){for(const id of ["desktop-nav","mobile-nav"])$(id).innerHTML=NAV.map(([key,label,svg])=>'<button class="nav-btn '+((page===key||["trade","structure","politics","geo","currency"].includes(page)&&key==="economy")?"active":"")+'" data-page="'+key+'">'+icon(svg)+'<span>'+label+'</span></button>').join("");
 $("scenario-list").innerHTML=db.scenarios.map((s,i)=>'<button class="scenario-row '+(s.id===A().id?"active":"")+'" data-world="'+escapeHTML(s.id)+'"><span class="swatch" style="background:'+COLORS[i%COLORS.length]+'"></span><span><b>'+escapeHTML(s.name)+'</b><small>'+W.quarter(s.q)+'</small></span></button>').join("");
 $("mobile-scenarios").innerHTML=db.scenarios.map(s=>'<option value="'+escapeHTML(s.id)+'" '+(s.id===A().id?"selected":"")+'>'+escapeHTML(s.name)+'</option>').join("");
 updateTime();
}
function pageHead(title,sub,buttons=""){return '<div class="page-head"><div><h1>'+title+'</h1><p>'+sub+'</p></div><div class="page-actions">'+buttons+'</div></div>'}
function panelHead(title,sub="",extra=""){return '<div class="panel-heading"><div><h2>'+title+'</h2>'+(sub?'<p>'+sub+'</p>':"")+'</div>'+extra+'</div>'}
function opt(obj,select){return Object.entries(obj).map(([k,v])=>'<option value="'+k+'" '+(select===k?"selected":"")+'>'+escapeHTML(v.name)+'</option>').join("")}
function changeText(el,value){if(el&&el.textContent!==String(value))el.textContent=value}
const KPI_LABELS={gdp:"Welt-BIP (real)",growth:"Welt-BIP-Wachstum",inflation:"Globale Inflation",energyPrice:"Globaler Energiepreisindex"};
const KPI_KEYS=Object.keys(KPI_LABELS);
function kpiData(key,s,base){
 let m=METRICS[key],v=m.val(s),v0=m.val(base),delta=v-v0,reverse=key==="inflation"||key==="energyPrice";
 let unit=m.unit==="%"?"Pp.":m.unit;
 let meta=s.q===base.q?"Startwert":signed(delta,key==="gdp"?2:key==="temp"?3:1)+" "+unit+" seit Start";
 let vals=A().history.slice(-15).map(m.val),lo=Math.min(...vals),hi=Math.max(...vals);let points=vals.map((x,i)=>[i*48/Math.max(1,vals.length-1),20-(x-lo)/Math.max(.0001,hi-lo)*18].join(",")).join(" ");
 return {value:key==="gdp"?f(s.gdp/1000,2)+" Bio. $":m.fmt(s),meta,cls:cls(delta,reverse),points,hasSpark:vals.length>1};
}
function kpis(s){let a=W.aggregate(s),b=s.history[0];return '<div class="kpi-grid">'+KPI_KEYS.map(key=>{let k=kpiData(key,a,b);return '<div class="kpi" data-kpi="'+key+'"><div class="k-label">'+KPI_LABELS[key]+'</div><div class="k-value">'+k.value+'</div><div class="k-meta '+k.cls+'">'+k.meta+'</div><svg class="k-spark" viewBox="0 0 48 22" style="visibility:'+(k.hasSpark?"visible":"hidden")+'"><polyline points="'+k.points+'" fill="none" stroke="#279488" stroke-width="1.8"/></svg></div>'}).join("")+'</div>'}
function updateKpis(s){
 let a=W.aggregate(s),b=s.history[0];
 for(const key of KPI_KEYS){let el=document.querySelector('[data-kpi="'+key+'"]');if(!el)continue;let k=kpiData(key,a,b),meta=el.querySelector(".k-meta"),spark=el.querySelector(".k-spark");
 changeText(el.querySelector(".k-value"),k.value);changeText(meta,k.meta);meta.className="k-meta "+k.cls;spark.style.visibility=k.hasSpark?"visible":"hidden";spark.querySelector("polyline").setAttribute("points",k.points);}
}
function eventContent(s){return s.events.length?s.events.slice(0,12).map(e=>'<div class="event"><span>'+W.quarter(e.q)+'</span><div>'+escapeHTML(e.msg)+'</div></div>').join(""):'<div class="muted" style="font-size:12px;padding:8px 0">Noch keine Eingriffe. Verändere einen Parameter im Labor.</div>'}
function events(s){return '<section class="panel">'+panelHead("Verlauf","Letzte Eingriffe und Ereignisse")+'<div class="event-list" id="events-live">'+eventContent(s)+'</div></section>'}
function updateEvents(s){let el=$("events-live");if(!el)return;let html=eventContent(s);if(el._eventContent!==html){el._eventContent=html;if(el.innerHTML!==html){let pos=el.scrollTop;el.innerHTML=html;el.scrollTop=pos;}}}
function regionValues(r){return [["Reales BIP",money(r.gdp)],["Bevölkerung",f(r.pop,1)+" Mio."],["BIP pro Kopf",f(r.gdp/r.pop*1000,0)+" $"],["Wachstum",pct(r.growth)],["Inflation",pct(r.inflation)],["Arbeitslosigkeit",pct(r.unemployment)],["Staatsschulden / BIP",pct(r.debt)],["Haushaltssaldo / BIP",pct(r.balance)],["Zinsausgaben / BIP",pct(W.F.stats(r).interestGDP)],["Finanzierungsstress",pct(r.gov.stress*100)],["Handelsbilanz / BIP",pct(r.trade)],["CO₂-Emissionen",f(r.emissions,2)+" Gt/Jahr"],["Saubere Energie",pct(r.clean)]]}
function sectorValues(r){return [["Landwirtschaft",r.sector.agri,"#86a870"],["Industrie",r.sector.industry,"#477b8a"],["Energie",r.sector.energy,"#d1a353"],["Dienstleistung",r.sector.services,"#77b6a8"]]}
function metricRows(metrics){return metrics.map(([n,v])=>"<div><dt>"+n+"</dt><dd>"+v+"</dd></div>").join("")}
function regionDetails(r,compact=false){let d=W.byId[r.id],sec=sectorValues(r);
 return '<div class="detail-region" id="region-live"><div class="region-heading"><h3>'+escapeHTML(d.name)+'</h3><span class="region-tag">'+d.short+'</span></div><dl class="metric-list">'+metricRows(regionValues(r))+'</dl><div><div class="subheading">Wirtschaftsstruktur (Modell)</div><div class="sector-bar">'+sec.map(a=>'<span style="background:'+a[2]+';width:'+a[1]/r.gdp*100+'%"></span>').join("")+'</div><div class="sector-legend">'+sec.map(a=>'<span><i style="background:'+a[2]+'"></i><b class="sector-value">'+a[0]+' '+f(a[1]/r.gdp*100,0)+'%</b></span>').join("")+'</div></div>'+(compact?'<button class="btn primary full" data-page="economy">Region analysieren & steuern ↗</button><button class="btn full" data-page="finance">Staatsfinanzen & Gläubiger ↗</button><button class="btn full" data-page="trade">Bilateraler Handel ↗</button>':"")+'</div>';
}
function updateMetricRows(el,metrics){if(!el)return;el.querySelectorAll("dd").forEach((dd,i)=>changeText(dd,metrics[i]?.[1]??""))}
function updateRegionDetails(r){let el=$("region-live");if(!el)return;let d=W.byId[r.id];changeText(el.querySelector("h3"),d.name);changeText(el.querySelector(".region-tag"),d.short);
 updateMetricRows(el,regionValues(r));let sec=sectorValues(r);
 el.querySelectorAll(".sector-bar span").forEach((span,i)=>span.style.width=sec[i][1]/r.gdp*100+"%");
 el.querySelectorAll(".sector-value").forEach((span,i)=>changeText(span,sec[i][0]+" "+f(sec[i][1]/r.gdp*100,0)+"%"));
}
function resources(a){return [["Bevölkerung",f(a.pop/1000,2)+" Mrd."],["Handelsvolumen",money(a.trade)],["Nahrungsmittelpreis",f(a.foodPrice,1)+" Index"],["CO₂",f(a.emissions,1)+" Gt/Jahr"],["Saubere Energie",pct(a.clean)],["Erwärmung","+"+f(a.temp,3)+" °C"]]}
const TABLE_COLUMNS=[["name","Region"],["gdp","BIP · Mrd. $"],["growth","Wachstum %"],["inflation","Inflation %"],["unemployment","Arb.los %"],["debt","Schulden %"],["gdpPC","BIP/Kopf $"],["trade","Handel %"],["clean","Saubere E. %"]];
const tableValue=(r,k)=>k==="name"?W.byId[r.id].name:k==="gdpPC"?r.gdp/r.pop*1000:r[k];
function tableRows(s){return s.regions.filter(r=>W.byId[r.id].name.toLowerCase().includes(search.toLowerCase())||r.id.toLowerCase().includes(search.toLowerCase())).sort((a,b)=>{let x=tableValue(a,sort.key),y=tableValue(b,sort.key);return sort.dir*(typeof x==="string"?x.localeCompare(y):x-y)})}
function tableCell(r,key){return key==="gdp"||key==="gdpPC"?f(tableValue(r,key),0):f(tableValue(r,key),1)}
function tableCellClass(r,key){return key==="growth"||key==="trade"?cls(r[key]):""}
function tableHTML(s){
 return '<table class="live-region-table"><colgroup><col style="width:185px">'+TABLE_COLUMNS.slice(1).map(()=>'<col style="width:110px">').join("")+'</colgroup><thead><tr>'+TABLE_COLUMNS.map(([key,name])=>'<th data-sort="'+key+'">'+name+(sort.key===key?(sort.dir===1?" ↑":" ↓"):"")+'</th>').join("")+'</tr></thead><tbody>'+tableRows(s).map(r=>'<tr class="click-row '+(r.id===selected?"selected":"")+'" data-region="'+r.id+'"><td><span class="flagdot" style="background:'+mapColor(r,MAPS[mapMetric])+'"></span>'+escapeHTML(W.byId[r.id].name)+'</td>'+TABLE_COLUMNS.slice(1).map(([key])=>'<td class="'+tableCellClass(r,key)+'">'+tableCell(r,key)+'</td>').join("")+'</tr>').join("")+'</tbody></table>';
}
function updateTable(s){
 let box=$("economy-table");if(!box)return;let body=box.querySelector("tbody"),rows=tableRows(s);if(!body)return;
 let els=new Map(Array.from(body.rows,r=>[r.dataset.region,r]));if(els.size!==rows.length||rows.some(r=>!els.has(r.id))){box.innerHTML=tableHTML(s);return;}
 // Preserve existing table elements, horizontal position, and row order on ties.
 rows.forEach((r,i)=>{
  let tr=els.get(r.id);tr.classList.toggle("selected",r.id===selected);
  tr.querySelector(".flagdot").style.background=mapColor(r,MAPS[mapMetric]);
  TABLE_COLUMNS.slice(1).forEach(([key],j)=>{let cell=tr.cells[j+1];changeText(cell,tableCell(r,key));cell.className=tableCellClass(r,key)});
  if(body.rows[i]!==tr)body.insertBefore(tr,body.rows[i]||null);
 });
}
function chartControlHTML(){return '<div class="chart-toolbar"><select id="chart-scope" aria-label="Diagrammbereich"><option value="world" '+(chartScope==="world"?"selected":"")+'>Gesamte Welt</option><option value="region" '+(chartScope==="region"?"selected":"")+'>Region · '+W.byId[selected].short+'</option></select><select id="chart-metric" aria-label="Diagrammkennzahl">'+opt(chartMetricSet(),chartMetrics[chartScope])+'</select></div>'}
function updateChartContext(){if(!$("chart-current"))return;let m=chartMetricSet()[chartMetrics[chartScope]],r=chartScope==="region"?R():W.aggregate(A()),name=chartScope==="region"?W.byId[selected].name:"Gesamte Welt";changeText($("chart-current-scope"),name);const note=([ "nominalUSD","reservesUSD","fxIndex","fxReal","fxReserves","fxMonths","fxChange","fxCurrent"].includes(chartMetrics[chartScope])&&A().currency.startQ>0)?"Währungshistorie ab "+W.quarter(A().currency.startQ)+".":chartScope==="region"&&["UKR","NEU"].includes(selected)&&A().regionSplitQ!==undefined?"Vergleichbare Regionalhistorie ab "+W.quarter(A().regionSplitQ)+".":"";const el=$("region-split-note");if(el){changeText(el,note);el.hidden=!note;}changeText($("chart-current-value"),m.fmt(r));}
function updateChartScopeOption(){let select=$("chart-scope");if(select)changeText(select.options[1],"Region · "+W.byId[selected].short)}

function overview(){
 let s=A(),a=W.aggregate(s);
 return pageHead("Weltwirtschaft","Globale Kennzahlen · '+D.length+' miteinander verflochtene Wirtschaftsregionen",'<button class="btn primary" data-page="lab">Experiment starten ↗</button>')+kpis(s)+
 '<div class="layout"><div class="stacked"><section class="panel">'+panelHead("Weltkarte","Region auswählen, um Zusammenhänge zu analysieren",'<select id="map-metric" aria-label="Kartenkennzahl" class="map-select">'+opt(MAPS,mapMetric)+'</select>')+'<div class="map-wrap" id="map-wrap"><canvas id="world-map" aria-label="Interaktive Weltkarte"></canvas><div id="map-tip" class="map-tip" role="status" aria-hidden="true"></div><div class="map-tools"><button data-zoom="out" aria-label="Verkleinern">−</button><button data-zoom="reset" aria-label="Karte zurücksetzen">⌖</button><button data-zoom="in" aria-label="Vergrößern">+</button></div></div><div class="map-legend"><span class="map-legend-caption">Farbskala aller Regionen</span><span id="map-range" class="legend-ramp"><span id="map-min"></span><span id="map-ramp" class="ramp"></span><span id="map-max"></span></span></div></section>'+
 '<section class="panel">'+panelHead("Entwicklung","Historie & 2-Jahres-Projektion mit aktueller Politik und Autonomie")+chartControlHTML()+'<div class="chart-current" id="chart-current"><span id="chart-current-scope"></span><strong id="chart-current-value"></strong></div><p id="region-split-note" class="footnote" hidden></p><div class="chart-wrap"><canvas id="main-chart" aria-label="Zeitreihe"></canvas></div><div class="chart-legend"><span><i style="background:#178779"></i> Simulation</span><span><i style="background:#89b7b0"></i> Modellprojektion</span></div></section></div>'+
 '<div class="stacked"><section class="panel">'+panelHead("Ausgewählte Region")+regionDetails(R(),true)+'</section><section class="panel">'+panelHead("Globale Ressourcen")+'<div class="detail-region"><dl id="resources-live" class="metric-list">'+metricRows(resources(a))+'</dl></div></section>'+events(s)+'</div></div>'+
 '<section class="panel table-panel">'+panelHead("Wirtschaftsregionen","Alle '+D.length+' Regionen · Modellwerte",'<input class="table-search" id="table-search" placeholder="Region suchen" value="'+escapeHTML(search)+'" aria-label="Region suchen">')+'<div class="table-wrap" id="economy-table">'+tableHTML(s)+'</div></section><p class="footnote">Realdaten als Ausgangspunkt (Weltbank, 2023); Simulation ab 2024. Kein Wirtschaftsforecast.</p>';
}
function control(fld,value,base,scope){
 const fmt=v=>f(Number(v),Number.isInteger(fld.step)?0:fld.step===.25?2:1)+fld.unit;
 return '<div class="control"><div class="control-head"><label for="'+scope+'-'+fld.key+'">'+fld.name+'</label><span class="current" id="value-'+scope+'-'+fld.key+'">'+fmt(value)+'</span></div><input id="'+scope+'-'+fld.key+'" type="range" min="'+fld.min+'" max="'+fld.max+'" step="'+fld.step+'" value="'+value+'" data-scope="'+scope+'" data-key="'+fld.key+'" aria-label="'+fld.name+'"><div class="range-labels"><span>'+fmt(fld.min)+'</span><span>'+fmt(fld.max)+'</span></div><p>'+fld.desc+'</p><div class="baseline">Startreferenz: '+fmt(base)+'</div></div>';
}
function topPartners(s,r){let t=W.tradeCalc(s),partners=t.flows.filter(x=>x.from===r.id||x.to===r.id).reduce((a,x)=>{let k=x.from===r.id?x.to:x.from;a[k]=(a[k]||0)+x.value;return a},{});return Object.entries(partners).sort((a,b)=>b[1]-a[1]).slice(0,6)}
function updatePartners(s,r){let el=$("trade-live");if(!el)return;let top=topPartners(s,r);el.querySelectorAll(".trade-row").forEach((row,i)=>{let [id,v]=top[i];changeText(row.querySelector("span"),W.byId[id].name);changeText(row.querySelector("strong"),money(v));row.querySelector("i").style.width=v/(top[0][1]||1)*100+"%"})}
function govView(r){
 const g=r.gov;
 return '<section class="panel">'+panelHead("Wirtschaftspolitik","Autonomer Entscheidungsmotor",'<select id="gov-mode" aria-label="Politikmodus"><option value="auto" '+(g.mode==="auto"?"selected":"")+'>Autonom</option><option value="manual" '+(g.mode==="manual"?"selected":"")+'>Manuell</option></select>')+'<div class="panel-body"><div class="gov-status"><span>Finanzierungsstress</span><strong data-gov="stress"></strong></div><div class="gov-meter"><i id="gov-meter"></i></div><dl class="metric-list finance-metrics"><div><dt>Krisenprogramm</dt><dd data-gov="program"></dd></div><div><dt>Verluste der Gläubigerregion (letztes Q.)</dt><dd data-gov="contagion"></dd></div><div><dt>Letzte Neubewertung</dt><dd data-gov="date"></dd></div></dl><div class="gov-decision"><strong>Letzte Entscheidung</strong><p data-gov="decision"></p><small data-gov="projection"></small></div><details class="decision-detail"><summary>Warum diese Entscheidung?</summary><p><strong>Prioritäten:</strong> <span data-gov="goals"></span></p><p data-gov="reason"></p>'+financeTable(["Maßnahme","Zielfehler Δ","Wachstum","Schulden"],Array.from({length:4},(_,i)=>['<span data-analysis="'+i+'-name">—</span>','<span data-analysis="'+i+'-score">—</span>','<span data-analysis="'+i+'-growth">—</span>','<span data-analysis="'+i+'-debt">—</span>']))+'<p class="footnote">Modellvergleich für acht Quartale. Der Zielfehler relativ zur unveränderten Politik berücksichtigt Wirtschaft, Haushalt und politische Ziele; niedriger ist besser. Keine Prognose.</p></details><p class="offline-note">Eine manuelle Änderung der Politikregler schaltet nur die makroökonomische Steuerung auf manuell. Regierungskurs und Budgetverteilung haben eigene Automatikschalter.</p></div></section>';
}
function updateGov(){
 let r=R(),g=r.gov;if(!$("gov-mode"))return;
 if(document.activeElement!==$("gov-mode"))$("gov-mode").value=g.mode;
 const data={stress:pct(g.stress*100),program:g.program?g.program+" Quartale verbleibend":"Keines",contagion:pct(g.lossGDP)+" des BIP",date:g.lastDecision>=0?W.quarter(g.lastDecision):"—",decision:g.decision,projection:g.projection?"Interne 2-Jahres-Projektion: Wachstum "+pct(g.projection.growth)+" · Inflation "+pct(g.projection.inflation)+" · Schulden "+pct(g.projection.debt):"Noch keine interne Projektion",goals:g.analysis?.goals?.join(" · ")||"Noch nicht bewertet",reason:g.analysis?.reason||"Nach der nächsten autonomen Entscheidung verfügbar."};
 document.querySelectorAll("[data-gov]").forEach(el=>changeText(el,data[el.dataset.gov]));
 document.querySelectorAll("[data-analysis]").forEach(el=>{const [i,k]=el.dataset.analysis.split("-"),a=g.analysis?.alternatives?.[+i];let val="—";if(a){val=k==="name"?(a.chosen?"✓ ":"")+a.name:k==="score"?signed(a.score-g.analysis.baseline,2):pct(a[k]);}changeText(el,val);});
 $("gov-meter").style.width=g.stress*100+"%";$("gov-meter").style.background=g.stress>.62?"#b65e4d":g.stress>.3?"#d1a353":"#147f76";
}
function syncLivePolicy(){
 for(const fld of W.POLICY_FIELDS){let el=$("policy-"+fld.key);if(el&&document.activeElement!==el&&!el.dataset.dragging){if(+el.value!==R().policy[fld.key])el.value=R().policy[fld.key];changeText($("value-policy-"+fld.key),inputFmt(fld,R().policy[fld.key]));}}
}
function economy(){
 let s=A(),r=R(),d=W.byId[r.id],base=W.defPolicy(d),top=topPartners(s,r);
 return pageHead("Regionen","Wirtschaftsstruktur, Handel und nationale Politik",'<select id="region-select" aria-label="Region wählen">'+D.map(d=>'<option value="'+d.id+'" '+(d.id===selected?"selected":"")+'>'+escapeHTML(d.name)+'</option>').join("")+'</select>')+regionTabs("economy")+
 '<div class="layout"><div class="stacked">'+govView(r)+'<section class="panel">'+panelHead("Politikgestaltung",escapeHTML(d.name)+" · jährlich wirksame Stellschrauben",'<button class="btn small" id="reset-policy">Zurücksetzen</button>')+'<div class="panel-body"><div class="control-grid">'+W.POLICY_FIELDS.map(x=>control(x,r.policy[x.key],base[x.key],"policy")).join("")+'</div><p class="offline-note">Änderungen werden sofort gespeichert und wirken nach dem nächsten Quartal schrittweise.</p></div></section></div><div class="stacked"><section class="panel">'+panelHead("Lagebericht")+regionDetails(r)+'</section><section class="panel">'+panelHead("Wichtigste Handelspartner","Importe + Exporte, jährlich")+'<div id="trade-live" class="panel-body trade-list">'+top.map(([id,v])=>'<div class="trade-row"><span>'+escapeHTML(W.byId[id].name)+'</span><strong>'+money(v)+'</strong><div><i style="width:'+v/top[0][1]*100+'%"></i></div></div>').join("")+'</div></section></div></div>'+
 '<div class="layout equal" style="margin-top:16px"><section class="panel">'+panelHead("Reales BIP",escapeHTML(d.name)+" · in Bio. $")+'<div class="chart-wrap"><canvas id="region-chart1"></canvas></div></section><section class="panel">'+panelHead("Inflation & Arbeitslosigkeit","In Prozent")+'<div class="chart-wrap"><canvas id="region-chart2"></canvas></div><div class="chart-legend"><span><i style="background:#178779"></i> Inflation</span><span><i style="background:#c27b3f"></i> Arbeitslosigkeit</span></div></section></div>';
}
const PRESETS=[["Energiekrise","Förderkapazität −40 %",{energy:60}],["Technologiesprung","Produktivitätsimpuls +2 Pp.",{tech:2}],["Handelskonflikt","Globale Handelsbarrieren 30 %",{friction:30}],["Grüne Transformation","CO₂-Preis 150 $/t",{carbon:150}],["Agrarrevolution","Erträge +50 %",{agri:150}],["Erntekrise","Agrarproduktivität −30 %",{agri:70}],["Energieüberfluss","Förderkapazität +50 %",{energy:150}],["Klimarisiko","Schadenssensitivität +100 %",{climate:200}]];
const F=W.F;
let financePartner="USA",financeDisplay="usd";
const budgetRows=[...F.BUDGET,["invest","Investitionsförderung",0,"#568ba9"],["transition","Energiewende",0,"#67a467"],["aid","Zivile Auslandshilfe",0,"#9588ba"],["reconstruction","Zweckgebundener Wiederaufbau",0,"#739c9e"],["interest","Zinsausgaben",0,"#c47e5a"]];
function financeData(s,r){
 const v=F.stats(r),l=r.finance.last,p=F.creditors(r),a=F.assets(s,r.id),h=F.householdStats(s,r.id),partner=s.regions.find(x=>x.id===financePartner)||s.regions[0],pc=p.find(x=>x.id===partner.id),ph=F.householdStats(s,partner.id);
 const stock=x=>financeDisplay==="local"?localMoney(r,x):money(F.usd(r,x)),flow=x=>financeDisplay==="local"?localMoney(r,x):money(F.usd(r,x,true)),foreignStock=x=>financeDisplay==="local"?localMoney(r,x/W.FX.rate(r)):money(x),foreignFlow=x=>financeDisplay==="local"?localMoney(r,x/W.FX.flowRate(r)):money(x),total=v.expenses, data={localDebt:localMoney(r,v.debt),localGDP:localMoney(r,v.nominalGDP),usdGDP:money(F.usd(r,v.nominalGDP)),currencyName:financeDisplay==="local"?W.FX.meta(r.id).code:"USD",aidReceived:flow(v.aidReceived),customs:l.customs===undefined?"—":flow(l.customs*4),otherReceipts:l.otherReceipts===undefined?"—":flow(l.otherReceipts*4),haircut:flow(v.haircut),rescue:flow(v.rescue),emergency:flow(v.emergency),date:W.quarter(l.q)+(l.initial?" · Startschätzung":" · Quartal hochgerechnet"),nominal:stock(v.nominalGDP),debt:stock(v.debt),debtRatio:pct(r.debt),revenue:flow(v.receipts),expenses:flow(v.expenses),balance:pct(v.balance),primary:flow(v.primary),interest:flow(v.interest),interestGDP:pct(v.interestGDP),interestRevenue:pct(v.interestRevenue),cash:stock(v.cash),coupon:pct(v.coupon),yield:pct(v.yield),maturity:f(v.maturity,1)+" Jahre",due:stock(v.dueYear),issued:flow(v.issued),repaid:flow(v.repaid),households:foreignStock(h.amount),owners:pct(h.participation),ownerCount:f(h.owners,1)+" Mio.",totalAssets:foreignStock(W.sum(a,x=>x.amount)),interestIncome:foreignFlow(W.sum(a,x=>x.interest)),partnerName:W.byId[partner.id].name,partnerDebt:stock(pc.amount),partnerShare:pct(pc.share),partnerInterest:flow(pc.interest),partnerOwners:pct(ph.participation)};
 const w=F.shares(r.finance.weights),family=W.Dem.budget(r);data.familyPlan=pct(family.spend);data.familyPlanMoney=stock(F.nominal(r)*family.spend/100);
 for(const [key] of F.BUDGET){data["weight-"+key]=pct(w[key]*100);data["target-"+key]=pct(w[key]*r.policy.spend);}
 for(const b of W.S.budget(r,r.civic?.threat||0)){data["need-"+b.key]=pct(b.need);data["cover-"+b.key]=pct(b.cover*100);data["stock-"+b.key]=pct(b.stock*100);}
 for(const [key] of budgetRows){let amt=key==="interest"?v.interest:4*(l.expenses[key]||0);data["amount-"+key]=flow(amt);data["gdp-"+key]=pct(amt/l.gdp*100);data["share-"+key]=pct(total?amt/total*100:0);data["bar-"+key]=total?amt/total*100:0;}
 for(const c of p){data["claim-"+c.id]=stock(c.amount);data["ownership-"+c.id]=pct(c.share);data["paid-"+c.id]=flow(c.interest);const i=D.findIndex(x=>x.id===c.id);data["loss-"+c.id]=flow(W.sum(r.finance.last.lossTo?.[i]||[0]));data["support-"+c.id]=flow(W.sum(r.finance.last.supportFrom?.[i]||[0]));}
 for(const c of a){data["asset-"+c.id]=foreignStock(c.amount);data["received-"+c.id]=foreignFlow(c.interest);}
 F.TYPES.forEach((_,i)=>{let amt=W.sum(p,c=>c.types[i]);data["type-"+i]=stock(amt);data["typeShare-"+i]=pct(v.debt?amt/v.debt*100:0);data["typeInterest-"+i]=flow(W.sum(p,c=>c.interestTypes[i]));data["partnerType-"+i]=stock(pc.types[i]);data["partnerTypeShare-"+i]=pct(pc.amount?100*pc.types[i]/pc.amount:0);data["partnerTypeInterest-"+i]=flow(pc.interestTypes[i]);});
 for(let i=0;i<4;i++){const ranges=[[0,4],[4,12],[12,20],[20,40]], [lo,hi]=ranges[i],co=r.finance.cohorts.filter(c=>c.due-s.q>lo&&c.due-s.q<=hi),amt=W.sum(co,c=>c.p);data["maturity-"+i]=stock(amt);data["maturityShare-"+i]=pct(v.debt?amt/v.debt*100:0);data["maturityCoupon-"+i]=amt?pct(W.sum(co,c=>c.p*c.rate)/amt):"—";}
 return data;
}
const financialValue=(key,data)=>'<span data-fin="'+key+'">'+escapeHTML(data[key]??"—")+'</span>';
function financeTable(headers,rows){return '<div class="table-wrap finance-table-wrap"><table class="finance-table"><thead><tr>'+headers.map(x=>'<th>'+x+'</th>').join("")+'</tr></thead><tbody>'+rows.map(c=>'<tr>'+c.map(x=>'<td>'+x+'</td>').join("")+'</tr>').join("")+'</tbody></table></div>'}
function financePanel(title,sub,body){return '<section class="panel">'+panelHead(title,sub)+body+'</section>'}
function finance(){
 let s=A(),r=R(),d=financeData(s,r),v=k=>financialValue(k,d);
 const pick=(id,current)=>'<select id="'+id+'" aria-label="Region auswählen">'+D.map(x=>'<option value="'+x.id+'" '+(x.id===current?"selected":"")+'>'+escapeHTML(x.name)+'</option>').join("")+'</select>';
 const rows=arr=>'<div class="panel-body"><dl class="metric-list finance-metrics">'+metricRows(arr.map(([label,key])=>[label,v(key)]))+'</dl></div>';
 const kpis=[["Staatsschulden / BIP","debtRatio","debt"],["Zinsausgaben / Jahr","interest","interestGDP"],["Haushaltssaldo / BIP","balance","primary"],["Ø Kupon · Bestand","coupon","yield"]].map(([label,key,detail],i)=>'<div class="kpi finance-kpi"><div class="k-label">'+label+'</div><div class="k-value">'+v(key)+'</div><div class="k-meta">'+(["Nominal: ","Anteil BIP: ","Primärsaldo: ","Neuemission: "][i])+v(detail)+'</div></div>').join("");
 const budget=financePanel("Staatshaushalt","Nominale Jahresrate des letzten Quartals · "+v("date"),
 rows([["Nominales Jahres-BIP (USD)","usdGDP"],["Nominales BIP (Landeswährung)","localGDP"],["Einnahmen","revenue"],["Davon Zolleinnahmen","customs"],["Sonstige Einnahmen","otherReceipts"],["Zivile Hilfseinnahmen","aidReceived"],["Gesamtausgaben","expenses"],["Primärsaldo (ohne Zinsen)","primary"],["Zinslast / Staatseinnahmen","interestRevenue"]])+
 '<div class="panel-body"><div class="sector-bar finance-bar">'+budgetRows.map(([k,n,,color])=>'<span title="'+n+'" data-fin-bar="'+k+'" style="background:'+color+';width:'+d["bar-"+k]+'%"></span>').join("")+'</div></div>'+
 financeTable(["Ausgaben","Betrag","% BIP","% Ausg."],budgetRows.map(([k,n,,color])=>['<i class="flagdot" style="background:'+color+'"></i>'+n,v("amount-"+k),v("gdp-"+k),v("share-"+k)])));
 const controls=financePanel("Ausgabengestaltung","Sollwerte ab dem nächsten Quartal",
 '<div class="panel-body"><div class="control-grid">'+W.POLICY_FIELDS.filter(x=>["tax","spend","invest","transition"].includes(x.key)).map(x=>control(x,r.policy[x.key],W.defPolicy(W.byId[r.id])[x.key],"policy")).join("")+'</div><div class="subheading">Verteilung der Primärausgaben</div><label for="budget-mode">Ausgabenprioritäten</label><select id="budget-mode"><option value="auto" '+(r.civic.budgetMode==="auto"?"selected":"")+'>Autonom nach Bedarf</option><option value="manual" '+(r.civic.budgetMode==="manual"?"selected":"")+'>Manuell</option></select><p class="offline-note">Relative Gewichte werden auf 100 % normiert. Bedarf ist eine Modellschätzung für funktionsfähige Dienste; der Zustand reagiert verzögert. Investitionen, Energiewende und Zinsen kommen separat hinzu.</p><div class="budget-weights">'+F.BUDGET.map(([k,n])=>'<div class="budget-weight"><label for="budget-'+k+'">'+n+'</label><strong>'+v("weight-"+k)+'</strong><input type="range" min="0" max="100" step="1" id="budget-'+k+'" data-budget="'+k+'" value="'+r.finance.weights[k]+'"><small>'+v("target-"+k)+' BIP · Bedarf '+v("need-"+k)+' BIP</small><small>Deckung '+v("cover-"+k)+' · Zustand '+v("stock-"+k)+'</small></div>').join("")+'</div><button id="reset-budget" class="btn full">Verteilung zurücksetzen</button><dl class="metric-list finance-metrics">'+metricRows([["Familienförderung (geplant)",v("familyPlanMoney")],["Anteil am BIP",v("familyPlan")]])+'</dl><button class="btn full" data-page="structure">Familienpolitik & Bevölkerung</button></div>');
 const creditors=financePanel("Gläubigerregionen","Anleihen zum Nominalwert · Zinszahlungen pro Jahr",
 financeTable(["Region","Bestand","Anteil","Zinsen/J."],D.map(x=>['<button class="finance-link" data-fin-partner="'+x.id+'">'+escapeHTML(x.name)+'</button>',v("claim-"+x.id),v("ownership-"+x.id),v("paid-"+x.id)])));
 const types=financePanel("Gläubigertypen","Anteil am Schuldenbestand",financeTable(["Typ","Bestand","Anteil","Zinsen/J."],F.TYPES.map((x,i)=>[x,v("type-"+i),v("typeShare-"+i),v("typeInterest-"+i)]))+
 '<div class="panel-body"><div class="subheading">Detail · Gläubigerregion</div>'+pick("finance-partner",financePartner)+'<dl class="metric-list finance-metrics">'+metricRows([["Bestand",v("partnerDebt")],["Anteil an Staatsschulden",v("partnerShare")],["Zinsen pro Jahr",v("partnerInterest")],["Direkte Anleihebesitzer dort (Modell)",v("partnerOwners")]])+'</dl></div>'+
 financeTable(["Typ","Bestand","Anteil","Zinsen/J."],F.TYPES.map((x,i)=>[x,v("partnerType-"+i),v("partnerTypeShare-"+i),v("partnerTypeInterest-"+i)])));
 const market=financePanel("Anleihemarkt","Festverzinsliche Laufzeitkohorten",
 rows([["Durchschnittlicher Kupon","coupon"],["Rendite neuer Anleihen (Modell)","yield"],["Ø Restlaufzeit","maturity"],["Fällig in 12 Monaten","due"],["Emissionen (Jahresrate)","issued"],["Tilgungen (Jahresrate)","repaid"],["Staatliche Liquiditätsreserve","cash"],["Schulden in Landeswährung","localDebt"]])+
 financeTable(["Restlaufzeit","Bestand","Anteil","Ø Kupon"],["Bis 1 Jahr","1–3 Jahre","3–5 Jahre","Über 5 Jahre"].map((x,i)=>[x,v("maturity-"+i),v("maturityShare-"+i),v("maturityCoupon-"+i)])));
 const crisis=financePanel("Krisenfinanzierung","Tatsächliche Flüsse des letzten Quartals, nicht annualisiert",
 rows([["Schuldenschnitt · Nominalverlust","haircut"],["Internationale Rettungskredite","rescue"],["Notfinanzierung · Zentralbank","emergency"]])+
 financeTable(["Region","Gläubigerverlust","Rettungskredit"],D.map(x=>[escapeHTML(x.name),v("loss-"+x.id),v("support-"+x.id)])));
 const assets=financePanel("Vermögen der Region","In- und ausländische Staatsanleihen",
 rows([["Anleihevermögen gesamt","totalAssets"],["Zinseinnahmen pro Jahr","interestIncome"],["Direktbesitz von Haushalten","households"],["Anteil der Bevölkerung (Modell)","owners"],["Anzahl direkter Besitzer (Modell)","ownerCount"]])+
 financeTable(["Schuldner","Bestand","Zinsen/J."],D.map(x=>[escapeHTML(x.name),v("asset-"+x.id),v("received-"+x.id)])));
 return pageHead("Staatsfinanzen",escapeHTML(W.byId[r.id].name),pick("region-select",r.id)+'<button class="btn" data-page="currency">Währungen ↗</button>')+'<div class="finance-display"><label for="finance-currency">Beträge anzeigen in</label><select id="finance-currency"><option value="usd" '+(financeDisplay==="usd"?"selected":"")+'>USD</option><option value="local" '+(financeDisplay==="local"?"selected":"")+'>Landeswährung ('+W.FX.meta(r.id).code+')</option></select></div><div class="kpi-grid finance-kpis">'+kpis+'</div><div class="layout equal finance-layout"><div class="stacked">'+govView(r)+budget+controls+market+crisis+'</div><div class="stacked">'+creditors+types+assets+'</div></div><p class="footnote">Gläubigerstruktur, Anleihebesitzer und Laufzeiten sind synthetische Modellannahmen. Dollarbeträge sind modellierte aktuelle USD: Bestände zum aktuellen Kurs, Flüsse zum Abrechnungskurs des letzten Quartals. Bei Anzeige in Landeswährung sind Ansprüche gegen ausländische Staaten in die Währung der gewählten Region umgerechnet. Schulden lauten auf die Währung des Emittenten. Zinsen und Haushaltsflüsse zeigen überwiegend das letzte Quartal annualisiert; Bestände den aktuellen Stand. Bei alten Spielständen beginnt das Finanzmodell am Migrationsquartal.</p>';
}
function updateFinance(){
 if(!$("main-content").querySelector("[data-fin]"))return;
 const data=financeData(A(),R());
 document.querySelectorAll("[data-fin]").forEach(el=>changeText(el,data[el.dataset.fin]));
 document.querySelectorAll("[data-fin-bar]").forEach(el=>el.style.width=data["bar-"+el.dataset.finBar]+"%");
 if(R().civic.budgetMode==="auto")document.querySelectorAll("input[data-budget]").forEach(el=>{if(!el.dataset.dragging&&el!==document.activeElement)el.value=R().finance.weights[el.dataset.budget]});
}

let tradePartner="USA";
const T=W.T;
function regionTabs(active){return '<div class="region-tabs">'+[["economy","Wirtschaft"],["structure","Struktur & Bevölkerung"],["politics","Politik & Sicherheit"],["trade","Handel"],["geo","Geopolitik"],["currency","Währungen"]].map(([key,label])=>'<button class="btn '+(active===key?"primary":"")+'" data-page="'+key+'">'+label+'</button>').join("")+'</div>'}
let demoMetric="pop",demoPeer="USA";
const demoMetrics=()=>Object.fromEntries(["pop","fertility","life","elderly","birthRate","deathRate","popGrowth","netRate","infant","oldRatio"].map(k=>[k,REGION_METRICS[k]]));
const demoPartner=()=>demoPeer!==selected?demoPeer:D.find(d=>d.id!==selected).id;
function structureData(r){
 const m=r.structure,x=r.demography,a=W.S.ageTotals(m.age),d=W.S.ddata(r.id),stats=W.Dem.stats(r),b=W.Dem.budget(r),value={population:f(r.pop,1)+" Mio.",young:pct(a.young/a.total*100),working:pct(a.working/a.total*100),old:pct(a.old/a.total*100),workers:f(m.workers,1)+" Mio.",fertility:f(m.fertility,2)+" Kinder/Frau",life:f(m.life,1)+" Jahre",births:f(m.births*4,2)+" Mio./J.",deaths:f(m.deaths*4,2)+" Mio./J.",migration:f(m.migration*4,2)+" Mio./J.",capital:money(m.K),investment:pct(m.investment),tech:f(m.tech/m.baseA*100,1),potential:money(m.potential),wellbeing:pct(m.wellbeing*100),inequality:f(m.inequality,2),access:pct(d.access*100),climate:pct(d.climate*100)};
 for(const b of W.S.budget(r,r.civic?.threat||0)){value["state-"+b.key]=pct(b.stock*100);value["coverage-"+b.key]=pct(100*b.cover);value["need-"+b.key]=pct(b.need);}
 for(const [key,n] of Object.entries(m.contrib))value["growth-"+key]=signed(n,2)+" Pp.";
 const person=v=>v<.001?f(v*1e6,0)+" Pers.":v<1?f(v*1000,1)+" Tsd.":f(v,2)+" Mio.";
 Object.assign(value,{births:x.lastQ===null?"—":person(m.births),deaths:x.lastQ===null?"—":person(m.deaths),migration:x.lastQ===null?"—":(m.migration>0?"+":m.migration<0?"−":"")+person(Math.abs(m.migration)),incoming:x.lastQ===null?"—":person(x.incoming),outgoing:x.lastQ===null?"—":person(x.outgoing),birthRate:x.lastQ===null?"—":f(stats.birthRate,1)+" ‰",deathRate:x.lastQ===null?"—":f(stats.deathRate,1)+" ‰",netRate:x.lastQ===null?"—":signed(stats.netRate)+" ‰",popGrowth:x.lastQ===null?"—":signed(stats.popGrowth)+" %",oldRatio:f(stats.oldRatio,1),youngRatio:f(stats.youngRatio,1),infant:f(x.infant,1)+" ‰",fertilityTarget:f(x.target,2)+" Kinder/Frau",lifeTarget:f(x.lifeTarget,1)+" Jahre",infantTarget:f(x.infantTarget,1)+" ‰",familyShare:pct(x.familyShare),familyGDP:pct(b.spend),familyBudget:money(r.gdp*b.spend/100),familySupport:pct(x.familySupport*100),familyNeed:pct(b.need),housing:pct(x.housing*100),planning:pct(x.planning*100),openness:pct(x.openness),peerIn:x.lastQ===null?"—":person(x.lastIn[demoPartner()]||0),peerOut:x.lastQ===null?"—":person(x.lastFlows[demoPartner()]||0),peerNet:x.lastQ===null?"—":signed(((x.lastIn[demoPartner()]||0)-(x.lastFlows[demoPartner()]||0))*1000,1)+" Tsd."});
 for(const [k,n] of Object.entries(x.parts))value["driver-"+k]=signed(n,2);
 for(const d of D){value["from-"+d.id]=x.lastQ===null?"—":person(x.lastIn[d.id]||0);value["to-"+d.id]=x.lastQ===null?"—":person(x.lastFlows[d.id]||0);}
 W.Dem.sexGroups(r).forEach(([female,male],i)=>{value["female-"+i]=pct(female/r.pop*100);value["male-"+i]=pct(male/r.pop*100);value["female-bar-"+i]=female/r.pop*100;value["male-bar-"+i]=male/r.pop*100;});
 return value;
}
function structurePage(){
 const r=R(),s=A(),x=r.demography,d=structureData(r),v=k=>'<span data-struct="'+k+'">'+escapeHTML(d[k]??"—")+'</span>';
 const rows=arr=>'<div class="panel-body"><dl class="metric-list finance-metrics demo-metrics">'+metricRows(arr.map(([label,key])=>[label,v(key)]))+'</dl></div>';
 const pick=(id,current,exclude)=>'<select id="'+id+'" aria-label="Region wählen">'+D.filter(z=>z.id!==exclude).map(z=>'<option value="'+z.id+'" '+(z.id===current?"selected":"")+'>'+escapeHTML(z.name)+'</option>').join("")+'</select>';
 const pyramid='<div class="panel-body age-chart demo-pyramid"><div class="demo-age-header"><span>Frauen</span><span>Alter</span><span>Männer</span></div>'+Array.from({length:21},(_,j)=>{const i=20-j;return '<div class="age-row"><b>'+v("female-"+i)+'</b><div class="age-track left"><i data-agebar="female-bar-'+i+'" style="width:'+Math.min(100,d["female-bar-"+i]*10)+'%"></i></div><small>'+(i===20?"100+":i*5+"–"+(i*5+4))+'</small><div class="age-track right"><i data-agebar="male-bar-'+i+'" style="width:'+Math.min(100,d["male-bar-"+i]*10)+'%"></i></div><b>'+v("male-"+i)+'</b></div>'}).join("")+'<p class="footnote">Anteil an der Gesamtbevölkerung · feste Skala je Seite 0–10 %. Altersgruppen ab 80 nach Modell verteilt.</p></div>';
 const graph=financePanel("Bevölkerung im Zeitverlauf","Simulation · "+escapeHTML(W.byId[r.id].name),'<div class="panel-body"><select id="demo-metric" aria-label="Demografische Kennzahl">'+opt(demoMetrics(),demoMetric)+'</select></div><div class="chart-wrap"><canvas id="demo-chart" aria-label="Demografischer Verlauf"></canvas></div>');
 const policy='<div id="demography-policy">'+financePanel("Bevölkerungspolitik","Familienförderung und Zuwanderung",'<div class="panel-body political-controls demo-controls"><label for="demo-mode">Steuerung</label><select id="demo-mode"><option value="auto" '+(x.mode==="auto"?"selected":"")+'>Autonome Demografiepolitik</option><option value="manual" '+(x.mode==="manual"?"selected":"")+'>Manuelle Demografiepolitik</option></select><label for="demo-family">Anteil des Sozialbudgets für Familien</label><strong id="demo-family-now">'+d.familyShare+'</strong><input id="demo-family" type="range" min="0" max="75" step="1" value="'+x.familyShare+'"><p class="offline-note">Kindergeld, Betreuung und Familienentlastung. Mehr Familienförderung bedeutet bei gleichbleibendem Sozialbudget weniger Mittel für allgemeine Sozialleistungen. Der Gesamtetat wird dadurch nicht erhöht.</p><label for="demo-open">Zuwanderungsoffenheit</label><strong id="demo-open-now">'+d.openness+'</strong><input id="demo-open" type="range" min="0" max="100" step="1" value="'+x.openness+'"><p class="offline-note">Erleichtert Zuwanderung. Nachfrage, Arbeitsmarkt, Wohnungskapazität und Sicherheit begrenzen den tatsächlichen Zufluss. Auswanderung bleibt möglich.</p></div>'+rows([["Familienbudget / BIP","familyGDP"],["Familienbudget (real/J.)","familyBudget"],["Bedarf (Modell) / BIP","familyNeed"],["Wirksame Familienförderung","familySupport"],["Wohn-/Lebenshaltungskostendruck","housing"],["Zugang zu Familienplanung","planning"]])+'<div class="panel-body"><button class="btn full" data-page="finance">Staatshaushalt öffnen</button></div>')+'</div>';
 const drivers=financePanel("Warum verändert sich die Fertilität?","Beiträge zum langfristigen Ziel · Kinder je Frau",rows([["Grundniveau","driver-base"],["Geringes Einkommen & Übergang","driver-development"],["Geringe Bildung","driver-education"],["Kindersterblichkeit","driver-survival"],["Geringe Alterssicherung","driver-pension"],["Soziale Absicherung","driver-social"],["Familienförderung","driver-family"],["Krisen & Unsicherheit","driver-security"],["Wohnen, Kosten & Steuern","driver-cost"],["Familiennormen (träge)","driver-norms"],["Zielwert (Modell)","fertilityTarget"]])+'<p class="footnote">Plus/Minus bezeichnet den Beitrag zum Zielwert, nicht den jährlichen Anstieg. Die tatsächliche Fertilität nähert sich dem Ziel über Jahre. Armut kann höhere Geburtenraten begünstigen; schwere Krisen senken sie. Gute Bildung, Kinderüberleben und Altersabsicherung können den Kinderwunsch verändern.</p>');
 const migration=financePanel("Internationale Wanderung","Letztes simuliertes Quartal",rows([["Zuwanderung","incoming"],["Abwanderung","outgoing"],["Wanderungssaldo","migration"],["Saldo je 1.000 (annualisiert)","netRate"]])+'<div class="panel-body"><label for="demo-partner">Partnerregion</label>'+pick("demo-partner",demoPartner(),r.id)+'<dl class="metric-list demo-metrics">'+metricRows([["Einwanderung aus Partnerregion",v("peerIn")],["Auswanderung in Partnerregion",v("peerOut")],["Saldo",v("peerNet")]])+'</dl></div><details class="decision-detail"><summary>Alle bilateralen Wanderungen</summary><div class="geo-table">'+financeTable(["Region","Zuzug","Fortzug"],D.filter(z=>z.id!==r.id).map(z=>[escapeHTML(z.short),v("from-"+z.id),v("to-"+z.id)]))+'</div></details><p class="footnote">Wanderungen übertragen Menschen samt Alter, Geschlecht und durchschnittlichem Humankapital zwischen Regionen. Sie verändern nicht die Weltbevölkerung.</p>');
 return pageHead("Struktur & Bevölkerung",escapeHTML(W.byId[r.id].name)+" · Langfristige Entwicklung",pick("region-select",r.id))+regionTabs("structure")+'<button class="btn full demo-jump" id="demo-policy-jump">Bevölkerungspolitik gestalten ↓</button>'+
 '<div class="layout equal"><div class="stacked">'+financePanel("Demografie","Geburten, Sterbefälle und Altersstruktur",rows([["Bevölkerung","population"],["0–14 Jahre","young"],["15–64 Jahre","working"],["65+ Jahre","old"],["65+ je 100 im Erwerbsalter","oldRatio"],["Kinder je 100 im Erwerbsalter","youngRatio"],["Erwerbstätige (Modell)","workers"],["Fertilität","fertility"],["Lebenserwartung","life"],["Langfristige Lebenserwartung","lifeTarget"],["Säuglingssterblichkeit","infant"],["Geburten (Quartal)","births"],["Sterbefälle (Quartal)","deaths"],["Geburten je 1.000/Jahr","birthRate"],["Sterbefälle je 1.000/Jahr","deathRate"],["Wachstum (annualisiert)","popGrowth"]])+pyramid)+graph+drivers+migration+
 financePanel("Standortfaktoren","Feste geografische Modellannahmen",rows([["Handelszugang","access"],["Klimaexposition","climate"]]))+
 '</div><div class="stacked">'+policy+financePanel("Produktionsmodell","Reale produktive Wirtschaft",rows([["Produktiver Kapitalstock","capital"],["Investitionsquote","investment"],["Technologieindex (Start = 100)","tech"],["Potenzial-BIP","potential"],["Lebensqualität","wellbeing"],["Ungleichheit (Modell-Gini)","inequality"]]))+
 financePanel("Wachstumsbeiträge","Letztes Quartal · annualisierte Prozentpunkte",rows([["Technologie","growth-technology"],["Kapital","growth-capital"],["Humankapital","growth-human"],["Erwerbstätige","growth-workers"],["Konjunktur","growth-cycle"],["Klima & Umwelt","growth-environment"]]))+
 financePanel("Öffentliche Leistungen","Zustand 0–100 % · Deckung relativ zum Bedarf",financeTable(["Sektor","Zustand","Deckung","Bedarf / BIP"],W.S.KEYS.map(k=>[W.S.labels[k],v("state-"+k),v("coverage-"+k),v("need-"+k)]))+'<div class="panel-body"><button class="btn primary full" data-page="finance">Haushalt gestalten</button></div>')+'</div></div><p class="footnote">Start: WDI 2023, Geschlecht und 5-Jahres-Altersgruppen bis 80+ sowie Fertilität und Säuglingssterblichkeit. Weitere Altersverteilung und Verhaltenskoeffizienten sind Modellannahmen. '+(s.demography.startQ>0?"Erweitertes Modell ab "+W.quarter(s.demography.startQ)+"; alte Altersgruppen bleiben erhalten.":"")+'</p>';
}
function updateStructure(force=false){
 const r=R(),d=structureData(r),x=r.demography;document.querySelectorAll("[data-struct]").forEach(el=>changeText(el,d[el.dataset.struct]??"—"));document.querySelectorAll("[data-agebar]").forEach(el=>el.style.width=Math.min(100,d[el.dataset.agebar]*10)+"%");
 for(const [id,value] of [["demo-mode",x.mode],["demo-family",x.familyShare],["demo-open",x.openness],["demo-partner",demoPartner()]]){const e=$(id);if(e&&(force||(!e.dataset.dragging&&document.activeElement!==e))){e.value=value;if(id==="demo-family"||id==="demo-open")changeText($(id+"-now"),pct(value));}}
}
let securityPartner="USA";
function securityPeer(){return securityPartner!==selected&&D.some(x=>x.id===securityPartner)?securityPartner:D.find(x=>x.id!==selected).id;}
function politicsData(r){
 const s=A(),c=r.civic,p=W.P.relation(s,r.id,securityPeer()),m=W.P.mandate(r);
 const d={profile:W.P.PROFILES[c.profile].name,system:W.P.SYSTEMS[c.system].name,systemDesc:W.P.SYSTEMS[c.system].desc,support:pct(c.support*100),stability:pct(c.stability*100),unrest:pct(c.unrest*100),legitimacy:pct(c.legitimacy*100),accountability:pct(c.accountability*100),ruleLaw:pct(c.ruleLaw*100),integrity:pct(c.integrity*100),capacity:pct(m.strength*100),majority:m.majority===null?"—":pct(m.majority*100)+(m.majority<.51?" · Minderheit":""),coalition:c.system==="central"?"Konzentrierte Exekutive":c.coalition.map(k=>W.P.PROFILES[k].short).join(" + "),review:W.quarter(c.review),lastReview:c.lastReview>=0?W.quarter(c.lastReview):"Startannahme",reviewType:c.system==="central"?"Führungsüberprüfung":"Modellwahl",reviewNote:c.reviewNote,turnovers:String(c.turnovers),reformDirection:c.reformDirection>.13?"Mehr Kontrolle & Wettbewerb":c.reformDirection<-.13?"Mehr Exekutivkonzentration":"Weitgehend stabil",threat:pct(c.threat*100),defense:pct(r.structure.defense*100),damage:pct(c.conflict*100),tension:pct(p.tension*100),dialogue:pct(p.diplomacy*100),conflict:p.conflict>0?"Bewaffneter Konflikt":"Kein aktiver Konflikt",external:pct(s.security.external*100),partner:W.byId[securityPeer()].name};
 for(const k of Object.keys(W.P.PROFILES)){d["poll-"+k]=pct(c.polls[k]*100);d["seat-"+k]=c.system==="central"?"—":String(c.seats[k]);}
 for(const [k,g] of Object.entries(c.groups)){d["group-share-"+k]=pct(g.share*100);d["group-satisfaction-"+k]=pct(g.satisfaction*100);d["group-issue-"+k]=W.P.ISSUES[g.priority];}
 for(const o of s.regions)if(o.id!==r.id){const p=W.P.relation(s,r.id,o.id);d["tension-"+o.id]=pct(p.tension*100);d["state-"+o.id]=p.conflict>0?"Konflikt":p.tension>.7?"Krise":p.tension>.45?"Angespannt":"Regulär";}
 return d;
}
function politicsPage(){
 const r=R(),c=r.civic,d=politicsData(r),v=k=>'<span data-politics="'+k+'">'+escapeHTML(d[k])+'</span>';
 const rows=arr=>'<div class="panel-body"><dl class="metric-list politics-metrics">'+metricRows(arr.map(([label,key])=>[label,v(key)]))+'</dl></div>';
 const pick=(id,current,exclude)=>'<select id="'+id+'" aria-label="Region wählen">'+D.filter(x=>x.id!==exclude).map(x=>'<option value="'+x.id+'" '+(x.id===current?"selected":"")+'>'+escapeHTML(x.name)+'</option>').join("")+'</select>';
 const select=(id,options,value)=>'<select id="'+id+'">'+Object.entries(options).map(([k,label])=>'<option value="'+k+'" '+(value===k?"selected":"")+'>'+escapeHTML(label)+'</option>').join("")+'</select>';
 const profileNames=Object.fromEntries(Object.entries(W.P.PROFILES).map(([k,p])=>[k,p.name]));
 const course='<div class="panel-body political-controls"><label for="political-mode">Regierungskurs</label>'+select("political-mode",{auto:"Autonome Regierung",manual:"Kurs manuell festlegen"},c.politicalMode)+'<label for="political-course">Politische Ausrichtung</label>'+select("political-course",profileNames,c.profile)+'<p class="offline-note">Manueller Kurs fixiert die Ausrichtung; Wahlergebnisse und gesellschaftliche Folgen entwickeln sich weiter. Fiskal- und Budgetautomatik sind getrennt.</p></div>';
 const government=financePanel("Regierung & Mandat",v("system"),rows([["Regierungskurs","profile"],["Regierungsbündnis","coalition"],["Sitzmehrheit","majority"],["Politische Handlungsfähigkeit","capacity"],["Zufriedenheit","support"],["Legitimität","legitimacy"],["Stabilität","stability"],["Gesellschaftliche Spannungen","unrest"],["Nächste Überprüfung","review"],["Art der Überprüfung","reviewType"],["Kurswechsel seit Modellstart","turnovers"]])+course);
 const parliament=financePanel("Politische Mehrheiten","Modellierte Ausrichtungen · keine realen Parteien",'<div class="panel-body"><div id="seat-summary" '+(c.system==="central"?"hidden":"")+'><div class="parliament-bar" role="img" aria-label="Sitzverteilung">'+Object.entries(W.P.PROFILES).map(([k,p])=>'<span data-seatbar="'+k+'" style="background:'+p.color+';width:'+c.seats[k]+'%" title="'+p.name+'"></span>').join("")+'</div><div class="majority-label">50 Sitze · Mehrheit ab 51</div></div><p data-politics="systemDesc">'+escapeHTML(d.systemDesc)+'</p><p class="review-note"><strong>'+v("lastReview")+' · </strong>'+v("reviewNote")+'</p></div>'+'<div class="domestic-table parliament-table">'+financeTable(["Ausrichtung","Meinungsbild","Sitze"],Object.entries(W.P.PROFILES).map(([k,p])=>['<span class="flagdot" style="background:'+p.color+'"></span>'+escapeHTML(p.name),v("poll-"+k),v("seat-"+k)]))+'</div><p class="footnote domestic-note">Das Meinungsbild folgt Gruppeninteressen. Sitze sind eine stilisierte 100-Sitz-Versammlung; in zentralisierten Systemen gibt es keine modellierte Parlamentswahl.</p>');
 const people=financePanel("Gesellschaft","Fünf modellierte, nicht überlappende Gruppen ab 15 Jahren",'<div class="political-groups domestic-table">'+financeTable(["Gruppe","Anteil","Zufried.","Anliegen"],Object.entries(W.P.GROUPS).map(([k,g])=>[escapeHTML(g.name),v("group-share-"+k),v("group-satisfaction-"+k),v("group-issue-"+k)]))+'</div><p class="footnote domestic-note">Die Gruppen sind synthetische Bevölkerungskategorien, keine real erhobenen Präferenzen. Alter, Einkommen und wirtschaftliche Lage verändern ihr Gewicht.</p>');
 const institutions=financePanel("Institutionen & Reformen","Kontrolle, Rechtsstaatlichkeit und Integrität entwickeln sich über Jahrzehnte",rows([["Kontrolle & politischer Wettbewerb","accountability"],["Rechtsstaatlichkeit","ruleLaw"],["Institutionelle Integrität","integrity"],["Aktuelle Entwicklungsrichtung","reformDirection"]])+'<div class="panel-body political-controls"><label for="institution-reform">Institutioneller Schwerpunkt</label>'+select("institution-reform",W.P.REFORMS,c.reform)+'<p class="offline-note">Mehr Kontrolle fördert langfristig institutionelle Qualität. Eine konzentrierte Exekutive kann schneller handeln, trägt aber höhere Risiken bei geringer Legitimität. Veränderungen wirken schrittweise.</p></div>');
 return pageHead("Politik & Sicherheit",escapeHTML(W.byId[r.id].name)+" · Modellierte politische Dynamik",pick("region-select",r.id))+regionTabs("politics")+
 '<div class="layout equal"><div class="stacked">'+government+parliament+people+institutions+'</div><div class="stacked">'+govView(r)+
 financePanel("Sicherheitslage","Verteidigung wirkt langfristig auf Krisenrisiken und Schäden",rows([["Äußere Bedrohung","threat"],["Verteidigungsfähigkeit","defense"],["Konfliktbelastung","damage"]])+'<p class="footnote">Konflikte, Verteidigungskooperation und wirtschaftliche Sanktionen werden in der Geopolitik verwaltet.</p>'+'<div class="panel-body"><button class="btn full" data-page="finance">Verteidigungshaushalt gestalten</button><button class="btn full" data-page="geo">Geopolitik öffnen</button></div>')+
 financePanel("Diplomatie","Beziehungen zwischen Modellregionen",'<div class="panel-body">'+pick("security-partner",securityPeer(),r.id)+'</div>'+rows([["Spannungen","tension"],["Vermittlung","dialogue"],["Konfliktstatus","conflict"]])+'<div class="panel-body"><button class="btn primary full" id="peace-dialogue">Vermittlung initiieren</button><small id="dialogue-status"></small></div>')+
 financePanel("Internationale Beziehungen","Spannungsindex und Zustand",financeTable(["Region","Spannung","Beziehung"],D.filter(x=>x.id!==r.id).map(x=>[escapeHTML(x.name),v("tension-"+x.id),v("state-"+x.id)])))+'</div></div><p class="footnote">Politische Systeme, Präferenzen und Anfangswerte sind illustrative regionale Modellannahmen. Konflikte bleiben abstrakte gesellschaftliche und wirtschaftliche Belastungen.</p>';
}
function updatePolitics(){
 const r=R(),c=r.civic,d=politicsData(r);document.querySelectorAll("[data-politics]").forEach(el=>changeText(el,d[el.dataset.politics]));
 for(const [id,value] of [["political-mode",c.politicalMode],["political-course",c.profile],["institution-reform",c.reform]]){const el=$(id);if(el&&document.activeElement!==el)el.value=value;}
 if($("political-course"))$("political-course").disabled=c.politicalMode==="auto";
 if($("seat-summary"))$("seat-summary").hidden=c.system==="central";
 document.querySelectorAll("[data-seatbar]").forEach(el=>el.style.width=c.seats[el.dataset.seatbar]+"%");
 const p=W.P.relation(A(),selected,securityPeer()),b=$("peace-dialogue");if(b)b.disabled=p.cooldown>0;changeText($("dialogue-status"),p.cooldown>0?"Nächste Initiative in "+p.cooldown+" Quartalen.":"");updateGov();
}

function tradePeer(){if(tradePartner===R().id)tradePartner=D.find(x=>x.id!==R().id).id;return tradePartner;}
function tradeData(){
 const s=A(),r=R(),a=r.id,b=tradePeer(),o=s.regions.find(x=>x.id===b),t=W.tradeCalc(s),pair=T.pair(s,a,b),own=T.link(s,a,b),other=T.link(s,b,a);
 const imp=t.flows.find(x=>x.from===b&&x.to===a),exp=t.flows.find(x=>x.from===a&&x.to===b),data={
  partner:W.byId[b].name,imports:money(imp.value),exports:money(exp.value),balance:money(exp.value-imp.value),tariff:pct(imp.duty),otherTariff:pct(exp.duty),trust:pct(pair.trust*100),agreement:pair.agreement?"Aktiv":"Keines",extra:pct(own.extra),otherExtra:pct(other.extra),customs:money(t.customsUSD?.[a]??t.customs[a]*r.priceLevel/100),importsUSD:money(imp.nominalUSD??imp.value),exportsUSD:money(exp.nominalUSD??exp.value),avgDuty:pct(t.avgDuties[a]),global:pct(s.globals.friction),agreements:String(D.filter(x=>x.id!==a&&T.pair(s,a,x.id).agreement).length),linkMode:own.manual?"Manuell festgelegt":"Automatisch anpassbar",partnerMode:s.diplomacy.modes[b]==="auto"?"Autonom":"Manuell"};
 const evalResult=pair.agreement?null:T.evaluate(s,a,b,t);
 data.preview=evalResult?(s.diplomacy.modes[b]==="manual"||other.manual?"Partnerbeziehung manuell gesteuert":evalResult.accepted?"Beiderseitiger Modellnutzen":"Derzeit kein ausreichender beiderseitiger Nutzen"):"Abkommen bereits aktiv";
 data.volume=evalResult?signed(evalResult.volume,1)+" %":"—";
 data.ownGrowth=evalResult?signed(evalResult.result[a].growth,3)+" Pp.":"—";
 data.peerGrowth=evalResult?signed(evalResult.result[b].growth,3)+" Pp.":"—";
 data.ownInflation=evalResult?signed(evalResult.result[a].inflation,3)+" Pp.":"—";
 data.peerInflation=evalResult?signed(evalResult.result[b].inflation,3)+" Pp.":"—";
 data.ownCustoms=evalResult?signed(evalResult.result[a].customs,3)+" Pp.":"—";
 data.peerCustoms=evalResult?signed(evalResult.result[b].customs,3)+" Pp.":"—";
 for(const o of s.regions){if(o.id===a)continue;const i=t.flows.find(x=>x.from===o.id&&x.to===a),e=t.flows.find(x=>x.from===a&&x.to===o.id);data["import-"+o.id]=money(i.value);data["export-"+o.id]=money(e.value);data["duty-"+o.id]=pct(i.duty);data["theirDuty-"+o.id]=pct(e.duty);data["deal-"+o.id]=T.pair(s,a,o.id).agreement?"Ja":"—";}
 const recent=s.diplomacy.events.filter(e=>e.msg.includes(W.byId[a].short+" ")||e.msg.includes(" "+W.byId[a].short+" ·")||e.msg.includes(" "+W.byId[a].short+" beendet")).slice(0,5);
 for(let i=0;i<5;i++){data["eventDate-"+i]=recent[i]?W.quarter(recent[i].q):"";data["event-"+i]=recent[i]?.msg||(i===0?"Noch keine Handelsereignisse dieser Region.":"");}
 return {data,pair,own,evalResult};
}
const tv=(key,data)=>'<span data-trade="'+key+'">'+escapeHTML(data[key]??"—")+'</span>';
function trade(){
 const s=A(),r=R(),a=r.id,b=tradePeer(),{data,pair,own}=tradeData(),v=k=>tv(k,data);
 const regionPick=(id,current,allow)=>'<select id="'+id+'" aria-label="Region auswählen">'+D.filter(x=>allow||x.id!==a).map(x=>'<option value="'+x.id+'" '+(x.id===current?"selected":"")+'>'+escapeHTML(x.name)+'</option>').join("")+'</select>';
 const rows=arr=>'<div class="panel-body"><dl class="metric-list finance-metrics">'+metricRows(arr.map(([label,key])=>[label,v(key)]))+'</dl></div>';
 const summary=financePanel("Handelsstrategie","Eigenständiger Entscheidungsmotor für Handelsbeziehungen",'<div class="panel-body"><label class="trade-field-label" for="trade-mode">Handelsmodus</label><select class="full" id="trade-mode"><option value="auto" '+(s.diplomacy.modes[a]==="auto"?"selected":"")+'>Autonom</option><option value="manual" '+(s.diplomacy.modes[a]==="manual"?"selected":"")+'>Manuell</option></select></div>'+rows([["Aktive Abkommen","agreements"],["Effektiver Ø Importzoll","avgDuty"],["Zolleinnahmen (nominale USD/Jahr)","customs"],["Globale zusätzliche Handelskosten","global"]]));
 const relation=financePanel("Handelsbeziehung",W.byId[a].name+' ↔ '+v("partner"),'<div class="panel-body">'+regionPick("trade-partner",b,false)+'</div>'+rows([["Importe real/Jahr","imports"],["Exporte real/Jahr","exports"],["Handelsbilanz real","balance"],["Importe aktuelle USD/Jahr","importsUSD"],["Exporte aktuelle USD/Jahr","exportsUSD"],["Eigener effektiver Importzoll","tariff"],["Importzoll des Partners","otherTariff"],["Politisches Vertrauen (Modell)","trust"],["Handelsabkommen","agreement"],["Handelsmodus des Partners","partnerMode"]]));
 const controls=financePanel("Zölle & Verhandlungen","Importzoll nur für ausgewählten Handelspartner",'<div class="panel-body"><div class="control"><div class="control-head"><label for="trade-extra">Eigener Zusatzimportzoll</label><strong class="current" id="trade-extra-now">'+pct(own.extra)+'</strong></div><input id="trade-extra" type="range" min="0" max="50" step="1" value="'+own.extra+'"><div class="range-labels"><span>0 %</span><span>50 %</span></div><p>Partner: '+v("otherExtra")+' zusätzlicher Importzoll. Eine eigene Änderung fixiert nur diese Richtung; der Partner kann reagieren. Eine Erhöhung beendet ein bestehendes Abkommen.</p><div class="baseline">'+v("linkMode")+'</div><button id="trade-unlock" class="btn full" '+(!own.manual?"disabled":"")+'>Eigene Beziehung automatisieren</button></div><div class="trade-actions"><button class="btn primary" id="trade-propose" '+(pair.agreement?"disabled":"")+'>Abkommen vorschlagen</button><button class="btn danger" id="trade-end" '+(!pair.agreement?"disabled":"")+'>Abkommen beenden</button></div><div class="hint trade-preview"><strong>'+v("preview")+'</strong><div>Bilateraler Handel: '+v("volume")+'</div></div></div>'+financeTable(["Modellimpuls","Eigene Region","Partner"],[["Wachstum",v("ownGrowth"),v("peerGrowth")],["Inflation",v("ownInflation"),v("peerInflation")],["Zolleinnahmen / BIP",v("ownCustoms"),v("peerCustoms")]])+'<p class="panel-body offline-note">Unmittelbare modellierte Impulse gegenüber dem heutigen Zustand; kein sicherer 2-Jahres-Verlauf. Der Partner kann ablehnen.</p>');
 const all=financePanel("Alle "+(D.length-1)+" Handelspartner","Aktuelle Modellraten · reale Jahresvolumina (2023-$) · wirksam ab nächstem Quartal",financeTable(["Partner","Importe","Exporte","Eig. Zoll","Part. Zoll","Abk."],D.filter(x=>x.id!==a).map(x=>['<button class="finance-link" data-trade-partner="'+x.id+'">'+escapeHTML(x.name)+'</button>',v("import-"+x.id),v("export-"+x.id),v("duty-"+x.id),v("theirDuty-"+x.id),v("deal-"+x.id)])));
 const history=financePanel("Handelsereignisse","Letzte Entscheidungen dieser Region",'<div class="panel-body trade-history">'+Array.from({length:5},(_,i)=>'<div class="event trade-event"><span>'+v("eventDate-"+i)+'</span><div>'+v("event-"+i)+'</div></div>').join("")+'</div>');
 return pageHead("Regionen",escapeHTML(W.byId[a].name),regionPick("region-select",a,true))+regionTabs("trade")+'<div class="layout equal trade-layout"><div class="stacked">'+summary+relation+controls+'</div><div class="stacked">'+all+history+'</div></div><p class="footnote">Handelsabkommen und politisches Vertrauen sind stilisierte Modellgrößen, keine realen geopolitischen Bewertungen. Ein Abkommen reduziert den allgemeinen bilateralen Zoll um 85 %; globale Friktionen bleiben bestehen.</p>';
}
function updateTradeView(){
 if(!$("trade-partner"))return;const {data,pair,own}=tradeData();
 document.querySelectorAll("[data-trade]").forEach(el=>changeText(el,data[el.dataset.trade]));
 const slider=$("trade-extra");if(document.activeElement!==slider&&!slider.dataset.dragging){slider.value=own.extra;changeText($("trade-extra-now"),pct(own.extra))}
 $("trade-unlock").disabled=!own.manual;$("trade-propose").disabled=pair.agreement;$("trade-end").disabled=!pair.agreement;
}

function lab(){let s=A();return pageHead("World Systems Lab","Verändere die Rahmenbedingungen deiner Welt. Beobachte die Folgen.",'<button class="btn" id="fork-lab">＋ Alternative Zeitlinie</button>')+
 '<div class="hint">Tipp: Zweige zuerst eine Zeitlinie ab, bevor du ein Experiment startest. So kannst du deine neue Welt mit der ursprünglichen vergleichen.</div><section class="panel">'+panelHead("Globale Parameter","Jede Stellschraube wirkt auf alle Regionen",'<button class="btn small" id="reset-globals">Startwerte</button>')+'<div class="panel-body"><div class="control-grid">'+W.GLOBAL_FIELDS.map(x=>control(x,s.globals[x.key],x.base,"global")).join("")+'</div></div></section><section class="panel" style="margin-top:16px">'+panelHead("Szenarien","Presets ändern die angegebenen Parameter in der aktiven Welt.")+'<div class="presets">'+PRESETS.map(([name,desc],i)=>'<button class="preset" data-preset="'+i+'"><strong>'+name+'</strong><span>'+desc+'</span></button>').join("")+'</div></section><div class="layout equal" style="margin-top:16px"><section class="panel">'+panelHead("Voraussichtliche BIP-Entwicklung","Modellprojektion über 5 Jahre · keine Vorhersage")+'<div class="chart-wrap"><canvas id="lab-chart"></canvas></div></section>'+events(s)+'</div>';
}
function worldSelect(id,sel){return '<select id="'+id+'" aria-label="Zeitlinie '+id.slice(-1)+'">'+db.scenarios.map(s=>'<option value="'+escapeHTML(s.id)+'" '+(s.id===sel?"selected":"")+'>'+escapeHTML(s.name)+'</option>').join("")+'</select>'}
const COMPARE_KEYS=["gdp","growth","inflation","unemployment","debt","trade","energyPrice","foodPrice","emissions","clean","temp","gdpPC"];
function compareData(S,T){
 const a=W.aggregate(S),b=W.aggregate(T),same=a.q===b.q,matched=Math.min(a.q,b.q),am=S.history.find(h=>h.q===matched),bm=T.history.find(h=>h.q===matched);
 return {a,b,same,matched,matchable:!!(am&&bm),x:am&&bm?am:a,y:am&&bm?bm:b,date:same?"Gleicher Stichtag":am&&bm?"Letzter gemeinsamer Stichtag · "+W.quarter(matched):"Unterschiedliche Stichtage – kein direkter Vergleich",
 note:same?"Gleicher Simulationszeitpunkt: "+W.quarter(a.q):"A: "+W.quarter(a.q)+" · B: "+W.quarter(b.q)+" – zum Vergleich Zeit angleichen."};
}
function compareCells(key,c){const m=METRICS[key],a=m.val(c.x),b=m.val(c.y),delta=b-a;return [Number.isFinite(a)?m.fmt(c.x):"—",Number.isFinite(b)?m.fmt(c.y):"—",c.matchable&&Number.isFinite(delta)?signed(delta,key==="gdp"?2:key==="temp"?3:1)+" "+(m.unit==="%"?"Pp.":m.unit):"—"]}
function updateComparison(){let S=getS(compareA),T=getS(compareB);if(!S||!T||!$("compare-table"))return;let c=compareData(S,T);
 changeText($("compare-note"),c.note);changeText($("compare-date"),c.date);$("align-worlds").disabled=c.same;
 $("compare-table").querySelectorAll("tr[data-compare-key]").forEach(row=>compareCells(row.dataset.compareKey,c).forEach((v,i)=>changeText(row.cells[i+1],v)));
 $("compare-params")?.querySelectorAll("tr[data-param-key]").forEach(row=>{let key=row.dataset.paramKey,field=W.GLOBAL_FIELDS.find(x=>x.key===key);changeText(row.cells[1],f(S.globals[key],1)+field.unit);changeText(row.cells[2],f(T.globals[key],1)+field.unit)});
}
function comparison(){
 let S=getS(compareA)||db.scenarios[0],T=getS(compareB);
 if(!T||S.id===T.id)T=db.scenarios.find(s=>s.id!==S.id);
 if(!T)return pageHead("Zeitlinienvergleich","Kausale Experimente mit alternativen Welten")+'<section class="panel empty"><h3>Erstelle eine alternative Zeitlinie</h3><p>Zweige den aktuellen Stand ab. Ändere Parameter in einer der Welten und simuliere beide parallel.</p><button class="btn primary" id="fork-compare">＋ Erste Alternative erstellen</button></section>';
 compareA=S.id;compareB=T.id;
 let c=compareData(S,T),same=c.same;
 return pageHead("Zeitlinienvergleich","Vergleiche alternative Entwicklungen derselben Welt",'<button class="btn primary" id="fork-compare">＋ Zeitlinie</button>')+
 '<section class="panel"><div class="panel-heading"><div><h2>Zwei Welten</h2><p>Beide Zeitlinien bleiben unabhängig gespeichert.</p></div></div><div class="panel-body"><div class="compare-controls">'+worldSelect("compare-a",S.id)+worldSelect("compare-b",T.id)+'<button class="btn" id="align-worlds" '+(same?"disabled":"")+'>Zeit angleichen</button><button class="btn primary" id="both-year">Beide +1 Jahr</button><button class="btn" id="both-five">Beide +5 Jahre</button></div><div class="offline-note" id="compare-note">'+c.note+'</div></div></section>'+
 '<section class="panel" style="margin-top:16px">'+panelHead("Entwicklungsvergleich","Reale Simulationsverläufe",'<select class="map-select" id="compare-metric" aria-label="Vergleichskennzahl">'+opt(METRICS,comparisonMetric)+'</select>')+'<div class="chart-wrap"><canvas id="compare-chart"></canvas></div><div class="chart-legend"><span><i style="background:'+colorFor(S.id)+'"></i>'+escapeHTML(S.name)+'</span><span><i style="background:'+colorFor(T.id)+'"></i>'+escapeHTML(T.name)+'</span></div></section>'+
 '<section class="panel table-panel">'+panelHead("Kennzahlen")+'<p class="comparison-date" id="compare-date">'+c.date+'</p><div class="table-wrap" id="compare-table"><table><thead><tr><th>Kennzahl</th><th>'+escapeHTML(S.name)+'</th><th>'+escapeHTML(T.name)+'</th><th>Differenz B − A</th></tr></thead><tbody>'+COMPARE_KEYS.map(k=>'<tr data-compare-key="'+k+'"><td>'+METRICS[k].name+'</td>'+compareCells(k,c).map(v=>'<td>'+v+'</td>').join("")+'</tr>').join("")+'</tbody></table></div></section>'+
 '<section class="panel table-panel">'+panelHead("Parametervergleich","Aktuell geltende Einstellungen")+'<div class="table-wrap" id="compare-params"><table><thead><tr><th>Globale Stellschraube</th><th>'+escapeHTML(S.name)+'</th><th>'+escapeHTML(T.name)+'</th></tr></thead><tbody>'+W.GLOBAL_FIELDS.map(x=>'<tr data-param-key=+x.key+><td>'+x.name+'</td><td>'+f(S.globals[x.key],1)+x.unit+'</td><td>'+f(T.globals[x.key],1)+x.unit+'</td></tr>').join("")+'</tbody></table></div></section>';
}
function model(){return pageHead("Modell & Daten","Wie die simulierte Welt funktioniert")+'<div class="layout equal"><section class="panel">'+panelHead("Simulationskern","Quartalsbasiert · deterministisch")+'<div class="model-copy"><p>19 Wirtschaftsregionen und 342 gerichtete Handelsverbindungen. Seit v1.8: regionale Währungen, dynamische Wechselkurse, Devisenreserven und Kapitalströme. Jede Region verfügt über einen eigenen makroökonomischen Zustand, Politikhebel und Ressourcenprofil.</p><h3>Wachstum und Inflation</h3><p>Reales BIP entsteht aus produktivem Kapital, Erwerbstätigen, Humankapital, Technologie, Klima und Konjunktur. Das Demografiemodell v1.9 verschiebt 401 Quartals-Altersgruppen je Geschlecht exakt um ein Quartal. Geburten, altersabhängige Sterblichkeit, Familienförderung, Bildung, Kosten und paarweise Migration verändern die Bevölkerung und den Arbeitsmarkt. Entwicklung, Kinderüberleben und Familienplanung treiben den demografischen Übergang. Die Verhaltensparameter sind vereinfachte Annahmen, keine Bevölkerungsprognosen. Staatsausgaben erhalten öffentliche Leistungen mit Verzögerung und abnehmendem Grenznutzen. Der Leitzins wirkt mit Verzögerung. Inflation reagiert auf Nachfrage, Geldpolitik, Zölle und Preisänderungen bei Rohstoffen.</p><h3>Handel</h3><p>Jede Region bestimmt ihre Importnachfrage. Die Verteilung auf Lieferanten erfolgt mit einem Gravitationsmodell aus Wirtschaftsgröße, Entfernung, Wettbewerbsfähigkeit, Ressourcenprofil und beobachteten Exportquoten. Lieferkapazitäten begrenzen den Handel. Bilaterale Zölle verändern Importvolumen und Lieferantengewichte; Abkommen werden anhand eines gegenseitigen Modellnutzens verhandelt. Zolleinnahmen gehen nominal in den Haushalt ein. Jeder Export ist der Import einer anderen Region.</p><h3>Welt- und Regionalwerte</h3><p>Das globale BIP ist die Summe der regionalen realen BIP in konstanten 2023-US-Dollar. Globales Wachstum, Inflation und die globale Schuldenquote sind BIP-gewichtete Mittelwerte (Schulden nominal gewichtet ab v1.2); globale Arbeitslosigkeit ist bevölkerungsgewichtet. Handelsbilanz, Haushaltssaldo und Schulden einer Region werden als Anteil ihres BIP angegeben. Die globale Handelskennzahl ist dagegen die Summe der Exporte. Änderungen von Prozentwerten werden in Prozentpunkten (Pp.) angegeben.</p><h3>Haushalt</h3><p>Nominale Anleihebestände bilden die Schulden; feste Kupons erzeugen Zinszahlungen an modellierte Gläubiger. Fälligkeiten werden durch Neuemissionen refinanziert, Überschüsse tilgen Schulden oder erhöhen die Liquiditätsreserve. Die Schuldenquote nutzt das nominale Jahres-BIP. Die Finanzdaten werden ab dem Start- bzw. Migrationsquartal modelliert; alte Verlaufspunkte bleiben unverändert.</p><h3>Klima & Ressourcen</h3><p>Globale Energie- und Nahrungsmittelpreise reagieren auf Nachfrage und Kapazität; technischer Fortschritt kann die landwirtschaftliche Ertragskapazität langfristig erhöhen. CO₂-Ausstoß hängt von Wirtschaftsleistung, Produktivität und Energiemix ab; ein abklingender Kohlenstoffbestand beeinflusst die Erwärmung logarithmisch und zeitverzögert. Klimaschäden beeinflussen Wachstum und Erträge. Dies ist ein stark reduziertes Klimamodell.</p><h3>Politik und Gesellschaft</h3><p>Fünf modellierte Bevölkerungsgruppen ab 15 Jahren unterscheiden sich in wirtschaftlicher Lage, Interessen und Zufriedenheit. Ihre Präferenzen erzeugen ein dynamisches Meinungsbild und bei politischem Wettbewerb eine stilisierte Sitzverteilung. Koalitionen gewichten Ziele des Wirtschaftsmotors und die Budgetverteilung. Institutionelle Reformen verändern Kontrolle, Rechtsstaatlichkeit, Steuereffizienz und Investitionsumfeld über Jahrzehnte. Alle politischen Startwerte sind synthetische Modellannahmen; keine realen Wahlergebnisse.</p><h3>Modellgrenzen</h3><p>Autonome Politik vergleicht lokale Acht-Quartals-Szenarien; Finanzierungsstress kann Rettungskredite, Notfinanzierung und Umschuldungen auslösen. Keine einzelnen Unternehmen, separat in Fremdwährung emittierten Staatsanleihen, detaillierten Lieferketten oder vollständig kalibrierten Verhaltensgleichungen. Regionen werden aggregiert. Ergebnisse sind hypothetische Modellpfade und keine Prognosen oder Finanzberatung.</p></div></section><section class="panel">'+panelHead("Daten und Annahmen","Ausgangsjahr 2023")+'<div class="model-copy"><h3>Beobachtete Startgrößen</h3><p>Weltbank, World Development Indicators, feste Jahresbasis 2023: nominales BIP in USD, Bevölkerung, reales BIP-Wachstum, Inflation, Arbeitslosigkeit, Bevölkerungswachstum und Importquote. Länder einer Region werden aggregiert; fehlende Werte werden nicht einzeln imputiert, regionale Durchschnitte sind gewichtet. Inflation ist beim Start für Stabilität auf 25 % begrenzt.</p><p><a href="https://data.worldbank.org/" target="_blank" rel="noopener">World Bank Open Data ↗</a></p><h3>Demografie</h3><p>WDI 2023: geschlechtsgetrennte 5-Jahres-Altersgruppen bis 80+, Fertilität, Lebenserwartung, Säuglingssterblichkeit; fehlende Länderwerte werden aus der beobachteten regionalen Verteilung angenähert. Modelllogik orientiert sich am demografischen Übergang der Vereinten Nationen und den OECD-Befunden zur Familienpolitik.</p><p><a href="https://population.un.org/wpp/" target="_blank" rel="noopener">UN World Population Prospects ↗</a> · <a href="https://www.oecd.org/en/publications/society-at-a-glance-2024_918d8db3-en/full-report/fertility_748a5055.html" target="_blank" rel="noopener">OECD Fertilität ↗</a></p><h3>Geografie</h3><p>Natural Earth, Admin 0 Countries 1:110m. Öffentlich verfügbare Geodaten; vereinfachte Grenzen. Die Farben repräsentieren Modellregionen und keine politischen Positionen.</p><p><a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener">Natural Earth ↗</a></p><h3>Synthetische Modellparameter</h3><p>Schulden, Zinsniveau, Steuer- und Ausgabenquoten, Ressourcenprofile, CO₂-Ausstoß, Energiemix, Sektoranteile und Modellkoeffizienten sind plausible illustrative Annahmen, nicht vollständig beobachtete Werte. BIP nach dem Start in konstanten 2023-USD; keine laufende Aktualisierung aus dem Internet.</p><h3>Offline-Modus</h3><p>Die App speichert lokal im Browser (IndexedDB). Beim Wiederöffnen berechnet sie für die zuletzt aktive Welt die verstrichenen Quartale nach dem gewählten Zeitverhältnis, maximal 40 pro Abwesenheit. Inaktive Alternativen warten auf bewusste Simulation. Exportiere regelmäßig deine Welten als JSON.</p></div></section></div>'}
function updateTime(){
 const s=A();changeText($("date-label"),W.quarter(s.q));changeText($("world-label"),s.name);
 document.querySelectorAll("#scenario-list [data-world]").forEach(el=>{let w=getS(el.dataset.world);if(w)changeText(el.querySelector("small"),W.quarter(w.q))});
 let btn=$("play-btn");changeText(btn,playing?"❚❚":"▶");btn.setAttribute("aria-label",playing?"Simulation pausieren":"Simulation starten");btn.title=playing?"Simulation pausieren":"Simulation starten";
}
function scheduleDraw(){if(drawPending)return;drawPending=true;requestAnimationFrame(()=>{drawPending=false;drawAll()})}
const Geo=W.Geo;
let geoPartner="UKR";
const geoPeer=()=>geoPartner!==selected&&W.byId[geoPartner]?geoPartner:selected==="UKR"?"RUS":"UKR";
function geoData(){
 const s=A(),r=R(),a=r.id,b=geoPeer(),g=r.geo,p=Geo.relation(s,a,b),l=Geo.link(s,a,b),rev=Geo.link(s,b,a),v=F.stats(r);
 const d={partner:W.byId[b].name,phase:Geo.PHASES[p.phase],pact:Geo.PACTS[p.pact],tension:pct(p.tension*100),trust:pct(p.trust*100),progress:pct(p.peaceProgress*100),threat:pct(r.civic.threat*100),conflict:pct(r.civic.conflict*100),backlog:pct(g.backlog*100),isolation:pct(g.financialIsolation*100),defense:String(g.defensePartners),cooperation:String(g.coopPartners),commitment:pct(g.commitment),aidIn:money(F.usd(r,v.aidReceived,true)),aidOut:money(F.usd(r,v.aidGiven,true)),grantTo:money(l.lastGrant*4),grantFrom:money(rev.lastGrant*4),sanctionIn:f(rev.sanction,0)+" / 100",sanction:pct(l.sanction),aid:pct(l.aidTarget),manual:(l.sanctionManual?"Sanktionen manuell":"Sanktionen autonom")+" · "+(l.aidManual?"Hilfe manuell":"Hilfe autonom"),status:p.cooldown>0?"Weitere Initiative in "+p.cooldown+" Quartalen möglich.":"Neue diplomatische Initiative möglich."};
 for(const x of D.filter(x=>x.id!==a)){const p=Geo.relation(s,a,x.id);d["phase-"+x.id]=Geo.PHASES[p.phase];d["tension-"+x.id]=pct(p.tension*100);d["pact-"+x.id]=p.pact==="defense"?"Sicherheit":p.pact==="cooperation"?"Kooperation":"—";d["sanction-"+x.id]=String(Geo.link(s,a,x.id).sanction)+"/"+Geo.link(s,x.id,a).sanction;}
 return d;
}
function geoPage(){
 const s=A(),r=R(),a=r.id,b=geoPeer(),g=r.geo,l=Geo.link(s,a,b),d=geoData(),v=k=>'<span data-geo="'+k+'">'+escapeHTML(d[k])+'</span>';
 const pick=(id,current,exclude)=>'<select id="'+id+'" aria-label="Region wählen">'+D.filter(x=>x.id!==exclude).map(x=>'<option value="'+x.id+'" '+(x.id===current?"selected":"")+'>'+escapeHTML(x.name)+'</option>').join("")+'</select>';
 const rows=arr=>'<div class="panel-body"><dl class="metric-list finance-metrics">'+metricRows(arr.map(([label,key])=>[label,v(key)]))+'</dl></div>';
 const summary=financePanel("Außenpolitische Lage","Regionale Modellindizes · keine aktuellen Messwerte",rows([["Äußere Bedrohung","threat"],["Konfliktbelastung","conflict"],["Finanzielle Isolation","isolation"],["Wiederaufbaubedarf","backlog"],["Sicherheitsabkommen","defense"],["Kooperationspakte","cooperation"],["Zusätzlicher Verteidigungsbedarf (% BIP)","commitment"],["Zivile Hilfseinnahmen / Jahr","aidIn"],["Zivile Auslandshilfe / Jahr","aidOut"]])+'<div class="panel-body"><label for="geo-mode">Außenpolitische Entscheidungen</label><select id="geo-mode"><option value="auto" '+(g.mode==="auto"?"selected":"")+'>Autonome Regierung</option><option value="manual" '+(g.mode==="manual"?"selected":"")+'>Manuelle Außenpolitik</option></select><p class="offline-note">Autonome Regierungen prüfen Sanktionen und Partnerschaften jährlich. Manuelle Einzelmaßnahmen bleiben bestehen, bis du die Automatik freigibst.</p></div>');
 const relation=financePanel("Bilaterale Beziehung","Aktiver Partner",'<div class="panel-body">'+pick("geo-partner",b,a)+'</div>'+rows([["Status","phase"],["Vertrauen","trust"],["Spannungen","tension"],["Abkommen","pact"],["Verhandlungsfortschritt","progress"],["Sanktionen des Partners","sanctionIn"],["Hilfe an Partner / Jahr","grantTo"],["Hilfe vom Partner / Jahr","grantFrom"]])+'<div class="panel-body geo-actions"><button class="btn" id="geo-dialogue">Vermittlung</button><button class="btn primary" id="geo-peace">Friedensgespräche anbieten</button><small id="geo-status">'+v("status")+'</small><button class="btn" id="geo-cooperate">Kooperationspakt vorschlagen</button><button class="btn" id="geo-defense">Sicherheitsabkommen vorschlagen</button><button class="btn" id="geo-end">Pakt beenden</button><p class="offline-note">Ein Pakt setzt Vertrauen und Zustimmung voraus. Sicherheitsabkommen erhöhen Abschreckung, aber auch Verteidigungsbedarf. Waffenruhe entsteht durch Verhandlungsfortschritt, nicht per Knopfdruck.</p></div>');
 const controls=financePanel("Wirtschaftliche Außenpolitik","Gegenüber "+v("partner"),'<div class="panel-body political-controls"><label for="geo-sanction">Sanktionsstärke · 0–100</label><strong id="geo-sanction-now">'+pct(l.sanction)+'</strong><input id="geo-sanction" type="range" min="0" max="100" step="5" value="'+l.sanction+'"><p class="offline-note">Dämpft Handel und neue gegenseitige Finanzierungen; bestehende Anleihen bleiben bestehen. Keine Zolleinnahmen.</p><label for="geo-aid">Zivile Hilfszusage · % des eigenen BIP/Jahr</label><strong id="geo-aid-now">'+pct(l.aidTarget)+'</strong><input id="geo-aid" type="range" min="0" max="1" step=".1" value="'+l.aidTarget+'"><p class="offline-note">Zahlungen sind durch Empfängerbedarf und eigene Finanzlage begrenzt. Sie werden im Haushalt beider Regionen verbucht und unterstützen Infrastruktur, Gesundheit und Wiederaufbau.</p><small>'+v("manual")+'</small><button id="geo-unlock" class="btn full">Bilaterale Automatik freigeben</button></div>');
 const all=financePanel("Internationale Beziehungen","Sanktionsindex: eigene / fremde Maßnahmen",'<div class="geo-table">'+financeTable(["Region","Spannung","Status","Sanktionen"],D.filter(x=>x.id!==a).map(x=>['<button class="finance-link" data-geo-peer="'+x.id+'">'+escapeHTML(x.name)+'</button>',v("tension-"+x.id),v("phase-"+x.id),v("sanction-"+x.id)]))+'</div>');
 return pageHead("Geopolitik",escapeHTML(W.byId[a].name)+" · Diplomatie, Sicherheit & Wiederaufbau",pick("region-select",a))+regionTabs("geo")+'<div class="layout equal"><div class="stacked">'+summary+relation+controls+'</div><div class="stacked">'+all+financePanel("Ereignisse","Letzte internationale Entwicklungen",'<div id="geo-events" class="panel-body"></div>')+'</div></div><p class="footnote">Ausgangslage 2023: Russland–Ukraine als eigener Konflikt. Beziehungen, Sanktionen und Friedensverläufe sind synthetische Szenarien; keine Prognosen oder Simulation konkreter militärischer Operationen.</p>'+(s.regionSplitQ!==undefined?'<p class="footnote">Ukraine und übriges Europa wurden am '+W.quarter(s.regionSplitQ)+' getrennt. Ihre zuvor gemeinsamen Regionalwerte bleiben im Altstand erhalten.</p>':'');
}
function updateGeo(force=false){
 const r=R(),s=A(),b=geoPeer(),p=Geo.relation(s,r.id,b),l=Geo.link(s,r.id,b),d=geoData();
 document.querySelectorAll("[data-geo]").forEach(el=>changeText(el,d[el.dataset.geo]));
 for(const [id,value] of [["geo-mode",r.geo.mode],["geo-sanction",l.sanction],["geo-aid",l.aidTarget]]){const el=$(id);if(el&&(force||(!el.dataset.dragging&&document.activeElement!==el))){el.value=value;if(id!=="geo-mode")changeText($(id+"-now"),pct(value));}}
 for(const [id,disabled] of [["geo-dialogue",p.cooldown>0],["geo-peace",p.phase!=="conflict"||p.cooldown>0],["geo-end",p.pact==="none"]])if($(id))$(id).disabled=disabled;
 const events=$("geo-events");if(events){const html=s.geo.events.slice(0,12).map(e=>'<p class="geo-event"><small>'+W.quarter(e.q)+'</small> '+escapeHTML(e.msg)+'</p>').join("")||'<p class="muted">Noch keine neuen Ereignisse.</p>';if(events._content!==html){events.innerHTML=html;events._content=html;}}
}

const FX=W.FX;
const localMoney=(r,v)=>{const a=v*FX.meta(r.id).base,code=FX.meta(r.id).code,n=Math.abs(a);return (n>=1e6?f(a/1e6,2)+" Brd.":n>=1000?f(a/1000,2)+" Bio.":f(a,1)+" Mrd.")+" "+code};
let fxPartner="USA";
const fxPeer=()=>fxPartner!==selected&&W.byId[fxPartner]?fxPartner:selected==="USA"?"EUR":"USA";
const rateFmt=x=>!Number.isFinite(x)?"—":Math.abs(x)>1e8||Math.abs(x)<.00001&&x!==0?x.toExponential(3):x.toLocaleString("de-DE",{maximumSignificantDigits:6});
function fxData(){
 const s=A(),r=R(),x=r.fx,other=s.regions.find(r=>r.id===fxPeer()),d=FX.meta(r.id),m=FX.meta(other.id),fl=x.flows,n=FX.usdGDP(r);
 const out={name:d.name,code:d.code,regime:FX.REGIMES[x.regime],usdQuote:"1 USD = "+rateFmt(d.base/x.value)+" "+d.code,quote:"1 "+d.code+" = "+rateFmt(FX.quote(r,other))+" "+m.code,reverseQuote:"1 "+m.code+" = "+rateFmt(FX.quote(other,r))+" "+d.code,index:f(100*x.value,1),effective:f(100*x.effective,1),change:signed(FX.change(r))+" %",reserve:money(x.reserves),months:f(x.months,1)+" Mon.",nominal:money(n),nominalLocal:localMoney(r,F.nominal(r)),debtLocal:localMoney(r,F.total(r.finance)),debtUSD:money(F.usd(r,F.total(r.finance))),rate:pct(r.policy.rate),effRate:pct(r.effRate),risk:pct(x.risk*100),pass:signed(x.importInflation)+" Pp.",liquidity:signed(x.liquidityImpulse)+" Pp.",open:pct(x.open),target:r.id==="USA"||x.regime==="float"?"—":rateFmt(d.base/x.target)+" "+d.code+"/USD",decision:x.decision,valuation:money(x.valuation),currentGDP:pct(400*fl.current/(r.finance.last.gdp*FX.flowRate(r))),pressure:signed(x.lastPressure)+" %",regimeRisk:x.crisisQ>0?"Währungskrise / Übergang":"Keine akute Währungskrise",monetary:r.gov.mode==="auto"?"Fiskalmotor autonom":"Fiskalmotor manuell",asof:W.quarter(s.q)+(s.q===s.currency.startQ?" · Ausgangswerte":" · letztes Quartal")};
 for(const k of ["trade","interest","aid","current","bonds","portfolio","net","intervention"])out["flow-"+k]=money(fl[k]);
 for(const a of s.regions){const meta=FX.meta(a.id);out["index-"+a.id]=f(100*a.fx.value,1);out["rate-"+a.id]=rateFmt(FX.quote(r,a));out["real-"+a.id]=f(100*a.fx.effective,1);out["months-"+a.id]=f(a.fx.months,1);out["nominal-"+a.id]=money(FX.usdGDP(a));out["code-"+a.id]=meta.code;}
 return out;
}
function currencyPage(){
 const s=A(),r=R(),x=r.fx,d=fxData(),meta=FX.meta(r.id),v=k=>'<span data-fx="'+k+'">'+escapeHTML(d[k]??"—")+'</span>';
 const pick=(id,current,exclude)=>'<select id="'+id+'" aria-label="Region wählen">'+D.filter(z=>z.id!==exclude).map(z=>'<option value="'+z.id+'" '+(z.id===current?"selected":"")+'>'+escapeHTML(z.name)+'</option>').join("")+'</select>';
 const select=(id,opts,current,disable=false)=>'<select id="'+id+'" '+(disable?"disabled":"")+'>'+Object.entries(opts).map(([k,n])=>'<option value="'+k+'" '+(k===current?"selected":"")+'>'+n+'</option>').join("")+'</select>';
 const rows=arr=>'<div class="panel-body"><dl class="metric-list finance-metrics fx-metrics">'+metricRows(arr.map(([label,key])=>[label,v(key)]))+'</dl></div>';
 const kpis=[["Kurswert (Index)","index","change"],["Realer effektiver Kurs","effective","usdQuote"],["Devisenreserven","reserve","months"],["Nominales BIP (USD)","nominal","regime"]].map(([label,key,detail])=>'<div class="kpi finance-kpi"><div class="k-label">'+label+'</div><div class="k-value">'+v(key)+'</div><div class="k-meta">'+v(detail)+'</div></div>').join("");
 const rates=financePanel("Devisenmarkt",meta.synthetic?"Modellwährungskorb · fiktive Einheit":r.id==="EUR"?"Euro-Proxy · EU als ein Währungsraum":"Historischer Referenzkurs 2023 · simulierte Zukunft",rows([["Wechselkurs pro USD","usdQuote"],["Kursregime","regime"],["Kursziel zum USD","target"],["Letzter Eingriff","decision"],["Währungsrisiko (Modell)","risk"],["Importpreiseffekt auf Inflation","pass"],["Liquiditätsimpuls der Intervention","liquidity"],["Ziel-Leitzins","rate"],["Effektiver Leitzins","effRate"],["Währungsstatus","regimeRisk"]])+'<div class="panel-body"><label for="fx-partner">Bilateraler Wechselkurs</label>'+pick("fx-partner",fxPeer(),r.id)+'<dl class="metric-list fx-metrics">'+metricRows([["Direkter Kurs",v("quote")],["Umgekehrter Kurs",v("reverseQuote")]])+'</dl></div>');
 const policy=financePanel("Zentralbank & Devisenpolitik","Die Fiskalautomatik darf unabhängig weiterlaufen.",'<div class="panel-body political-controls"><label for="fx-mode">Devisenpolitik</label>'+select("fx-mode",{auto:"Autonome Devisenpolitik",manual:"Manuelle Devisenpolitik"},x.mode)+'<label for="fx-regime">Wechselkursregime</label>'+select("fx-regime",r.id==="USA"?{anchor:FX.REGIMES.anchor}:{float:FX.REGIMES.float,managed:FX.REGIMES.managed,peg:FX.REGIMES.peg},x.regime,r.id==="USA")+'<p class="offline-note">Ein freier Wechselkurs reagiert auf Nachfrage. Gesteuertes Floating stabilisiert mit Reserven; eine feste Bindung benötigt genügend Devisen und kann scheitern.</p><label for="fx-target-adjust">Kursziel relativ zum aktuellen Währungswert</label><strong id="fx-target-adjust-now">+0,0 %</strong><input id="fx-target-adjust" type="range" min="-20" max="20" step="1" value="0"><button class="btn" id="fx-target-apply">Neues Kursziel festlegen</button><label for="fx-intervention">Zusätzliche Devisengeschäfte (% BIP/Jahr)</label><strong id="fx-intervention-now">'+signed(x.reserveOrder)+ '%</strong><input id="fx-intervention" type="range" min="-4" max="4" step=".5" value="'+x.reserveOrder+'"><p class="offline-note">Plus: USD-Reserven kaufen; Minus: USD-Reserven verkaufen. Der tatsächliche Betrag ist durch Reserven und Eingriffskapazität begrenzt. Käufe können die eigene Währung schwächen und Inflation fördern.</p><label for="fx-open">Kapitalverkehrsoffenheit</label><strong id="fx-open-now">'+pct(x.open)+'</strong><input id="fx-open" type="range" min="0" max="100" step="5" value="'+x.open+'"><p class="offline-note">Kontrollen bremsen Kapitalflucht, begrenzen aber auch ausländische Finanzierung. Bestehende Anleihen bleiben bestehen.</p><label for="fx-rate-mode">Zinspolitik</label>'+select("fx-rate-mode",{auto:"Zinspolitik der Regierungsautomatik",manual:"Leitzins selbst festlegen"},x.rateMode)+'<label for="fx-rate">Leitzins</label><strong id="fx-rate-now">'+f(r.policy.rate,2)+' %</strong><input id="fx-rate" type="range" min="0" max="25" step=".25" value="'+r.policy.rate+'"><small>'+v("monetary")+'</small><p class="offline-note">Eine Zinserhöhung stärkt tendenziell die Währung, verteuert aber Kredit und dämpft Nachfrage. Regime, Kapitalverkehr und Zinspolitik sind unabhängig von der Fiskalsteuerung.</p></div>');
 const external=financePanel("Externe Zahlungsströme",v("asof")+" · Mrd./Bio. USD, nicht annualisiert",rows([["Güterhandel (netto)","flow-trade"],["Zinsströme (netto)","flow-interest"],["Zivile Hilfe (netto)","flow-aid"],["Modell-Leistungsbilanz","flow-current"],["Annualisierte Leistungsbilanz / BIP","currentGDP"],["Staatsanleihen (netto)","flow-bonds"],["Übriger Kapitalfluss (Modell)","flow-portfolio"],["Devisenmarkt-Saldo","flow-net"],["Netto-Devisenkauf der Zentralbank","flow-intervention"],["FX-Bewertung ausländischer Anleihen","valuation"]])+'<p class="footnote">Positive Flüsse bedeuten Zufluss; positiver Zentralbankkauf erhöht die Reserven. Der Markt-Saldo ist ein Preissignal, keine vollständige Zahlungsbilanz.</p>');
 const valuations=financePanel("Währung & Staatsfinanzen","Bestände zum aktuellen Kurs",rows([["Nominales BIP in Landeswährung","nominalLocal"],["Nominales BIP in USD","nominal"],["Staatsschulden in Landeswährung","debtLocal"],["Staatsschulden in USD","debtUSD"]])+'<div class="panel-body"><button class="btn full" data-page="finance">Staatshaushalt öffnen ↗</button></div><p class="footnote">Eine Abwertung ändert den Dollarwert von in Landeswährung emittierten Anleihen – nicht deren lokalen Nennwert. Fremdwährungsschulden sind in dieser Version noch nicht separat modelliert.</p>');
 const graph=financePanel("Wechselkursentwicklung","Index 100 am Start des Währungsmodells",'<div class="chart-wrap"><canvas id="fx-chart" aria-label="Entwicklung der Wechselkurse"></canvas></div><div class="chart-legend"><span><i style="background:#178779"></i> Nominal ggü. USD</span><span><i style="background:#c27b3f"></i> Real effektiv</span></div>');
 const matrix=financePanel("Internationale Devisenkurse","Kurse: Einheiten je 1 "+meta.code,'<div class="geo-table fx-table">'+financeTable(["Währung","Kurs","Realindex","Reserven (Mon.)"],D.map(a=>['<button class="finance-link" data-fx-peer="'+a.id+'" '+(a.id===r.id?"disabled":"")+'>'+escapeHTML(FX.meta(a.id).code)+'</button>',v("rate-"+a.id),v("real-"+a.id),v("months-"+a.id)]))+'</div>');
 return pageHead("Währungen & Devisen",escapeHTML(W.byId[r.id].name)+" · "+escapeHTML(meta.name),pick("region-select",r.id))+regionTabs("currency")+'<div class="kpi-grid finance-kpis">'+kpis+'</div><div class="layout equal"><div class="stacked">'+rates+policy+external+valuations+'</div><div class="stacked">'+graph+matrix+financePanel("Währungsereignisse","Letzte Entwicklungen",'<div id="fx-events" class="panel-body"></div>')+'</div></div><p class="footnote">Kurs- und Reservenreferenzen aus 2023 bzw. Modellannahmen; Wechselkurse nach Modellstart sind keine Prognosen. Höherer nominaler Index = Aufwertung zum USD. Höherer realer Index = teurere eigene Waren im Vergleich zu Handelspartnern. '+(s.currency.startQ>0?"Währungsmodell ab "+W.quarter(s.currency.startQ)+": keine rückwirkend erfundenen Kurse.":"")+'</p>';
}
function updateCurrency(force=false){
 const r=R(),x=r.fx,d=fxData(),s=A();document.querySelectorAll("[data-fx]").forEach(el=>changeText(el,d[el.dataset.fx]));
 for(const [id,value] of [["fx-mode",x.mode],["fx-regime",x.regime],["fx-partner",fxPeer()],["fx-rate-mode",x.rateMode],["fx-rate",r.policy.rate],["fx-open",x.open],["fx-intervention",x.reserveOrder]]){const el=$(id);if(el&&(force||(!el.dataset.dragging&&document.activeElement!==el))){el.value=value;if(id==="fx-rate"||id==="fx-open"||id==="fx-intervention")changeText($(id+"-now"),(id==="fx-intervention"?signed(value):f(value,id==="fx-rate"?2:0))+" %");}}
 if($("fx-intervention"))$("fx-intervention").disabled=r.id==="USA"||x.regime==="peg";
 const targetDisabled=r.id==="USA"||x.regime==="float";for(const id of ["fx-target-adjust","fx-target-apply"])if($(id))$(id).disabled=targetDisabled;
 const events=$("fx-events");if(events){const html=s.currency.events.slice(0,12).map(e=>'<p class="geo-event"><small>'+W.quarter(e.q)+'</small> '+escapeHTML(e.msg)+'</p>').join("")||'<p class="muted">Noch keine Währungsereignisse.</p>';if(events._content!==html){events.innerHTML=html;events._content=html;}}
}

function refreshLive(){
 // Quarterly ticks deliberately never rebuild the view or its interactive controls.
 const s=A();updateTime();
 if(page==="overview"){updateKpis(s);updateRegionDetails(R());updateMetricRows($("resources-live"),resources(W.aggregate(s)));updateTable(s);updateChartContext();updateEvents(s);}
 else if(page==="economy"){updateRegionDetails(R());updatePartners(s,R());updateGov();syncLivePolicy();}
 else if(page==="finance"){updateFinance();updateGov();syncLivePolicy();}
 else if(page==="trade")updateTradeView();
 else if(page==="structure")updateStructure();
 else if(page==="politics")updatePolitics();
 else if(page==="geo")updateGeo();
 else if(page==="currency")updateCurrency();
 else if(page==="lab")updateEvents(s);
 else if(page==="compare")updateComparison();
 scheduleDraw();
}
function syncControls(scope){let fields=scope==="global"?W.GLOBAL_FIELDS:W.POLICY_FIELDS,values=scope==="global"?A().globals:R().policy;
 for(const field of fields){let input=$(scope+"-"+field.key);if(input){input.value=values[field.key];changeText($("value-"+scope+"-"+field.key),inputFmt(field,values[field.key]));}}
}
function render(){
 clearMapTip(true);renderNav();const main=$("main-content");main.innerHTML=({overview,economy,finance,trade,structure:structurePage,politics:politicsPage,geo:geoPage,currency:currencyPage,lab,compare:comparison,model}[page]||overview)();if($("events-live"))$("events-live")._eventContent=eventContent(A());updateChartContext();updateGov();if(page==="politics")updatePolitics();if(page==="geo")updateGeo();if(page==="currency")updateCurrency();if(page==="structure")updateStructure();scheduleDraw();
}
function setPage(p){if(!["trade","structure","politics","geo","currency"].includes(p)&&!NAV.some(n=>n[0]===p))return;if(page!==p){page=p;render()}window.scrollTo({top:0,behavior:"instant"})}
function selectRegion(id,go=false){if(!D.some(d=>d.id===id))return;selected=id;if(go){setPage("economy");return;}if(page==="overview"){updateChartScopeOption();refreshLive();}else render()}
function switchWorld(id){if(!getS(id)||id===db.active)return;stop();db.active=id;db.carry=0;render();saveSoon();}
function advance(n,toast=false){W.step(A(),n);refreshLive();saveSoon();if(toast)notify("Zeitsprung: "+n+" Quartale · "+W.quarter(A().q))}
function stop(){playing=false;clearInterval(timer);timer=null;if($("play-btn"))updateTime()}
function start(){if(playing)return;playing=true;updateTime();timer=setInterval(()=>advance(1),Math.max(220,1600/speed))}
function inputFmt(fld,v){return f(v,Number.isInteger(fld.step)?0:fld.step===.25?2:1)+fld.unit}
function dialog(html){$("dialog-content").innerHTML=html;if($("dialog").open)$("dialog").close();$("dialog").showModal()}
function closeDialog(){if($("dialog").open)$("dialog").close()}
function forkDialog(){if(db.scenarios.length>=8){notify("Maximal 8 Zeitlinien. Entferne eine oder exportiere sie zuerst.");return;}
 stop();dialog('<h2>Alternative Zeitlinie</h2><p>Kopiere <strong>'+escapeHTML(A().name)+'</strong> im Zustand '+W.quarter(A().q)+'. Alle bisherigen Entwicklungen bleiben unverändert.</p><form id="fork-form"><label for="fork-name">Name</label><input id="fork-name" type="text" required maxlength="45" value="Experiment '+db.scenarios.length+'"><div class="dialog-actions"><button type="button" class="btn" data-close>Abbrechen</button><button type="submit" class="btn primary">Zeitlinie erstellen</button></div></form>');$("fork-name").select();
}
function forkNow(name){let parent=A(),id=uid();db.scenarios.push(W.fork(parent,name.trim().slice(0,45)||"Experiment",id));db.active=id;db.carry=0;compareA=parent.id;compareB=id;closeDialog();render();persist();notify("Alternative Zeitlinie erstellt.")}
function settings(){stop();dialog('<h2>Einstellungen</h2>'+updateSettingsHTML()+'<label for="offline-hours">Offline-Fortschritt der aktiven Welt</label><select id="offline-hours">'+[[0,"Deaktiviert"],[1,"1 Stunde = 1 Quartal"],[6,"6 Stunden = 1 Quartal"],[24,"1 Tag = 1 Quartal"],[168,"1 Woche = 1 Quartal"]].map(([v,n])=>'<option value="'+v+'" '+(db.settings.offlineHours===v?"selected":"")+'>'+n+'</option>').join("")+'</select><p class="offline-note">Beim nächsten Öffnen werden höchstens 40 Quartale nachberechnet. Standard: 1 realer Tag = 1 Quartal.</p><label>Spielstand</label><div class="setting-row"><button class="btn" id="export-btn">Exportieren ↓</button>'+(backup19Raw?'<button class="btn" id="export-backup19">Altstand vor 1.9 exportieren ↓</button>':"")+(backupRaw?'<button class="btn" id="export-backup">Altstand vor 1.8 exportieren ↓</button>':"")+(backup17Raw?'<button class="btn" id="export-backup17">Altstand vor 1.7 exportieren ↓</button>':"")+'<button class="btn" id="import-btn">Importieren ↑</button><button class="btn" id="rename-btn">Umbenennen</button><button class="btn" id="new-world">Neue Welt (2023)</button>'+(db.scenarios.length>1?'<button class="btn danger" id="delete-world">Aktive Welt löschen</button>':"")+'<button class="btn danger" id="reset-all">Alles zurücksetzen</button></div><p>Das Löschen von Browserdaten kann deine Spielstände entfernen. JSON-Exporte sichern die Welt unabhängig vom Gerät.</p><div class="dialog-actions"><button class="btn primary" data-close>Fertig</button></div>');renderUpdateStatus();}
function exportSave(raw=JSON.stringify(db,null,2),name="world-systems-lab"){const blob=new Blob([raw],{type:"application/json"}),u=URL.createObjectURL(blob),a=document.createElement("a");a.href=u;a.download=name+"-"+new Date().toISOString().slice(0,10)+".json";a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);notify("Spielstand exportiert.")}
function renameDialog(){dialog('<h2>Zeitlinie umbenennen</h2><form id="rename-form"><label for="rename-input">Name</label><input id="rename-input" type="text" maxlength="45" required value="'+escapeHTML(A().name)+'"><div class="dialog-actions"><button class="btn" type="button" data-close>Abbrechen</button><button class="btn primary">Speichern</button></div></form>')}
function confirmAction(title,msg,action){dialog('<h2>'+title+'</h2><p>'+msg+'</p><div class="dialog-actions"><button class="btn" type="button" data-close>Abbrechen</button><button class="btn danger" id="confirmed-action">Bestätigen</button></div>');$("confirmed-action").onclick=()=>{closeDialog();action();}}
function bindStatic(){
 document.addEventListener("click",e=>{
  let b=e.target.closest("button,[data-sort],tr[data-region]");if(!b)return;
  if(b.hasAttribute("data-close")){closeDialog();return}
  if(b.dataset.page){setPage(b.dataset.page);return}
  if(b.dataset.world){switchWorld(b.dataset.world);return}
  if(b.dataset.fxPeer){fxPartner=b.dataset.fxPeer;updateCurrency(true);$("fx-partner").scrollIntoView({block:"center",behavior:"smooth"});return}
  if(b.dataset.geoPeer){geoPartner=b.dataset.geoPeer;$("geo-partner").value=geoPartner;updateGeo(true);$("geo-partner").scrollIntoView({block:"center",behavior:"smooth"});return}
  if(b.dataset.tradePartner){tradePartner=b.dataset.tradePartner;$("trade-partner").value=tradePartner;updateTradeView();$("trade-partner").scrollIntoView({block:"center",behavior:"smooth"});return}
  if(b.dataset.finPartner){financePartner=b.dataset.finPartner;$("finance-partner").value=financePartner;updateFinance();$("finance-partner").scrollIntoView({block:"center",behavior:"smooth"});return}
  if(b.dataset.region){selectRegion(b.dataset.region);return}
  if(b.dataset.sort){let key=b.dataset.sort;sort={key,dir:sort.key===key?-sort.dir:(key==="name"?1:-1)};$("economy-table").innerHTML=tableHTML(A());return}
  if(b.dataset.zoom){let v=b.dataset.zoom;if(v==="reset"){zoom=1;center=[0,12]}else{zoom=W.clamp(zoom*(v==="in"?1.5:1/1.5),1,5);if(zoom>1){let d=W.byId[selected];center=[d.lon,d.lat]}}drawMap();return}
  if(b.dataset.preset!==undefined){let p=PRESETS[Number(b.dataset.preset)];for(const [k,v]of Object.entries(p[2]))W.global(A(),k,v);syncControls("global");refreshLive();saveSoon();notify(p[0]+" aktiviert.");return}
  switch(b.id){
   case "demo-policy-jump":$("demography-policy")?.scrollIntoView({block:"start",behavior:"smooth"});break;
   case "play-btn":playing?stop():start();break;
   case "step-btn":advance(1);break;case "year-btn":advance(4,true);break;
   case "fork-side":case "fork-lab":case "fork-compare":forkDialog();break;
   case "settings-btn":case "update-badge":settings();break;
   case "check-update":checkForUpdates(true);break;
   case "install-update":applyUpdate();break;
   case "geo-cooperate":case "geo-defense":{const result=W.Geo.propose(A(),selected,geoPeer(),b.id==="geo-defense"?"defense":"cooperation");notify(result.reason);updateGeo();saveSoon();break}
   case "geo-peace":{const result=W.Geo.peaceOffer(A(),selected,geoPeer());notify(result.reason);updateGeo();saveSoon();break}
   case "geo-dialogue":W.Geo.dialogue(A(),selected,geoPeer());updateGeo();saveSoon();break;
   case "geo-end":W.Geo.endPact(A(),selected,geoPeer());updateGeo();saveSoon();break;
   case "fx-target-apply":if(W.FX.target(A(),R(),+$("fx-target-adjust").value)){notify("Kursziel angepasst.");$("fx-target-adjust").value=0;changeText($("fx-target-adjust-now"),"+0,0 %");updateCurrency(true);saveSoon()}break;
   case "geo-unlock":W.Geo.clearManual(A(),selected,geoPeer());updateGeo();saveSoon();break;
   case "peace-dialogue":W.P.dialogue(A(),selected,securityPeer());updatePolitics();saveSoon();break;
   case "trade-propose":{const e=T.propose(A(),selected,tradePeer());notify(e.accepted?"Handelsabkommen geschlossen.":e.reason||"Abkommen nicht geschlossen.");updateTradeView();saveSoon();break}
   case "trade-end":T.end(A(),selected,tradePeer());updateTradeView();saveSoon();break;
   case "trade-unlock":T.link(A(),selected,tradePeer()).manual=false;updateTradeView();saveSoon();break;
   case "reset-budget":R().civic.budgetMode="manual";$("budget-mode").value="manual";R().finance.weights=F.initialWeights(R());F.BUDGET.forEach(([k])=>$("budget-"+k).value=R().finance.weights[k]);W.log(A(),W.byId[selected].short+" · Ausgabenverteilung zurückgesetzt.");updateFinance();saveSoon();break;
   case "reset-policy":R().gov.mode="manual";R().policy=W.defPolicy(W.byId[selected]);W.log(A(),W.byId[selected].short+" · Politik auf Startwerte zurückgesetzt.");syncControls("policy");refreshLive();saveSoon();break;
   case "reset-globals":A().globals={...W.GLOBAL_DEFAULT};W.log(A(),"Globale Parameter auf Startwerte zurückgesetzt.");syncControls("global");refreshLive();saveSoon();break;
   case "align-worlds":{let a=getS(compareA),b=getS(compareB);if(!a||!b)break;if(a.q<b.q)W.step(a,b.q-a.q);else W.step(b,a.q-b.q);refreshLive();saveSoon();notify("Zeitlinien angeglichen.");break}
   case "both-year":case "both-five":{let a=getS(compareA),b=getS(compareB);if(!a||!b||a.id===b.id)break;const n=b.id===a.id?0:b.id&&e.target.closest("button").id==="both-five"?20:4;W.step(a,n);W.step(b,n);refreshLive();saveSoon();notify("Beide Welten "+n+" Quartale weiterentwickelt.");break}
   case "export-btn":exportSave();break;case "export-backup19":if(backup19Raw)exportSave(backup19Raw,"world-systems-lab-vor-1.9");break;case "export-backup":if(backupRaw)exportSave(backupRaw,"world-systems-lab-vor-1.8");break;case "export-backup17":if(backup17Raw)exportSave(backup17Raw,"world-systems-lab-vor-1.7");break;
   case "import-btn":$("import-file").click();break;
   case "rename-btn":renameDialog();break;
   case "new-world":{if(db.scenarios.length>=8){notify("Maximal 8 Zeitlinien. Exportiere und entferne zuerst eine.");break;}const old=A().id,world=W.create("Neue Basiswelt");world.id=uid();db.scenarios.push(world);db.active=world.id;db.carry=0;compareA=old;compareB=world.id;closeDialog();render();persist();notify("Neue Welt erstellt; alte Welt bleibt erhalten.");break;}
   case "delete-world":confirmAction("Zeitlinie löschen?","Die aktive Welt <strong>"+escapeHTML(A().name)+"</strong> wird dauerhaft aus diesem Browser gelöscht.",()=>{db.scenarios=db.scenarios.filter(s=>s.id!==db.active);db.active=db.scenarios[0].id;compareA=db.active;compareB=db.scenarios[1]?.id||null;render();persist()});break;
   case "reset-all":confirmAction("Alle Welten zurücksetzen?","Alle Zeitlinien und Experimente werden gelöscht. Exportiere vorher deinen Spielstand, falls du ihn behalten möchtest.",()=>{saveBlocked=false;db={version:1,scenarios:[W.create()],active:"base",settings:{offlineHours:24},savedAt:Date.now(),carry:0};compareA="base";compareB=null;render();persist();notify("Neue Basiswelt erstellt.")});break;
  }
 });
 document.addEventListener("submit",e=>{if(e.target.id==="fork-form"){e.preventDefault();forkNow($("fork-name").value)}else if(e.target.id==="rename-form"){e.preventDefault();A().name=$("rename-input").value.trim().slice(0,45)||A().name;closeDialog();render();persist();}});
 document.addEventListener("pointerdown",e=>{if(e.target.matches("input[data-scope],input[data-budget],#trade-extra,#geo-sanction,#geo-aid,#fx-rate,#fx-open,#fx-intervention,#fx-target-adjust,#demo-family,#demo-open"))e.target.dataset.dragging="1"});
 document.addEventListener("pointerup",()=>document.querySelectorAll("[data-dragging]").forEach(el=>delete el.dataset.dragging));
 document.addEventListener("pointercancel",()=>document.querySelectorAll("[data-dragging]").forEach(el=>delete el.dataset.dragging));
 document.addEventListener("input",e=>{let t=e.target;if(t.id==="demo-family"||t.id==="demo-open"){changeText($(t.id+"-now"),pct(+t.value));return}if(["fx-rate","fx-open","fx-intervention","fx-target-adjust"].includes(t.id)){changeText($(t.id+"-now"),((t.id==="fx-target-adjust"||t.id==="fx-intervention")?signed(+t.value):f(+t.value,t.id==="fx-rate"?2:0))+" %");return}if(t.id==="geo-sanction"||t.id==="geo-aid"){changeText($(t.id+"-now"),pct(+t.value));return}if(t.id==="trade-extra"){changeText($("trade-extra-now"),pct(+t.value));return}if(t.dataset.budget){const weights={...R().finance.weights,[t.dataset.budget]:+t.value};document.querySelectorAll("[data-fin^=weight-]").forEach(el=>changeText(el,pct(F.shares(weights)[el.dataset.fin.slice(7)]*100)));return}if(t.dataset.scope){let fields=t.dataset.scope==="global"?W.GLOBAL_FIELDS:W.POLICY_FIELDS,field=fields.find(x=>x.key===t.dataset.key);$("value-"+t.dataset.scope+"-"+field.key).textContent=inputFmt(field,Number(t.value))}else if(t.id==="table-search"){search=t.value;$("economy-table").innerHTML=tableHTML(A())}});
 document.addEventListener("change",e=>{let t=e.target;if(t.id==="demo-family"||t.id==="demo-open"){W.Dem.setPolicy(A(),R(),t.id==="demo-family"?"familyShare":"openness",+t.value);updateStructure(true);saveSoon();return}if(["fx-open","fx-rate","fx-intervention"].includes(t.id)){if(t.id==="fx-open")W.FX.setOpen(A(),R(),+t.value);else if(t.id==="fx-intervention")W.FX.setIntervention(A(),R(),+t.value);else W.FX.setRate(A(),R(),+t.value);updateCurrency(true);saveSoon();return}if(t.id==="geo-sanction"||t.id==="geo-aid"){if(t.id==="geo-sanction")W.Geo.setSanction(A(),selected,geoPeer(),+t.value);else W.Geo.setAid(A(),selected,geoPeer(),+t.value);updateGeo();saveSoon();return}if(t.id==="trade-extra"){T.setExtra(A(),selected,tradePeer(),+t.value,true);updateTradeView();saveSoon();return}if(t.dataset.budget){R().civic.budgetMode="manual";$("budget-mode").value="manual";let weights=R().finance.weights;weights[t.dataset.budget]=+t.value;if(!Object.values(weights).some(x=>x>0)){weights[t.dataset.budget]=1;t.value=1;}W.log(A(),W.byId[selected].short+" · Ausgabenprioritäten angepasst.");saveSoon();updateFinance();return}if(t.dataset.scope){if(t.dataset.scope==="global")W.global(A(),t.dataset.key,+t.value);else W.policy(A(),selected,t.dataset.key,+t.value);saveSoon();refreshLive();return}
 switch(t.id){case "demo-mode":W.Dem.setPolicy(A(),R(),"mode",t.value);updateStructure(true);saveSoon();break;case "demo-partner":demoPeer=t.value;updateStructure(true);break;case "demo-metric":demoMetric=t.value;scheduleDraw();break;case "fx-mode":W.FX.setMode(A(),R(),t.value);updateCurrency(true);saveSoon();break;case "fx-rate-mode":W.FX.setRateMode(A(),R(),t.value);updateCurrency(true);saveSoon();break;case "fx-regime":W.FX.setRegime(A(),R(),t.value);updateCurrency(true);saveSoon();break;case "fx-partner":fxPartner=t.value;updateCurrency(true);break;case "geo-mode":W.Geo.setMode(A(),selected,t.value);updateGeo();saveSoon();break;case "geo-partner":geoPartner=t.value;updateGeo(true);break;case "political-mode":W.P.setPoliticalMode(A(),R(),t.value);updatePolitics();saveSoon();break;case "political-course":W.P.setCourse(A(),R(),t.value);updatePolitics();saveSoon();break;case "institution-reform":W.P.setReform(A(),R(),t.value);updatePolitics();saveSoon();break;case "budget-mode":R().civic.budgetMode=t.value;saveSoon();break;case "security-partner":securityPartner=t.value;updatePolitics();break;case "mobile-scenarios":switchWorld(t.value);break;case "speed-select":speed=+t.value;if(playing){stop();start()}break;case "map-metric":mapMetric=t.value;clearMapTip(true);updateTable(A());scheduleDraw();break;case "chart-scope":chartScope=t.value;$("chart-metric").innerHTML=opt(chartMetricSet(),chartMetrics[chartScope]);updateChartContext();scheduleDraw();break;case "chart-metric":chartMetrics[chartScope]=t.value;updateChartContext();scheduleDraw();break;case "compare-metric":comparisonMetric=t.value;drawAll();break;case "region-select":selectRegion(t.value);break;case "finance-currency":financeDisplay=t.value;updateFinance();break;case "finance-partner":financePartner=t.value;updateFinance();break;case "trade-partner":tradePartner=t.value;updateTradeView();$("trade-extra").value=T.link(A(),selected,tradePeer()).extra;changeText($("trade-extra-now"),pct(+$("trade-extra").value));break;case "trade-mode":A().diplomacy.modes[selected]=t.value;W.log(A(),W.byId[selected].short+" · Handelsmodus: "+(t.value==="auto"?"autonom":"manuell"));saveSoon();break;case "gov-mode":R().gov.mode=t.value;W.log(A(),W.byId[selected].short+" · Politikmodus: "+(t.value==="auto"?"autonom":"manuell"));saveSoon();updateGov();break;case "compare-a":compareA=t.value;if(compareB===compareA)compareB=db.scenarios.find(x=>x.id!==compareA)?.id;render();break;case "compare-b":compareB=t.value;if(compareA===compareB)compareA=db.scenarios.find(x=>x.id!==compareB)?.id;render();break;case "offline-hours":db.settings.offlineHours=+t.value;db.carry=0;persist();break;case "import-file":importSave(t);break;}
 });
 document.addEventListener("visibilitychange",()=>{if(document.hidden){stop();hiddenAt=Date.now();persist()}else if(hiddenAt){const n=catchup(hiddenAt);hiddenAt=null;if(n){refreshLive();notify(n+" Quartale Offline-Fortschritt.")}persist()}if(!document.hidden)checkForUpdates()});
 window.addEventListener("pagehide",()=>{persist()});window.addEventListener("resize",scheduleDraw);
}
async function importSave(input){let file=input.files[0];input.value="";if(!file)return;try{if(file.size>85e6)throw Error("Datei zu groß");let parsed=valid(JSON.parse(await file.text()));confirmAction("Spielstand importieren?","Der importierte Spielstand ersetzt alle aktuell gespeicherten Zeitlinien.",()=>{stop();saveBlocked=false;db=parsed;db.savedAt=Date.now();db.carry=0;compareA=db.scenarios[0].id;compareB=db.scenarios[1]?.id;render();persist();notify("Spielstand importiert.")});}catch(e){notify("Import fehlgeschlagen: "+e.message)}}
function mix(a,b,x){x=W.clamp(x,0,1);return "rgb("+a.map((v,i)=>Math.round(v+(b[i]-v)*x)).join(",")+")"}
function mapBounds(metric){let vals=A().regions.map(metric.val);return [Math.min(...vals),Math.max(...vals)]}
function mapColor(r,metric){let [lo,hi]=mapBounds(metric),v=metric.val(r);if(metric.div){let max=Math.max(Math.abs(lo),Math.abs(hi),.1);return v<0?mix([231,240,234],[175,88,72],-v/max):mix([231,240,234],[19,106,98],v/max)}
 let z=metric.log?(Math.log(Math.max(.01,v))-Math.log(Math.max(.01,lo)))/Math.max(.00001,Math.log(Math.max(.01,hi))-Math.log(Math.max(.01,lo))):(v-lo)/Math.max(.00001,hi-lo);
 return z<.5?mix([218,234,228],[132,191,180],z*2):mix([132,191,180],[24,103,99],(z-.5)*2);
}
function canvasSetup(c){if(!c)return null;let rect=c.getBoundingClientRect();if(!rect.width||!rect.height)return null;let dpr=Math.min(2,window.devicePixelRatio||1);let cw=Math.round(rect.width*dpr),ch=Math.round(rect.height*dpr);if(c.width!==cw)c.width=cw;if(c.height!==ch)c.height=ch;let ctx=c.getContext("2d");ctx.setTransform(dpr,0,0,dpr,0,0);return {ctx,w:rect.width,h:rect.height,dpr}}
function drawMap(){
 const c=$("world-map");if(!c)return;const set=canvasSetup(c);if(!set)return;const {ctx,w,h,dpr}=set;
 const m=MAPS[mapMetric],s=A(),[lo,hi]=mapBounds(m);
 const scale=Math.min((w-18)/360,(h-20)/148)*zoom;
 const P=(lon,lat)=>[w/2+(lon-(zoom===1?0:center[0]))*scale,h/2-(lat-(zoom===1?12:center[1]))*scale];
 ctx.clearRect(0,0,w,h);ctx.fillStyle="#edf5f5";ctx.fillRect(0,0,w,h);
 ctx.strokeStyle="#dceae9";ctx.lineWidth=.6;ctx.setLineDash([2,4]);for(let lat=-60;lat<=80;lat+=20){let p=P(-180,lat);ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.lineTo(...P(180,lat));ctx.stroke()}for(let lon=-180;lon<=180;lon+=30){ctx.beginPath();ctx.moveTo(...P(lon,-60));ctx.lineTo(...P(lon,84));ctx.stroke()}ctx.setLineDash([]);
 const lookup=Object.fromEntries(s.regions.map(r=>[r.id,r])),colors=Object.fromEntries(s.regions.map(r=>[r.id,mapColor(r,m)]));
 mapPaths=[];let selectedPaths=[];
 for(const [id,name,polys] of GEOGRAPHY){
  const r=lookup[id];if(!r)continue;let path=new Path2D();
  for(let poly of polys){let p=P(...poly[0]);path.moveTo(...p);for(let i=1;i<poly.length;i++)path.lineTo(...P(...poly[i]));path.closePath();}
  ctx.fillStyle=colors[id];ctx.fill(path);ctx.lineWidth=zoom>1?.8:.45;ctx.strokeStyle="#f2f8f6";ctx.stroke(path);mapPaths.push({path,id,name});if(id===selected)selectedPaths.push(path);
 }
 for(let path of selectedPaths){ctx.strokeStyle="#173f46";ctx.lineWidth=zoom>1?1.8:1;ctx.stroke(path)}
 if(mapMetric==="flows"){
  let t=W.tradeCalc(s).flows.filter(x=>x.from===selected||x.to===selected).sort((a,b)=>b.value-a.value).slice(0,9),max=t[0]?.value||1;
  for(let x of t){let a=W.byId[x.from],b=W.byId[x.to],u=P(a.lon,a.lat),v=P(b.lon,b.lat),dx=v[0]-u[0],dy=v[1]-u[1];ctx.beginPath();ctx.moveTo(...u);ctx.quadraticCurveTo((u[0]+v[0])/2-dy*.18,(u[1]+v[1])/2+dx*.18,...v);ctx.strokeStyle=x.from===selected?"#177c71bc":"#ba7843b8";ctx.lineWidth=.8+3*x.value/max;ctx.stroke()}
  for(let x of [selected,...new Set(t.flatMap(z=>[z.from,z.to]))]){let d=W.byId[x],p=P(d.lon,d.lat);ctx.beginPath();ctx.arc(...p,3,0,Math.PI*2);ctx.fillStyle=x===selected?"#143b47":"#3f827b";ctx.fill();}
 }
 // Show selected region's label at its economic centroid, with contrast.
 let loc=W.byId[selected],p=P(loc.lon,loc.lat),label=loc.short;
 if(p[0]>7&&p[0]<w-7&&p[1]>7&&p[1]<h-7){ctx.font="600 10px system-ui";let width=ctx.measureText(label).width+11;ctx.fillStyle="#173f46";ctx.beginPath();ctx.roundRect(p[0]-width/2,p[1]-9,width,18,4);ctx.fill();ctx.fillStyle="#fff";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(label,p[0],p[1]);}
 // Symmetric diverging ramp: endpoints now really match the rendered colors.
 let maxAbs=Math.max(Math.abs(lo),Math.abs(hi),.1);
 changeText($("map-min"),m.fmt(m.div?-maxAbs:lo));changeText($("map-max"),m.fmt(m.div?maxAbs:hi));$("map-ramp").classList.toggle("diverging",!!m.div);
 function pick(ev){let rc=c.getBoundingClientRect(),x=(ev.clientX-rc.left)*dpr,y=(ev.clientY-rc.top)*dpr;for(let i=mapPaths.length-1;i>=0;i--)if(ctx.isPointInPath(mapPaths[i].path,x,y))return mapPaths[i];return null}
 c.onpointermove=ev=>{if(ev.pointerType!=="mouse"||mapTipState?.pinned)return;let item=pick(ev);if(!item){clearMapTip();return;}showMapTip(item,false,ev)};
 c.onpointerleave=()=>{if(!mapTipState?.pinned)clearMapTip()};
 c.onclick=ev=>{let item=pick(ev);if(item){selectRegion(item.id);showMapTip(item,true,ev)}else clearMapTip()};
 updateMapTip();
}
function clearMapTip(immediate=false){clearTimeout(mapTipTimer);mapTipTimer=null;mapTipState=null;let tip=$("map-tip");if(tip){if(immediate)tip.classList.add("instant");tip.classList.remove("visible");tip.setAttribute("aria-hidden","true");if(immediate){void tip.offsetWidth;tip.classList.remove("instant")}}}
function showMapTip(item,pinned,ev){
 let tip=$("map-tip"),wrap=$("map-wrap");if(!tip||!wrap)return;clearTimeout(mapTipTimer);let rc=wrap.getBoundingClientRect(),y=ev.clientY-rc.top;
 mapTipState={id:item.id,pinned,atTop:y>85};updateMapTip();
 tip.classList.remove("at-bottom","hover-tip");if(pinned){tip.classList.toggle("at-bottom",!mapTipState.atTop);tip.style.left="50%";tip.style.top="";}else{tip.classList.add("hover-tip");let half=Math.min(tip.offsetWidth/2+8,rc.width/2);tip.style.left=W.clamp(ev.clientX-rc.left,half,rc.width-half)+"px";tip.style.top=Math.max(ev.clientY-rc.top-22,50)+"px";}
 tip.setAttribute("aria-hidden","false");tip.classList.add("visible");
 if(pinned)mapTipTimer=setTimeout(()=>clearMapTip(),3000);
}
function updateMapTip(){
 if(!mapTipState)return;let tip=$("map-tip"),r=A().regions.find(r=>r.id===mapTipState.id);if(!tip||!r)return;let m=MAPS[mapMetric],name=W.byId[r.id].name;
 changeText(tip,name+" · "+(mapMetric==="flows"?"BIP pro Kopf":m.name)+": "+m.fmt(m.val(r)));
}
function niceStep(span){let raw=Math.max(.000001,span)/4,p=Math.pow(10,Math.floor(Math.log10(raw))),v=raw/p;return (v<1.6?1:v<3.5?2:v<7.5?5:10)*p}
function chart(id,series,unit=""){const c=$(id);if(!c)return;const set=canvasSetup(c);if(!set)return;const {ctx,w,h}=set;let pts=series.flatMap(s=>s.points).filter(p=>Number.isFinite(p.y)&&Number.isFinite(p.x));if(!pts.length)return;
 let x0=Math.min(...pts.map(x=>x.x)),x1=Math.max(...pts.map(x=>x.x));if(x0===x1){x0-=1;x1+=1}
 let y0=Math.min(...pts.map(x=>x.y)),y1=Math.max(...pts.map(x=>x.y));let delta=Math.max(y1-y0,.04*Math.max(Math.abs(y0),Math.abs(y1),1));let tick=niceStep(delta*1.25);y0=Math.floor((y0-delta*.10)/tick)*tick;y1=Math.ceil((y1+delta*.10)/tick)*tick;if(y1===y0)y1+=tick;
 const pad={l:50,r:13,t:12,b:26},cw=w-pad.l-pad.r,ch=h-pad.t-pad.b;
 if(cw<1||ch<1)return;const X=x=>pad.l+(x-x0)/(x1-x0)*cw,Y=y=>pad.t+(y1-y)/(y1-y0)*ch;
 ctx.clearRect(0,0,w,h);ctx.font="10px system-ui";ctx.textBaseline="middle";ctx.lineWidth=1;ctx.textAlign="right";
 let dec=tick<.01?3:tick<.1?2:tick<1?1:0;
 for(let v=y0,i=0;v<=y1+tick*.1&&i<12;v+=tick,i++){let py=Y(v);ctx.strokeStyle="#e1eaea";ctx.beginPath();ctx.moveTo(pad.l,py);ctx.lineTo(w-pad.r,py);ctx.stroke();ctx.fillStyle="#71868b";ctx.fillText(f(v,dec),pad.l-6,py)}
 ctx.textAlign="center";ctx.textBaseline="top";let count=w<420?3:5;
 for(let i=0;i<count;i++){let q=Math.round(x0+(x1-x0)*i/(count-1));if(q<0)continue;let px=X(q);ctx.fillStyle="#71868b";let dt=W.quarter(q).split(" · ");ctx.fillText((x1-x0<=8?dt[0].slice(2)+" "+dt[1]:dt[0]),px,h-pad.b+7)}
 ctx.fillStyle="#71868b";ctx.textAlign="left";ctx.textBaseline="top";if(unit)ctx.fillText(unit,1,1);
 for(let s of series){let points=s.points.filter(p=>Number.isFinite(p.y)&&Number.isFinite(p.x));if(!points.length)continue;ctx.strokeStyle=s.color;ctx.fillStyle=s.color;ctx.lineWidth=s.dash?1.8:2.3;ctx.setLineDash(s.dash?[5,4]:[]);ctx.beginPath();points.forEach((p,i)=>{i?ctx.lineTo(X(p.x),Y(p.y)):ctx.moveTo(X(p.x),Y(p.y))});ctx.stroke();ctx.setLineDash([]);let last=points[points.length-1];ctx.beginPath();ctx.arc(X(last.x),Y(last.y),3.2,0,Math.PI*2);ctx.fill()}
}
function historyPoints(history,m,id){return history.filter(x=>!id||(x.regions?.[id]&&(id!=="NEU"||x.regions?.UKR))).map(x=>({x:x.q,y:m.val(id?x.regions[id]:x)})).filter(p=>Number.isFinite(p.y))}
function projection(s,n){let next=W.clone({...s,history:[s.history[s.history.length-1]],events:[]});W.step(next,n);return next.history.filter(x=>x.q>=s.q)}
function drawAll(){drawMap();let s=A(),h=s.history;
 if($("main-chart")){let m=chartMetricSet()[chartMetrics[chartScope]],id=chartScope==="region"?selected:undefined;chart("main-chart",[{color:"#178779",points:historyPoints(h,m,id)},{color:"#89b7b0",dash:true,points:historyPoints(projection(s,8),m,id)}],m.unit)}
 if($("demo-chart")){const m=REGION_METRICS[demoMetric];chart("demo-chart",[{color:"#178779",points:historyPoints(h,m,selected)}],m.unit)}
 if($("fx-chart")){chart("fx-chart",[{color:"#178779",points:historyPoints(h,REGION_METRICS.fxIndex,selected)},{color:"#c27b3f",points:historyPoints(h,REGION_METRICS.fxReal,selected)}],"Index")}
 if($("region-chart1")){chart("region-chart1",[{color:"#178779",points:historyPoints(h,METRICS.gdp,selected)},{color:"#89b7b0",dash:true,points:historyPoints(projection(s,8),METRICS.gdp,selected)}],"Bio. $")}
 if($("region-chart2")){chart("region-chart2",[{color:"#178779",points:historyPoints(h,METRICS.inflation,selected)},{color:"#c27b3f",points:historyPoints(h,METRICS.unemployment,selected)}],"%")}
 if($("lab-chart")){let m=METRICS.gdp;chart("lab-chart",[{color:"#178779",points:historyPoints(h.slice(-16),m)},{color:"#89b7b0",dash:true,points:historyPoints(projection(s,20),m)}],m.unit)}
 if($("compare-chart")){let a=getS(compareA),b=getS(compareB),m=METRICS[comparisonMetric];if(a&&b)chart("compare-chart",[{color:colorFor(a.id),points:historyPoints(a.history,m)},{color:colorFor(b.id),points:historyPoints(b.history,m)}],m.unit)}
}

// App releases (GitHub Pages): check the deployed version, never stale repo metadata.
// A waiting service worker is activated only after an explicit update request while
// this app is open. An already-loaded shell can silently activate its matching worker.
let registration=null, updateTask=null, updateWorker=null, applyingUpdate=false, reloadingUpdate=false;
let updateInfo={status:"idle",version:null,notes:"",message:"Noch nicht geprüft.",lastCheck:null,notified:null};
const monitoredWorkers=new WeakSet();
function updateSettingsHTML(){return '<div class="update-settings"><div class="update-version-row"><label>App-Version</label><strong>v'+APP_VERSION+'</strong></div><p id="update-status" role="status"></p><div class="setting-row"><button class="btn" id="check-update">Nach Updates suchen</button><button class="btn primary" id="install-update" hidden>Update laden</button></div></div>'}
function renderUpdateStatus(){
 let available=!!updateInfo.version&&updateInfo.version!==APP_VERSION, badge=$("update-badge");
 if(badge){badge.hidden=!available;badge.title=available?"App-Update "+updateInfo.version+" verfügbar":"App-Updates";}
 let status=$("update-status");if(status)changeText(status,updateInfo.message+(updateInfo.lastCheck?" · "+new Date(updateInfo.lastCheck).toLocaleTimeString("de-DE",{hour:"2-digit",minute:"2-digit"}):""));
 let check=$("check-update");if(check){check.disabled=Boolean(updateTask)||applyingUpdate;changeText(check,updateTask?"Suche läuft …":"Nach Updates suchen")}
 let install=$("install-update");if(install){install.hidden=!available;install.disabled=applyingUpdate;changeText(install,applyingUpdate?"Wird geladen …":"Update laden"+(updateInfo.version?" · v"+updateInfo.version:""))}
}
function reportAvailable(version,notes=""){
 if(!version||version===APP_VERSION)return;
 updateInfo.version=version;updateInfo.notes=notes;updateInfo.status="available";
 updateInfo.message="Version "+version+" ist verfügbar."+ (notes?" "+notes:"");
 if(updateInfo.notified!==version){updateInfo.notified=version;notify("Update v"+version+" verfügbar. Lade es über die Einstellungen.")}
 renderUpdateStatus();
}
function workerVersion(worker){return new Promise(resolve=>{
 if(!worker)return resolve(null);
 let channel=new MessageChannel(),done=false;const finish=v=>{if(done)return;done=true;clearTimeout(timer);channel.port1.close();resolve(v)};
 let timer=setTimeout(()=>finish(null),900);
 channel.port1.onmessage=e=>finish(e.data?.version||null);
 try{worker.postMessage({type:"GET_VERSION"},[channel.port2])}catch(_){finish(null)}
})}
async function inspectWaiting(worker=registration?.waiting){
 if(!worker)return;
 let v=await workerVersion(worker);
 if(worker.state==="redundant")return;
 if(v===APP_VERSION){
  // First installation or transition from the old v1.0 caching strategy.
  // The page already uses the matching versioned assets, so no reload is needed.
  try{worker.postMessage({type:"SKIP_WAITING"})}catch(_){}
  return
 }
 updateWorker=worker;
 if(v)reportAvailable(v,updateInfo.version===v?updateInfo.notes:"");
 else if(updateInfo.version)renderUpdateStatus();
}
function watchWorker(worker){
 if(!worker||monitoredWorkers.has(worker))return;monitoredWorkers.add(worker);
 const watch=()=>{if(worker.state==="installed")inspectWaiting(registration?.waiting||worker);if(worker.state==="redundant"&&updateWorker===worker){updateWorker=null;renderUpdateStatus()}};
 worker.addEventListener("statechange",watch);watch();
}
async function initUpdates(){
 if(!("serviceWorker"in navigator)||location.protocol==="file:"){updateInfo.message="Automatische App-Updates sind hier nicht verfügbar.";renderUpdateStatus();return}
 navigator.serviceWorker.addEventListener("controllerchange",async()=>{
  if(applyingUpdate){reloadAfterUpdate();return}
  let v=await workerVersion(navigator.serviceWorker.controller);
  if(v&&v!==APP_VERSION)reportAvailable(v,updateInfo.version===v?updateInfo.notes:"");
 });
 window.addEventListener("online",()=>checkForUpdates());
 window.addEventListener("pageshow",e=>{if(e.persisted)checkForUpdates()});
 window.addEventListener("offline",()=>{if(!updateInfo.version){updateInfo.message="Offline – Update-Suche beim nächsten Online-Start.";renderUpdateStatus()}});
 try{
  registration=await navigator.serviceWorker.register("./sw.js",{updateViaCache:"none"});
  registration.addEventListener("updatefound",()=>watchWorker(registration.installing));
  watchWorker(registration.installing);
  if(registration.waiting)await inspectWaiting(registration.waiting);
 }catch(e){updateInfo.message="Update-Dienst konnte nicht gestartet werden. Erneut suchen.";renderUpdateStatus()}
 checkForUpdates();
}
function checkForUpdates(manual=false){
 if(updateTask)return updateTask;
 if(!navigator.onLine){if(!updateInfo.version){updateInfo.status="offline";updateInfo.message="Offline – Update-Suche beim nächsten Online-Start.";renderUpdateStatus()}if(manual)notify("Keine Internetverbindung.");return Promise.resolve(false)}
 updateInfo.status="checking";if(!updateInfo.version)updateInfo.message="Prüfe veröffentlichte App-Version …";
 updateTask=(async()=>{
  try{
   // Cache-busted request bypasses both the service worker and the HTTP cache.
   const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),7000);
   let response;try{response=await fetch("./version.json?check="+Date.now(),{cache:"no-store",signal:controller.signal})}finally{clearTimeout(timeout)}
   if(!response.ok)throw Error("Version nicht erreichbar");
   const meta=await response.json();if(typeof meta.version!=="string"||!/^\d+\.\d+\.\d+(?:[-.][\w.-]+)?$/.test(meta.version))throw Error("Ungültige Versionsdatei");
   updateInfo.lastCheck=Date.now();
   if(meta.version!==APP_VERSION)reportAvailable(meta.version,typeof meta.notes==="string"?meta.notes:"");
   else if(!updateInfo.version){updateInfo.status="current";updateInfo.message="Die App ist auf dem neuesten Stand.";if(manual)notify("Keine neue Version verfügbar.")}
   if(!registration&&"serviceWorker"in navigator){
    try{registration=await navigator.serviceWorker.register("./sw.js",{updateViaCache:"none"});registration.addEventListener("updatefound",()=>watchWorker(registration.installing))}catch(_){}
   }
   if(registration){
    try{await registration.update()}catch(_){}
    watchWorker(registration.installing);
    if(registration.waiting)await inspectWaiting(registration.waiting);
    const active=await workerVersion(registration.active);
    if(active&&active!==APP_VERSION&&active===meta.version&&!registration.waiting)reportAvailable(active,meta.notes||"");
   }
   return true;
  }catch(e){if(!updateInfo.version){updateInfo.status="error";updateInfo.message="Update-Suche fehlgeschlagen. Bitte später erneut versuchen.";if(manual)notify("Update-Suche fehlgeschlagen.")}
   // Worker update also works if version.json is temporarily unreachable.
   if(registration){try{await registration.update()}catch(_){}watchWorker(registration.installing);if(registration.waiting)await inspectWaiting(registration.waiting)}
   return false;
  }finally{updateTask=null;renderUpdateStatus()}
 })();
 renderUpdateStatus();return updateTask;
}
async function reloadAfterUpdate(){
 if(reloadingUpdate)return;reloadingUpdate=true;
 // Flush the current game before changing the app shell; no save DB migration.
 if(await persist()){location.reload();return}
 reloadingUpdate=false;applyingUpdate=false;updateInfo.message="Spielstand konnte nicht gesichert werden. Bitte exportieren und erneut versuchen.";renderUpdateStatus();
}
async function applyUpdate(){
 if(applyingUpdate||!updateInfo.version)return;
 if(!navigator.onLine&&!registration?.waiting&&!updateWorker){notify("Zum Laden des Updates ist eine Internetverbindung nötig.");return}
 applyingUpdate=true;stop();renderUpdateStatus();updateInfo.message="Spielstand wird gesichert und Update vorbereitet …";renderUpdateStatus();
 if(!await persist()){applyingUpdate=false;renderUpdateStatus();return}
 try{
  if(navigator.onLine)await checkForUpdates();
  // Wait briefly for a network update that is still precaching its assets.
  const deadline=Date.now()+15000;
  while(Date.now()<deadline){
   let active=registration?.active,v=await workerVersion(active);
   if(v&&v!==APP_VERSION&&v===updateInfo.version&&!registration?.waiting){await reloadAfterUpdate();return}
   let waiting=registration?.waiting||updateWorker;
   if(waiting&&waiting.state==="installed"){
    let latest=await workerVersion(waiting);
    if(latest&&latest!==APP_VERSION){
     waiting.postMessage({type:"SKIP_WAITING"});
     // controllerchange will reload after the new cache is ready.
     setTimeout(()=>{if(applyingUpdate&&!reloadingUpdate){applyingUpdate=false;updateInfo.message="Update konnte noch nicht aktiviert werden. Bitte erneut versuchen.";renderUpdateStatus()}},12000);
     return;
    }
   }
   await new Promise(resolve=>setTimeout(resolve,200));
  }
  updateInfo.message="Update wird serverseitig vorbereitet oder konnte nicht geladen werden. Bitte später erneut versuchen.";
 }catch(e){updateInfo.message="Update konnte nicht geladen werden. Bitte erneut versuchen."}
 applyingUpdate=false;renderUpdateStatus();
}
boot();

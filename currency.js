/* v1.8: currencies, exchange-rate regimes and reserve intervention.
   Local nominal accounts use fixed 2023-normalized currency units (LCU/base LCU per USD).
   USD conversion is a valuation, never a rewrite of the debtor's local principal.
   Quarterly cross-border transactions use the exchange rate at the start of the quarter. */
(function(G){
"use strict";
const D=G.REGIONS,ids=D.map(x=>x.id),by=Object.fromEntries(D.map(x=>[x.id,x]));
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x)),sum=a=>a.reduce((x,y)=>x+y,0),unit=x=>clamp(x,0,1);
// World Bank WDI 2023 PA.NUS.FCRF (annual average), FI.RES.XGLD.CD (end-year non-gold reserves, USD billions).
// EU uses the German euro quote as a proxy; multi-currency aggregates have a synthetic currency basket.
const DATA={
 USA:["USD","US-Dollar",1,234.111,2,"anchor",100],
 CAN:["CAD","Kanadischer Dollar",1.3499086407939,117.551,3,"float",95],
 MEX:["MXN","Mexikanischer Peso",17.7587166666666,206.351,4,"float",88],
 BRA:["BRL","Brasilianischer Real",4.99437976287199,346.424,6,"float",82],
 LAM:["LAM","Lateinamerika-Korb",1,null,4,"managed",72],
 EUR:["EUR","Euro-Proxy der EU",.924839558470698,null,4,"float",95],
 GBR:["GBP","Britisches Pfund",.804538906734352,157.341,3,"float",95],
 RUS:["RUB","Russischer Rubel",85.1620083333333,442.537,5,"managed",45],
 NEU:["NEU","Europa-Korb",1,null,4,"managed",80],
 MNA:["MNA","Nahost-/Nordafrika-Korb",1,null,6,"managed",65],
 AFR:["AFR","Subsahara-Korb",1,null,3,"managed",60],
 CHN:["CNY","Chinesischer Yuan",7.0839984234363,3301.32,10,"managed",55],
 IND:["INR","Indische Rupie",82.5992764460784,574.509,7,"managed",70],
 JPN:["JPY","Japanischer Yen",140.49110006234,1238.541,9,"float",95],
 KOR:["KRW","Südkoreanischer Won",1305.6625,414.004,6,"float",88],
 SEA:["SEA","Südostasien-Korb",1,null,5,"managed",73],
 SAS:["SAS","Südasien-Korb",1,null,3,"managed",58],
 OCE:["OCE","Ozeanien-Korb",1,null,3,"float",95],
 UKR:["UAH","Ukrainische Hrywnja",36.5738081166666,38.716,4,"managed",58]
};
const REGIMES={anchor:"USD-Referenz",float:"Freier Wechselkurs",managed:"Gesteuertes Floating",peg:"USD-Kursbindung"};
const meta=id=>{const [code,name,base,reserves,months,regime,openness]=DATA[id];return {code,name,base,reserves,months,regime,openness,synthetic:reserves===null&&id!=="EUR"}};
const rate=r=>r.fx?.value??1,flowRate=r=>r.finance?.last?.fxRate??rate(r);
const usd=(r,amount,flow=false)=>amount*(flow?flowRate(r):rate(r));
const local=(r,amount)=>amount/rate(r);
const ngdp=r=>r.gdp*r.priceLevel/100;
const usdGDP=r=>usd(r,ngdp(r));
const realRatio=(r,us)=>rate(r)*r.priceLevel/us.priceLevel/(r.fx?.baseRel??(r.priceLevel/us.priceLevel));
const reserveMonths=(r,us)=>{const imports=r.importsUSD??r.imports*us.priceLevel/100;return imports>1e-12?r.fx.reserves/imports*12:0;};
const tradePrice=(a,b)=>a.fx&&b.fx?clamp(Math.exp(Math.log(a.fx.real/b.fx.real)*.55),.45,2.2):1;
// Each bilateral real flow has one USD settlement price. Both trading partners use it.
// The capped geometric proxy avoids rebasing shocks from divergent legacy price levels.
const tradeUSD=(a,b,amount)=>{const pa=a.priceLevel/100*rate(a),pb=b.priceLevel/100*rate(b),lo=Math.min(pa,pb),hi=Math.max(pa,pb);return amount*lo*Math.min(2,Math.pow(hi/Math.max(1e-100,lo),.35));};
const credit=(a,b)=>a.fx&&b.fx?(.12+.88*Math.min(a.fx.open,b.fx.open)/100)*Math.exp(-1.4*(b.fx.risk||0)):1;
const blankFlows=()=>({trade:0,interest:0,aid:0,bonds:0,portfolio:0,current:0,net:0,intervention:0});
function ensure(s){
 const us=s.regions.find(r=>r.id==="USA");
 const migrating=!s.currency;
 if(migrating){
  s.currency={version:1,startQ:s.q,events:[]};
  const previousDeltas=Object.fromEntries(s.regions.map(r=>[r.id,(r.customs||0)/r.gdp*100-(r.customsRef||0)]));
  for(const r of s.regions){
   const d=meta(r.id);
   const historical=s.q===0&&d.reserves!==null;
   const reserves=historical?d.reserves:Math.max(.0000001,r.imports*us.priceLevel/100*d.months/12);
   r.fx={value:1,baseRel:r.priceLevel/us.priceLevel,real:1,effective:1,reserves,months:reserveMonths({ ...r,fx:{reserves}},us),mode:"auto",rateMode:"auto",regime:d.regime,target:1,open:d.openness,risk:0,importInflation:0,liquidityImpulse:0,reserveOrder:0,changes:[],lastReview:s.q-4,pegStress:0,crisisQ:0,flows:blankFlows(),lastPressure:0,valuation:0,decision:"Ausgangszustand"};
   if(r.finance?.last)r.finance.last.fxRate=1;
  }
  // Rebase customs reference to keep the prior effective revenue deviation at migration.
  G.WSL.updateTrade(s);
  for(const r of s.regions){const d=meta(r.id);if(s.q!==0||d.reserves===null)r.fx.reserves=Math.max(1e-12,r.importsUSD*d.months/12);r.fx.months=reserveMonths(r,us);r.customsRef=r.customsNominal/ngdp(r)*100-previousDeltas[r.id];}
 }
 if(s.currency.version!==1||!Number.isInteger(s.currency.startQ)||s.currency.startQ<0||s.currency.startQ>s.q||!Array.isArray(s.currency.events)||s.currency.events.length>80)throw Error("Ungültige Währungsdaten");
 for(const r of s.regions){const x=r.fx;if(!x||!REGIMES[x.regime]||!["auto","manual"].includes(x.mode)||!["auto","manual"].includes(x.rateMode)||
  ["value","baseRel","real","effective","target","reserves","months","open","risk","importInflation","liquidityImpulse","reserveOrder","lastReview","pegStress","crisisQ","lastPressure","valuation"].some(k=>!Number.isFinite(x[k]))||
  !(x.value>0&&x.baseRel>0&&x.real>0&&x.effective>0&&x.target>0&&x.reserves>=0&&x.months>=0&&x.open>=0&&x.open<=100&&x.risk>=0&&x.risk<=1&&Math.abs(x.reserveOrder)<=4)||
  !Array.isArray(x.changes)||x.changes.length>4||x.changes.some(v=>!Number.isFinite(v))||typeof x.decision!=="string"||
  Object.keys(blankFlows()).some(k=>!Number.isFinite(x.flows?.[k]))||(r.id==="USA"?(x.regime!=="anchor"||x.value!==1):x.regime==="anchor"))throw Error("Ungültige Währung: "+r.id);
 }
 return migrating;
}
function migrate(s){
 if(!ensure(s))return false;
 // At migration no invented currency history, no change to economic or monetary stocks.
 if(s.history.length){const W=G.WSL,row=W.rowSnapshot(s);if(s.history.at(-1)?.q===s.q)s.history[s.history.length-1]=row;else s.history.push(row);if(s.q>0)W.log(s,"Währungsmodell ab "+W.quarter(s.q)+" · bisherige Nominalbestände unverändert; erste Kurse auf Referenzwert normiert.");}
 return true;
}
function log(s,msg){s.currency.events.unshift({q:s.q,msg});if(s.currency.events.length>80)s.currency.events.pop();G.WSL.log(s,msg);}
function setMode(s,r,mode){if(!["auto","manual"].includes(mode))return false;r.fx.mode=mode;log(s,by[r.id].short+" · Devisenpolitik "+(mode==="auto"?"autonom":"manuell")+".");return true;}
function setRateMode(s,r,mode){if(!["auto","manual"].includes(mode))return false;r.fx.rateMode=mode;log(s,by[r.id].short+" · Leitzins "+(mode==="auto"?"Regierungsautomatik":"manuell")+".");return true;}
function setRate(s,r,value){if(!Number.isFinite(+value))return false;r.fx.rateMode="manual";r.policy.rate=clamp(Math.round(+value*4)/4,0,25);log(s,by[r.id].short+" · Leitzins "+r.policy.rate.toFixed(2)+" %.");return true;}
function setRegime(s,r,regime){if(r.id==="USA"||!["float","managed","peg"].includes(regime))return false;const x=r.fx;x.regime=regime;x.mode="manual";x.target=x.value;x.pegStress=0;x.reserveOrder=0;x.decision="Regime manuell geändert";log(s,by[r.id].short+" · "+REGIMES[regime]+".");return true;}
function setOpen(s,r,value){if(!Number.isFinite(+value))return false;r.fx.open=clamp(Math.round(+value/5)*5,0,100);r.fx.mode="manual";log(s,by[r.id].short+" · Kapitalverkehrsoffenheit "+r.fx.open+" %.");return true;}
function setIntervention(s,r,value){if(r.id==="USA"||r.fx.regime==="peg"||!Number.isFinite(+value))return false;r.fx.reserveOrder=clamp(Math.round(+value*2)/2,-4,4);r.fx.mode="manual";log(s,by[r.id].short+" · Manuelles Devisengeschäftsziel "+r.fx.reserveOrder.toFixed(1)+" % BIP/Jahr.");return true;}
function target(s,r,offset){if(r.id==="USA"||r.fx.regime==="float"||!Number.isFinite(+offset))return false;const x=r.fx;x.target=x.value*clamp(1+(+offset)/100,.8,1.2);x.mode="manual";x.pegStress=0;log(s,by[r.id].short+" · Kursziel relativ zum aktuellen Kurs angepasst ("+offset+" %).");return true;}
function prepare(s){
 for(const r of s.regions){const x=r.fx;if(x.mode!=="auto"||s.q-x.lastReview<4)continue;const d=meta(r.id);
  const preferred=clamp(d.openness-35*(r.gov?.stress||0)-25*(r.geo?.financialIsolation||0)-12*x.risk,15,100);
  x.open=clamp(x.open+clamp(Math.round((preferred-x.open)/5)*5,-10,10),0,100);
  // A managed system can be abandoned during a prolonged severe reserve squeeze.
  // Never automatically renew a failed peg or override manual policy.
  if(r.id!=="USA"&&x.regime==="managed"&&x.months<.7&&x.risk>.70){x.regime="float";x.target=x.value;x.decision="Gesteuerte Bandbreite aufgegeben";log(s,by[r.id].short+" · Devisenreserven knapp: freier Wechselkurs.");}
  x.lastReview=s.q;
 }
}
// Paired external transactions, all in current USD billions per quarter.
function external(s,old,next,trade){
 const us=old.find(r=>r.id==="USA"),n=old.length,flows=old.map(()=>blankFlows()),index=Object.fromEntries(ids.map((id,i)=>[id,i]));
 const qGDP=old.map(r=>Math.max(1e-15,usdGDP(r)/4));
 for(const f of trade.flows){const value=(f.nominalUSD??tradeUSD(old[index[f.from]],old[index[f.to]],f.value))/4;flows[index[f.from]].trade+=value;flows[index[f.to]].trade-=value;}
 for(let i=0;i<n;i++){
  const issuer=next[i],l=issuer.finance.last,fx=l.fxRate??rate(old[i]);
  for(let j=0;j<n;j++)if(i!==j){
   const paid=sum(l.interestTo[j]||[])*fx,claims=(l.netByHolder?.[j]||0)*fx;
   flows[i].interest-=paid;flows[j].interest+=paid;
   flows[i].bonds+=claims;flows[j].bonds-=claims;
  }
 }
 if(s.geo)for(const a of ids)for(const b of ids)if(a!==b){const value=s.geo.links[a+":"+b]?.lastGrant||0;flows[index[a]].aid-=value;flows[index[b]].aid+=value;}
 // A reduced-order additional private capital-flow term. Not a second bond book:
 // counterparties always match, no invented portfolio assets or full BOP identity.
 const attr=old.map(r=>.065*(r.effRate-r.inflation)+.55*(r.civic?.ruleLaw??.5)+.22*clamp(r.growth/5,-1,1)-.95*(r.gov?.stress||0)-.5*(r.geo?.financialIsolation||0)-.4*(r.civic?.conflict||0)-.25*r.fx.risk);
 for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
  const a=old[i],b=old[j],access=G.WSLGeo?.creditAccess(s,a.id,b.id)??1,
   openness=Math.min(a.fx.open,b.fx.open)/100;
  const amount=.022*Math.min(qGDP[i],qGDP[j])/Math.sqrt(n-1)*Math.tanh(attr[j]-attr[i])*openness*access;
  flows[i].portfolio-=amount;flows[j].portfolio+=amount;
 }
 for(const f of flows){f.current=f.trade+f.interest+f.aid;f.net=f.current+f.bonds+f.portfolio;}
 return {flows,qGDP};
}
function advance(s,old,next,trade){
 const {flows,qGDP}=external(s,old,next,trade),us=old.find(r=>r.id==="USA"),newUS=next.find(r=>r.id==="USA"),idx=Object.fromEntries(ids.map((id,i)=>[id,i])),usdInf=Math.log(newUS.priceLevel/us.priceLevel);
 for(let i=0;i<old.length;i++){
  const r=old[i],z=next[i],f=z.fx={...r.fx,changes:r.fx.changes.slice(),flows:flows[i]},q=qGDP[i],last=rate(r),real=Math.log(realRatio(r,us)),pressure=clamp(f.flows.net/q,-.45,.45);
  const localInf=Math.log(z.priceLevel/r.priceLevel),relInf=localInf-usdInf;
  const fundamental=clamp(.20*((r.civic?.ruleLaw??.5)-.5)-.30*(r.gov?.stress||0)-.28*(r.geo?.financialIsolation||0)-.20*(r.civic?.conflict||0),-.65,.30);
  const rateGap=clamp((r.effRate-r.inflation)-(us.effRate-us.inflation),-12,12);
  let move=clamp(-relInf+.065*(fundamental-real)+.18*pressure+.0014*rateGap,-.20,.20);
  f.lastPressure=pressure*100;f.decision="Markt bestimmt Wechselkurs";
  if(r.id==="USA"){move=0;f.target=1;f.decision="USD-Numeraire · kein eigener USD-Kurs";}
  else {
   const manage=f.regime==="managed"||f.regime==="peg";
   if(f.regime==="managed")f.target*=Math.exp(clamp(-relInf+.015*(fundamental-real),-.15,.15));
   const full=Math.log(f.target/last)-move;
   // Buying foreign currency reduces the value of the domestic currency; selling supports it.
   let desired=manage?-full*q/3.2*(f.regime==="peg"?1:.50):0;
   // Moderate opportunistic accumulation under autonomous floating, without creating an unlimited reserve stock.
   if(f.regime==="float"&&f.mode==="auto"&&f.months<3&&move>.006)desired=Math.min(.008*q,move*q/6);
   if(f.mode==="manual"&&f.regime!=="peg")desired+=q*f.reserveOrder/100;
   const reserveLimit=Math.max(0,12-f.months)/12;
   const purchaseCap=f.regime==="peg"?.10*q:f.mode==="manual"?.07*q:Math.min(.045*q, .06*q*reserveLimit);
   const saleCap=Math.min(f.reserves*(1-.65*(r.geo?.financialIsolation||0)),.10*q);
   const intervention=clamp(desired,-saleCap,purchaseCap);
   f.reserves=Math.max(0,f.reserves+intervention);f.flows.intervention=intervention;
   move-=3.2*intervention/q;
   if(manage||f.mode==="manual"&&f.reserveOrder!==0||Math.abs(intervention)>.00001)f.decision=intervention<-.00001?"Reserven zur Kursstützung verkauft":intervention>.00001?"Devisen zur Kursdämpfung gekauft":"Kein Deviseneingriff nötig";
   let nextReal=real+relInf+move;
   // Nominal rates may drift across centuries. Only extreme REAL price ratios get a stability safeguard.
   if(f.regime==="peg"){
    const gap=Math.abs(Math.log(f.target/last)-move);
    f.pegStress=gap>.035?f.pegStress+1:Math.max(0,f.pegStress-1);
    if(f.pegStress>=2||Math.abs(nextReal)>Math.log(5)){
     f.regime="float";f.target=last;f.pegStress=0;f.crisisQ=8;f.decision="Kursbindung gescheitert · Reserven/Preisniveau";log(s,by[r.id].short+" · Kursbindung im Modell aufgegeben (Reserve- oder Kaufkraftkrise).");
    }
   }else f.pegStress=0;
   nextReal=clamp(nextReal,Math.log(.15),Math.log(6));move=clamp(nextReal-real-relInf,-.35,.35);
  }
  f.liquidityImpulse=clamp(25*f.flows.intervention/q,-2.5,2.5);
  f.value=r.id==="USA"?1:Math.exp(clamp(Math.log(last)+move,-200,200));
  f.changes.push(Math.log(f.value/last));if(f.changes.length>4)f.changes.shift();
  f.real=realRatio(z,newUS);f.months=reserveMonths(z,newUS);
  f.crisisQ=Math.max(0,f.crisisQ-1);
  f.risk=unit(.60*Math.max(0,-move-.02)*8+.20*(f.regime==="float"||r.id==="USA"?0:Math.max(0,1-f.months/3))+.35*(f.crisisQ>0)+.16*(r.gov?.stress||0));
  if(f.crisisQ===0&&move<-.13&&r.id!=="USA"){f.crisisQ=5;log(s,by[r.id].short+" · Starke Abwertung im Währungsmodell.");}
 }
 // Annualized import-price impulse, weighted by actual suppliers; delivered one quarter later.
 for(let i=0;i<old.length;i++){
  const r=old[i],z=next[i],f=z.fx,weights=trade.flows.filter(t=>t.to===r.id),imports=sum(weights.map(t=>t.value));
  const relative=imports?sum(weights.map(t=>t.value*(Math.log(rate(next[idx[t.from]])/rate(old[idx[t.from]]))-Math.log(rate(z)/rate(r)))))/imports:0;
  f.importInflation=clamp(400*.24*clamp(imports/r.gdp,0,.8)*relative,-5,9);
  // Trade-weighted REAL effective exchange rate, using both directions; high = expensive.
  const relevant=trade.flows.filter(t=>t.to===r.id||t.from===r.id),total=sum(relevant.map(t=>t.value));
  f.effective=Math.exp(total?sum(relevant.map(t=>t.value*Math.log(f.real/next[idx[t.to===r.id?t.from:t.to]].fx.real)))/total:Math.log(f.real));
  // Foreign bond valuation from FX alone, at closing principal; not realized cash or a budget item.
  let value=0;for(let j=0;j<next.length;j++)if(i!==j)value+=sum(next[j].finance.holdings[i])*(rate(next[j])-rate(old[j]));
  f.valuation=value;
 }
}
const change=r=>100*Math.expm1(sum(r.fx?.changes??[]));
const quote=(a,b)=>meta(b.id).base/meta(a.id).base*rate(a)/rate(b); // B units per A unit
G.WSLFX={DATA,REGIMES,meta,ensure,migrate,prepare,advance,external,rate,flowRate,usd,local,usdGDP,realRatio,reserveMonths,tradePrice,tradeUSD,credit,change,quote,setMode,setRateMode,setRate,setRegime,setOpen,setIntervention,target};
})(window);

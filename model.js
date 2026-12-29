/* World Systems Lab: deterministic, quarterly, educational macro-climate model. */
(function(G){
"use strict";
const F=G.WSLFinance, Gov=G.WSLGov, T=G.WSLTrade, S=G.WSLStructure, P=G.WSLPolitics,Geo=G.WSLGeo,M=G.WSLMigration,FX=G.WSLFX,Dem=G.WSLDemography;
const D=G.REGIONS, byId=Object.fromEntries(D.map(x=>[x.id,x]));
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v)), sum=(xs,fn=x=>x)=>xs.reduce((a,x)=>a+fn(x),0), clone=x=>JSON.parse(JSON.stringify(x));
const GLOBAL_DEFAULT={energy:100,agri:100,tech:0,friction:0,carbon:0,climate:100};
const GLOBAL_FIELDS=[
 {key:"energy",name:"Fossile Energieversorgung",min:55,max:160,step:5,unit:"%",base:100,desc:"Globale Förderkapazität relativ zum Startjahr. Knappheit verteuert Energie."},
 {key:"agri",name:"Agrarproduktivität",min:50,max:175,step:5,unit:"%",base:100,desc:"Globale Erträge pro Ressourceneinsatz; beeinflusst Nahrungsmittelpreise."},
 {key:"tech",name:"Technologischer Fortschritt",min:-2,max:5,step:.25,unit:" Pp.",base:0,desc:"Zusätzlicher jährlicher Produktivitätsimpuls in Prozentpunkten."},
 {key:"friction",name:"Globale Handelsbarrieren",min:0,max:50,step:2,unit:"%",base:0,desc:"Zusätzliche pauschale Handelskosten über regionale Zölle hinaus."},
 {key:"carbon",name:"Globaler CO₂-Preis",min:0,max:250,step:10,unit:" $/t",base:0,desc:"Verteuert fossile Energie und beschleunigt den Ausbau sauberer Energie."},
 {key:"climate",name:"Klimaschadensensitivität",min:0,max:250,step:10,unit:"%",base:100,desc:"Stärke der modellierten Schäden an Produktivität und Agrarerträgen."}
];
const POLICY_FIELDS=[
 {key:"rate",name:"Leitzins",min:0,max:25,step:.25,unit:"%",desc:"Wirkt verzögert auf Nachfrage, Inflation und Zinskosten."},
 {key:"tax",name:"Staatseinnahmenquote (Basis)",min:10,max:60,step:.5,unit:"% BIP",desc:"Höhere Einnahmen stabilisieren den Haushalt, dämpfen aber private Nachfrage. Zolleinnahmen verändern die effektive Einnahmenquote relativ zur Startreferenz."},
 {key:"spend",name:"Staatsausgabenquote",min:10,max:60,step:.5,unit:"% BIP",desc:"Primärausgaben ohne Zinsen; verändern Nachfrage und Schulden."},
 {key:"tariff",name:"Importzoll",min:0,max:60,step:1,unit:"%",desc:"Schützt lokale Anbieter teilweise, verteuert Importe und reduziert grenzüberschreitenden Handel."},
 {key:"invest",name:"Investitionsförderung",min:0,max:8,step:.5,unit:"% BIP",desc:"Staatliche Förderung produktiver Investitionen; zusätzlich zu Primärausgaben."},
 {key:"transition",name:"Energiewende-Aufwand",min:0,max:8,step:.5,unit:"% BIP",desc:"Beschleunigt den sauberen Energiemix, verursacht aber zusätzliche öffentliche Ausgaben."}
];
const dist=(a,b)=>{let p=Math.PI/180, z=Math.sin((a.lat-b.lat)*p/2)**2+Math.cos(a.lat*p)*Math.cos(b.lat*p)*Math.sin((a.lon-b.lon)*p/2)**2;return 12742*Math.asin(Math.sqrt(clamp(z,0,1)));};
const gravity=Object.fromEntries(D.map(a=>[a.id,Object.fromEntries(D.map(b=>[b.id,1/Math.pow(1500+dist(a,b),.76)]))]));
function quarter(q){let z=q+3;return (2023+Math.floor(z/4))+" · Q"+(z%4+1)}
function defPolicy(d){return {rate:d.rate,tax:d.tax,spend:d.startSpend??Math.round((d.tax-.8)*10)/10,tariff:3,invest:.8,transition:.8}}
function makeRegion(d){return {id:d.id,gdp:d.gdp,pop:d.pop,growth:d.growth,inflation:clamp(d.inflation,-3,25),unemployment:clamp(d.unemployment,1,25),debt:d.debt,clean:d.clean,effRate:d.rate,capital:100,productivity:100,priceLevel:100,competitiveness:100,emissions:d.emit*d.pop/1000,policy:defPolicy(d),imports:0,exports:0,trade:0,gdpIndex:100,balance:0,sector:{agri:0,industry:0,energy:0,services:0}}}
function tradeCalc(s){
 if(S){
  const rr=s.regions,ids=rr.map(r=>r.id),n=rr.length,imports={},exports={},customs={},avgDuties={},flows=[];
  const base=rr.map(r=>r.gdp*S.ddata(r.id).exports/100*(byId[r.id].countries.length>1?.77:1));
  const capacity=base.map((v,i)=>v*(1.22+.24*(rr[i].structure?.infra??.6))),need=Array(n).fill(0),mat=Array.from({length:n},()=>Array(n).fill(0)),weights=Array.from({length:n},()=>Array(n).fill(0)),duties=Array.from({length:n},()=>Array(n).fill(0));
  for(let j=0;j<n;j++){
   const b=rr[j],bd=byId[b.id];let raw=0,net=0;
   for(let i=0;i<n;i++){if(i===j)continue;const a=rr[i],ad=byId[a.id],comp=clamp(a.competitiveness/100,.35,2.4),geo=S.ddata(a.id).access,infra=a.structure?.infra??.6;
    const weight=base[i]*gravity[a.id][b.id]*comp*(.6+.4*geo)*(.7+.3*infra)*(1+.09*Math.max(0,ad.energy-bd.energy)*s.energyPrice/100+.04*Math.max(0,ad.food-bd.food)*s.foodPrice/100);
    const duty=T?T.tariff(s,b,a):b.policy.tariff,barrier=P?P.barrier(s,a.id,b.id):1;duties[i][j]=duty;const fxPrice=FX?.tradePrice(a,b)??1;raw+=weight;net+=weight*Math.exp(-(duty+s.globals.friction)/90)*(.45+.55*barrier)*Math.pow(fxPrice,-.50);weights[i][j]=weight*Math.exp(-duty/35)*barrier/fxPrice;
   }
   need[j]=b.gdp*bd.openness*clamp(1+.012*(b.growth-2),.65,1.3)*(raw?net/raw:0);
  }
  // Iterative redistribution of unmet import demand; each exporter has a finite tradable-output capacity.
  let remain=capacity.slice(),missing=need.slice();
  for(let iter=0;iter<5;iter++){
   const proposed=Array.from({length:n},()=>Array(n).fill(0)),rows=Array(n).fill(0);
   for(let j=0;j<n;j++){if(missing[j]<1e-10)continue;let w=0;for(let i=0;i<n;i++)if(remain[i]>1e-10)w+=weights[i][j];if(w<=0)continue;for(let i=0;i<n;i++)if(remain[i]>1e-10){const x=missing[j]*weights[i][j]/w;proposed[i][j]=x;rows[i]+=x;}}
   for(let i=0;i<n;i++){let factor=rows[i]?Math.min(1,remain[i]/rows[i]):0;for(let j=0;j<n;j++){let v=proposed[i][j]*factor;mat[i][j]+=v;remain[i]-=v;missing[j]-=v;}}
   if(sum(missing,x=>Math.max(0,x))<1e-8)break;
  }
  for(const id of ids){imports[id]=0;exports[id]=0;customs[id]=0;avgDuties[id]=0;}
  for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(i!==j){const amount=mat[i][j],duty=duties[i][j];flows.push({from:ids[i],to:ids[j],value:amount,duty,...(FX&&s.currency?{nominalUSD:FX.tradeUSD(rr[i],rr[j],amount)}:{})});imports[ids[j]]+=amount;exports[ids[i]]+=amount;customs[ids[j]]+=amount*duty/100;}
  for(const id of ids)avgDuties[id]=imports[id]?customs[id]/imports[id]*100:0;
  const importsUSD={},exportsUSD={},customsUSD={};if(FX&&s.currency){for(const id of ids){importsUSD[id]=0;exportsUSD[id]=0;customsUSD[id]=0;}for(const f of flows){importsUSD[f.to]+=f.nominalUSD;exportsUSD[f.from]+=f.nominalUSD;customsUSD[f.to]+=f.nominalUSD*f.duty/100;}}
  return {flows,imports,exports,customs,avgDuties,importsUSD,exportsUSD,customsUSD,capacity:Object.fromEntries(ids.map((id,i)=>[id,capacity[i]])),unmet:Object.fromEntries(ids.map((id,i)=>[id,Math.max(0,missing[i])]))};
 }
 const r=s.regions; let flows=[],imports={},exports={},customs={},avgDuties={};
 r.forEach(x=>{imports[x.id]=0;exports[x.id]=0;customs[x.id]=0;avgDuties[x.id]=0});
 for(const b of r){
  const bd=byId[b.id];
  const desired=b.gdp*bd.openness*clamp(1+.012*(b.growth-2),.65,1.3);
  const weights=r.filter(a=>a.id!==b.id).map(a=>{
   const ad=byId[a.id], scale=Math.sqrt(a.gdp/100)*(.68+ad.industry+ad.energy*.24+ad.food*.09);
   const comp=clamp(a.competitiveness/100,.35,2.4);
   const complement=1+.1*Math.max(0,ad.energy-bd.energy)*(s.energyPrice/100)+.04*Math.max(0,ad.food-bd.food)*(s.foodPrice/100);
   const duty=T?T.tariff(s,b,a):b.policy.tariff;return [a,scale*gravity[a.id][b.id]*comp*complement,duty];
  });
  const w=sum(weights,a=>a[1]);
  const demandFactor=sum(weights,x=>x[1]*Math.exp(-(x[2]+s.globals.friction)/90))/w;
  const adjusted=sum(weights,x=>x[1]*Math.exp(-x[2]/35));
  for(const [a,weight,duty] of weights){const amount=desired*demandFactor*weight*Math.exp(-duty/35)/adjusted;flows.push({from:a.id,to:b.id,value:amount,duty});imports[b.id]+=amount;exports[a.id]+=amount;customs[b.id]+=amount*duty/100;}
  avgDuties[b.id]=imports[b.id]?customs[b.id]/imports[b.id]*100:0;
 }
 return {flows,imports,exports,customs,avgDuties};
}
function aggregate(s){let r=s.regions,gdp=sum(r,x=>x.gdp),pop=sum(r,x=>x.pop),wt=(k)=>sum(r,x=>x[k]*x.gdp)/gdp;
 return {q:s.q,gdp,pop,growth:wt("growth"),inflation:wt("inflation"),unemployment:sum(r,x=>x.unemployment*x.pop)/pop,debt:sum(r,x=>x.debt*F.usd(x,F.nominal(x)))/sum(r,x=>F.usd(x,F.nominal(x))),...(FX&&s.currency?{nominalUSD:sum(r,x=>FX.usdGDP(x)),reservesUSD:sum(r,x=>x.fx.reserves)}:{}),trade:sum(r,x=>x.exports),emissions:sum(r,x=>x.emissions),clean:sum(r,x=>x.clean*x.gdp)/gdp,energyPrice:s.energyPrice,foodPrice:s.foodPrice,temp:s.temp,gdpPC:gdp/pop*1000,...(Dem&&s.demography?{birthRate:4000*sum(r,x=>x.structure.births)/pop,deathRate:4000*sum(r,x=>x.structure.deaths)/pop,popGrowth:400*sum(r,x=>x.structure.births-x.structure.deaths)/pop,elderly:100*sum(r,x=>S.ageTotals(x.structure.age).old)/pop,fertility:sum(r,x=>x.structure.fertility*sum(x.demography.female.slice(60,200)))/sum(r,x=>sum(x.demography.female.slice(60,200)))}:{})};
}
function rowSnapshot(s){return { ...aggregate(s), regions:Object.fromEntries(s.regions.map(r=>[r.id,{gdp:r.gdp,growth:r.growth,inflation:r.inflation,unemployment:r.unemployment,debt:r.debt,pop:r.pop,clean:r.clean,emissions:r.emissions,trade:r.trade,balance:r.balance,productivity:r.productivity,interestGDP:F.stats(r).interestGDP,coupon:F.stats(r).coupon,...(r.structure?{workers:r.structure.workers,fertility:r.structure.fertility,life:r.structure.life,wellbeing:r.structure.wellbeing*100,innovation:r.structure.innovation*100,institution:r.structure.institution*100,infra:r.structure.infra*100,capitalStock:r.structure.K}: {}),...(r.demography&&Dem?Dem.stats(r):{}),...(r.civic?.domesticVersion?{politicalSupport:r.civic.support*100,politicalUnrest:r.civic.unrest*100,politicalStability:r.civic.stability*100,accountability:r.civic.accountability*100,ruleLaw:r.civic.ruleLaw*100,integrity:r.civic.integrity*100}: {}),...(r.geo?{geoConflict:r.civic.conflict*100,geoIsolation:r.geo.financialIsolation*100,geoBacklog:r.geo.backlog*100}: {}),...(r.fx?{fxIndex:100*r.fx.value,fxReal:100*r.fx.effective,fxReserves:r.fx.reserves,fxMonths:r.fx.months,fxChange:FX.change(r),nominalUSD:FX.usdGDP(r),fxCurrent:400*r.fx.flows.current/Math.max(1e-100,r.finance.last.gdp*FX.flowRate(r))}:{})}]))}}
function updateTrade(s){const t=tradeCalc(s);for(const r of s.regions){r.imports=t.imports[r.id];r.exports=t.exports[r.id];r.trade=(r.exports-r.imports)/r.gdp*100;r.customs=t.customs[r.id];r.customsNominal=r.fx&&FX&&t.customsUSD?.[r.id]!==undefined?t.customsUSD[r.id]/FX.rate(r):r.customs*r.priceLevel/100;if(t.importsUSD?.[r.id]!==undefined){r.importsUSD=t.importsUSD[r.id];r.exportsUSD=t.exportsUSD[r.id];}r.avgDuty=t.avgDuties[r.id];if(r.customsRef===undefined)r.customsRef=r.customs/r.gdp*100;}return t;}
function sectors(r,s){const d=byId[r.id], ag=clamp(.015+d.food*.11*(1-d.tech/1.35),.015,.23), en=clamp(.025+.038*d.energy*s.energyPrice/100,.025,.17), ind=clamp(d.industry-.35*en,.1,.4);r.sector={agri:r.gdp*ag,industry:r.gdp*ind,energy:r.gdp*en,services:r.gdp*(1-ag-ind-en)}}
function create(name="Basiswelt"){
 let s={id:"base",name,q:0,globals:{...GLOBAL_DEFAULT},regions:D.map(makeRegion),energyPrice:100,foodPrice:100,temp:1.45,cumulative:0,history:[],events:[],reference:{},parent:null,forkQ:0,regionVersion:2};
 if(T)T.ensure(s);updateTrade(s);
 for(let r of s.regions){const d=byId[r.id];r.balance=r.policy.tax-r.policy.spend-r.policy.invest-r.policy.transition-r.debt*(Math.max(0,r.effRate)*.55+.7)/100;s.reference[r.id]={trade:r.trade,importShare:r.imports/r.gdp,priceLevel:r.priceLevel};sectors(r,s)}
 s.reference.fossil=sum(s.regions,r=>r.gdp*byId[r.id].emit/(byId[r.id].gdp/byId[r.id].pop)* (1-r.clean/100));s.reference.food=sum(s.regions,r=>r.pop);s.reference.emissions=sum(s.regions,r=>r.emissions);F.ensure(s);if(S)S.ensure(s);if(Gov)Gov.ensure(s);if(P)P.ensure(s);if(Geo){Geo.ensure(s);updateTrade(s);for(const r of s.regions){r.customsRef=r.customs/r.gdp*100;s.reference[r.id].trade=r.trade;s.reference[r.id].importShare=r.imports/r.gdp;}}if(FX)FX.ensure(s);if(Dem)Dem.ensure(s);s.history.push(rowSnapshot(s));return s;
}
function step(s,n=1){
 if(M&&s.regions.length!==D.length){const migrated=M.expand(s);if(migrated){if(T)T.ensure(s);F.ensure(s);if(Gov)Gov.ensure(s);if(S)S.ensure(s);if(P)P.ensure(s);if(Geo)Geo.ensure(s);M.finish(s);}}
 if(s.regions.some(r=>!r.finance))F.ensure(s);
 if(T&&!s.diplomacy){T.ensure(s);updateTrade(s);}
 if(S&&s.regions.some(r=>!r.structure)){S.ensure(s);updateTrade(s);for(const r of s.regions){s.reference[r.id].trade=r.trade;s.reference[r.id].importShare=r.imports/r.gdp;}}
 if(FX)FX.migrate(s);if(Dem&&!s.demography)Dem.migrate(s);
 for(let k=0;k<n;k++){
  if(FX)FX.prepare(s);
  if(P)P.prepare(s);const context=Gov?Gov.prepare(s):null;if(T)T.prepare(s);
  const p=s.globals, old=s.regions, world=aggregate(s), t=tradeCalc(s);if(context&&T)context.trade=t;
  const fossil=sum(old,r=>r.gdp*byId[r.id].emit/(byId[r.id].gdp/byId[r.id].pop)*(1-r.clean/100)/Math.sqrt(r.productivity/100));
  const population=sum(old,r=>r.pop);
  const climateDamage=Math.max(0,s.temp-1.45)*p.climate/100;
  const targetE=clamp(100*Math.pow(Math.max(.12,fossil/s.reference.fossil)/(p.energy/100),.78)+p.carbon*.12,35,350);
  const knowledge=Dem?sum(old,r=>Math.max(0,Math.log(r.structure.tech/r.structure.baseA))*r.pop)/population:0;
  const farmTech=Dem?1+2*(1-Math.exp(-.4*knowledge)):1;
  const targetF=clamp(100*Math.pow((population/s.reference.food)/(farmTech*Math.max(.25,p.agri/100)*(1-clamp(climateDamage*.07,0,.4))),.82),35,300);
  const nextE=s.energyPrice+.24*(targetE-s.energyPrice), nextF=s.foodPrice+.28*(targetF-s.foodPrice);
  const energyImpulse=(nextE/s.energyPrice-1)*100,foodImpulse=(nextF/s.foodPrice-1)*100;
  if(Dem)Dem.prepare(s);const demo=Dem?Dem.advance(s,{food:nextF,climateDamage,diffusion:1-Math.exp(-3.2*knowledge)}):null;
  const frontier=S?Math.max(...old.map(r=>r.structure.tech)):0;
  const newR=old.map(r=>{
   const d=byId[r.id], z=r.policy, base=defPolicy(d), eff=r.effRate+.28*(z.rate-r.effRate);
   const importShare=t.imports[r.id]/r.gdp, nx=(t.exports[r.id]-t.imports[r.id])/r.gdp*100, ref=s.reference[r.id];
   if(S)return S.advance(s,r,{eff,frontier,nx,tradeRef:ref.trade,importShare,importRef:ref.importShare,energy:nextE,food:nextF,energyImpulse,foodImpulse,climateDamage,avgDuty:t.avgDuties[r.id],threat:r.civic?.threat||0,conflict:r.civic?.conflict||0,demo:demo?.[r.id]});

   const rich=clamp(Math.log(Math.max(1000,r.gdp/r.pop*1000)/1000)/4.3,0,1.1);
   const longPotential=clamp(5.1-3.1*rich+.45*d.tech+(.65*(d.growth-(5.1-3.1*rich)))*Math.exp(-s.q/38),.2,7);
   const allocation=F.shares(r.finance.weights), education=z.spend*(allocation.education-.14), infrastructure=z.spend*(allocation.infra-.09), social=z.spend*(allocation.social-.32), health=z.spend*(allocation.health-.18);
   const techBoost=p.tech+.34*(z.invest-base.invest)+.13*Math.tanh(education/3)+.19*Math.tanh(infrastructure/3)+.06*Math.tanh(health/3), prodGrowth=clamp(longPotential*.65+techBoost-.085*climateDamage, -3,12);
   const rateGap=(eff-base.rate)-.18*(r.inflation-d.inflation);
   const fiscal=.22*(z.spend-base.spend)-.21*(z.tax-base.tax)+.3*(z.invest-base.invest)+.12*(z.transition-base.transition)+.15*Math.tanh(social/3)+.1*Math.tanh(infrastructure/3);
   const energyLoss=(nextE-100)/100*(.95*d.emit/(Math.max(8,d.gdp/d.pop))-.75*(d.energy-.75));
   const tradeEffect=.18*(nx-ref.trade)+.30*((importShare-ref.importShare)*100)-.014*p.friction;
   const climateLoss=.3*climateDamage*(1+1/d.food);
   const targetGrowth=clamp(longPotential+techBoost+fiscal-.28*rateGap-energyLoss+tradeEffect-climateLoss-.007*Math.max(0,r.debt-150)-1.4*(r.gov?.stress||0)-.22*Math.min(15,r.gov?.lossGDP||0),-15,15);
   const growth=clamp(r.growth+.30*(targetGrowth-r.growth),-18,16);
   const targetInf=clamp(2.2+.22*(growth-longPotential)-.35*(eff-base.rate)+.065*((T?t.avgDuties[r.id]:z.tariff)-base.tariff)+.025*p.friction+energyImpulse*(.4+.12*d.emit/10)+foodImpulse*(.4+.30*(1-rich))+.55*(r.gov?.emergencyGDP||0),-5,35);
   const inflation=clamp(r.inflation+.27*(targetInf-r.inflation),-6,40);
   const gdp=r.gdp*Math.pow(1+growth/100,.25), pop=r.pop*Math.pow(1+clamp(d.popgrowth-.08*Math.max(0,rich-0.7),-2,3.8)/100,.25);
   const unemp=clamp(r.unemployment+.20*(clamp(d.unemployment-.46*(growth-longPotential),1,30)-r.unemployment),1,30);
   const clean=clamp(r.clean+(.10+.24*z.transition+.0024*p.carbon+.004*Math.max(0,nextE-100))*(1-r.clean/100),0,99.5);
   const productivity=r.productivity*Math.pow(1+prodGrowth/100,.25);
   const priceLevel=r.priceLevel*Math.pow(1+inflation/100,.25);
   const compTarget=100*Math.pow(productivity/100,.65)*Math.pow(priceLevel/100,-.20);
   const competitiveness=clamp(r.competitiveness+.16*(compTarget-r.competitiveness),25,350);
   const emissions=d.emit*d.pop/1000*(gdp/d.gdp)*(1-clean/100)/Math.max(.025,1-d.clean/100)*Math.pow(productivity/100,-.35);
   const capital=r.capital*Math.pow(1+clamp(2+.7*(z.invest-base.invest)-.25*rateGap,-4,12)/100,.25);
   const next={...r,gdp,pop,growth,inflation,unemployment:unemp,clean,effRate:eff,capital,productivity,priceLevel,competitiveness,emissions,gdpIndex:gdp/d.gdp*100};return next;
  });
  old.forEach((r,i)=>{F.settle(s,r,newR[i],context);if(P)P.advance(s,r,newR[i]);if(Geo)Geo.advance(s,r,newR[i]);});
  if(FX)FX.advance(s,old,newR,t);
  s.regions=newR;s.energyPrice=nextE;s.foodPrice=nextF;
  const emissions=sum(newR,r=>r.emissions);
  s.cumulative+=emissions/4;if(S){s.carbonStock=Math.max(0,s.carbonStock*Math.exp(-.008/4)+emissions/4);const target=1.45+3.1*Math.log2(1+s.carbonStock/3100);s.temp+=(target-s.temp)*.012;}else s.temp=1.45+.00045*s.cumulative;
  s.q++;updateTrade(s);if(FX){const us=newR.find(r=>r.id==="USA");for(const r of newR)r.fx.months=FX.reserveMonths(r,us);}newR.forEach(r=>sectors(r,s));s.history.push(rowSnapshot(s));
  if(s.history.length>481)s.history.splice(1,s.history.length-481);
 }
 return s;
}
function log(s,msg){s.events.unshift({q:s.q,msg});if(s.events.length>80)s.events.pop()}
function fork(s,name,id){let x=clone(s);x.parent=s.id;x.forkQ=s.q;x.id=id;x.name=name;log(x,"Zeitlinie von "+s.name+" abgezweigt.");return x;}
function policy(s,id,key,v){let r=s.regions.find(x=>x.id===id);r.policy[key]=v;if(r.gov)r.gov.mode="manual";log(s,byId[id].short+" · "+POLICY_FIELDS.find(f=>f.key===key).name+" → "+v);}
function global(s,key,v){s.globals[key]=v;log(s,GLOBAL_FIELDS.find(f=>f.key===key).name+" → "+v);}
G.WSL={F,Gov,T,S,P,Geo,M,FX,Dem,rowSnapshot,updateTrade,D,byId,clamp,sum,clone,GLOBAL_DEFAULT,GLOBAL_FIELDS,POLICY_FIELDS,quarter,defPolicy,create,step,aggregate,tradeCalc,log,fork,policy,global};
})(window);

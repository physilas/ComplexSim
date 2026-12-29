/* Autonomous macro policy, endogenous funding stress and sovereign restructuring.
   Deterministic bounded predictive controller; not a calibrated forecast or LLM. */
(function(G){
"use strict";
const F=G.WSLFinance,D=G.REGIONS,by=Object.fromEntries(D.map(x=>[x.id,x]));
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v)),sum=a=>a.reduce((x,y)=>x+y,0);
const defaults=()=>({mode:"auto",stress:0,distress:0,cooldown:0,program:0,lastDecision:-4,decision:"Noch keine Entscheidung",lossGDP:0,emergencyGDP:0});
function ensure(s){
 for(const r of s.regions){
  if(!r.gov)r.gov=defaults();
  const g=r.gov;if(!["auto","manual"].includes(g.mode)||["stress","distress","cooldown","program","lastDecision","lossGDP","emergencyGDP"].some(k=>!Number.isFinite(g[k]))||typeof g.decision!=="string")throw Error("Ungültige Politikdaten");
 }
}
function assess(r){
 const f=r.finance,l=f.last,v=F.stats(r),p=F.total(f),n=F.nominal(r),receipts=r.policy.tax*(G.WSLStructure?.taxFactor(r)||1)+(G.WSLTrade?(r.customsNominal??(r.customs||0)*r.priceLevel/100)/F.nominal(r)*100-(r.customsRef||0):0),primary=receipts-r.policy.spend-r.policy.invest-r.policy.transition-400*(r.geo?.grantOut||0)/n;
 const cost=F.coupon(f)*400/n, burden=cost/Math.max(1,receipts)*100;
 const debtGap=Math.max(0,r.debt-110), realDebtService=Math.max(0,v.coupon-r.growth-r.inflation);
 const rollover=sum(f.cohorts.filter(c=>c.due<=l.q+1).map(c=>c.p))/n*100;
 const stress=clamp(.0025*debtGap*Math.min(1,.12+realDebtService/9)+.013*Math.max(0,burden-18)+.017*Math.max(0,cost-primary-5)+.014*Math.max(0,rollover-6)+.65*Math.min(.5,r.gov.lossGDP/10)+.04*Math.max(0,r.gov.emergencyGDP)+.14*(r.geo?.financialIsolation||0)+.10*(r.fx?.risk||0),0,1);
 return {stress,burden,primary,cost,rollover,capacity:n*(.19-.17*stress),debt:p};
}
// A local reduced-order forecast; no recursive call into the whole world solver.
function forecast(r,policy){
 const d=by[r.id],start=r.policy,base=r.gov;
 let growth=r.growth,inf=r.inflation,unemp=r.unemployment,debt=r.debt,avg=F.stats(r).coupon,eff=r.effRate,score=0,util=r.structure?.util||1;
 const political=r.civic?.domesticVersion?G.WSLPolitics.policyEvaluation(r,policy):null,g=political?.goals||{growth:1,prices:1,jobs:1,solvency:1,services:1,tax:1,climate:1,security:1,integrity:1};
 const structural=r.structure,capitalTrend=structural?Object.entries(structural.contrib).filter(([k])=>k!=="cycle").reduce((v,[,x])=>v+x,0):0;
 const targetGrowth=structural?clamp(structural.initial?r.growth:capitalTrend,-3,6):clamp(d.growth*.25+2.1,1.3,4.0);
 for(let t=0;t<8;t++){
  eff+=.28*(policy.rate-eff);
  const fiscal=.22*(policy.spend-start.spend)-.21*(policy.tax-start.tax)+.3*(policy.invest-start.invest);
  const creditRisk=clamp(base.stress+.004*(debt-r.debt),0,1);
  avg+=.055*(clamp(.55*eff+.7+.012*Math.max(0,debt-80)+7*creditRisk,.2,35)-avg);
  if(structural){
   const eq=G.WSLStructure.naturalRate(r),realGap=clamp(eff-inf-eq,-8,16);
   const target=clamp(structural.util+.006*(policy.spend-start.spend-policy.tax+start.tax+policy.invest-start.invest+policy.transition-start.transition)-.010*(eff-r.effRate)-.10*(creditRisk-base.stress)-.002*Math.max(0,debt-r.debt),.63,1.12);
   const next=util+.19*(target-util);growth=clamp(targetGrowth+400*Math.log(next/util),-15,15);util=next;
   inf+=.27*(clamp(2+24*(util-1)-.13*realGap+.045*(policy.tariff-3)+((r.fx?.importInflation||0)+(r.fx?.liquidityImpulse||0))*Math.pow(.7,t)-(r.fx&&r.id!=="USA"?.12*(eff-r.effRate)*r.fx.open/100:0),-5,35)-inf);
  }else{
   growth+=.30*(clamp(r.growth+fiscal-.28*(eff-r.effRate)-.010*(debt-r.debt)-.8*creditRisk,-12,10)-growth);
   inf+=.27*(clamp(2.2+.22*(growth-targetGrowth)-.35*(eff-d.rate)+.065*(policy.tariff-3),-5,35)-inf);
  }
  unemp+=.2*(clamp(structural?structural.naturalUnemp+36*(1-util):d.unemployment-.46*(growth-targetGrowth),1,30)-unemp);
  let revenue=policy.tax*(G.WSLStructure?.taxFactor(r)||1)+(G.WSLTrade?(r.customsNominal??(r.customs||0)*r.priceLevel/100)/F.nominal(r)*100-(r.customsRef||0):0);
  let balance=revenue-policy.spend-policy.invest-policy.transition-debt*avg/100-400*(r.geo?.grantOut||0)/F.nominal(r);
  debt=Math.max(0,(debt-balance/4)/Math.pow((1+growth/100)*(1+inf/100),.25));
  const burden=debt*avg/Math.max(1,revenue);
  const debtPenalty=Math.max(0,debt-95)/55, interestPenalty=Math.max(0,burden-15)/15;
  const riskWeight=1+4*base.stress+(base.program>0?2:0);
  const civic=r.civic,need=civic&&!political?Object.values(G.WSLStructure.need(r,civic.threat)).reduce((a,b)=>a+b,0):0;
  // A social government places greater weight on service coverage and jobs;
  // a fiscal conservative on taxation and debt; others on climate or investment.
  const serviceCost=political?g.services*2.15*political.service+(.6+.8*(1-civic.support))*political.political+.020*g.climate*political.climate+.012*g.tax*political.tax**2:civic?(.07+.09*(1-civic.support))*Math.max(0,need-policy.spend)**2+.02*Math.max(0,policy.tax-d.tax)**2:0;
  const investmentCost=political ? .028*g.growth*Math.max(0,2.4-policy.invest)**2:0;
  const securityCost=political?g.security*.55*civic.threat*political.defense:0;
  const integrityCost=political?g.integrity*.21*political.admin:0;
  score+=(serviceCost+investmentCost+securityCost+integrityCost+.9*g.prices*((inf-2.2)/4)**2+.75*g.growth*(Math.max(0,targetGrowth-growth)/3)**2+.45*g.jobs*(Math.max(0,unemp-(structural?.naturalUnemp??d.unemployment))/3)**2+riskWeight*g.solvency*(.14*debtPenalty**2+.65*interestPenalty**2+.07*Math.max(0,-balance-2)**2)/3-.09*g.growth*Math.min(5,growth)+.025*g.tax*((policy.tax-d.tax)/3)**2+.02*((policy.spend-(d.tax-.8))/3)**2+.10*Math.max(0,balance-2-(debt>70?3:0))**2)*(.94**t);
 }
 score+=.17*Math.abs(policy.rate-start.rate)+.15*Math.abs(policy.tax-start.tax)+.15*Math.abs(policy.spend-start.spend)+.18*Math.abs(policy.invest-start.invest)+.18*Math.abs(policy.transition-start.transition)+(political?.friction||0);
 return {score,growth,inf,debt,unemp};
}
function choose(s,r){
 const g=r.gov,z=r.policy,d=by[r.id];
 if(g.mode!=="auto"||s.q-g.lastDecision<(g.stress>.60?2:4))return;
 const changes=[
 ["Keine Änderung",{}],["Zinsen moderat erhöhen",{rate:.75}],["Zinsen moderat senken",{rate:-.75}],
 ["Einnahmen stärken",{tax:1}],["Steuern senken",{tax:-1}],["Primärausgaben normalisieren",{spend:.75}],["Primärausgaben konsolidieren",{spend:-1}],
 ["Investitionen fördern",{invest:.5}],["Konjunktur stützen",{spend:1}],
 ["Gezielte Haushaltsreform",{tax:1,spend:-1,invest:.5}],
 ["Stabilisierungspaket",{tax:2,spend:-2,rate:r.inflation>5?.5:-.5}],
 ["Wachstumsprogramm",{invest:1,tax:.5,spend:-.5}],["Haushalt normalisieren",{tax:Math.sign(d.tax-z.tax),spend:Math.sign(d.tax-.8-z.spend)}]
 ];
 if(r.civic?.domesticVersion){
  changes.push(["Sozialer Ausgleich",{spend:1.5,tax:.5}],["Abgabenentlastung",{tax:-1,spend:-.5}],["Investitionsprogramm",{invest:1,tax:.5}],["Investitionsförderung kürzen",{invest:-.5}],["Energiewende beschleunigen",{transition:.5}],["Energiewende gegenfinanzieren",{transition:1,tax:1}],["Energiewende-Ausgaben reduzieren",{transition:-.5}],["Schulden und Zinsen stabilisieren",{tax:1.5,spend:-.5,invest:-.5,transition:-.5}]);
 }
 if(g.stress>.65||g.program>0)changes.push(["Krisenkonsolidierung",{tax:3,spend:-3,invest:-.5}]);
 const structuralNeed=r.civic?.domesticVersion?Object.values(G.WSLStructure.need(r,r.civic.threat)).reduce((a,b)=>a+b,0):0;
 const candidates=changes.map(([name,delta])=>{
  let p={...z};for(const [k,v] of Object.entries(delta)){const limits={rate:[0,25],tax:[10,60],spend:[10,60],invest:[0,8],transition:[0,8]};if(k==="rate"&&r.fx?.rateMode==="manual")continue;p[k]=clamp(p[k]+v,...limits[k]);}
  // Avoid implausible unlimited taxation/cuts; crisis targets can depart further from start.
  p.tax=clamp(p.tax,Math.min(z.tax,Math.max(10,d.tax-6)),Math.max(z.tax,Math.min(60,d.tax+(g.stress>.65||g.program>0?15:7)+(structuralNeed?Math.min(5,Math.max(0,structuralNeed-d.tax)):0))));
  p.spend=clamp(p.spend,Math.min(z.spend,Math.max(10,d.tax-(g.stress>.65||g.program>0?10:4))),Math.max(z.spend,Math.min(60,Math.max(d.tax+8,structuralNeed+3))));
  return {name,p,...forecast(r,p)};
 });
 const best=candidates.reduce((a,b)=>b.score<a.score-.015?b:a);
 const action=Object.keys(z).filter(k=>z[k]!==best.p[k]).map(k=>({tax:"Einnahmen",spend:"Primärausgaben",rate:"Leitzins",invest:"Investitionen",transition:"Energiewende"}[k]||k)+": "+best.p[k].toFixed(1)+" %");
 g.lastDecision=s.q;g.decision=best.name+(action.length?" · "+action.join(", "):"");
 g.projection={growth:best.growth,inflation:best.inf,debt:best.debt,unemployment:best.unemp};
 if(r.civic?.domesticVersion){
  const base=candidates[0],p=G.WSLPolitics.priorities(r),labels={growth:"Wachstum",prices:"Preisstabilität",jobs:"Beschäftigung",solvency:"Schuldentragfähigkeit",services:"Staatsleistungen",tax:"Steuerentlastung",climate:"Klimaschutz",security:"Sicherheit",integrity:"Rechtsstaat"};
  const goals=Object.keys(p.goals).sort((a,b)=>p.goals[b]-p.goals[a]).slice(0,3).map(k=>labels[k]);
  g.analysis={goals,capacity:p.capacity,baseline:base.score,selected:best.score,alternatives:candidates.slice().sort((a,b)=>a.score-b.score).slice(0,4).map(x=>({name:x.name,score:x.score,growth:x.growth,inflation:x.inf,debt:x.debt,chosen:x===best})),
   reason:(action.length?"Maßnahme senkt den gewichteten Modell-Zielkonflikt.":"Keine getestete Änderung verbessert die Modellziele ausreichend.")+(g.stress>.62?" Finanzierungsstress hat Vorrang.":"")};
 }
 if(action.length){r.policy=best.p;G.WSL.log(s,by[r.id].short+" · Autopolitik: "+g.decision);}
}
function prepare(s){
 ensure(s);
 // Losses from the previous quarter flow through holders, not unrelated economies.
 for(const r of s.regions){
  const i=D.findIndex(d=>d.id===r.id),loss=sum(s.regions.map(other=>F.usd(other,sum(other.finance.last.lossTo?.[i]||[0]),true)));
  r.gov.lossGDP=100*loss/F.usd(r,F.nominal(r));
  r.gov.emergencyGDP=100*(r.finance.last.emergency||0)/F.nominal(r);
  r.gov.stress=assess(r).stress;
  r.gov.distress=r.gov.stress>.62?r.gov.distress+1:Math.max(0,r.gov.distress-1);
  r.gov.cooldown=Math.max(0,r.gov.cooldown-1);r.gov.program=Math.max(0,r.gov.program-1);
 }
 for(const r of s.regions)choose(s,r);
 // Public rescue institutions have bounded new lending capacity per quarter.
 return {remaining:Object.fromEntries(s.regions.map(r=>[r.id,r.gov.stress<.40&&r.debt<180?F.usd(r,F.nominal(r))*.005*(1-r.gov.stress):0]))};
}
function plan(s,r,last,context){
 const a=assess(r),n=F.nominal(r);
 const gross=Math.max(0,a.rollover*n/100+sum(Object.values(last.expenses))+last.interest-last.receipts-r.finance.cash);
 let gap=Math.max(0,gross-a.capacity),support=[],available=0;
 const lenders=s.regions.filter(x=>x.id!==r.id&&context.remaining[x.id]>0&&(G.WSLGeo?.creditAccess(s,x.id,r.id)??1)>.25);
 if(gap>n*.004&&r.gov.mode==="auto"&&r.gov.stress>.58){
  available=sum(lenders.map(x=>context.remaining[x.id]))/(G.WSLFX?.rate(r)??1);
 }
 // A persistent funding gap can require restructuring instead of unlimited lending.
 const haircut=r.gov.cooldown===0&&r.gov.distress>=3&&(gap-available>n*.01||a.burden>48)&&a.debt>n*.65
  ?clamp((r.debt-120)/Math.max(1,r.debt),.14,.55):0;
 if(!haircut&&available>0){
  const amount=Math.min(available,gap,n*.04);
  for(const x of lenders){const p=amount*context.remaining[x.id]/Math.max(1e-300,available*(G.WSLFX?.rate(r)??1));context.remaining[x.id]=Math.max(0,context.remaining[x.id]-F.usd(r,p));if(p>0)support.push({id:x.id,p});}
  if(amount>0)r.gov.program=12;
 }
 if(haircut){r.gov.cooldown=12;r.gov.distress=0;}
 return {haircut,support,capacity:a.capacity};
}
G.WSLGov={ensure,prepare,plan,assess,forecast,defaults};
})(window);

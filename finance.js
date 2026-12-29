/* Nominal sovereign-debt accounting. Amounts in normalized issuer currency billions, flows per quarter.
   Creditors pool fungible local-currency bond holdings across maturities; USD valuation is separate. */
(function(G){
"use strict";
const D=G.REGIONS, ids=D.map(d=>d.id), idx=Object.fromEntries(ids.map((id,i)=>[id,i]));
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x)), sum=a=>a.reduce((x,y)=>x+y,0);
const TYPES=["Privathaushalte (direkt)","Geschäftsbanken","Fonds & Versicherungen","Zentralbanken","Staatliche Institutionen"];
const BUDGET=[
 ["social","Sozialleistungen",19,"#147f76"],["pension","Renten",13,"#658f9e"],["health","Gesundheit",18,"#457d90"],
 ["education","Bildung",10,"#7ab6a8"],["research","Forschung",4,"#9d87c4"],["infra","Infrastruktur",9,"#d1a353"],
 ["defense","Verteidigung",7,"#8b9a73"],["admin","Verwaltung & Sonstiges",20,"#8a9ca5"]
];
const nominal=r=>r.gdp*r.priceLevel/100;
const usd=(r,x,flow=false)=>G.WSLFX?.usd(r,x,flow)??x;
const total=f=>sum(f.cohorts.map(c=>c.p));
const coupon=f=>sum(f.cohorts.map(c=>c.p*c.rate/100/4));
const zero=()=>D.map(()=>TYPES.map(()=>0));
const initialWeights=r=>{
 let weights=Object.fromEntries(BUDGET.map(([k,,v])=>[k,v]));const v=r&&G.WSL_STRUCTURE_DATA?.[r.id]?.values;
 if(v){const pension=clamp(v.old/100*33/Math.max(1,r.policy.spend)*100,4,36),defense=clamp(v.military/Math.max(1,r.policy.spend)*100,2,v.military>12?55:25);const rest=(100-pension-defense)/80;
  for(const k of Object.keys(weights))weights[k]=k==="pension"?pension:k==="defense"?defense:weights[k]*rest;}
 return weights;
};
function shares(weights){let t=sum(BUDGET.map(([k])=>weights[k]));return Object.fromEntries(BUDGET.map(([k,,v])=>[k,t?weights[k]/t:v/100]));}
function yieldRate(r,eff=r.effRate){return clamp(.55*eff+.7+.012*Math.max(0,r.debt-80)+7*(r.gov?.stress||0)+2.5*(r.geo?.financialIsolation||0)+1.6*(r.fx?.risk||0),.2,35);}
function allocation(s,r){
 const baselineDomestic=clamp(.48+.15*Math.log10(Math.max(1,r.gdp/1000))+.10*(r.effRate<3)-.007*Math.max(0,yieldRate(r)-5),.30,.85);
 const raw=s.regions.map(other=>other.id===r.id?0:Math.pow(usd(other,nominal(other)),.67)*(0.55+(.65*other.productivity/100)**.25)/(1+.025*Math.max(0,other.debt-100)) );
 const weights=raw.map((w,i)=>w*(G.WSLGeo?.creditAccess(s,s.regions[i].id,r.id)??1)*(G.WSLFX?.credit(s.regions[i],r)??1));
 const denom=sum(weights),domestic=r.fx?1-(1-baselineDomestic)*clamp(denom/Math.max(1e-100,sum(raw)),0,1):baselineDomestic;
 return s.regions.map((other,i)=>{
  const local=other.id===r.id, fraction=local?(denom>0?domestic:1):denom>0?(1-domestic)*weights[i]/denom:0;
  const types=local?[.16,.29,.30,.21,.04]:[.06,.22,.38,.20,.14];
  return types.map(x=>fraction*x);
 });
}
function addIssue(f,p,rate,due){
 if(!(p>0))return;
 let c=f.cohorts.find(x=>x.due===due);
 if(c){c.rate=(c.p*c.rate+p*rate)/(c.p+p);c.p+=p;}else f.cohorts.push({p,rate,due});
}
function allocate(f,s,r,p,rate,q){
 if(!(p>0))return;
 const dist=allocation(s,r);for(let i=0;i<D.length;i++)for(let j=0;j<TYPES.length;j++)f.holdings[i][j]+=p*dist[i][j];
 for(const [years,part,spread] of [[1,.15,-.2],[3,.35,0],[7,.50,.35]])addIssue(f,p*part,Math.max(.05,rate+spread),q+4*years);
}
function reduceHoldings(f,p,old){if(p<=0||old<=0)return;const factor=clamp(1-p/old,0,1);f.holdings=f.holdings.map(row=>row.map(x=>x*factor));}
function expensePlan(r,n){
 let z=r.policy,w=shares(r.finance?.weights||initialWeights());
 let expenses=Object.fromEntries(BUDGET.map(([k])=>[k,n*z.spend/100*w[k]]));
 expenses.invest=n*z.invest/100;expenses.transition=n*z.transition/100;expenses.aid=r.geo?.grantOut||0;expenses.reconstruction=r.geo?.grantIn||0;
 return expenses;
}
function snapshot(s,r,trade){
 let f=r.finance,n=nominal(r)/4,p=total(f),interest=coupon(f),expenses=expensePlan(r,n);
 let interestTo=f.holdings.map(row=>row.map(x=>p?interest*x/p:0));
 const rawCustoms=trade?.customs?.[r.id]??r.customs??0;
 const customs=G.WSLTrade?(r.fx&&trade?.customsUSD?.[r.id]!==undefined?trade.customsUSD[r.id]/G.WSLFX.rate(r):r.fx&&r.customsNominal!==undefined?r.customsNominal:rawCustoms*r.priceLevel/100)/4:0;
 const otherReceipts=n*Math.max(0,r.policy.tax*(G.WSLStructure?.taxFactor(r)||1)-(G.WSLTrade?(r.customsRef||0):0))/100;
 return {q:s.q,fxRate:G.WSLFX?.rate(r)??1,gdp:n*4,receipts:otherReceipts+customs+(r.geo?.grantIn||0),aidReceived:r.geo?.grantIn||0,customs,otherReceipts,expenses,interest,interestTo,principal:0,issued:0,repaid:0,opening:p,closing:p,cashChange:0,initial:true,marketYield:yieldRate(r)};
}
function initialize(s,r){
 let p=Math.max(0,r.debt)*nominal(r)/100,rate=yieldRate(r);
 let f={startQ:s.q,weights:initialWeights(r),cohorts:[],holdings:allocation(s,r).map(row=>row.map(x=>x*p)),cash:0,last:null};
 for(let i=1;i<=28;i++)addIssue(f,p/28,rate,s.q+i);
 r.finance=f;f.last=snapshot(s,r);r.debt=p/nominal(r)*100;r.balance=balance(f.last);return f;
}
function valid(f,q){
 return f&&Number.isInteger(f.startQ)&&f.startQ<=q&&f.startQ>=0&&Number.isFinite(f.cash)&&f.cash>=0&&
 BUDGET.every(([k])=>Number.isFinite(f.weights?.[k])&&f.weights[k]>=0&&f.weights[k]<=100)&&sum(Object.values(f.weights))>0&&
 Array.isArray(f.cohorts)&&f.cohorts.length<=40&&f.cohorts.every(c=>Number.isFinite(c.p)&&c.p>=0&&Number.isFinite(c.rate)&&c.rate>=0&&Number.isInteger(c.due)&&c.due>q&&c.due<=q+40)&&
 matrixValid(f.holdings)&&Math.abs(sum(f.holdings.map(sum))-total(f))<=1e-8*Math.max(1,total(f))&&
 f.last&&Number.isFinite(f.last.gdp)&&f.last.gdp>0&&["receipts","interest","principal","issued","repaid","opening","closing","cashChange","marketYield"].every(k=>Number.isFinite(f.last[k]))&&
 [...BUDGET.map(x=>x[0]),"invest","transition"].every(k=>Number.isFinite(f.last.expenses?.[k])&&f.last.expenses[k]>=0)&&["aid","reconstruction"].every(k=>f.last.expenses[k]===undefined||(Number.isFinite(f.last.expenses[k])&&f.last.expenses[k]>=0))&&matrixValid(f.last.interestTo)&&["haircut","rescue","emergency","customs","otherReceipts","aidReceived"].every(k=>f.last[k]===undefined||(Number.isFinite(f.last[k])&&f.last[k]>=0))&&["lossTo","supportFrom"].every(k=>f.last[k]===undefined||matrixValid(f.last[k]))&&(f.last.fxRate===undefined||(Number.isFinite(f.last.fxRate)&&f.last.fxRate>0))&&(f.last.netByHolder===undefined||(Array.isArray(f.last.netByHolder)&&f.last.netByHolder.length===D.length&&f.last.netByHolder.every(Number.isFinite)));
}
function matrixValid(m){return Array.isArray(m)&&m.length===D.length&&m.every(row=>Array.isArray(row)&&row.length===TYPES.length&&row.every(x=>Number.isFinite(x)&&x>=0));}
function ensure(s){for(const r of s.regions){if(!r.finance)initialize(s,r);else{
 const f=r.finance;
 for(const [oldKey,newKey,fraction] of [["social","pension",13/32],["education","research",4/14]]){
  if(f.weights?.[newKey]===undefined&&Number.isFinite(f.weights?.[oldKey])){const val=f.weights[oldKey];f.weights[newKey]=val*fraction;f.weights[oldKey]=val-f.weights[newKey];}
  if(f.last?.expenses?.[newKey]===undefined&&Number.isFinite(f.last?.expenses?.[oldKey])){const val=f.last.expenses[oldKey];f.last.expenses[newKey]=val*fraction;f.last.expenses[oldKey]=val-f.last.expenses[newKey];}
 }
 if(!valid(f,s.q))throw Error("Ungültige Finanzdaten: "+r.id);
}}}
function balance(last){return (last.receipts-sum(Object.values(last.expenses))-last.interest)/last.gdp*400;}
function settle(s,r,next,context){
 const f=r.finance,q=s.q+1,opening=total(f),last=snapshot(s,r,context?.trade),before=f.holdings.map(sum);
 last.q=q;last.initial=false;last.marketYield=yieldRate(r,next.effRate);
 last.haircut=0;last.rescue=0;last.emergency=0;last.lossTo=zero();last.supportFrom=zero();
 const plan=context?G.WSLGov.plan(s,r,last,context):{haircut:0,support:[],capacity:Infinity};
 if(plan.haircut>0){
  last.haircut=opening*plan.haircut;last.lossTo=f.holdings.map(row=>row.map(x=>x*plan.haircut));
  reduceHoldings(f,last.haircut,opening);
  const old=f.cohorts;f.cohorts=[];
  for(const c of old)addIssue(f,c.p*(1-plan.haircut),Math.min(c.rate*.72,6),Math.min(q+40,Math.max(q+8,c.due+8)));
  G.WSL.log(s, D[idx[r.id]].short+" · Umschuldung: "+Math.round(plan.haircut*100)+" % Forderungsverlust, Laufzeiten verlängert.");
 }
 const afterHaircut=total(f);
 const maturity=sum(f.cohorts.filter(c=>c.due<=q).map(c=>c.p));
 f.cohorts=f.cohorts.filter(c=>c.due>q);reduceHoldings(f,maturity,afterHaircut);
 let deficit=sum(Object.values(last.expenses))+last.interest-last.receipts;
 let cashBefore=f.cash,need=maturity+deficit;
 let useCash=Math.min(f.cash,Math.max(0,need));f.cash-=useCash;need-=useCash;
 let buyback=0,issued=0;
 if(need>0){
  issued=need;let amount=need;
  // Rescue loans are public-institution claims, capped by lender capacity.
  for(const a of plan.support){let p=Math.min(a.p,amount);if(p<=0)continue;f.holdings[idx[a.id]][4]+=p;last.supportFrom[idx[a.id]][4]+=p;last.rescue+=p;addIssue(f,p,2.5,q+40);amount-=p;}
  if(last.rescue>0)G.WSL.log(s,D[idx[r.id]].short+" · Internationale Stützung: "+last.rescue.toFixed(1)+" Mrd. Modell-$, Reformprogramm.");
  const market=Math.min(amount,plan.capacity);allocate(f,s,r,market,last.marketYield,q);amount-=market;
  if(amount>1e-8){last.emergency=amount;f.holdings[idx[r.id]][3]+=amount;addIssue(f,amount,Math.max(.5,next.effRate),q+4);if(s.q%4===0)G.WSL.log(s,D[idx[r.id]].short+" · Notfinanzierung durch Zentralbank: "+amount.toFixed(1)+" Mrd. Modell-$.");}
 }
 else if(need<0){const outstanding=total(f);buyback=Math.min(-need,outstanding);if(outstanding>0){reduceHoldings(f,buyback,outstanding);f.cohorts=f.cohorts.map(c=>({...c,p:c.p*(1-buyback/outstanding)})).filter(c=>c.p>0);}f.cash+=-need-buyback;}
 Object.assign(last,{principal:maturity,issued,repaid:maturity+buyback,closing:total(f),cashChange:f.cash-cashBefore});
 last.netByHolder=f.holdings.map((row,i)=>sum(row)-before[i]+sum(last.lossTo[i]));
 f.last=last;next.finance=f;next.debt=last.closing/nominal(next)*100;next.balance=balance(last);
}
function stats(r){
 const f=r.finance,l=f.last,p=total(f),n=nominal(r),annual=x=>4*x;
 return {aidReceived:annual(l.aidReceived||0),aidGiven:annual(l.expenses.aid||0),reconstruction:annual(l.expenses.reconstruction||0),debt:p,cash:f.cash,nominalGDP:n,receipts:annual(l.receipts),expenses:annual(sum(Object.values(l.expenses))+l.interest),interest:annual(l.interest),interestGDP:annual(l.interest)/l.gdp*100,interestRevenue:l.receipts?l.interest/l.receipts*100:0,primary:annual(l.receipts-sum(Object.values(l.expenses))),coupon:p?coupon(f)*400/p:0,yield:yieldRate(r),maturity:p?sum(f.cohorts.map(c=>c.p*(c.due-l.q)/4))/p:0,dueYear:sum(f.cohorts.filter(c=>c.due<=l.q+4).map(c=>c.p)),issued:annual(l.issued),repaid:annual(l.repaid),balance:balance(l),haircut:l.haircut||0,rescue:l.rescue||0,emergency:l.emergency||0,stress:100*(r.gov?.stress||0)};
}
function creditors(r){
 const f=r.finance,p=total(f);return D.map((d,i)=>({id:d.id,amount:sum(f.holdings[i]),share:p?sum(f.holdings[i])/p*100:0,types:f.holdings[i],interest:sum(f.last.interestTo[i])*4,interestTypes:f.last.interestTo[i].map(x=>4*x)}));
}
function assets(s,holder){const i=idx[holder];return s.regions.map(r=>({id:r.id,amount:usd(r,sum(r.finance.holdings[i])),types:r.finance.holdings[i].map(x=>usd(r,x)),interest:usd(r,sum(r.finance.last.interestTo[i])*4,true)}));}
function householdStats(s,holder){
 const r=s.regions.find(x=>x.id===holder),a=sum(assets(s,holder).map(x=>x.types[0]));
 // Explicit behavioural assumption: typical direct bond owner holds at least 0.6 annual GDP per capita.
 const participation=clamp(a/usd(r,nominal(r))/.6,0,.65);
 return {amount:a,participation:100*participation,owners:r.pop*participation};
}
G.WSLFinance={TYPES,BUDGET,nominal,usd,total,coupon,shares,initialWeights,yieldRate,ensure,initialize,settle,stats,creditors,assets,householdStats,expensePlan,balance,valid};
})(window);

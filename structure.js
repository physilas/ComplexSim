/* v1.5: 21 five-year age cohorts, productive capital, human capital and structural services.
   Real amounts in 2023 model billion USD, population in million. All transitions are quarterly. */
(function(G){
"use strict";
const D=G.REGIONS,B=G.WSL_STRUCTURE_DATA,F=G.WSLFinance;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),sum=(xs)=>xs.reduce((a,b)=>a+b,0), mix=(a,b,k)=>a+(b-a)*k;
const ALPHA=.33,DT=.25, KEYS=["social","pension","health","education","research","infra","defense","admin"];
const labels={social:"Soziale Absicherung",pension:"Alterssicherung",health:"Gesundheitsversorgung",education:"Humankapital",research:"Innovationskraft",infra:"Infrastruktur",defense:"Verteidigungsfähigkeit",admin:"Staatliche Leistungsfähigkeit"};
const stockOf={social:"social",pension:"pension",health:"health",education:"human",research:"innovation",infra:"infra",defense:"defense",admin:"institution"};
const ddata=id=>B[id].values;
function ageTotals(c){return {young:sum(c.slice(0,3)),working:sum(c.slice(3,13)),old:sum(c.slice(13)),total:sum(c)}}
function cohorts(pop,d){
 const y=clamp(d.young/100,.06,.55),o=clamp(d.old/100,.015,.42),w=1-y-o;
 const yweights=[1.06,1,.94], wweights=Array.from({length:10},(_,i)=>1+(.5-y*1.6)*(i-4.5)/8);
 const oweights=Array.from({length:8},(_,i)=>Math.exp(-.4*i-.08*i*i));
 return [[y,yweights],[w,wweights],[o,oweights]].flatMap(([share,weights])=>weights.map(x=>pop*share*x/sum(weights)));
}
function lifeHazards(life){
 // Gompertz-like illustrative age profile, scaled to observed life expectancy via a synthetic life table.
 const base=Array.from({length:21},(_,i)=>i===0?.0028:i===20?.46:.00025+.000105*Math.exp((i*5+2.5)*.094));
 function expected(scale){let survival=1,value=0;for(let i=0;i<20;i++){const h=base[i]*scale;value+=survival*(1-Math.exp(-5*h))/h;survival*=Math.exp(-5*h);}return value+survival/(base[20]*scale);}
 let low=.1,high=15;for(let i=0;i<18;i++){const m=(low+high)/2;if(expected(m)>life)low=m;else high=m;}return base.map(x=>x*(low+high)/2);
}
function getLabor(m){let p=ageTotals(m.age);return Math.max(1e-12,p.working*m.participation*(1-m.naturalUnemp/100)+.085*(m.age[13]+m.age[14]));}
function unitGDP(r,m,damage=m.damage||1){return m.tech*Math.pow(m.K,ALPHA)*Math.pow(Math.max(1e-12,m.human*getLabor(m)),1-ALPHA)*damage*m.util;}
function init(r,s){
 const v=ddata(r.id),ln=Math.log(Math.max(400,r.gdp/r.pop*1000)/1000);
 const m={beginQ:s.q,age:s.q===0&&G.WSLDemography?G.WSLDemography.initialAge(r):cohorts(r.pop,v),fertility:v.fertility,life:v.life,participation:clamp(v.participation/100*(1-v.young/100)/(1-(v.young+v.old)/100),.36,.91),naturalUnemp:clamp(r.unemployment,2,18),
  K:r.gdp*clamp(v.investment/100/.075,2.1,5.2),tech:1,util:1,damage:1,
  human:clamp(.24+.27*v.school/100+.005*(v.life-50)+.02*ln,.28,.96),
  health:clamp((v.life-45)/43,.27,.98),infra:clamp(.48*v.internet/100+.45*v.electricity/100+.07*v.access,.19,.99),
  institution:v.governance,innovation:clamp(.17+.16*Math.sqrt(v.rd)+.08*ln,.18,.98),
  social:clamp(.23+.15*ln,.24,.89),pension:clamp(.2+.12*ln,.22,.9),defense:clamp(.18+.18*Math.sqrt(v.military)+.06*ln,.20,.9),
  inequality:clamp(.53-.08*v.governance-.026*ln,.26,.56),wellbeing:.5,investment:v.investment,births:0,deaths:0,migration:0,contrib:{technology:0,capital:0,human:0,workers:0,cycle:0,environment:0}};
 m.tech=r.gdp/unitGDP(r,m);m.baseInstitution=m.institution;m.baseA=m.tech;m.baseK=m.K;m.baseLabor=getLabor(m);m.baseHuman=m.human;m.baseUtil=m.util;m.potential=r.gdp;m.workers=getLabor(m);m.lastGrowth=r.growth;m.wellbeing=wellbeing(r,m);m.initial=true;
 r.structure=m;return m;
}
function ensure(s){
 for(const r of s.regions){
  if(!r.structure){init(r,s);continue;}
  let m=r.structure;
  if(!Array.isArray(m.age)||m.age.length!==21||m.age.some(x=>!Number.isFinite(x)||x<0)||Math.abs(sum(m.age)-r.pop)>1e-8*Math.max(1,r.pop)||["K","tech","human","util","life","fertility","participation","damage","institution","infra","innovation","social","pension","health","defense","inequality","wellbeing","baseInstitution","baseK","baseA","workers","potential","naturalUnemp","investment"].some(k=>!Number.isFinite(m[k]))||!(m.K>0&&m.tech>0&&m.human>0&&m.util>0&&m.damage>0&&m.baseA>0&&m.baseK>0))throw Error("Ungültige Strukturdaten: "+r.id);
 }
 if(!Number.isFinite(s.carbonStock))s.carbonStock=Math.max(0,s.cumulative||0);
 if(!Number.isFinite(s.structureVersion))s.structureVersion=1;
}
function need(r,threat=0){const m=r.structure,v=ddata(r.id),a=ageTotals(m.age),old=a.old/a.total,young=a.young/a.total,poverty=clamp(1-Math.log(Math.max(500,r.gdp/r.pop*1000)/500)/5,0,1);
 return {social:2.6+3.8*poverty+4*Math.max(0,m.inequality-.28),pension:old*33,health:3.3+old*11,education:2.6+young*8,research:.65+1.15*m.human,infra:2.1+1.8*(1-v.access)+1.2*Math.max(0,1-m.infra),defense:.75+1.7*threat+.28*v.military+(r.geo?.commitment||0),admin:2.4+1.6*(1-m.institution)};
}
function budget(r,threat=0){
 let w=F.shares(r.finance.weights),n=need(r,threat);
 return KEYS.map(k=>({key:k,label:labels[k],spend:r.policy.spend*(w[k]||0),need:n[k],cover:r.policy.spend*(w[k]||0)/Math.max(.01,n[k]),stock:r.structure[stockOf[k]]}));
}
function taxFactor(r){let m=r.structure,c=r.civic,integrity=c?.domesticVersion?clamp((.78+.22*c.integrity)/(.78+.22*c.baseIntegrity),.83,1.18):1;return m?clamp((.55+.45*m.institution)/(.55+.45*m.baseInstitution)*integrity,.55,1.25):1;}
function naturalRate(r){let m=r.structure;return clamp(2+1.8*(1-m.institution)+.8*(1-m.infra),1.7,5.5);}
function wellbeing(r,m){return clamp(.24+.17*Math.tanh(Math.log(Math.max(400,r.gdp/r.pop*1000)/16000))+.16*m.health+.12*m.social+.10*m.pension+.12*m.infra+.08*m.institution-.12*m.inequality-.003*Math.max(0,r.unemployment-4)-.004*Math.max(0,r.inflation-3),0,1);}
function serviceTargets(r,m,policy,threat){
 const p=need(r,threat),w=F.shares(r.finance.weights),income=r.gdp/r.pop*1000,afford=clamp(.60+.40*Math.log1p(income/1000)/Math.log(81),.6,1);
 const political=r.civic,integrity=political?.domesticVersion?(.85+.15*political.integrity)/(.85+.15*political.baseIntegrity):1;
 const efficiency=(.66+.34*m.institution)*integrity;
 return Object.fromEntries(KEYS.map(k=>{
  const partition=k==="social"&&r.demography?(1-r.demography.familyShare/100)/.75:1;
  const ratio=policy.spend*(w[k]||0)*partition/Math.max(.01,p[k]),sat=(1-Math.exp(-ratio))/(1-Math.exp(-1)),capacity=k==="defense"?(.6+.4*m.institution):k==="admin"?(.8+.2*afford):efficiency*afford;
  return [stockOf[k],clamp(.04+.96*sat*capacity,.04,.995)];
 }));
}
function demography(r,m,target,shock){
 const d=ddata(r.id),v=ageTotals(m.age),coverage=target.social+target.health;
 const baselineTarget=1.86+.25*(m.social-.55)+.12*(m.health-.65)+.08*(m.pension-.45)+.20*Math.max(0,.70-m.human);
 const fertility=clamp(mix(m.fertility,baselineTarget,DT/(m.fertility>2.25?34:52)),.8,5.5);
 const lifeTarget=clamp(81+9*m.health-7*(1-m.institution)-2*d.climate*(1-m.infra)-3*(shock||0),61,92);
 const life=mix(m.life,lifeTarget,DT/28),haz=lifeHazards(life);
 const next=Array(21).fill(0);let deaths=0;
 for(let i=0;i<21;i++){let born=m.age[i],dead=born*(1-Math.exp(-DT*haz[i]*(1+.2*(shock||0))));let alive=born-dead;deaths+=dead;
  const aged=i<20?alive/20:0;next[i]+=alive-aged;if(i<20)next[i+1]+=aged;}
 const births=.5*sum(m.age.slice(3,10))*fertility/35*DT;
 next[0]+=births;
 return {age:next,fertility,life,births,deaths,migration:0};
}
function emission(r,next,d){
 const intensity=(d.emit*d.pop/1000/d.gdp)*Math.pow(Math.max(.02,next.structure.tech/next.structure.baseA),-.65)*(1-next.clean/100)/Math.max(.025,1-d.clean/100);
 return Math.max(0,next.gdp*intensity);
}
function advance(s,r,env){
 const W=G.WSL,d=W.byId[r.id],v=ddata(r.id),z=r.policy,base=r.structure,m={...base},dt=DT;
 const threat=env.threat||0,shock=env.conflict||0,target=serviceTargets(r,base,z,threat);
 const taus={social:5,pension:10,health:17,human:32,innovation:14,infra:27,defense:12,institution:46};
 for(const [k,t] of Object.entries(taus))m[k]=mix(base[k],target[k],dt/t);
 // Conflict damages capital and public stocks; only aggregate economic consequences are represented.
 m.infra*=Math.exp(-.018*shock*dt);m.health*=Math.exp(-.008*shock*dt);m.institution*=Math.exp(-(.006*shock+.015*(r.civic?.unrest||0))*dt);
 const grantRatio=(r.geo?.grantIn||0)*100/Math.max(1e-12,r.gdp*r.priceLevel);
 m.infra=clamp(m.infra+1.1*grantRatio,0,1);m.health=clamp(m.health+.4*grantRatio,0,1);
 Object.assign(m,env.demo?.structure??demography(r,base,target,shock));
 if(env.demo?.incomingWorkers>0){const from=env.demo.incomingWorkers,working=ageTotals(m.age).working;m.human=clamp((m.human*Math.max(0,working-from)+env.demo.incomingHuman)/Math.max(1e-100,working),.04,.995);}
 m.participation=mix(base.participation,clamp(.48+.19*m.human+.17*m.health+.06*m.social,.36,.91),dt/22);
 m.naturalUnemp=mix(base.naturalUnemp,clamp(3.0+5*(1-m.institution)+3*(1-m.human),2,16),dt/16);
 const realRate=env.eff-r.inflation,eq=naturalRate(r),rateGap=clamp(realRate-eq,-8,16);
 const legalImpact=r.civic?.domesticVersion?4.5*(r.civic.ruleLaw-r.civic.baseRuleLaw)-2.4*r.civic.unrest:0;
 const qInvest=clamp(v.investment+1.5*(z.invest-.8)+4*(m.infra-base.infra)+6*(m.institution-base.baseInstitution)-.55*rateGap-2.2*(1-v.access)-9*(r.gov?.stress||0)-6*shock-5*(r.geo?.financialIsolation||0)+legalImpact,5,45);
 m.investment=mix(base.investment,qInvest,.17);
 m.K=Math.max(1e-12,base.K*Math.exp(-(.045+.006*(1-v.access)+.005*v.climate+.025*shock)*dt)+r.gdp*m.investment/100*dt+.65*(r.geo?.grantIn||0)*100/r.priceLevel);
 const absorptive=(.1+.9*m.human)*(.1+.9*m.institution)*(.25+.75*m.infra);
 const regionalFrontier=env.frontier*(.60+.40*v.access);
 const gap=clamp(Math.log(Math.max(base.tech,regionalFrontier)/base.tech),0,4);
 const endogenous=.18+1.2*m.innovation*m.human*(.45+.55*m.institution)+.9*gap*absorptive-.17*(1-v.access);
 const legalTech=r.civic?.domesticVersion ? .23*(r.civic.ruleLaw-r.civic.baseRuleLaw)-.14*r.civic.unrest:0;
 const techRate=clamp(endogenous+s.globals.tech-.45*shock-.5*Math.max(0,.3-m.institution)+legalTech,-3,6);
 m.tech=base.tech*Math.exp(techRate/100*dt);
 const damage=1/(1+.036*v.climate*Math.pow(Math.max(0,env.climateDamage),1.65)/(0.45+.55*m.infra));
 m.damage=damage;
 const socialGap=(m.social-.55)*.055+(m.pension-.5)*.025;
 const fiscal=clamp((z.spend-z.tax+z.invest+z.transition)*.006,-.09,.10);
 const trade=clamp((env.nx-env.tradeRef)*.002+((env.importShare-env.importRef)*100)*.0015,-.09,.09);
 const supply=-.045*Math.max(0,(env.energy-100)/100)*(1-clamp(d.energy/2,0,1))-.015*Math.max(0,(env.food-100)/100);
 const utilTarget=clamp(1+fiscal+socialGap-.07*(r.civic?.unrest||0)-.010*rateGap+trade+supply-.13*(r.gov?.stress||0)-.022*Math.min(15,r.gov?.lossGDP||0)-.12*shock-.045*(r.geo?.restrictions||0)-.006*Math.max(0,r.fx?.importInflation||0),.63,1.12);
 m.util=mix(base.util,utilTarget,.19);m.workers=getLabor(m);m.potential=unitGDP(r,m)/m.util;
 const gdp=unitGDP(r,m),pop=sum(m.age),growth=100*Math.expm1(4*Math.log(gdp/r.gdp));
 const contributions={technology:Math.log(m.tech/base.tech),capital:ALPHA*Math.log(m.K/base.K),human:(1-ALPHA)*Math.log(m.human/base.human),workers:(1-ALPHA)*Math.log(m.workers/base.workers),cycle:Math.log(m.util/base.util),environment:Math.log(m.damage/base.damage)};
 const lg=sum(Object.values(contributions));m.contrib=Object.fromEntries(Object.entries(contributions).map(([k,x])=>[k,x*(Math.abs(lg)>1e-12?growth/lg:400)]));m.lastGrowth=growth;m.initial=false;
 const unemployment=mix(r.unemployment,clamp(m.naturalUnemp+36*(1-m.util),1,30),.22);
 const inflation=mix(r.inflation,clamp(2+24*(m.util-1)-.13*rateGap+.045*(env.avgDuty-3)+.025*s.globals.friction+env.energyImpulse*.65+env.foodImpulse*.55+.6*(r.gov?.emergencyGDP||0)+1.8*shock+1.2*(r.geo?.restrictions||0)+(r.fx?.importInflation||0)+(r.fx?.liquidityImpulse||0),-5,35),.27);
 const clean=clamp(r.clean+(.10+.24*z.transition+.0024*s.globals.carbon+.004*Math.max(0,env.energy-100))*(1-r.clean/100),0,99.5);
 const productivity=100*(m.tech/m.baseA)*Math.pow((m.K/m.baseK)/(m.workers/m.baseLabor),ALPHA)*Math.pow(m.human/m.baseHuman,1-ALPHA);
 const priceLevel=r.priceLevel*Math.pow(1+inflation/100,.25);
 const competitive=clamp(100*(.48+.52*m.infra)/(.48+.52*base.infra)*(1+.18*Math.log(m.tech/base.tech)-.04*(inflation-2)),30,225);
 const next={...r,gdp,pop,growth,inflation,unemployment,clean,effRate:env.eff,capital:m.K/m.baseK*100,productivity,priceLevel,competitiveness:mix(r.competitiveness,competitive,.16),gdpIndex:gdp/d.gdp*100,structure:m,...(env.demo?{demography:env.demo.state}:{})};
 const distribution=r.civic?.domesticVersion?-.0025*(z.tax-d.tax)+.055*(1-r.civic.integrity):0;
 m.inequality=mix(base.inequality,clamp(.48-.15*m.social-.08*m.pension-.05*m.institution+.005*unemployment+distribution,.24,.65),dt/12);m.wellbeing=wellbeing(next,m);next.emissions=emission(r,next,d);return next;
}
G.WSLStructure={ensure,advance,ageTotals,need,budget,taxFactor,naturalRate,getLabor,unitGDP,KEYS,labels,stockOf,ddata};
})(window);

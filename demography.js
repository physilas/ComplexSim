/* v1.9: sex-specific quarter-of-age cohorts; demographic transition and paired migration.
   People in millions, fertility in children/woman, infant mortality per 1000 births.
   The final cohort contains age 100+. All coefficients are illustrative, not forecasts. */
(function(G){
"use strict";
const D=G.REGIONS,B=G.WSL_DEMOGRAPHY_DATA,F=G.WSLFinance;
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v)),mix=(a,b,k)=>a+(b-a)*k,sum=a=>a.reduce((x,y)=>x+y,0);
const N=401,DT=.25,AGE=Array.from({length:N},(_,i)=>Math.min(20,Math.floor(i/20)));
const BASE_OPEN={USA:65,CAN:85,MEX:50,BRA:55,LAM:55,EUR:65,GBR:65,RUS:40,NEU:55,MNA:50,AFR:50,CHN:25,IND:40,JPN:12,KOR:20,SEA:50,SAS:40,OCE:75,UKR:45};
const bands=id=>B[id].bands.slice(0,16).concat([0,1,2,3,4].map(i=>[B[id].bands[16][0]*[.54,.28,.13,.04,.01][i],B[id].bands[16][1]*[.62,.25,.10,.025,.005][i]]));
function initialAge(r){const b=bands(r.id),shares=b.map(a=>sum(a)),total=sum(shares);return shares.map(x=>r.pop*x/total)}
function split(r){
 const b=bands(r.id),a=r.structure.age, female=Array(N).fill(0),male=Array(N).fill(0);
 for(let i=0;i<21;i++){const share=b[i][0]/Math.max(1e-100,sum(b[i])),n=i===20?1:20;for(let j=0;j<n;j++){female[i*20+j]=a[i]*share/n;male[i*20+j]=a[i]*(1-share)/n;}}
 return {female,male};
}
function ageGroups(f,m){const a=Array(21).fill(0);for(let i=0;i<N;i++)a[AGE[i]]+=f[i]+m[i];return a;}
function sexGroups(r){const x=r.demography,a=Array.from({length:21},()=>[0,0]);for(let i=0;i<N;i++){a[AGE[i]][0]+=x.female[i];a[AGE[i]][1]+=x.male[i];}return a;}
const zeroFlows=()=>Object.fromEntries(D.map(d=>[d.id,0]));
function budget(r){const m=r.structure,x=r.demography,share=x?.familyShare??25,spend=r.policy.spend*(F.shares(r.finance.weights).social||0)*share/100,young=sum(m.age.slice(0,3))/r.pop;
 const income=r.gdp/r.pop*1000,need=1.0+5*young,eff=(.65+.35*m.institution)*(.65+.35*clamp(Math.log1p(income/1000)/Math.log(31),0,1));
 return {spend,need,coverage:spend/need,target:clamp((1-Math.exp(-spend/need))*eff,0,.98)};
}
function drivers(r,x,env={}){
 const m=r.structure,income=Math.max(1,r.gdp/r.pop*1000),poverty=1/(1+Math.pow(income/4300,.88)),development=clamp(Math.log1p(income/2000)/Math.log(26),0,1);
 const conflict=env.conflict??r.civic?.conflict??0,unrest=r.civic?.unrest||0,stress=r.gov?.stress||0;
 const food=env.food??100,foodStress=clamp((food-110)/130,0,1)*(.35+.65*poverty);
 // Relative cost pressure is a proxy for housing/childcare constraints, not a housing market.
 const popGrowth=400*(m.births-m.deaths+m.migration)/r.pop;
 const housingTarget=clamp(.17+.37*development*(1-.65*m.infra)+.11*Math.max(0,popGrowth)/3+.12*stress+.10*Math.max(0,r.inflation-3)/10-.20*m.infra,0,1);
 const security=clamp(.45*conflict+.26*unrest+.20*stress+.18*foodStress+.012*Math.max(0,r.unemployment-5),0,1);
 const taxPressure=.15*clamp((r.policy.tax-25)/35,-.65,1);
 const parts={
  base:1.04,development:3.3*poverty*(1-.90*x.planning)+.24*(1-development),education:.84*(1-m.human)*(1-.45*x.planning),
  survival:.56*(1-.40*x.planning)*clamp(Math.log1p(x.infant/8)/Math.log(9),0,1.3),pension:.36*(1-m.pension),social:.32*m.social*(.25+.75*development),
  family:1.28*x.familySupport*(.5+.5*development),security:-.65*security-.22*foodStress,
  cost:-.58*x.housing-taxPressure,norms:x.norm
 };
 const fertility=clamp(sum(Object.values(parts)),.45,6.6);
 const planningTarget=clamp(.12+.28*development+.36*m.human+.25*m.health+.72*(env.diffusion||0),.06,.99);
 const climate=clamp((env.climateDamage||0)*G.WSLStructure.ddata(r.id).climate/4,0,1);
 const infant=clamp(1.7+55*poverty*Math.pow(1-m.health,1.2)+22*(1-m.infra)*poverty+11*(1-m.institution)*poverty+22*foodStress+30*conflict+8*climate,1.2,170);
 const medical=clamp(1.35*Math.log1p(Math.max(0,Math.log(m.tech/m.baseA))),0,4.5);
 const life=clamp(60+20*m.health+4*m.infra+4*(1-poverty)+medical-6*conflict-4*foodStress-3*climate-2*unrest,48,96);
 return {parts,fertility,life,infant,housingTarget,planningTarget,poverty,development,security,foodStress};
}
function ensure(s){
 const changed=!s.demography;
 if(changed){
  s.demography={version:1,startQ:s.q};
  for(const r of s.regions){const m=r.structure,baseline=B[r.id],opening=BASE_OPEN[r.id];const x={...split(r),familyShare:25,familySupport:0,housing:0,planning:clamp(Math.max(.08+.70*clamp(Math.log1p(r.gdp/r.pop*1000/2000)/Math.log(26),0,1),.78*clamp((4.4-m.fertility)/3.4,0,1)),.05,.92),infant:s.q===0?baseline.infant:clamp(baseline.infant*Math.exp((G.WSLStructure.ddata(r.id).life-m.life)/14),1.2,170),norm:0,mode:"auto",openness:opening,lastReview:s.q,incoming:0,outgoing:0,lastFlows:zeroFlows(),lastIn:zeroFlows(),lastQ:null,parts:{},target:m.fertility,lifeTarget:m.life,infantTarget:baseline.infant};
   r.demography=x;x.familySupport=budget(r).target;x.housing=drivers(r,x).housingTarget;
   x.norm=clamp(m.fertility-sum(Object.values(drivers(r,x).parts)),-2.8,2.8);
   const p=drivers(r,x);x.parts=p.parts;x.target=p.fertility;x.lifeTarget=p.life;x.infantTarget=p.infant;
  }
 }
 if(s.demography.version!==1||!Number.isInteger(s.demography.startQ)||s.demography.startQ<0||s.demography.startQ>s.q)throw Error("Ungültiges Demografiemodell");
 for(const r of s.regions){const x=r.demography,validA=a=>Array.isArray(a)&&a.length===N&&a.every(v=>Number.isFinite(v)&&v>=0);
  if(!x||!validA(x.female)||!validA(x.male)||!["auto","manual"].includes(x.mode)||["familyShare","familySupport","housing","planning","infant","norm","openness","target","lifeTarget","infantTarget","incoming","outgoing","lastReview"].some(k=>!Number.isFinite(x[k]))||x.familyShare<0||x.familyShare>75||x.openness<0||x.openness>100||x.infant<=0||x.infant>=1000||x.familySupport<0||x.familySupport>1||x.housing<0||x.housing>1||x.planning<0||x.planning>1||!D.every(d=>Number.isFinite(x.lastFlows?.[d.id])&&x.lastFlows[d.id]>=0&&Number.isFinite(x.lastIn?.[d.id])&&x.lastIn[d.id]>=0)||!x.parts||Object.values(x.parts).some(v=>!Number.isFinite(v)))throw Error("Ungültige Demografiedaten: "+r.id);
  const a=ageGroups(x.female,x.male);if(a.some((v,i)=>Math.abs(v-r.structure.age[i])>1e-9*Math.max(1,r.pop)))throw Error("Altersbestände stimmen nicht: "+r.id);
 }
 return changed;
}
function migrate(s){if(!ensure(s))return false;if(s.history.length){const W=G.WSL,row=W.rowSnapshot(s);if(s.history.at(-1)?.q===s.q)s.history[s.history.length-1]=row;else s.history.push(row);if(s.q>0)W.log(s,"Demografiemodell ab "+W.quarter(s.q)+" · Bevölkerung und Altersgruppen unverändert; Feinverteilung innerhalb der alten Gruppen geschätzt.");}return true;}
function prepare(s){
 for(const r of s.regions){const x=r.demography,m=r.structure;if(x.mode!=="auto"||s.q-x.lastReview<4)continue;
  const old=sum(m.age.slice(13))/r.pop,short=clamp((2.05-m.fertility)/1.4,0,1),profile=r.civic?.profile;
  const family=clamp(20+30*short+(profile==="social"?8:profile==="market"?-5:0)-12*(r.gov?.stress||0),10,60);
  const open=clamp(BASE_OPEN[r.id]+22*(old-.20)+11*short-1.6*Math.max(0,r.unemployment-6)-24*(r.civic?.unrest||0)-16*x.housing,10,95);
  x.familyShare=clamp(x.familyShare+clamp(family-x.familyShare,-2,2),0,75);x.openness=clamp(x.openness+clamp(open-x.openness,-4,4),0,100);x.lastReview=s.q;
 }
}
function setPolicy(s,r,key,value){const x=r.demography;if(key==="mode"){if(!["auto","manual"].includes(value))return false;x.mode=value;}else if(["familyShare","openness"].includes(key)&&Number.isFinite(+value)){x[key]=clamp(+value,0,key==="familyShare"?75:100);x.mode="manual";}else return false;G.WSL.log(s,G.WSL.byId[r.id].short+" · Demografie: "+(key==="mode"?(x.mode==="auto"?"autonom":"manuell"):(key==="familyShare"?"Familienanteil am Sozialbudget":"Zuwanderungsoffenheit")+" "+x[key].toFixed(0)+" %"));return true;}
// Life table: infant hazard calibrated independently; adult mortality scaled to
// reproduce the target period life expectancy. Female/male hazards differ.
const adult=Array.from({length:21},(_,i)=>i===0?0:i===20?.46:.00025+.000105*Math.exp((i*5+2.5)*.094));
function hazards(life,infant){
 const infantHaz=-Math.log1p(-infant/1000),childHaz=Math.max(.00016,infantHaz/18);
 function expectation(scale,sex){let remain=1,total=0;for(let i=-1;i<20;i++){const h=i===-1?infantHaz:i===0?childHaz:adult[i]*scale*sex,len=i===-1?1:i===0?4:5,loss=-Math.expm1(-h*len);total+=remain*loss/h;remain*=1-loss;}return total+remain/(adult[20]*scale*sex);}
 let lo=.004,hi=100;for(let i=0;i<20;i++){const x=Math.sqrt(lo*hi),e=.5*(expectation(x,.86)+expectation(x,1.16));if(e>life)lo=x;else hi=x;}
 const scale=Math.sqrt(lo*hi),make=sex=>Array.from({length:22},(_,i)=>i===0?infantHaz:i===1?childHaz:adult[i-1]*scale*sex);
 return [make(.86),make(1.16)];
}
function natural(r,env){
 const m=r.structure,old=r.demography,x={...old},budgetInfo=budget(r),e={...env,conflict:r.civic?.conflict||0};
 x.familySupport=mix(old.familySupport,budgetInfo.target,DT/5);
 const p0=drivers(r,x,e);x.housing=mix(old.housing,p0.housingTarget,DT/7);x.planning=mix(old.planning,p0.planningTarget,DT/12);
 x.norm=mix(old.norm,.14*Math.tanh((m.fertility-1.85)/.9),DT/(m.fertility>2.3?21:50));
 const p=drivers(r,x,e);x.infant=mix(old.infant,p.infant,DT/9);x.lifeTarget=p.life;x.infantTarget=p.infant;
 const p1=drivers(r,x,e);x.parts=p1.parts;x.target=p1.fertility;
 const fertility=clamp(mix(m.fertility,x.target,DT/(m.fertility>2.3?11:8)),.42,6.6),life=clamp(mix(m.life,p.life,DT/16),45,96);
 const hs=hazards(life,x.infant),next=[Array(N).fill(0),Array(N).fill(0)];let deaths=0;
 for(let sex=0;sex<2;sex++){const arr=sex===0?old.female:old.male,h=hs[sex],survival=h.map(v=>Math.exp(-DT*v));
  for(let i=0;i<N;i++){const alive=arr[i]*survival[i<4?0:AGE[i]+1];deaths+=arr[i]-alive;next[sex][Math.min(N-1,i+1)]+=alive;}}
 // Age-specific fertility distribution shifts with development; normalized integral = TFR.
 const early=[.12,.28,.30,.18,.09,.028,.002],late=[.018,.10,.25,.34,.21,.076,.006];
 const weights=early.map((a,i)=>mix(a,late[i],p.development));let births=0;
 for(let i=60;i<200;i++)births+=old.female[i]*fertility*weights[Math.floor((i-60)/20)]/5*DT;
 const live=births*Math.exp(-hs[0][0]*DT/2);deaths+=births-live;next[0][0]+=live/2.05;next[1][0]+=live*1.05/2.05;
 x.female=next[0];x.male=next[1];x.incoming=x.outgoing=0;x.lastFlows=zeroFlows();x.lastIn=zeroFlows();
 return {state:x,fertility,life,births,deaths,migration:0,incomingWorkers:0,incomingHuman:0,outgoingWorkers:0};
}
const rad=a=>a*Math.PI/180;
function distance(a,b){const x=Math.sin(rad(b.lat-a.lat)/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(rad(b.lon-a.lon)/2)**2;return 12742*Math.asin(Math.sqrt(clamp(x,0,1)));}
const DIST=D.map(a=>D.map(b=>Math.pow(1+distance(a,b)/1800,-1.3)));
const mobilityWeight=Array.from({length:N},(_,i)=>i<60?.45:i<80?.8:i<160?2.45:i<240?.8:i<300?.27:.06);
function planMigration(s,plans){
 const rr=s.regions,n=rr.length;
 const attraction=rr.map(r=>{const x=r.demography,m=r.structure;return .52*Math.log(Math.max(1,r.gdp/r.pop*1000)*(1-.55*r.policy.tax/100)/6000)+1.4*m.wellbeing-.037*Math.max(0,r.unemployment-5)-2*(r.civic?.conflict||0)-.7*(r.civic?.unrest||0)-.45*x.housing;});
 const want=rr.map((a,i)=>{const shock=a.civic?.conflict||0,unrest=a.civic?.unrest||0;
  let w=rr.map((b,j)=>i===j?0:DIST[i][j]*Math.pow(b.pop,.45)*(b.demography.openness/100)*Math.exp(clamp(1.4*(attraction[j]-attraction[i]),-5,5))*(1-.8*(b.civic?.conflict||0)));
  const total=sum(w),gap=total?sum(w.map((v,j)=>v*Math.max(0,attraction[j]-attraction[i])))/total:0;
  const annual=clamp(.0007+.00155*gap+.006*shock+.002*unrest+.00016*Math.max(0,a.unemployment-6),0,.017);
  return w.map(v=>total?a.pop*annual*DT*v/total:0);
 });
 // Admission capacities and housing/service absorption limits. A rejected move
 // remains in the origin, rather than vanishing. All moves are simultaneous.
 const scales=rr.map((b,j)=>{const inflow=sum(want.map(a=>a[j])),x=b.demography,m=b.structure;
  const cap=b.pop*DT*(b.id==="CAN"||b.id==="OCE"?.018:.012)*(x.openness/100)*(.48+.52*m.infra)*(1-.48*x.housing)*(1-.75*(b.civic?.conflict||0));return inflow?Math.min(1,cap/inflow):1;});
 const mat=want.map(row=>row.map((v,j)=>Math.max(0,v*scales[j])));
 const deltas=rr.map(()=>[Array(N).fill(0),Array(N).fill(0)]);
 for(let i=0;i<n;i++){const a=rr[i],p=plans[a.id],src=p.state,arrs=[src.female,src.male],out=sum(mat[i]);if(out<=0)continue;
  const pool=sum(arrs.map(arr=>sum(arr.map((v,k)=>v*mobilityWeight[k]))));
  const scale=Math.min(out/Math.max(1e-100,pool),.09);
  if(scale*pool<out)mat[i]=mat[i].map(v=>v*scale*pool/out);
  const actual=sum(mat[i]);let workers=0;
  for(let sex=0;sex<2;sex++)for(let k=0;k<N;k++){const moved=arrs[sex][k]*mobilityWeight[k]*scale;deltas[i][sex][k]-=moved;if(k>=60&&k<260)workers+=moved;for(let j=0;j<n;j++)if(mat[i][j]>0)deltas[j][sex][k]+=moved*mat[i][j]/actual;}
  p.outgoingWorkers=workers;
  for(let j=0;j<n;j++)if(mat[i][j]>0){const t=plans[rr[j].id];src.lastFlows[rr[j].id]=mat[i][j];t.state.lastIn[a.id]=mat[i][j];t.incomingWorkers+=workers*mat[i][j]/actual;t.incomingHuman+=workers*mat[i][j]/actual*a.structure.human;}
 }
 for(let i=0;i<n;i++){const p=plans[rr[i].id],x=p.state;for(let k=0;k<N;k++){x.female[k]+=deltas[i][0][k];x.male[k]+=deltas[i][1][k];}
  x.incoming=sum(Object.values(x.lastIn));x.outgoing=sum(Object.values(x.lastFlows));p.migration=x.incoming-x.outgoing;}
}
function advance(s,env){
 const plans=Object.fromEntries(s.regions.map(r=>[r.id,natural(r,env)]));planMigration(s,plans);
 for(const r of s.regions){const p=plans[r.id];p.age=ageGroups(p.state.female,p.state.male);p.state.lastQ=s.q+1;
  p.structure={age:p.age,fertility:p.fertility,life:p.life,births:p.births,deaths:p.deaths,migration:p.migration};}
 return plans;
}
function stats(r){const x=r.demography,m=r.structure,a=G.WSLStructure.ageTotals(m.age),b=budget(r);return {birthRate:4000*m.births/r.pop,deathRate:4000*m.deaths/r.pop,netRate:4000*m.migration/r.pop,oldRatio:100*a.old/a.working,youngRatio:100*a.young/a.working,elderly:100*a.old/r.pop,infant:x.infant,familyGDP:b.spend,net:m.migration,incoming:x.incoming,outgoing:x.outgoing,popGrowth:400*(m.births-m.deaths+m.migration)/r.pop};}
G.WSLDemography={initialAge,ensure,migrate,prepare,advance,sexGroups,budget,drivers,stats,setPolicy,ageGroups,DATA:B,hazards};
})(window);

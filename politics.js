/* Abstract, deterministic politics and international security. No military units, tactics or targeting. */
(function(G){
"use strict";
const D=G.REGIONS,by=Object.fromEntries(D.map(x=>[x.id,x])),S=G.WSLStructure,F=G.WSLFinance,T=G.WSLTrade;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,k)=>a+(b-a)*k;
// These are abstract platforms and adult model groups, not real parties, polls or survey data.
// All probability vectors are normalized; no individual voters or real political targeting.
const PROFILES={
 social:{name:"Sozialer Ausgleich",short:"Sozial",color:"#bd6d76",weights:{social:1.55,pension:1.32,health:1.25,education:1.10},goals:{growth:.85,prices:1.05,jobs:1.45,solvency:.80,services:1.50,tax:.65,climate:1.0,security:.80,integrity:1.05},agenda:{welfare:1.55,pension:1.35,jobs:1.35,cost:1.10,education:1.10,debt:.95}},
 market:{name:"Wirtschaft & Investitionen",short:"Wirtschaft",color:"#4987b8",weights:{research:1.55,education:1.18,infra:1.35,admin:1.10},goals:{growth:1.55,prices:1.30,jobs:1.15,solvency:1.20,services:.72,tax:1.60,climate:.70,security:.80,integrity:1.25},agenda:{business:1.65,jobs:1.40,education:1.15,cost:1.18,integrity:1.15,debt:1.3}},
 security:{name:"Sicherheit & Stabilität",short:"Sicherheit",color:"#8c9a60",weights:{defense:1.85,admin:1.40,infra:1.15},goals:{growth:.90,prices:1.10,jobs:.90,solvency:1.15,services:.87,tax:.85,climate:.62,security:1.85,integrity:.85},agenda:{security:1.9,cost:1.10,integrity:.90,pension:1.10}},
 green:{name:"Nachhaltigkeit & Zukunft",short:"Nachhaltigkeit",color:"#5da98b",weights:{research:1.42,education:1.30,infra:1.24,health:1.15},goals:{growth:1.0,prices:.85,jobs:1.05,solvency:.85,services:1.15,tax:.80,climate:1.90,security:.70,integrity:1.35},agenda:{climate:1.95,education:1.50,integrity:1.30,welfare:1.05}},
 balanced:{name:"Ausgewogene Entwicklung",short:"Ausgewogen",color:"#a78bc0",weights:{},goals:{growth:1,prices:1.1,jobs:1,solvency:1.35,services:1,tax:1,climate:1,security:1,integrity:1.10},agenda:{jobs:1.1,cost:1.15,integrity:1.25,security:1.04,debt:1.65}}
};
const GROUPS={
 young:{name:"Junge Erwachsene",issues:{education:3,jobs:2,climate:2,cost:1.5,welfare:1,integrity:1},affinity:{green:.39,market:.10,social:.14}},
 workers:{name:"Erwerbsbevölkerung",issues:{jobs:3,cost:2.5,welfare:1.4,business:1,education:.8,security:.8},affinity:{social:.20,market:.15,balanced:.10}},
 vulnerable:{name:"Finanziell gefährdete Haushalte",issues:{welfare:4,cost:3,jobs:2,integrity:1},affinity:{social:.48,balanced:.12}},
 business:{name:"Unternehmens- & Kapitalinteressen",issues:{business:3,integrity:2.4,cost:1.6,education:1.5,security:1,debt:1.35},affinity:{market:.55,balanced:.15}},
 retired:{name:"Ältere Erwachsene",issues:{pension:4,welfare:2,cost:2.4,security:1,integrity:1,debt:1.2},affinity:{social:.27,security:.18,balanced:.16}}
};
const ISSUES={jobs:"Beschäftigung",cost:"Lebenshaltungskosten",welfare:"Soziale Absicherung & Gesundheit",pension:"Alterssicherung",education:"Bildung & Zukunftschancen",business:"Investitionsumfeld & Steuern",climate:"Klima & Energie",security:"Sicherheit",integrity:"Rechtsstaat & Vertrauen",debt:"Tragfähigkeit der Staatsfinanzen"};
const SYSTEMS={pluralist:{name:"Pluralistisches System",term:16,desc:"Breiter politischer Wettbewerb, Mehrheiten und Koalitionen begrenzen die Regierung."},hybrid:{name:"Hybrides System",term:20,desc:"Teilweiser Wettbewerb mit strukturellen Vorteilen der Amtsführung."},central:{name:"Zentralisiertes System",term:24,desc:"Konzentrierte Exekutive; Kurswechsel vor allem durch Führung, gesellschaftlichen Druck und Eliteinteressen."}};
const REFORMS={auto:"Autonome Reformpolitik",checks:"Kontrolle & Rechtsstaat stärken",status:"Institutioneller Status quo",executive:"Exekutive zentralisieren"};
const initial={USA:"market",CAN:"balanced",MEX:"social",BRA:"social",LAM:"balanced",EUR:"social",GBR:"market",RUS:"security",NEU:"balanced",MNA:"security",AFR:"balanced",CHN:"market",IND:"market",JPN:"social",KOR:"market",SEA:"balanced",SAS:"balanced",OCE:"green",UKR:"security"};
// Illustrative regional starting points, explicitly not measured democracy scores.
const opening={USA:.83,CAN:.88,MEX:.59,BRA:.67,LAM:.62,EUR:.91,GBR:.87,RUS:.23,NEU:.61,MNA:.31,AFR:.46,CHN:.19,IND:.65,JPN:.86,KOR:.84,SEA:.46,SAS:.46,OCE:.88,UKR:.62};
const ids=D.map(d=>d.id),pkeys=Object.keys(PROFILES),gkeys=Object.keys(GROUPS),ikeys=Object.keys(ISSUES);
const sum=x=>x.reduce((a,b)=>a+b,0),dot=(a,b)=>sum(Object.keys(a).map(k=>(a[k]||0)*(b[k]||0)));
const normalize=o=>{const n=sum(Object.values(o));return Object.fromEntries(Object.entries(o).map(([k,v])=>[k,n?v/n:1/Object.keys(o).length]));};
const bounded=(x)=>clamp(x,0,1);
function log(s,msg){G.WSL.log(s,msg)}
function systemOf(a,previous){if(previous==="pluralist"&&a>=.61)return "pluralist";if(previous==="central"&&a<=.39)return "central";return a>=.72?"pluralist":a<=.29?"central":"hybrid";}
function groups(r){
 const m=r.structure,a=S.ageTotals(m.age),adult=Math.max(1e-12,a.total-a.young),ret=a.old/adult,young=(m.age[3]+m.age[4])/adult,remaining=Math.max(0,1-ret-young);
 const poor=bounded(1-Math.log(Math.max(500,r.gdp/r.pop*1000)/500)/5),vulnerable=remaining*clamp(.06+.31*poor+.42*Math.max(0,m.inequality-.27)+.004*r.unemployment,.05,.60),business=remaining*clamp(.10+.13*m.human+.06*m.institution,.10,.26);
 return normalize({young,retired:ret,vulnerable,business,workers:Math.max(0,remaining-vulnerable-business)});
}
function issuePressure(r,s){
 const m=r.structure,c=r.civic,d=S.ddata(r.id),z=r.policy,n=S.need(r,c.threat),w=F.shares(r.finance.weights);
 const cover=k=>bounded(z.spend*(w[k]||0)/Math.max(.01,n[k])),lack=(k,stock)=>.67*(1-stock)+.33*(1-cover(k));
 const poor=bounded(1-Math.log(Math.max(500,r.gdp/r.pop*1000)/500)/5),realGrowth=r.growth;
 const taxGap=Math.max(0,z.tax-by[r.id].tax)/28,food=s?.foodPrice??100,energy=s?.energyPrice??100;
 return {jobs:bounded(.09+.045*Math.max(0,r.unemployment-3)+.038*Math.max(0,1.7-realGrowth)+.23*poor),
 cost:bounded(.10+.048*Math.max(0,r.inflation-2.0)+.025*Math.max(0,-r.inflation)+.13*Math.max(0,(food-100)/100)+.10*Math.max(0,(energy-100)/100)+.19*poor+.13*taxGap),
 welfare:bounded(.10+.46*lack("social",m.social)+.32*lack("health",m.health)+.20*poor+.22*m.inequality),
 pension:bounded(.10+.80*lack("pension",m.pension)+.09*(1-m.health)+.12*poor),
 education:bounded(.08+.45*lack("education",m.human)+.24*lack("research",m.innovation)+.18*(1-m.infra)+.11*poor),
 business:bounded(.10+.25*(1-c.ruleLaw)+.17*(1-m.infra)+.22*taxGap+.14*r.gov.stress+.10*Math.max(0,(r.effRate-r.inflation-4)/8)+.06*Math.max(0,1-realGrowth)),
 climate:bounded(.08+.43*(1-r.clean/100)+.10*Math.max(0,(s?.temp??1.45)-1.45)*d.climate+.13*(1-m.infra)*d.climate),
 security:bounded(.08+.57*c.threat+.37*c.conflict+.12*(1-m.defense)),
 integrity:bounded(.07+.47*(1-c.ruleLaw)+.27*(1-c.integrity)+.13*c.unrest),debt:bounded(.07+.55*r.gov.stress+.0025*Math.max(0,r.debt-65)+.016*Math.max(0,F.stats(r).interestRevenue-12))};
}
function calculateGroups(r,s,previous=null){
 const shares=groups(r),issues=issuePressure(r,s),out={};
 for(const k of gkeys){
  const g=GROUPS[k],weights=normalize(g.issues),pressure=dot(weights,issues),target=clamp(.88-.73*pressure+.045*Math.tanh((r.growth-1)/3)-.08*r.civic.conflict,.05,.96);
  const old=previous?.[k]?.satisfaction;
  const priority=Object.keys(weights).sort((a,b)=>weights[b]*issues[b]-weights[a]*issues[a])[0];
  out[k]={share:shares[k],satisfaction:Number.isFinite(old)?mix(old,target,.13):target,priority};
 }
 return {out,issues};
}
function polls(r){
 const c=r.civic,result=Object.fromEntries(pkeys.map(k=>[k,0]));
 for(const k of gkeys){
  const g=GROUPS[k],state=c.groups[k],weights=normalize(g.issues);
  const score={};
  for(const p of pkeys){
   const profile=PROFILES[p],fit=sum(Object.keys(weights).map(i=>weights[i]*c.issues[i]*(profile.agenda[i]||.87)));
   const incumbent=c.coalition.includes(p)?(p===c.profile?1:.50):0;
   // Satisfaction affects the incumbent; preference follows pressures and platforms.
   score[p]=3.1*fit+(g.affinity[p]||0)+.42*c.culture[p]+incumbent*(1.70*(state.satisfaction-.61)+1.25*(c.support-.60)-.075*Math.min(9,c.termsInOffice||0))+(p===c.profile ? .15 : 0);
  }
  const hi=Math.max(...Object.values(score)),v=normalize(Object.fromEntries(pkeys.map(p=>[p,Math.exp((score[p]-hi)*1.8)])));
  for(const p of pkeys)result[p]+=state.share*v[p];
 }
 return normalize(result);
}
function seatAllocation(votes){
 const n=normalize(votes),floors=Object.fromEntries(pkeys.map(k=>[k,Math.floor(n[k]*100+1e-10)]));
 const ordered=pkeys.slice().sort((a,b)=>(n[b]*100-floors[b])-(n[a]*100-floors[a])||pkeys.indexOf(a)-pkeys.indexOf(b));
 const rest=100-sum(Object.values(floors));for(let i=0;i<rest;i++)floors[ordered[i]]++;
 return floors;
}
function distance(a,b){return sum(Object.keys(PROFILES[a].goals).map(k=>Math.abs(PROFILES[a].goals[k]-PROFILES[b].goals[k])))/9;}
function coalition(seats,leader=null){
 const ranked=pkeys.slice().sort((a,b)=>seats[b]-seats[a]);leader=leader||ranked[0];
 const partners=ranked.filter(x=>x!==leader).sort((a,b)=>(seats[b]-seats[a])-12*(distance(leader,b)-distance(leader,a)));
 const result=[leader];let total=seats[leader];for(const k of partners){if(total>=51)break;if(seats[k]>0){result.push(k);total+=seats[k];}}
 return result;
}
function mandate(r){const c=r.civic;if(c.system==="central")return {majority:null,strength:bounded(.72+.18*c.stability-.22*c.unrest),cohesion:1};
 const majority=sum(c.coalition.map(k=>c.seats[k]))/100,cohesion=bounded(1-.50*sum(c.coalition.slice(1).map(k=>distance(c.profile,k)))/Math.max(1,c.coalition.length-1));
 return {majority,strength:clamp(.37+.38*majority+.25*cohesion-.13*c.unrest,.34,.92),cohesion};
}
function priorities(r){
 const c=r.civic,leader=PROFILES[c.profile],partners=c.system==="central"||c.politicalMode==="manual"?[c.profile]:c.coalition;
 const votes=normalize(Object.fromEntries(partners.map(k=>[k,Math.max(1,c.seats[k]||0)])));
 const blend=(key,type)=>.55*(leader[type][key]||1)+.45*sum(partners.map(k=>votes[k]*(PROFILES[k][type][key]||1)));
 return {goals:Object.fromEntries(Object.keys(leader.goals).map(k=>[k,blend(k,"goals")])),weights:Object.fromEntries(S.KEYS.map(k=>[k,blend(k,"weights")])),capacity:mandate(r).strength};
}
function initializeDomestic(r,s){
 const c=r.civic,law=clamp((S.ddata(r.id).law+2.5)/5,.10,.94);
 c.domesticVersion=1;c.accountability=opening[r.id]??.5;c.ruleLaw=clamp(.54*law+.46*r.structure.institution,.12,.96);c.baseRuleLaw=c.ruleLaw;
 c.integrity=clamp(.16+.48*c.ruleLaw+.30*r.structure.institution,.12,.95);c.baseIntegrity=c.integrity;
 c.system=systemOf(c.accountability);c.reform="auto";c.reformDirection=0;c.politicalMode=r.gov?.mode==="manual"?"manual":"auto";
 c.culture=Object.fromEntries(pkeys.map(k=>[k,k===c.profile?1:0]));
 c.coalition=[c.profile];c.seats=Object.fromEntries(pkeys.map(k=>[k,0]));
 const calc=calculateGroups(r,s);c.groups=calc.out;c.issues=calc.issues;c.polls=polls(r);c.seats=seatAllocation(c.polls);
 if(c.system!=="central")c.coalition=coalition(c.seats,c.profile);
 c.lastVotes=null;c.lastReview=-1;c.turnovers=0;c.termsInOffice=0;c.crisisQ=0;c.reviewNote="Noch keine politische Überprüfung";
 c.legitimacy=clamp(.34+.37*c.ruleLaw+.23*c.support,.15,.94);
 if(s.q===0){const offset=4+(ids.indexOf(r.id)*3)%SYSTEMS[c.system].term;c.review=s.q+Math.min(SYSTEMS[c.system].term,offset);}
}
function validateDomestic(c){
 const unit=x=>Number.isFinite(x)&&x>=0&&x<=1+1e-8;
 if(c.domesticVersion!==1||!SYSTEMS[c.system]||!REFORMS[c.reform]||!["auto","manual"].includes(c.politicalMode)||!Array.isArray(c.coalition)||!c.coalition.length||new Set(c.coalition).size!==c.coalition.length||c.coalition.some(k=>!PROFILES[k])||!c.coalition.includes(c.profile)||["accountability","ruleLaw","baseRuleLaw","integrity","baseIntegrity","legitimacy"].some(k=>!unit(c[k]))||!Number.isFinite(c.reformDirection)||Math.abs(c.reformDirection)>1||!Number.isInteger(c.lastReview)||!Number.isInteger(c.turnovers)||!Number.isInteger(c.termsInOffice)||c.termsInOffice<0||!Number.isInteger(c.crisisQ)||c.crisisQ<0||typeof c.reviewNote!=="string")throw Error("Ungültige institutionelle Daten");
 if(pkeys.some(k=>!unit(c.polls?.[k])||!unit(c.culture?.[k])||!Number.isInteger(c.seats?.[k])||c.seats[k]<0)||Math.abs(sum(pkeys.map(k=>c.polls[k]))-1)>1e-7||sum(pkeys.map(k=>c.seats[k]))!==100||c.lastVotes!==null&&(pkeys.some(k=>!unit(c.lastVotes?.[k]))||Math.abs(sum(pkeys.map(k=>c.lastVotes[k]))-1)>1e-7)||gkeys.some(k=>!unit(c.groups?.[k]?.share)||!unit(c.groups[k].satisfaction)||!ISSUES[c.groups[k].priority])||Math.abs(sum(gkeys.map(k=>c.groups[k].share))-1)>1e-7||ikeys.some(k=>!unit(c.issues?.[k])))throw Error("Ungültige Gruppen- oder Wahldaten");
}
function ensure(s){
 for(const r of s.regions){
  if(!r.civic){const m=r.structure;r.civic={profile:initial[r.id]||"balanced",support:clamp(.42+.22*m.wellbeing,.4,.7),stability:clamp(.32+.55*m.institution,.35,.9),unrest:0,review:s.q+16,budgetMode:r.gov?.mode==="manual"||s.q>0?"manual":"auto",lastBudget:s.q,threat:0,conflict:0,mandates:0};}
  const c=r.civic;if(!PROFILES[c.profile]||!["auto","manual"].includes(c.budgetMode)||["support","stability","unrest","review","lastBudget","threat","conflict","mandates"].some(k=>!Number.isFinite(c[k])))throw Error("Ungültige Politikdaten: "+r.id);
  if(c.domesticVersion===undefined)initializeDomestic(r,s);else validateDomestic(c);
 }
 if(!s.security){
  const pairs={};
  for(const a of ids)for(const b of ids)if(a<b){const p=T.pair(s,a,b);pairs[T.key(a,b)]={tension:clamp(.55*(1-p.trust),.1,.42),conflict:0,diplomacy:0,cooldown:0,years:0};}
  // 2023 Russian invasion of Ukraine: Ukraine is part of the aggregate NEU here.
  // Exposure is not a war with the entire aggregate; the separate legacy shock decays,
  // with no implied historical forecast or precise territorial outcomes.
  const historical=s.q===0&&!G.WSLGeo;
  s.security={pairs,external:historical?1:0,entryQ:s.q};
 }
 if(!Number.isFinite(s.security.external)||!Number.isFinite(s.security.entryQ))throw Error("Ungültige Sicherheitsdaten");
 if(s.regionSplitQ!==undefined){
  for(const a of ids)if(a!=="UKR"){
   const k=T.key(a,"UKR");if(!s.security.pairs[k])s.security.pairs[k]={tension:.26,conflict:0,diplomacy:0,cooldown:0,years:0};
  }
 }

 for(const a of ids)for(const b of ids)if(a<b){const p=s.security.pairs[T.key(a,b)];if(!p||["tension","conflict","diplomacy","cooldown","years"].some(k=>!Number.isFinite(p[k])))throw Error("Ungültige Sicherheitsbeziehung");}
}
function relation(s,a,b){return s.security.pairs[T.key(a,b)]}
function dialogue(s,a,b){if(G.WSLGeo)return G.WSLGeo.dialogue(s,a,b);if(a===b)return;const p=relation(s,a,b);if(p.cooldown>0)return;p.diplomacy=clamp(p.diplomacy+.28,0,1);p.cooldown=4;log(s,by[a].short+" / "+by[b].short+" · Vermittlungsinitiative");}
function barrier(s,a,b){if(G.WSLGeo)return G.WSLGeo.tradeBarrier(s,a,b);const p=s.security&&relation(s,a,b);return p?Math.exp(-1.3*p.conflict-.6*Math.max(0,p.tension-.55)):1;}
function security(s){
 const r=s.regions,byR=Object.fromEntries(r.map(x=>[x.id,x]));
 const threats=Object.fromEntries(ids.map(id=>[id,0])),damage=Object.fromEntries(ids.map(id=>[id,0]));
 for(const a of ids)for(const b of ids)if(a<b){
  const x=byR[a],y=byR[b],p=relation(s,a,b),t=T.pair(s,a,b);let tariffs=T.link(s,a,b).extra+T.link(s,b,a).extra;
  p.cooldown=Math.max(0,p.cooldown-1);
  const imp=Math.min(1,tariffs/65),trust=t.trust,deterrence=(x.structure.defense+y.structure.defense)/2,
  tensionTarget=clamp(.14+.55*(1-trust)+.65*imp+.12*Math.max(x.civic.unrest,y.civic.unrest)+.15*p.conflict-.48*p.diplomacy-.12*(t.agreement?1:0),0,1);
  p.tension=mix(p.tension,tensionTarget,.12);
  p.diplomacy*=.94;
  // High tension and weak security institutions can produce an abstract crisis.
  // Defense and mediation lower risk; no offensive options or real-world battle modeling.
  if(p.conflict===0&&p.tension>.88&&deterrence<.52&&p.diplomacy<.12){p.conflict=.35;p.years=0;log(s,by[a].short+" / "+by[b].short+" · Bewaffneter Konflikt (Modell).");}
  if(p.conflict>0){p.years+=.25;p.conflict=clamp(p.conflict+.018*(p.tension-.58)-.04*p.diplomacy-.008*p.years,0,.9);if(p.conflict<.06){p.conflict=0;p.years=0;t.trust=Math.max(t.trust,.35);log(s,by[a].short+" / "+by[b].short+" · Konflikt beendet; Wiederaufbau beginnt.");}}
  const risk=clamp(.65*Math.max(0,p.tension-.42)+p.conflict,0,1);
  threats[a]=Math.max(threats[a],risk);threats[b]=Math.max(threats[b],risk);
  damage[a]=Math.max(damage[a],p.conflict*(1.15-.5*x.structure.defense));damage[b]=Math.max(damage[b],p.conflict*(1.15-.5*y.structure.defense));
  // When costs become acute, autonomous governments try mediation.
  if(p.conflict>.1&&p.years>1&&p.cooldown===0&&(x.gov.mode==="auto"||y.gov.mode==="auto")){p.diplomacy=clamp(p.diplomacy+.20,0,1);p.cooldown=8;}
 }
 if(s.security.external>0){
  s.security.external=Math.max(0,s.security.external-.006-.002*Math.max(0,(s.q-s.security.entryQ)/4)-.008*(1-(byR.RUS?.civic.support??.5)));
  if(s.security.external<.03){s.security.external=0;log(s,"Russland / Ukraine · Ausgangskonflikt im Modell abgeklungen.");}
  if(byR.RUS){threats.RUS=Math.max(threats.RUS,s.security.external);damage.RUS=Math.max(damage.RUS,(.85-.35*byR.RUS.structure.defense)*s.security.external);}
  if(byR.NEU){threats.NEU=Math.max(threats.NEU,.40*s.security.external);damage.NEU=Math.max(damage.NEU,.16*s.security.external);}
 }
 for(const x of r){x.civic.threat=threats[x.id];x.civic.conflict=damage[x.id];}
}
function budget(s,r){
 const c=r.civic;if(c.budgetMode!=="auto"||s.q-c.lastBudget<4)return;
 const need=S.need(r,c.threat),pref=priorities(r).weights,w=F.shares(r.finance.weights),issues=c.issues;
 const pressure={social:issues.welfare,pension:issues.pension,health:issues.welfare,education:issues.education,research:issues.education,infra:issues.business,defense:issues.security,admin:issues.integrity};
 const target=normalize(Object.fromEntries(S.KEYS.map(k=>[k,need[k]*pref[k]*(1+.40*pressure[k])*(k==="defense"?1+c.threat*.65:1)])));
 // Limited executive capacity slows reallocation instead of resetting the budget.
 const change=.12+.14*mandate(r).strength;
 for(const k of S.KEYS)r.finance.weights[k]=100*mix(w[k],target[k],change);
 c.lastBudget=s.q;
}
function prepare(s){
 ensure(s);if(G.WSLGeo)G.WSLGeo.prepare(s);else security(s);
 for(const r of s.regions)budget(s,r);
}
function reformDirection(r){
 const c=r.civic;if(c.reform==="checks")return 1;if(c.reform==="executive")return -1;if(c.reform==="status")return 0;
 // There is no hardwired convergence: the government, legal quality, pressure,
 // and security concerns pull institutions in different directions.
 const checkDemand=.43*c.issues.integrity+.25*c.unrest+.17*(1-c.legitimacy)+.10*c.groups.young.share+(c.profile==="green"||c.profile==="social" ? .12 : c.profile==="market" ? .06 : 0);
 const executiveDemand=.48*c.threat+.23*c.unrest+.17*(1-c.stability)+(c.profile==="security" ? .20 : 0)+.14*(1-c.accountability);
 return clamp(2.0*(checkDemand-executiveDemand-.05),-.70,.70);
}
function review(s,r){
 const c=r.civic,prev=c.profile,term=SYSTEMS[c.system].term;
 c.review=s.q+1+term;c.mandates++;c.lastReview=s.q+1;
 let votes={...c.polls};const early=c.crisisQ>=6;c.crisisQ=0;
 const contest=c.system!=="central";
 if(c.system==="hybrid"){
  // Abstract incumbency advantage, not a reconstruction of actual election rules.
  votes[c.profile]+=.12*(1-c.accountability);votes=normalize(votes);
 }
 if(contest){
  c.lastVotes=votes;c.seats=seatAllocation(votes);
  if(c.politicalMode==="auto"){
   c.profile=pkeys.slice().sort((a,b)=>c.seats[b]-c.seats[a])[0];
   c.coalition=coalition(c.seats,c.profile);
  }else c.coalition=[c.profile];
  const winner=pkeys.slice().sort((a,b)=>c.seats[b]-c.seats[a])[0];
  c.reviewNote=(early?"Vorzeitige Überprüfung · ":"")+(c.system==="pluralist"?"Modellwahl":"Institutionell eingeschränkte Modellwahl")+": "+PROFILES[winner].name+" · "+c.seats[winner]+" von 100 Sitzen"+(c.politicalMode==="manual"?" · Kurs manuell beibehalten":"");
 }else{
  c.lastVotes=null;
  if(c.politicalMode==="auto"){
   const urgency=Object.fromEntries(pkeys.map(k=>[k,c.polls[k]+.09*(PROFILES[k].goals.security-1)*c.threat+.08*(PROFILES[k].goals.solvency-1)*r.gov.stress+.06*(PROFILES[k].goals.growth-1)*c.issues.business+(k===prev ? .09*c.legitimacy : 0)]));
   const best=pkeys.slice().sort((a,b)=>urgency[b]-urgency[a])[0];
   if(urgency[best]-urgency[prev]>.025||c.legitimacy<.36)c.profile=best;
  }
  c.coalition=[c.profile];c.reviewNote=(early?"Vorzeitige ":"")+"Führungsüberprüfung: "+PROFILES[c.profile].name+(c.profile===prev?" · Kurs bestätigt":" · Kurs geändert");
 }
 if(c.profile!==prev){c.turnovers++;c.termsInOffice=0;log(s,by[r.id].short+" · Regierungswechsel: "+PROFILES[prev].name+" → "+PROFILES[c.profile].name+".");}
 else {c.termsInOffice++;log(s,by[r.id].short+" · "+(contest?"Politische Überprüfung":"Führungsüberprüfung")+": "+PROFILES[c.profile].name+" bestätigt.");}
}
function advance(s,old,next){
 // Replace nested state, do not alias prior region or scenario.
 const c=next.civic={...old.civic,culture:{...old.civic.culture}},m=next.structure;
 const calc=calculateGroups(next,s,old.civic.groups);c.groups=calc.out;c.issues=calc.issues;
 const satisfaction=sum(gkeys.map(k=>c.groups[k].share*c.groups[k].satisfaction));
 c.support=mix(c.support,satisfaction,.15);
 const grievance=sum(gkeys.map(k=>c.groups[k].share*Math.max(0,.54-c.groups[k].satisfaction)));
 c.legitimacy=mix(c.legitimacy,clamp(.22+.39*c.ruleLaw+.21*c.support+.14*c.accountability-.22*c.conflict-.16*c.unrest,.04,.97),.065);
 c.unrest=mix(c.unrest,clamp(2.7*grievance+.55*Math.max(0,.53-c.legitimacy)+.28*c.conflict+.17*Math.max(0,m.inequality-.32),0,1),.085);
 c.stability=mix(c.stability,clamp(.24+.43*m.institution+.16*c.ruleLaw+.20*c.legitimacy-.36*c.unrest-.20*c.conflict,.05,.97),.035);
 c.reformDirection=mix(c.reformDirection,reformDirection(next),.12);
 // Years-to-decades institutional evolution; checks and executive capacity are distinct.
 const a=c.accountability,drift=.0048*c.reformDirection*(.3+.7*(c.reformDirection>=0?1-a:a));
 c.accountability=clamp(a+drift-.0009*c.conflict-.0008*Math.max(0,c.unrest-.4),.06,.97);
 c.ruleLaw=mix(c.ruleLaw,clamp(.13+.46*m.institution+.19*c.accountability+.16*(1-c.unrest)+.10*Math.max(0,c.reformDirection)-.08*Math.max(0,-c.reformDirection),.09,.98),.006);
 c.integrity=mix(c.integrity,clamp(.09+.43*c.ruleLaw+.30*m.institution+.13*c.accountability-.14*c.unrest,.08,.98),.008);
 const system=systemOf(c.accountability,c.system);
 if(system!==c.system){
  c.system=system;if(system==="central"){c.coalition=[c.profile];c.lastVotes=null;}else {if(old.civic.system==="central"){c.seats=seatAllocation(c.polls);c.reviewNote="Übergangsversammlung · Modellschätzung";}c.coalition=coalition(c.seats,c.profile);}
  c.review=Math.min(c.review,s.q+1+SYSTEMS[system].term);log(s,by[next.id].short+" · Institutioneller Wandel: "+SYSTEMS[system].name+".");
 }
 // Generational preference changes are gradual, not arbitrary event rolls.
 for(const k of pkeys)c.culture[k]=mix(c.culture[k],c.polls[k],.0017);
 c.polls=polls(next);
 const crisis=(c.legitimacy<.36&&c.unrest>.36)||(c.support<.32&&c.unrest>.32);
 c.crisisQ=crisis?c.crisisQ+1:Math.max(0,c.crisisQ-1);
 if(c.crisisQ>=6&&c.review>s.q+1){c.review=s.q+1;log(s,by[next.id].short+" · Anhaltende politische Krise: vorzeitige Überprüfung.");}
 if(s.q+1>=c.review)review(s,next);
}
function setCourse(s,r,profile){
 if(!PROFILES[profile])return false;const c=r.civic;
 c.politicalMode="manual";if(c.profile!==profile)c.termsInOffice=0;c.profile=profile;c.coalition=[profile];log(s,by[r.id].short+" · Regierungskurs manuell: "+PROFILES[profile].name+".");return true;
}
function setPoliticalMode(s,r,mode){
 if(!["auto","manual"].includes(mode))return false;
 r.civic.politicalMode=mode;if(mode==="auto"&&r.civic.system!=="central")r.civic.coalition=coalition(r.civic.seats,r.civic.profile);
 log(s,by[r.id].short+" · Regierungskurs: "+(mode==="auto"?"autonom":"manuell")+".");return true;
}
function setReform(s,r,reform){if(!REFORMS[reform])return false;r.civic.reform=reform;log(s,by[r.id].short+" · Institutionen: "+REFORMS[reform]+".");return true;}
// A policy evaluation is used by the macro controller. It represents domestic
// trade-offs, not an election campaign or a prediction of real voters.
function policyEvaluation(r,policy){
 const c=r.civic,n=S.need(r,c.threat),w=F.shares(r.finance.weights),pref=priorities(r),z=r.policy;
 const deficit=k=>Math.max(0,1-policy.spend*(w[k]||0)/Math.max(.01,n[k])),current=k=>Math.max(0,1-z.spend*(w[k]||0)/Math.max(.01,n[k]));
 const weighted=sum(S.KEYS.map(k=>pref.weights[k]*deficit(k)**2))/S.KEYS.length;
 const delta=(key)=>deficit(key)-current(key);
 const p=c.groups;
 const political=(p.vulnerable.share*(1.4*delta("social")+.8*delta("health"))+p.retired.share*1.6*delta("pension")+p.young.share*(delta("education")+.5*delta("research"))+p.workers.share*.65*delta("social")+p.business.share*(.7*delta("infra")+.045*(policy.tax-z.tax)));
 const tax=Math.max(0,policy.tax-by[r.id].tax),greenNeed=clamp(1.0+(100-r.clean)/34+1.5*c.issues.climate,1,5);
 const scale=Math.abs(policy.tax-z.tax)+Math.abs(policy.spend-z.spend)+Math.abs(policy.invest-z.invest)+Math.abs(policy.transition-z.transition);
 return {goals:pref.goals,service:weighted,political,defense:deficit("defense")**2,admin:deficit("admin")**2,climate:Math.max(0,greenNeed-policy.transition)**2,tax,capacity:pref.capacity,friction:.08*(1-pref.capacity)*scale**2};
}
G.WSLPolitics={ensure,prepare,advance,relation,dialogue,barrier,PROFILES,GROUPS,ISSUES,SYSTEMS,REFORMS,priorities,mandate,seatAllocation,coalition,policyEvaluation,setCourse,setPoliticalMode,setReform};
})(window);

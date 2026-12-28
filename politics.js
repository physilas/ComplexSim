/* Abstract, deterministic politics and international security. No military units, tactics or targeting. */
(function(G){
"use strict";
const D=G.REGIONS,by=Object.fromEntries(D.map(x=>[x.id,x])),S=G.WSLStructure,F=G.WSLFinance,T=G.WSLTrade;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,k)=>a+(b-a)*k;
const PROFILES={social:{name:"Sozialer Ausgleich",weights:{social:1.3,pension:1.2,health:1.15,education:1.12}},market:{name:"Wirtschaft & Investitionen",weights:{research:1.45,education:1.2,infra:1.25,admin:1.1}},security:{name:"Sicherheit & Stabilität",weights:{defense:1.65,admin:1.2,infra:1.1}},balanced:{name:"Ausgewogene Entwicklung",weights:{}}};
const initial={USA:"market",EUR:"social",JPN:"social",RUS:"security",CHN:"market",IND:"market",AFR:"balanced",NEU:"balanced"};
const ids=D.map(d=>d.id);
function log(s,msg){G.WSL.log(s,msg)}
function ensure(s){
 for(const r of s.regions){
  if(!r.civic){const m=r.structure;r.civic={profile:initial[r.id]||"balanced",support:clamp(.42+.22*m.wellbeing,.4,.7),stability:clamp(.32+.55*m.institution,.35,.9),unrest:0,review:s.q+16,budgetMode:r.gov?.mode==="manual"||s.q>0?"manual":"auto",lastBudget:s.q,threat:0,conflict:0,mandates:0};}
  const c=r.civic;if(!PROFILES[c.profile]||!["auto","manual"].includes(c.budgetMode)||["support","stability","unrest","review","lastBudget","threat","conflict","mandates"].some(k=>!Number.isFinite(c[k])))throw Error("Ungültige Politikdaten: "+r.id);
 }
 if(!s.security){
  const pairs={};
  for(const a of ids)for(const b of ids)if(a<b){const p=T.pair(s,a,b);pairs[T.key(a,b)]={tension:clamp(.55*(1-p.trust),.1,.42),conflict:0,diplomacy:0,cooldown:0,years:0};}
  // 2023 Russian invasion of Ukraine: Ukraine is part of the aggregate NEU here.
  // Exposure is not a war with the entire aggregate; the separate legacy shock decays,
  // with no implied historical forecast or precise territorial outcomes.
  const historical=s.q===0;
  s.security={pairs,external:historical?1:0,entryQ:s.q};
 }
 if(!Number.isFinite(s.security.external)||!Number.isFinite(s.security.entryQ))throw Error("Ungültige Sicherheitsdaten");
 for(const a of ids)for(const b of ids)if(a<b){const p=s.security.pairs[T.key(a,b)];if(!p||["tension","conflict","diplomacy","cooldown","years"].some(k=>!Number.isFinite(p[k])))throw Error("Ungültige Sicherheitsbeziehung");}
}
function relation(s,a,b){return s.security.pairs[T.key(a,b)]}
function dialogue(s,a,b){if(a===b)return;const p=relation(s,a,b);if(p.cooldown>0)return;p.diplomacy=clamp(p.diplomacy+.28,0,1);p.cooldown=4;log(s,by[a].short+" / "+by[b].short+" · Vermittlungsinitiative");}
function barrier(s,a,b){const p=s.security&&relation(s,a,b);return p?Math.exp(-1.3*p.conflict-.6*Math.max(0,p.tension-.55)):1;}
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
 const need=S.need(r,c.threat),pref=PROFILES[c.profile].weights,w=F.shares(r.finance.weights);
 const target=Object.fromEntries(S.KEYS.map(k=>[k,need[k]*(pref[k]||1)*(k==="defense"?1+c.threat*.65:1)])),total=Object.values(target).reduce((a,b)=>a+b,0);
 for(const k of S.KEYS)r.finance.weights[k]=100*mix(w[k],target[k]/total,.24);
 c.lastBudget=s.q;
}
function prepare(s){
 ensure(s);security(s);
 for(const r of s.regions)budget(s,r);
}
function advance(s,old,next){
 const c=next.civic={...old.civic},m=next.structure;
 const target=clamp(.18+.64*m.wellbeing-.012*Math.max(0,next.inflation-3)-.009*Math.max(0,next.unemployment-5)-.14*c.conflict-.08*(next.gov.stress||0)+.012*clamp(next.growth,-6,5),.03,.96);
 c.support=mix(c.support,target,.08);
 c.unrest=mix(c.unrest,clamp((.48-c.support)*1.8+.35*c.conflict+.35*Math.max(0,.35-m.social),0,1),.08);
 c.stability=mix(c.stability,clamp(.24+.54*m.institution+.20*c.support-.25*c.unrest-.2*c.conflict,.05,.97),.025);
 if(s.q+1>=c.review){
  c.review=s.q+1+16;c.mandates++;
  if(old.gov.mode==="auto"&&c.support<.52){
   // Policy priorities rather than real-world party names; all aggregates are stylized.
   const prev=c.profile,options=[["social",(1-m.social)*.80+(1-m.pension)*.35+c.unrest],["market",(1-m.innovation)*.65+(1-m.infra)*.45+.06*Math.max(0,3-next.growth)],["security",c.threat*.9+(1-c.stability)*.46],["balanced",.46+(1-m.institution)*.25]];
   options.sort((a,b)=>b[1]-a[1]);c.profile=options.find(([k])=>k!==prev)?.[0]||prev;
   if(c.profile!==prev)log(s,by[next.id].short+" · Politischer Kurswechsel: "+PROFILES[c.profile].name+".");
  }
 }
}
G.WSLPolitics={ensure,prepare,advance,relation,dialogue,barrier,PROFILES};
})(window);

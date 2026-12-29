/* v1.7: deterministic diplomacy, sanctions, defensive cooperation, peace and
   matched civilian grants. No military units, tactics, attacks or territory. */
(function(G){
"use strict";
const D=G.REGIONS,ids=D.map(x=>x.id),by=Object.fromEntries(D.map(x=>[x.id,x])),T=G.WSLTrade,F=G.WSLFinance;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),unit=x=>clamp(x,0,1),mix=(a,b,k)=>a+(b-a)*k,sum=a=>a.reduce((x,y)=>x+y,0);
const PACTS={none:"Kein Pakt",cooperation:"Kooperationspakt",defense:"Defensives Sicherheitsabkommen"};
const PHASES={peace:"Reguläre Beziehung",crisis:"Diplomatische Krise",conflict:"Bewaffneter Konflikt (Modell)",ceasefire:"Waffenruhe"};
const relation=(s,a,b)=>s.security?.pairs?.[T.key(a,b)],link=(s,a,b)=>s.geo?.links?.[T.dir(a,b)];
const region=(s,id)=>s.regions.find(x=>x.id===id);
const nominal=r=>F.nominal(r);
const historPacts=[["USA","CAN","defense"],["USA","GBR","defense"],["USA","JPN","defense"],["USA","KOR","defense"],["USA","EUR","defense"],["USA","OCE","cooperation"],["EUR","GBR","cooperation"],["EUR","CAN","cooperation"],["EUR","NEU","cooperation"],["EUR","UKR","cooperation"],["USA","UKR","cooperation"],["GBR","UKR","cooperation"],["CAN","UKR","cooperation"],["CHN","RUS","cooperation"],["OCE","JPN","cooperation"]];
const historSanctions={USA:65,EUR:65,GBR:65,CAN:60,JPN:35,KOR:30,OCE:40};
function log(s,msg){s.geo.events.unshift({q:s.q,msg});if(s.geo.events.length>80)s.geo.events.pop();G.WSL.log(s,msg);}
function defaults(){return {mode:"auto",lastReview:-4,backlog:0,grantIn:0,grantOut:0,financialIsolation:0,restrictions:0,commitment:0,defensePartners:0,coopPartners:0,recovery:0};}
function ensure(s){
 if(!s.geo){
  const links={};
  for(const a of ids)for(const b of ids)if(a!==b)links[T.dir(a,b)]={sanction:0,sanctionManual:false,aidTarget:0,aidManual:false,lastGrant:0,lastSanction:-4};
  s.geo={version:1,links,events:[],grantTotal:0};
  for(const a of ids)for(const b of ids)if(a<b){
   const p=relation(s,a,b),t=T.pair(s,a,b);
   Object.assign(p,{trust:unit(.15+.65*t.trust),pact:"none",pactSince:-1,lastPact:-4,phase:p.conflict>0?"conflict":p.tension>.66?"crisis":"peace",peaceProgress:0,ceasefireQ:0,highTension:0,responsible:"",historical:false});
  }
  for(const r of s.regions)r.geo=defaults();
  // Illustrative regional relationships, not a reconstruction of actual legal membership.
  if(s.q===0){
   for(const [a,b,k] of historPacts){const p=relation(s,a,b);p.pact=k;p.pactSince=0;p.trust=k==="defense"?.80:.68;p.tension=Math.min(p.tension,.23);}
  }
  // Existing aggregate conflict exposure transfers to the separate model pair.
  // Never re-start the conflict in an already advanced, peaceful legacy world.
  const legacy=clamp(s.security.external||0,0,1),active=s.q===0?1:legacy;
  if(active>0){
   const p=relation(s,"RUS","UKR");p.conflict=Math.max(.12,.78*active);p.tension=Math.max(.62,.92*active);p.trust=.09;p.phase="conflict";p.historical=true;p.responsible="RUS";p.years=0;
   region(s,"UKR").geo.backlog=.32*active;region(s,"RUS").geo.backlog=.05*active;
   for(const [a,value] of Object.entries(historSanctions)){link(s,a,"RUS").sanction=Math.round(value*active/5)*5;link(s,"RUS",a).sanction=Math.round(20*active/5)*5;}
  }
  s.security.external=0;
  advanceRelations(s,false);
 }
 if(s.geo.version!==1||!Array.isArray(s.geo.events)||!Number.isFinite(s.geo.grantTotal)||s.geo.grantTotal<0)throw Error("Ungültige Außenpolitikdaten");
 for(const r of s.regions){if(!r.geo)r.geo=defaults();const g=r.geo;if(!["auto","manual"].includes(g.mode)||["lastReview","backlog","grantIn","grantOut","financialIsolation","restrictions","commitment","defensePartners","coopPartners","recovery"].some(k=>!Number.isFinite(g[k]))||g.backlog<0||g.backlog>1||g.grantIn<0||g.grantOut<0)throw Error("Ungültige Geopolitik: "+r.id);}
 for(const a of ids)for(const b of ids)if(a!==b){
  const l=link(s,a,b);if(!l||!Number.isFinite(l.sanction)||l.sanction<0||l.sanction>100||!Number.isFinite(l.aidTarget)||l.aidTarget<0||l.aidTarget>1||!Number.isFinite(l.lastGrant)||l.lastGrant<0||!Number.isFinite(l.lastSanction)||typeof l.sanctionManual!=="boolean"||typeof l.aidManual!=="boolean")throw Error("Ungültige bilaterale Außenpolitik");
  if(a<b){const p=relation(s,a,b);if(!p||!PACTS[p.pact]||!PHASES[p.phase]||["trust","pactSince","lastPact","peaceProgress","ceasefireQ","highTension"].some(k=>!Number.isFinite(p[k]))||p.trust<0||p.trust>1||p.peaceProgress<0||p.peaceProgress>1)throw Error("Ungültige Sicherheitsbeziehung");}
 }
}
function blockedAgreement(s,a,b){const p=relation(s,a,b);return !!p&&(p.conflict>.10||(link(s,a,b)?.sanction||0)+(link(s,b,a)?.sanction||0)>35);}
function tradeBarrier(s,a,b){
 if(!s.geo)return 1;
 const p=relation(s,a,b);if(!p)return 1;
 const l=link(s,a,b),rev=link(s,b,a);
 return Math.exp(-1.6*p.conflict-.65*Math.max(0,p.tension-.55)-.018*((l?.sanction||0)+(rev?.sanction||0)));
}
function creditAccess(s,holder,issuer){
 if(!s.geo||holder===issuer)return 1;
 const p=relation(s,holder,issuer);
 return Math.exp(-.030*((link(s,holder,issuer)?.sanction||0)+(link(s,issuer,holder)?.sanction||0))-1.0*(p?.conflict||0));
}
function setMode(s,id,mode){if(!["auto","manual"].includes(mode)||!by[id])return false;region(s,id).geo.mode=mode;log(s,by[id].short+" · Außenpolitik: "+(mode==="auto"?"autonom":"manuell")+".");return true;}
function setSanction(s,a,b,value,manual=true){
 if(!by[a]||!by[b]||a===b||!Number.isFinite(+value))return false;
 const l=link(s,a,b),old=l.sanction,p=relation(s,a,b);
 value=clamp(Math.round(+value/5)*5,0,100);l.sanctionManual=manual;
 if(value===old)return true;l.sanction=value;l.lastSanction=s.q;
 const d=value-old;
 p.trust=unit(p.trust-.002*Math.max(0,d)+.001*Math.max(0,-d));p.tension=unit(p.tension+.0015*d);
 if(value>20&&T.pair(s,a,b).agreement){T.pair(s,a,b).agreement=false;log(s,by[a].short+" / "+by[b].short+" · Handelsabkommen infolge Einschränkungen ausgesetzt.");}
 if(value>=40&&p.pact!=="none"){p.pact="none";p.lastPact=s.q;log(s,by[a].short+" / "+by[b].short+" · Pakt suspendiert.");}
 log(s,by[a].short+" → "+by[b].short+" · Wirtschaftliche Sanktionen (Index) "+old+" → "+value+(manual?" · manuell":" · autonom")+".");return true;
}
function setAid(s,a,b,value){if(!by[a]||!by[b]||a===b||!Number.isFinite(+value))return false;const l=link(s,a,b);l.aidTarget=clamp(Math.round(+value*10)/10,0,1);l.aidManual=true;log(s,by[a].short+" → "+by[b].short+" · Zivile Hilfszusage bis "+l.aidTarget.toFixed(1)+" % BIP/Jahr.");return true;}
function clearManual(s,a,b){const l=link(s,a,b);l.sanctionManual=false;l.aidManual=false;log(s,by[a].short+" / "+by[b].short+" · Automatik der bilateralen Außenpolitik freigegeben.");}
function defenseCount(s,id){return ids.filter(other=>other!==id&&relation(s,id,other).pact==="defense").length;}
function propose(s,a,b,pact,manual=true){
 if(a===b||!by[a]||!by[b]||!["cooperation","defense"].includes(pact))return {accepted:false,reason:"Ungültiger Vorschlag."};
 const p=relation(s,a,b),x=region(s,a),y=region(s,b);
 if(p.pact===pact)return {accepted:false,reason:"Pakt besteht bereits."};
 if(p.phase==="conflict"||p.phase==="ceasefire"||p.tension>.57||blockedAgreement(s,a,b))return {accepted:false,reason:"Konfliktlage oder Sanktionen verhindern einen Pakt."};
 if(y.geo.mode==="manual")return {accepted:false,reason:"Partnerregion wird manuell gesteuert."};
 if(pact==="cooperation"&&p.trust<.58)return {accepted:false,reason:"Politisches Vertrauen zu gering."};
 if(pact==="defense"&&(p.trust<.73||p.tension>.35||defenseCount(s,a)>=5||defenseCount(s,b)>=5))return {accepted:false,reason:"Vertrauen, Sicherheitslage oder bestehende Verpflichtungen reichen nicht aus."};
 if(pact==="defense"&&p.pact==="none")return {accepted:false,reason:"Zunächst eine belastbare Kooperation vereinbaren."};
 if(y.gov.stress>.82)return {accepted:false,reason:"Partnerregion befindet sich in einer schweren Finanzierungskrise."};
 p.pact=pact;p.pactSince=s.q;p.lastPact=s.q;p.trust=unit(p.trust+.07);log(s,by[a].short+" + "+by[b].short+" · "+PACTS[pact]+" vereinbart.");return {accepted:true,reason:"Beide Regierungen stimmen zu."};
}
function endPact(s,a,b){const p=relation(s,a,b);if(p.pact==="none")return false;p.pact="none";p.lastPact=s.q;p.trust=unit(p.trust-.10);log(s,by[a].short+" / "+by[b].short+" · Pakt beendet.");return true;}
function dialogue(s,a,b){
 if(a===b)return false;const p=relation(s,a,b);if(p.cooldown>0)return false;p.diplomacy=unit(p.diplomacy+.30);p.cooldown=4;p.trust=unit(p.trust+.025);if(p.phase==="conflict")p.peaceProgress=unit(p.peaceProgress+.065);
 log(s,by[a].short+" / "+by[b].short+" · Vermittlungsinitiative.");return true;
}
function peaceOffer(s,a,b){
 const p=relation(s,a,b);if(p.phase!=="conflict"||p.cooldown>0)return {accepted:false,reason:"Derzeit keine neue Verhandlungsinitiative möglich."};
 const y=region(s,b),willing=unit(.16+.27*p.diplomacy+.25*Math.min(1,p.years/6)+.14*y.gov.stress+.14*(1-y.civic.legitimacy)+.13*p.peaceProgress);
 p.cooldown=4;p.diplomacy=unit(p.diplomacy+.22);p.peaceProgress=unit(p.peaceProgress+(willing>=.46?.19:.06));
 const accepted=willing>=.46;
 log(s,by[a].short+" / "+by[b].short+" · "+(accepted?"Verhandlungsinitiative aufgenommen.":"Friedensangebot derzeit ohne Einigung."));
 return {accepted,reason:accepted?"Verhandlungen aufgenommen; Waffenruhe erst bei ausreichendem Fortschritt.":"Noch keine Einigung. Vermittlung und langfristige Entwicklung können helfen."};
}
function relatedConflict(s,a,target){
 let v=0;
 for(const other of ids)if(other!==a&&other!==target){
  const p=relation(s,other,target),ally=relation(s,a,other),own=relation(s,a,target);
  if(p.phase!=="conflict"||p.conflict<.16)continue;
  if(p.responsible&&p.responsible!==target)continue;
  if(p.responsible===target||ally.pact!=="none"&&ally.trust>own.trust+.18)v=Math.max(v,p.conflict*(p.responsible===target?1:ally.trust));
 }
 return v;
}
function autoSanctions(s,r){
 if(r.geo.mode!=="auto"||s.q-r.geo.lastReview<4)return false;
 const a=r.id,ideas=[];
 for(const b of ids)if(b!==a){
  const l=link(s,a,b),p=relation(s,a,b);if(l.sanctionManual)continue;
  const concern=relatedConflict(s,a,b),t=unit((1-p.trust)*.65+concern*.8);
  const desired=concern>.15&&p.trust<.55?clamp(Math.round((10+60*concern*t)/5)*5,0,65):p.phase==="conflict"&&p.tension>.7?35:0;
  let gap=desired-l.sanction;if(gap>0&&r.gov.stress>.65)gap*=.25;
  if(Math.abs(gap)>=5)ideas.push({b,gap,importance:Math.abs(gap)*(1+.5*concern)});
 }
 ideas.sort((x,y)=>y.importance-x.importance);
 if(ideas.length){const q=ideas[0];setSanction(s,a,q.b,link(s,a,q.b).sanction+clamp(q.gap,-10,10),false);return true;}
 return false;
}
function autoPacts(s,r){
 const a=r.id;if(r.geo.mode!=="auto"||s.q-r.geo.lastReview<4)return;
 // At most one proposal every year per region, avoid automatic universal defense blocs.
 const choices=ids.filter(b=>b!==a&&region(s,b).geo.mode==="auto").map(b=>{const p=relation(s,a,b),other=region(s,b);return {b,p,other,score:p.trust+.15*Number(T.pair(s,a,b).agreement)+.10*Math.max(r.civic.threat,other.civic.threat)};}).sort((x,y)=>y.score-x.score);
 const q=choices.find(({p,other})=>p.pact==="cooperation"&&p.trust>.80&&s.q-p.pactSince>=12&&s.q-p.lastPact>=8&&Math.max(r.civic.threat,other.civic.threat)>.30&&defenseCount(s,a)<5&&defenseCount(s,other.id)<5);
 if(q&&propose(s,a,q.b,"defense",false).accepted)return;
 const coop=choices.find(({p})=>p.pact==="none"&&p.trust>.68&&p.tension<.35&&s.q-p.lastPact>=8);
 if(coop)propose(s,a,coop.b,"cooperation",false);
}
function advanceRelations(s,evolve=true){
 const r=s.regions,byR=Object.fromEntries(r.map(x=>[x.id,x])),threat={},damage={},finance={},restrictions={},defenseScores={};
 const world=sum(r.map(x=>x.gdp));
 for(const x of r){threat[x.id]=0;damage[x.id]=0;finance[x.id]=0;restrictions[x.id]=0;
  const allies=ids.filter(o=>o!==x.id&&relation(s,x.id,o).pact==="defense");x.geo.defensePartners=allies.length;x.geo.coopPartners=ids.filter(o=>o!==x.id&&relation(s,x.id,o).pact!=="none").length;
  x.geo.commitment=Math.min(.65,allies.length*.115);
  defenseScores[x.id]=unit(x.structure.defense+.18*Math.sqrt(sum(allies.map(o=>byR[o].structure.defense))));
 }
 for(const a of ids)for(const b of ids)if(a<b){
  const x=byR[a],y=byR[b],p=relation(s,a,b),t=T.pair(s,a,b),ab=link(s,a,b),ba=link(s,b,a);
  if(evolve){
  if(p.conflict>0&&p.phase!=="conflict"&&p.phase!=="ceasefire")p.phase="conflict";
  const sanctions=(ab.sanction+ba.sanction)/200,tariffs=(T.link(s,a,b).extra+T.link(s,b,a).extra)/100,
   institutional=1-Math.abs(x.civic.accountability-y.civic.accountability),treaty=p.pact==="defense"?.16:p.pact==="cooperation"?.10:0;
  p.cooldown=Math.max(0,p.cooldown-1);
  p.trust=mix(p.trust,unit(.16+.41*t.trust+.11*institutional+treaty+.14*p.diplomacy-.36*sanctions-.28*p.conflict-.14*p.tension),.085);
  const target=unit(.11+.58*(1-p.trust)+.68*sanctions+.48*tariffs+.15*Math.max(x.civic.unrest,y.civic.unrest)+.19*p.conflict-.45*p.diplomacy-.095*(p.pact!=="none"));
  p.tension=mix(p.tension,target,.12);
  p.highTension=p.tension>.83?p.highTension+1:Math.max(0,p.highTension-1);
  p.diplomacy*=.94;
  // No offensive choices. Only aggregate conflict exposure from sustained extreme tension.
  if(p.phase!=="conflict"&&p.phase!=="ceasefire"){
   if(p.highTension>=8&&p.tension>.87&&Math.min(defenseScores[a],defenseScores[b])<.47&&p.diplomacy<.12){
    p.conflict=.24;p.phase="conflict";p.years=0;p.peaceProgress=0;p.responsible="";p.historical=false;
    if(p.pact!=="none")endPact(s,a,b);log(s,by[a].short+" / "+by[b].short+" · Bewaffneter Konflikt (abstraktes Modellszenario).");
   }else if(p.tension>.66&&p.phase!=="crisis"){p.phase="crisis";log(s,by[a].short+" / "+by[b].short+" · Diplomatische Krise.");}
   else if(p.tension<.52&&p.phase==="crisis"){p.phase="peace";log(s,by[a].short+" / "+by[b].short+" · Krise beigelegt.");}
  }
  if(p.phase==="conflict"){
   p.years+=.25;
   const fatigue=unit(p.years/10),costPressure=unit(.45*(x.gov.stress+y.gov.stress)+.35*(2-x.civic.legitimacy-y.civic.legitimacy));
   p.conflict=clamp(p.conflict+.016*(p.tension-.56)-.025*p.diplomacy-.012*fatigue,.12,.95);
   // Peace becomes more attractive as economic and societal costs accumulate.
   p.peaceProgress=unit(p.peaceProgress+.006+.022*fatigue+.026*p.diplomacy+.018*costPressure-.008*Math.max(0,p.tension-.78));
   if(p.years>=1&&p.cooldown===0&&(x.geo.mode==="auto"||y.geo.mode==="auto")&&fatigue+costPressure>.25){p.diplomacy=unit(p.diplomacy+.15);p.cooldown=8;}
   if(p.peaceProgress>=.83&&p.conflict<.82){p.phase="ceasefire";p.ceasefireQ=0;p.diplomacy=unit(p.diplomacy+.25);log(s,by[a].short+" / "+by[b].short+" · Waffenruhe im Modell vereinbart.");}
  }else if(p.phase==="ceasefire"){
   p.ceasefireQ++;p.conflict=Math.max(0,p.conflict*.70-.035);p.peaceProgress=unit(p.peaceProgress+.03);p.diplomacy=unit(p.diplomacy+.035);
   if(p.ceasefireQ>=8&&p.conflict<.06){p.phase="peace";p.conflict=0;p.peaceProgress=1;p.highTension=0;p.trust=Math.max(p.trust,.35);log(s,by[a].short+" / "+by[b].short+" · Friedensvereinbarung; ziviler Wiederaufbau.");}
   else if(p.tension>.91&&p.diplomacy<.08&&p.ceasefireQ>=3){p.phase="conflict";p.conflict=Math.max(.22,p.conflict);p.peaceProgress=.42;log(s,by[a].short+" / "+by[b].short+" · Waffenruhe gescheitert (Modell).");}
  }
  if(p.pact!=="none"&&(p.tension>.72||p.trust<.32||p.conflict>.12))endPact(s,a,b);
  }
  const sanctionsExposure=(ab.sanction+ba.sanction)/200;
  const risk=unit(.80*Math.max(0,p.tension-.35)+p.conflict);
  threat[a]=Math.max(threat[a],risk*(1-.18*defenseScores[a]));threat[b]=Math.max(threat[b],risk*(1-.18*defenseScores[b]));
  const exposureA=p.historical&&a==="RUS"?.55:1,exposureB=p.historical&&b==="RUS"?.55:1;
  damage[a]=Math.max(damage[a],p.conflict*exposureA*(1.12-.40*x.structure.defense));damage[b]=Math.max(damage[b],p.conflict*exposureB*(1.12-.40*y.structure.defense));
  finance[a]+=y.gdp/world*ba.sanction/100;finance[b]+=x.gdp/world*ab.sanction/100;
  restrictions[a]+=y.gdp/world*sanctionsExposure;restrictions[b]+=x.gdp/world*sanctionsExposure;
 }
 for(const x of r){x.civic.threat=unit(threat[x.id]);x.civic.conflict=unit(damage[x.id]);x.geo.financialIsolation=unit(finance[x.id]*1.3);x.geo.restrictions=unit(restrictions[x.id]*1.4);}
}
function grants(s){
 const rs=s.regions,requests=[],paid=Object.fromEntries(ids.map(id=>[id,0])),got={...paid},capsIn={},capsOut={};
 for(const r of rs){
  r.geo.grantOut=0;r.geo.grantIn=0;
  capsOut[r.id]=F.usd(r,nominal(r))/4*.008*(1-.85*r.gov.stress);
  capsIn[r.id]=F.usd(r,nominal(r))/4*(.012+.085*r.geo.backlog+.022*r.civic.conflict)*Math.min(1,1.8*r.geo.backlog+1.5*r.civic.conflict);
 }
 for(const a of rs)for(const b of rs)if(a.id!==b.id){
  const l=link(s,a.id,b.id),p=relation(s,a.id,b.id);
  l.lastGrant=0;
  if(!l.aidManual&&a.geo.mode==="auto"){
   const eligible=p.pact!=="none"||p.trust>.62,
   need=unit(1.7*b.geo.backlog+b.civic.conflict);
   l.aidTarget=eligible&&p.conflict===0&&need>.06&&l.sanction<20&&a.gov.stress<.72?clamp(.65*need*(p.pact!=="none"?1:.45),0,.65):0;
  }
  if(p.phase==="conflict"||p.conflict>.10||l.sanction>=50||b.geo.backlog+b.civic.conflict<.01)continue;
  const amount=F.usd(a,nominal(a))/4*l.aidTarget/100;if(amount>0)requests.push({a:a.id,b:b.id,p:amount,l});
 }
 const from={},to={};
 for(const q of requests){from[q.a]=(from[q.a]||0)+q.p;to[q.b]=(to[q.b]||0)+q.p;}
 for(const q of requests){
  const amount=q.p*Math.min(1,capsOut[q.a]/Math.max(1e-20,from[q.a]),capsIn[q.b]/Math.max(1e-20,to[q.b]));
  q.l.lastGrant=amount;paid[q.a]+=amount;got[q.b]+=amount;
 }
 s.geo.grantTotal=sum(Object.values(paid));
 for(const r of rs){r.geo.grantIn=got[r.id]/(G.WSLFX?.rate(r)??1);r.geo.grantOut=paid[r.id]/(G.WSLFX?.rate(r)??1);}
}
function prepare(s){
 ensure(s);advanceRelations(s);
 for(const r of s.regions)if(s.q-r.geo.lastReview>=4){if(r.geo.mode==="auto"){const acted=autoSanctions(s,r);if(!acted)autoPacts(s,r);}r.geo.lastReview=s.q;}
 advanceRelations(s,false);grants(s);
}
function advance(s,old,next){
 const g=next.geo={...old.geo},shock=old.civic.conflict,m=next.structure;
 const restoration=.0045*m.infra+.003*m.health+.12*old.geo.grantIn/Math.max(1e-12,nominal(old))*4;
 g.recovery=Math.min(g.backlog,restoration*(shock>.12?.28:1));
 g.backlog=unit(g.backlog+.014*shock-g.recovery);
}
G.WSLGeo={ensure,prepare,advance,relation,link,tradeBarrier,creditAccess,blockedAgreement,setMode,setSanction,setAid,clearManual,propose,endPact,dialogue,peaceOffer,PACTS,PHASES};
})(window);

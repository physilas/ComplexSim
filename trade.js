/* Bilateral tariffs and negotiated trade agreements. No currency or production-chain model. */
(function(G){
"use strict";
const D=G.REGIONS,by=Object.fromEntries(D.map(x=>[x.id,x]));
const ids=D.map(x=>x.id),clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),sum=a=>a.reduce((x,y)=>x+y,0);
const key=(a,b)=>a<b?a+":"+b:b+":"+a,dir=(a,b)=>a+":"+b; // importer:exporter
const pair=(s,a,b)=>s.diplomacy.pairs[key(a,b)],link=(s,a,b)=>s.diplomacy.links[dir(a,b)];
function ensure(s){
 if(!s.diplomacy){
  const pairs={},links={},modes={},last={};
  for(const a of D){modes[a.id]="auto";last[a.id]=-4;for(const b of D){if(a.id===b.id)continue;links[dir(a.id,b.id)]={extra:0,last:-4,manual:false};if(a.id<b.id){const seed=[...(a.id+b.id)].reduce((v,c)=>((v*31+c.charCodeAt(0))>>>0),0);pairs[key(a.id,b.id)]={agreement:false,trust:.35+(seed%41)/100,last:-4};}}}
  s.diplomacy={pairs,links,modes,last,events:[]};
 }else{
  const d=s.diplomacy;
  if(!Array.isArray(d.events)||d.events.length>60)throw Error("Ungültige Handelshistorie");
  if(s.regionSplitQ!==undefined&&!d.modes.UKR){
   d.modes.UKR="auto";d.last.UKR=s.q;
   for(const a of ids)if(a!=="UKR"){
    d.links[dir(a,"UKR")]={extra:0,last:s.q,manual:false};
    d.links[dir("UKR",a)]={extra:0,last:s.q,manual:false};
    d.pairs[key(a,"UKR")]={agreement:false,trust:.48,last:s.q};
   }
  }
  for(const a of ids){if(!["auto","manual"].includes(d.modes?.[a])||!Number.isFinite(d.last?.[a]))throw Error("Ungültiger Handelsmodus");
   for(const b of ids){if(a===b)continue;let x=d.links?.[dir(a,b)],p=d.pairs?.[key(a,b)];if(!x||!Number.isFinite(x.extra)||x.extra<0||x.extra>50||!Number.isFinite(x.last)||typeof x.manual!=="boolean"||!p||typeof p.agreement!=="boolean"||!Number.isFinite(p.trust)||p.trust<0||p.trust>1||!Number.isFinite(p.last))throw Error("Ungültige Handelsbeziehung");}
  }
 }
}
function tariff(s,importer,exporter){
 let p=s.diplomacy?pair(s,importer.id,exporter.id):null,l=s.diplomacy?link(s,importer.id,exporter.id):null;
 return clamp(importer.policy.tariff*(p?.agreement ? .15 : 1)+(l?.extra||0),0,100);
}
function log(s,msg){s.diplomacy.events.unshift({q:s.q,msg});if(s.diplomacy.events.length>60)s.diplomacy.events.pop();G.WSL.log(s,msg);}
function setExtra(s,a,b,v,manual=true){
 if(!s.diplomacy||a===b)return false;
 const l=link(s,a,b),p=pair(s,a,b),old=l.extra;v=clamp(Number(v),0,50);if(!Number.isFinite(v))return false;
 if(manual)l.manual=true;
 if(old===v)return true;
 l.extra=v;l.last=s.q;p.last=s.q;
 if(v>old){p.trust=clamp(p.trust-.025*(v-old)/5,0,1);if(p.agreement){p.agreement=false;log(s,by[a].short+" / "+by[b].short+" · Handelsabkommen ausgesetzt.");}}
 else p.trust=clamp(p.trust+.03,0,1);
 log(s,by[a].short+" → "+by[b].short+" · Zusatzimportzoll "+old.toFixed(0)+" → "+v.toFixed(0)+" %"+(manual?" (manuell).":" (autonom)."));
 return true;
}
function evaluate(s,a,b,base){
 const W=G.WSL,r=s.regions.find(x=>x.id===a),o=s.regions.find(x=>x.id===b),p=pair(s,a,b),ab=link(s,a,b),ba=link(s,b,a);
 if(!base)base=W.tradeCalc(s);
 const saved=[p.agreement,ab.extra,ba.extra];let after;
 try{p.agreement=true;ab.extra=0;ba.extra=0;after=W.tradeCalc(s);}finally{[p.agreement,ab.extra,ba.extra]=saved;}
 const result={};
 for(const x of [r,o]){
  const i=x.id,di=(after.imports[i]-base.imports[i])/x.gdp*100,de=(after.exports[i]-base.exports[i])/x.gdp*100,dx=G.WSLFX&&x.fx?(after.customsUSD[i]-base.customsUSD[i])/G.WSLFX.usdGDP(x)*100:(after.customs[i]-base.customs[i])/x.gdp*100;
  const growth=.18*(de-di)+.30*di;
  const inf=.065*(after.avgDuties[i]-base.avgDuties[i]);
  const score=growth-.20*inf+.11*dx-.05*Math.max(0,di)*by[i].industry;
  result[i]={growth,inflation:inf,customs:dx,score};
 }
 const beforeFlow=sum(base.flows.filter(x=>x.from===a&&x.to===b||x.from===b&&x.to===a).map(x=>x.value));
 const afterFlow=sum(after.flows.filter(x=>x.from===a&&x.to===b||x.from===b&&x.to===a).map(x=>x.value));
 return {result,volume:beforeFlow?100*(afterFlow/beforeFlow-1):0,accepted:p.trust>=.34&&result[a].score>-.0002&&result[b].score>-.0002&&(result[a].score+result[b].score)>.0005};
}
function propose(s,a,b,manual=true,base){
 if(a===b)return {accepted:false,reason:"Wähle eine andere Region."};
 const p=pair(s,a,b);if(G.WSLGeo?.blockedAgreement(s,a,b))return {accepted:false,reason:"Sanktionen oder aktive Krise verhindern ein Handelsabkommen."};if(p.agreement)return {accepted:false,reason:"Ein Abkommen ist bereits aktiv."};
 if(!manual&&(s.diplomacy.modes[a]!=="auto"||s.diplomacy.modes[b]!=="auto"||link(s,a,b).manual||link(s,b,a).manual))return {accepted:false,reason:"Manuelle Handelspolitik."};
 const e=evaluate(s,a,b,base);
 // A manual initiating region cannot force a manually controlled counterparty to agree.
 if(s.diplomacy.modes[b]==="manual"||link(s,b,a).manual){e.accepted=false;e.reason="Partnerbeziehung wird manuell gesteuert.";}
 if(e.accepted){
  p.agreement=true;p.trust=clamp(p.trust+.12,0,1);p.last=s.q;
  for(const [x,y] of [[a,b],[b,a]]){let l=link(s,x,y);l.extra=0;l.last=s.q;s.diplomacy.last[x]=s.q;}
  log(s,by[a].short+" + "+by[b].short+" · Handelsabkommen (bilaterales Handelsvolumen im Modell "+(e.volume>=0?"+":"")+e.volume.toFixed(1)+" %).");
 }else if(manual){e.reason=e.reason||(p.trust<.34?"Politisches Vertrauen zu gering.":"Kein ausreichender beiderseitiger Modellnutzen.");log(s,by[a].short+" / "+by[b].short+" · Vorschlag abgelehnt: "+e.reason);}
 return e;
}
function end(s,a,b){let p=pair(s,a,b);if(!p.agreement)return false;p.agreement=false;p.last=s.q;p.trust=clamp(p.trust-.10,0,1);link(s,a,b).manual=true;log(s,by[a].short+" · Handelsabkommen mit "+by[b].short+" beendet.");return true;}
function prepare(s){
 ensure(s);const W=G.WSL,d=s.diplomacy;
 for(const a of ids)for(const b of ids)if(a<b){const p=pair(s,a,b);const level=link(s,a,b).extra+link(s,b,a).extra;p.trust=clamp(p.trust+(p.agreement ? .012 : level===0 ? .003 : -.0015),0,1);}
 // Evaluate on a stable opening flow matrix, then apply at most one action per region each year.
 const t=W.tradeCalc(s),flow=Object.fromEntries(t.flows.map(x=>[dir(x.to,x.from),x.value]));
 const proposals=[],used=new Set();
 for(const r of s.regions){
  const a=r.id;if(d.modes[a]!=="auto"||s.q-d.last[a]<4)continue;
  const peers=s.regions.filter(o=>o.id!==a&&!link(s,a,o.id).manual&&s.q-link(s,a,o.id).last>=4);
  // Retaliate when exporters are materially exposed, unless inflation makes tariffs unattractive.
  const retaliation=peers.filter(o=>link(s,o.id,a).extra>link(s,a,o.id).extra+1&&flow[dir(o.id,a)]/r.gdp>.002&&r.inflation<8).sort((u,v)=>flow[dir(v.id,a)]-flow[dir(u.id,a)])[0];
  if(retaliation){setExtra(s,a,retaliation.id,Math.min(link(s,retaliation.id,a).extra,link(s,a,retaliation.id).extra+5),false);d.last[a]=s.q;used.add(a);continue;}
  // Expensive imports generate an incentive to de-escalate.
  const unwind=peers.filter(o=>link(s,a,o.id).extra>0&&(r.inflation>5||link(s,o.id,a).extra<link(s,a,o.id).extra||r.growth>by[a].growth-.5)).sort((u,v)=>link(s,a,v.id).extra-link(s,a,u.id).extra)[0];
  if(unwind){setExtra(s,a,unwind.id,Math.max(0,link(s,a,unwind.id).extra-5),false);d.last[a]=s.q;used.add(a);continue;}
  // Protective response requires both weakness and material import competition, not only a deficit.
  const protection=peers.filter(o=>!pair(s,a,o.id).agreement&&link(s,a,o.id).extra<20&&(flow[dir(a,o.id)]-flow[dir(o.id,a)])/r.gdp>.01).sort((u,v)=>flow[dir(a,v.id)]-flow[dir(a,u.id)])[0];
  if(protection&&r.unemployment>by[a].unemployment+1&&r.growth<0&&r.inflation<3){setExtra(s,a,protection.id,link(s,a,protection.id).extra+5,false);d.last[a]=s.q;used.add(a);continue;}
  const options=peers.filter(o=>!pair(s,a,o.id).agreement&&pair(s,a,o.id).trust>=.34&&d.modes[o.id]==="auto"&&!link(s,o.id,a).manual&&s.q-pair(s,a,o.id).last>=4&&s.q-d.last[o.id]>=4).sort((u,v)=>(flow[dir(a,v.id)]+flow[dir(v.id,a)])/r.gdp-(flow[dir(a,u.id)]+flow[dir(u.id,a)])/r.gdp);
  if(options.length)proposals.push({a,b:options[0].id,priority:(flow[dir(a,options[0].id)]+flow[dir(options[0].id,a)])/r.gdp});
 }
 proposals.sort((a,b)=>b.priority-a.priority);
 for(const {a,b} of proposals){if(used.has(a)||used.has(b)||pair(s,a,b).agreement)continue;const e=propose(s,a,b,false);if(e.accepted){used.add(a);used.add(b);}}
}
G.WSLTrade={ensure,tariff,key,dir,pair,link,prepare,setExtra,propose,end,evaluate};
})(window);

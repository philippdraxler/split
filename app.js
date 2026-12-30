/* ===================== Speicher mit Rückfallebene ===================== */
/* Alle Schlüssel tragen den Präfix „kasse." — die Spanisch-App liegt auf derselben Adresse
   (philippwirtz.github.io) und teilt sich localStorage mit dieser App. */
const mem={};
const P='kasse.';
const raw={
  get(k){try{return localStorage.getItem(k)}catch(e){return mem[k]??null}},
  set(k,v){try{localStorage.setItem(k,v)}catch(e){mem[k]=v}},
  del(k){try{localStorage.removeItem(k)}catch(e){delete mem[k]}}
};
const store={ get:k=>raw.get(P+k), set:(k,v)=>raw.set(P+k,v) };
function loadJ(k,d){ try{ const v=store.get(k); return v===null?d:JSON.parse(v); }catch(e){ return d; } }
const saveJ=(k,v)=>store.set(k,JSON.stringify(v));

const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const isoDay=(d=new Date())=>new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,10);
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
const initial=n=>(String(n||'?').trim()[0]||'?').toUpperCase();

/* ===================== Thema ===================== */
const html=document.documentElement;
const savedTheme=store.get('theme');
if(savedTheme) html.dataset.theme=savedTheme;
function themeMeta(){
  const cur=html.dataset.theme||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light');
  document.querySelector('meta[name=theme-color]').content=cur==='dark'?'#232427':'#F7F6F3';
}
matchMedia('(prefers-color-scheme:dark)').addEventListener?.('change',themeMeta);
$('theme').onclick=()=>{
  const cur=html.dataset.theme||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light');
  const next=cur==='dark'?'light':'dark';
  html.dataset.theme=next; store.set('theme',next); themeMeta();
};
themeMeta();

/* ===================== Geld ===================== */
const CURS=['EUR','USD','CRC','CHF','GBP','CAD','MXN','DKK','SEK','NOK','PLN','CZK','HUF','JPY','THB','AUD'];
const fmtCache={};
function money(cents,cur){
  const f=fmtCache[cur]||(fmtCache[cur]=new Intl.NumberFormat('de-DE',{style:'currency',currency:cur,minimumFractionDigits:2,maximumFractionDigits:2}));
  return f.format((cents||0)/100).replace(/ /g,' ');
}
const moneyAbs=(c,cur)=>money(Math.abs(c),cur);
/* Eingabe lesen: „12,50", „12.50", „1.234,56", „1,234.56", auch „12+8,50" für Belege mit mehreren Posten */
function parseNum(s){
  s=String(s||'').replace(/[\s €$]/g,'');
  if(!s) return NaN;
  if(/[+]/.test(s)) return s.split('+').reduce((a,x)=>a+parseNum(x),0);
  const hasC=s.includes(','), hasD=s.includes('.');
  if(hasC&&hasD){ if(s.lastIndexOf(',')>s.lastIndexOf('.')) s=s.replace(/\./g,'').replace(',','.'); else s=s.replace(/,/g,''); }
  else if(hasC) s=s.replace(/\.(?=\d{3})/g,'').replace(',','.');
  else if(hasD && /^\d{1,3}(\.\d{3})+$/.test(s)) s=s.replace(/\./g,'');
  const n=Number(s); return isFinite(n)?n:NaN;
}
const toCents=s=>{ const n=parseNum(s); return isNaN(n)?NaN:Math.round(n*100); };
const centsStr=c=>(c/100).toFixed(2).replace('.',',');
const numStr=(n,d=4)=>String(+n.toFixed(d)).replace('.',',');

/* Betrag T auf Gewichte verteilen — Rest-Cent nach größtem Bruchteil, Summe stimmt immer exakt */
function allocate(T,weights){
  const ids=Object.keys(weights).filter(k=>weights[k]>0), W=ids.reduce((a,k)=>a+weights[k],0);
  const out={}; if(!ids.length||W<=0) return out;
  let used=0; const fr=[];
  ids.forEach((k,i)=>{ const exact=T*weights[k]/W, f=Math.floor(exact); out[k]=f; used+=f; fr.push([exact-f,i,k]); });
  fr.sort((a,b)=>b[0]-a[0]||a[1]-b[1]);
  for(let i=0;i<T-used;i++) out[fr[i%fr.length][2]]++;
  return out;
}

/* ===================== Kategorien ===================== */
/* Strichsymbole statt Emoji: gleiche Linienstärke wie der Rest, folgen der Textfarbe */
const ICONS={
  food:'<path d="M7 3v18M4.5 3v4.5a2.5 2.5 0 0 0 5 0V3M17 21V3c-2.2 1.2-3.5 3.6-3.5 7.5V13H17"/>',
  shop:'<path d="M3 4h2.2l2.2 10.6a1 1 0 0 0 1 .8h8.4a1 1 0 0 0 1-.8L19.6 7.5H6"/><circle cx="9.5" cy="19.3" r="1.3"/><circle cx="16.5" cy="19.3" r="1.3"/>',
  home:'<path d="M4 10.8 12 4l8 6.8M6 9.3V20h12V9.3M10 20v-5.5h4V20"/>',
  util:'<path d="M13.5 3 5.5 13.5h6L10.5 21l8-10.5h-6z"/>',
  trans:'<rect x="5" y="3.5" width="14" height="14" rx="2.5"/><path d="M5 10.5h14M8 17.5V20M16 17.5V20"/><path d="M8.5 14h.01M15.5 14h.01" stroke-width="2.4"/>',
  car:'<path d="M5 21V5a2 2 0 0 1 2-2h5a2 2 0 0 1 2 2v16M3.5 21h12M7.5 7.5h4M14 9h1.8a1.7 1.7 0 0 1 1.7 1.7v5a1.5 1.5 0 0 0 3 0V8.2L17.8 5.5"/>',
  hotel:'<path d="M3 19V6M3 15h18v4M21 15v-2.5A3.5 3.5 0 0 0 17.5 9H11v6"/><circle cx="7" cy="11.5" r="1.8"/>',
  travel:'<rect x="4" y="7" width="16" height="13" rx="2.5"/><path d="M9 7V5.2A1.2 1.2 0 0 1 10.2 4h3.6A1.2 1.2 0 0 1 15 5.2V7M9 11v5M15 11v5"/>',
  fun:'<path d="M4 7.5A1.5 1.5 0 0 1 5.5 6h13A1.5 1.5 0 0 1 20 7.5V10a2 2 0 0 0 0 4v2.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 16.5V14a2 2 0 0 0 0-4z"/><path d="M14.5 6.5v1.5M14.5 11.2v1.6M14.5 16v1.5"/>',
  gift:'<rect x="4" y="8.5" width="16" height="4" rx="1"/><path d="M5.5 12.5V20h13v-7.5M12 8.5V20M12 8.5C10.8 5.5 7.5 4.8 7.5 6.8 7.5 8.2 10 8.5 12 8.5 14 8.5 16.5 8.2 16.5 6.8 16.5 4.8 13.2 5.5 12 8.5z"/>',
  health:'<path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z"/>',
  other:'<path d="M3.5 7.8 12 3.5l8.5 4.3L12 12.1zM3.5 7.8v8.4L12 20.5l8.5-4.3V7.8M12 12.1v8.4"/>',
  pay:'<path d="M4 8.5h14l-3.5-3.5M20 15.5H6l3.5 3.5"/>',
  month:'<rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 10h16M9 3v4M15 3v4M9 15l2 2 4-4"/>',
  group:'<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.6"/><path d="M15.5 14.2c3 .2 5.5 2.6 5.5 5.8"/>'
};
const icon=k=>'<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">'+(ICONS[k]||ICONS.other)+'</svg>';
const CATS=[
  ['food','Essen'],['shop','Einkauf'],['home','Wohnen'],['util','Nebenkosten'],
  ['trans','Transport'],['car','Auto'],['hotel','Unterkunft'],['travel','Reise'],
  ['fun','Freizeit'],['gift','Geschenke'],['health','Gesundheit'],['other','Sonstiges']
];
const CAT=Object.fromEntries(CATS.map(c=>[c[0],{lbl:c[1]}]));

/* ===================== Rosette ===================== */
/* Guilloche wie auf Banknoten: Wellenbänder aus vielen phasenversetzten Linien, aus der Gruppen-ID
   abgeleitet — jede Gruppe hat ihr eigenes Muster (Symbol in der Liste und über dem Saldo). */
function seeded(s){ let h=2166136261; for(const c of String(s)) h=Math.imul(h^c.charCodeAt(0),16777619);
  return ()=>{ h^=h<<13; h^=h>>>17; h^=h<<5; return (h>>>0)/4294967296; }; }
const ROSE_CACHE={};
/* Ein Band: lines Kurven r(θ) = R + A·sin(nθ + k·φ) + B·sin(mθ) — die Versätze weben das typische Netz */
function band(R,A,n,lines,B,m,cls){
  const out=[], steps=Math.max(240,n*18), phi=Math.PI/lines;
  for(let k=0;k<lines;k++){
    let p='';
    for(let j=0;j<=steps;j++){
      const t=j/steps*Math.PI*2, r=R+A*Math.sin(n*t+k*phi)+B*Math.sin(m*t);
      p+=(j?'L':'M')+(r*Math.cos(t)).toFixed(1)+' '+(r*Math.sin(t)).toFixed(1);
    }
    out.push('<path pathLength="1" class="'+cls+'" d="'+p+'Z"/>');
  }
  return out.join('');
}
function rosette(seed,small){
  const key=seed+(small?'s':'l'); if(ROSE_CACHE[key]) return ROSE_CACHE[key];
  const rnd=seeded(seed), n1=10+Math.floor(rnd()*10), n2=6+Math.floor(rnd()*7), m=2+Math.floor(rnd()*3), B=rnd()*5;
  const body=small
    ? band(66,20,Math.round(n1*.6),5,0,1,'r1')+band(30,10,n2,3,0,1,'r1')
    : band(80,13,n1*2,12,B,m,'r1')+band(50,17,n2*2,10,B*.6,m,'r2')+band(22,9,n2,6,0,1,'r1');
  return ROSE_CACHE[key]='<svg class="rosette" viewBox="-100 -100 200 200" aria-hidden="true">'+body+'</svg>';
}
const CAT_GUESS=[
  [/essen|restaurant|abend|mittag|frühstück|pizza|café|cafe|kaffee|bar|soda|bier|cerveza|brunch|döner|sushi|bäcker|metzger|eis\b/i,'food'],
  [/rewe|edeka|aldi|lidl|einkauf|supermarkt|dm\b|rossmann|markt|lebensmittel|automercado|walmart/i,'shop'],
  [/miete|wohnung|möbel|ikea|haushalt/i,'home'],
  [/strom|gas|wasser|internet|handy|netflix|spotify|abo|versicherung|rundfunk/i,'util'],
  [/taxi|uber|bus|bahn|zug|ticket|fähre|transfer|shuttle|parken|maut/i,'trans'],
  [/tank|benzin|sprit|mietwagen|auto|werkstatt/i,'car'],
  [/hotel|airbnb|unterkunft|hostel|lodge|übernachtung|booking/i,'hotel'],
  [/flug|flight|gepäck|visum/i,'travel'],
  [/kino|tour|eintritt|museum|ausflug|rafting|zipline|surf|park|konzert|tickets/i,'fun'],
  [/geschenk|hochzeit|geburtstag|blumen/i,'gift'],
  [/apotheke|arzt|medikament/i,'health']
];

/* ===================== Daten ===================== */
/* Jede Gruppe, jedes Mitglied, jede Ausgabe und jeder Ausgleich ist ein eigener Datensatz mit
   Änderungszeit u. Beim Abgleich gewinnt pro Datensatz der neuere Stand; Löschen setzt del:true
   (Grabstein), damit es sich auf alle Geräte überträgt. */
let DB=loadJ('db',null); if(!DB||typeof DB.recs!=='object') DB={recs:{}};
let DEV=loadJ('dev',null);
if(!DEV){ DEV={id:uid(),name:/iPhone/.test(navigator.userAgent)?'iPhone':/iPad/.test(navigator.userAgent)?'iPad':'Browser'}; saveJ('dev',DEV); }
let ME=loadJ('me',{});              // pro Gruppe: welches Mitglied bin ich auf diesem Gerät
let MYNAME=store.get('name')||'';
const saveDB=()=>saveJ('db',DB);
/* „Neu“: pro Gerät, wann eine Gruppe bzw. die Aktivität zuletzt angesehen wurde. Neu ist, was ein anderes Gerät
   danach geschrieben hat. SEEN0 = erster Start auf diesem Gerät, damit beim ersten Abgleich nicht alles „neu“ ist. */
let SEEN=loadJ('seen',{}), SEEN0=loadJ('seen0',null);
if(!SEEN0){ SEEN0=Date.now(); saveJ('seen0',SEEN0); }
let SEENACT=loadJ('seenact',SEEN0);
const seenOf=g=>SEEN[g]||SEEN0;
const isNew=(r,since)=>r.dev!==DEV.id&&r.u>since;
function markSeen(g){ if(!g) return; SEEN[g]=Date.now(); saveJ('seen',SEEN); }
function markActSeen(){ SEENACT=Date.now(); saveJ('seenact',SEENACT); updateBadge(); }
const NEWT='epc';                   // Ausgaben, Ausgleiche, Abschlüsse zählen als „neu“
function newIn(g){ const since=seenOf(g); return Object.values(DB.recs).filter(r=>r.g===g&&NEWT.includes(r.t)&&isNew(r,since)); }
const groupIsNew=g=>g.dev!==DEV.id&&g.c>SEEN0&&!SEEN[g.id];
function actVisible(r){ return (r.t==='e'||r.t==='p'||r.t==='c'||r.t==='g')&&DB.recs[r.g||r.id]&&(r.t==='g'||!DB.recs[r.g].del); }
function updateBadge(){
  const n=Object.values(DB.recs).filter(r=>actVisible(r)&&isNew(r,SEENACT)).length, b=$('actBadge');
  b.hidden=!n||TAB==='act'; b.textContent=n>99?'99+':n;
}
function put(rec){
  const old=DB.recs[rec.id], now=Date.now();
  rec.c=rec.c||(old&&old.c)||now;
  rec.u=Math.max(now,((old&&old.u)||0)+1);
  rec.by=MYNAME||DEV.name; rec.dev=DEV.id;
  DB.recs[rec.id]=rec; saveDB(); scheduleSync();
  return rec;
}
const del=id=>{ const r=DB.recs[id]; if(r) put({...r,del:true}); };
const recs=t=>Object.values(DB.recs).filter(r=>r.t===t&&!r.del);
const groups=()=>recs('g').sort((a,b)=>lastAct(b.id)-lastAct(a.id)||a.c-b.c);
const membersOf=g=>recs('m').filter(m=>m.g===g).sort((a,b)=>(a.ord??a.c)-(b.ord??b.c)||a.c-b.c);
const allMembersOf=g=>Object.values(DB.recs).filter(r=>r.t==='m'&&r.g===g);   // auch entfernte, für alte Ausgaben
const expensesOf=g=>recs('e').filter(e=>e.g===g);
const paymentsOf=g=>recs('p').filter(p=>p.g===g);
function lastAct(g){ let t=0; for(const r of Object.values(DB.recs)) if((r.g===g||r.id===g)&&r.u>t) t=r.u; return t; }
function nameOf(mid){ const m=DB.recs[mid]; return m?m.name+(m.del?' (entfernt)':''):'?'; }
const meIn=g=>{ const id=ME[g]; return id&&DB.recs[id]&&!DB.recs[id].del?id:null; };
function autoMe(g){                  // Mitglied mit meinem Namen automatisch zuordnen
  if(meIn(g)||!MYNAME) return meIn(g);
  const hit=membersOf(g).filter(m=>m.name.trim().toLowerCase()===MYNAME.trim().toLowerCase());
  if(hit.length===1){ ME[g]=hit[0].id; saveJ('me',ME); }
  return meIn(g);
}

/* ===================== Rechnen ===================== */
/* Anteile einer Ausgabe in Gruppenwährung (Cent). Ergebnis wird beim Speichern berechnet und mit abgelegt. */
function computeOwe(e){
  const w={};
  if(e.mode==='exact'){ for(const [k,v] of Object.entries(e.parts)) if(v>0) w[k]=v; }
  else for(const [k,v] of Object.entries(e.parts)) if(v>0) w[k]=e.mode==='eq'?1:v;
  return allocate(e.base,w);
}
function balances(g){
  const bal={}; membersOf(g).forEach(m=>bal[m.id]=0);
  for(const e of expensesOf(g)){
    bal[e.payer]=(bal[e.payer]||0)+e.base;
    for(const [k,v] of Object.entries(e.owe||{})) bal[k]=(bal[k]||0)-v;
  }
  for(const p of paymentsOf(g)){ bal[p.from]=(bal[p.from]||0)+p.amt; bal[p.to]=(bal[p.to]||0)-p.amt; }
  return bal;
}
/* Schulden vereinfachen: größter Schuldner zahlt an größten Gläubiger — höchstens n−1 Überweisungen */
function settle(bal){
  const cr=[],db=[];
  for(const [k,v] of Object.entries(bal)){ if(v>0) cr.push([k,v]); else if(v<0) db.push([k,-v]); }
  const out=[];
  while(cr.length&&db.length){
    cr.sort((a,b)=>b[1]-a[1]); db.sort((a,b)=>b[1]-a[1]);
    const c=cr[0],d=db[0],x=Math.min(c[1],d[1]);
    out.push({from:d[0],to:c[0],amt:x});
    c[1]-=x; d[1]-=x; if(!c[1]) cr.shift(); if(!d[1]) db.shift();
  }
  return out;
}
function balancesUntil(g,day){          // Salden mit allem bis einschließlich Stichtag
  const bal={}; membersOf(g).forEach(m=>bal[m.id]=0);
  for(const e of expensesOf(g)) if(e.date<=day){
    bal[e.payer]=(bal[e.payer]||0)+e.base;
    for(const [k,v] of Object.entries(e.owe||{})) bal[k]=(bal[k]||0)-v;
  }
  for(const p of paymentsOf(g)) if(p.date<=day){ bal[p.from]=(bal[p.from]||0)+p.amt; bal[p.to]=(bal[p.to]||0)-p.amt; }
  return bal;
}
const zeroBal=b=>Object.values(b).every(v=>!v);
function monthEnd(ym){ const [y,m]=ym.split('-').map(Number); return isoDay(new Date(y,m,0)); }
const dayDiff=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/864e5);
/* Monatsabschluss = Datensatz c:<Gruppe>:<JJJJ-MM> (feste ID: schließen zwei Geräte gleichzeitig, bleibt es einer).
   Ein Monat X ist abgerechnet, wenn es einen Abschluss C ≥ X gibt und zum Ende von C alle quitt waren.
   Ändert jemand danach etwas in dem Zeitraum, ist der Monat von selbst wieder offen. */
const closeId=(g,ym)=>'c:'+g+':'+ym;
const closeOf=(g,ym)=>{ const r=DB.recs[closeId(g,ym)]; return r&&!r.del?r:null; };
function monthState(g,ym,memo){
  const closes=recs('c').filter(c=>c.g===g&&c.m>=ym).sort((a,b)=>a.m<b.m?-1:1);
  for(const c of closes){
    const z=memo&&c.m in memo?memo[c.m]:zeroBal(balancesUntil(g,monthEnd(c.m)));
    if(memo) memo[c.m]=z;
    if(z) return {settled:true,by:c};
  }
  return {settled:false,own:closeOf(g,ym)};
}
/* Reisebudget: gezählt wird, was im Zeitraum liegt (ohne Zeitraum: alles) */
function budgetInfo(g){
  if(!(g.budget>0)) return null;
  const inRange=e=>(!g.from||e.date>=g.from)&&(!g.to||e.date<=g.to);
  const spent=expensesOf(g.id).filter(inRange).reduce((a,e)=>a+e.base,0), left=g.budget-spent;
  const B={spent,left,phase:'open'};
  if(g.from&&g.to&&g.to>=g.from){
    const t=isoDay(); B.days=dayDiff(g.from,g.to)+1;
    if(t<g.from){ B.phase='before'; B.startsIn=dayDiff(t,g.from); B.perDay=Math.round(g.budget/B.days); }
    else if(t>g.to){ B.phase='after'; }
    else { B.phase='during'; B.day=dayDiff(g.from,t)+1; B.plan=Math.round(g.budget*B.day/B.days);
      B.perDay=Math.max(0,Math.floor(left/(B.days-B.day+1))); }
  }
  return B;
}
/* Über Gruppen hinweg: je Person (gleicher Name, gleiche Währung) die Beträge, die die Ausgleichsvorschläge der
   einzelnen Gruppen zwischen dir und ihr nennen. v > 0: sie schuldet dir, v < 0: du schuldest ihr. */
const normName=n=>String(n||'').trim().toLowerCase();
function crossDebts(){
  const P={};
  for(const g of groups()){
    const me=autoMe(g.id); if(!me) continue;
    for(const s of settle(balances(g.id))){
      if(s.from!==me&&s.to!==me) continue;
      const other=s.from===me?s.to:s.from, nm=DB.recs[other]&&DB.recs[other].name; if(!nm) continue;
      const key=normName(nm)+'|'+g.cur;
      const x=P[key]||(P[key]={key,name:nm,cur:g.cur,net:0,parts:[]});
      const v=s.to===me?s.amt:-s.amt; x.net+=v; x.parts.push({g:g.id,me,other,v});
    }
  }
  return Object.values(P).sort((a,b)=>Math.abs(b.net)-Math.abs(a.net)||a.name.localeCompare(b.name));
}
/* Verteilung von P (Cent, ≤ |net|) auf die Gruppen: Gegenläufiges wird voll verrechnet, in Zahlrichtung wird bis P + Gegenläufiges
   aufgefüllt. mode: big = größte Posten zuerst, small = kleinste zuerst (schließt ganze Gruppen), prop = anteilig.
   Ergebnis {Gruppe: Cent}; danach darf jeder Betrag einzeln angepasst werden. */
const andJoin=a=>a.length<2?(a[0]||''):a.slice(0,-1).join(', ')+' und '+a[a.length-1];
function xGroups(xid){ return [...new Set(Object.values(DB.recs).filter(r=>r.t==='p'&&r.x&&r.x.id===xid).map(r=>r.g))].filter(g=>DB.recs[g]).map(g=>DB.recs[g].name); }
function crossSplit(X,P,mode){
  const sign=X.net?Math.sign(X.net):1, same=X.parts.filter(p=>Math.sign(p.v)===sign), opp=X.parts.filter(p=>Math.sign(p.v)!==sign);
  let budget=P+opp.reduce((a,p)=>a+Math.abs(p.v),0);
  const out={}; opp.forEach(p=>out[p.g]=Math.abs(p.v)); same.forEach(p=>out[p.g]=0);
  if(mode==='prop'){ const w={}; same.forEach(p=>w[p.g]=Math.abs(p.v)); Object.assign(out,allocate(budget,w)); same.forEach(p=>out[p.g]=out[p.g]||0); }
  else [...same].sort((a,b)=>(mode==='small'?-1:1)*(Math.abs(b.v)-Math.abs(a.v))).forEach(p=>{ const c=Math.min(Math.abs(p.v),budget); budget-=c; out[p.g]=c; });
  return out;
}
const xNet=(X,c)=>X.parts.reduce((a,p)=>a+Math.sign(p.v)*(c[p.g]||0),0);   // > 0: sie überweist dir, < 0: du ihr
const INV_CURS=['CRC','JPY','HUF','THB','MXN','CZK','ISK','KRW','IDR','COP','CLP','ARS'];
const invOf=(cur,rate)=>rate?rate<0.05:INV_CURS.includes(cur);
function myEffect(e,me){              // was diese Ausgabe für mich bedeutet: + bekomme ich, − schulde ich
  if(!me) return null;
  const owe=(e.owe&&e.owe[me])||0;
  return (e.payer===me?e.base:0)-owe;
}

/* ===================== Tabs & Bildschirme ===================== */
let TAB='groups', CURG=null, GVIEW='list';
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>tab(b.dataset.tab));
function tab(t){
  if(TAB==='groups'&&t!=='groups'&&!$('group').hidden) markSeen(CURG);
  if(TAB==='act'&&t!=='act') markActSeen();
  TAB=t;
  document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-selected',b.dataset.tab===t));
  $('tab-groups').hidden=t!=='groups'; $('tab-act').hidden=t!=='act'; $('tab-set').hidden=t!=='set';
  if(t==='groups'){ if(!$('home').hidden) renderHome(); else if(!$('group').hidden) renderGroup(); }
  if(t==='act') renderAct();
  if(t==='set') renderSet();
  updateBadge();
  scrollTo(0,0);
}
const SCREENS=['home','group','edit','pay','gform','month','xpay'];
let swDirty=false;                     // ungespeicherte Eingaben im offenen Formular (wisch.js)
function show(id){ swDirty=false; SCREENS.forEach(s=>$(s).hidden=s!==id); scrollTo(0,0); }
function rerender(){                   // nach Abgleich: sichtbaren Stand neu zeichnen, Formulare nicht anfassen
  updateBadge();
  if(TAB==='act') renderAct();
  if(TAB==='set') renderSet();
  if(TAB==='groups'){
    if(!$('home').hidden) renderHome();
    else if(!$('group').hidden){ if(!DB.recs[CURG]||DB.recs[CURG].del){ show('home'); renderHome(); } else renderGroup(); }
    else if(!$('month').hidden&&DB.recs[CURG]&&!DB.recs[CURG].del) renderMonth();
    else if(!$('xpay').hidden) renderXPay(true);
  }
}

/* ---------- Übersicht ---------- */
function renderHome(){
  const G=groups(), tot={}, get={}, owe={};
  const L=$('groupList'); L.innerHTML='';
  L.hidden=$('groupHead').hidden=!G.length;
  G.forEach(g=>{
    const me=autoMe(g.id), bal=balances(g.id), mine=me?bal[me]||0:null;
    const n=membersOf(g.id).length, ne=expensesOf(g.id).length;
    if(mine!==null){ tot[g.cur]=(tot[g.cur]||0)+mine; if(mine>0) get[g.cur]=(get[g.cur]||0)+mine; if(mine<0) owe[g.cur]=(owe[g.cur]||0)-mine; }
    const b=document.createElement('button'); b.className='row';
    b.innerHTML='<span class="gico">'+rosette(g.id,true)+'</span><span class="t"><b></b><small></small></span><span class="amt"><small></small><b></b></span>';
    b.querySelector('.t b').textContent=g.name;
    const nn=groupIsNew(g)?-1:newIn(g.id).length;
    if(nn) b.querySelector('.t b').insertAdjacentHTML('beforeend',' <span class="newtag">'+(nn<0?'neu':nn+' neu')+'</span>');
    const B=budgetInfo(g);
    b.querySelector('.t small').textContent=B?(B.left>=0?'Noch '+money(B.left,g.cur)+' im Budget':'Budget um '+moneyAbs(B.left,g.cur)+' überschritten')
      :n+(n===1?' Person, ':' Personen, ')+(ne||'keine')+(ne===1?' Ausgabe':' Ausgaben');
    const [lbl,cls,val]=mine===null?['','zero','']:mine>0?['du bekommst','pos',moneyAbs(mine,g.cur)]:mine<0?['du schuldest','neg',moneyAbs(mine,g.cur)]:['','zero','quitt'];
    b.querySelector('.amt small').textContent=lbl; const ab=b.querySelector('.amt b'); ab.textContent=val; ab.className=cls;
    b.onclick=()=>openGroup(g.id);
    L.appendChild(b);
  });
  /* Startseite: die Frage ist „bei wem bin ich offen?“ — je Person ein Block mit Knopf, die Summe nur eine ruhige Zeile (bei einer Person überflüssig) */
  const H=$('homeHero'), curs=Object.keys(tot), X=crossDebts();
  const sumLine=()=>{ const main=curs.sort((a,b)=>Math.abs(tot[b])-Math.abs(tot[a]))[0], t=tot[main]||0;
    return '<p class="hsum">'+(t>0?'Insgesamt bekommst du ':t<0?'Insgesamt schuldest du ':'Über alle Gruppen seid ihr ')+'<b class="'+(t>0?'pos':t<0?'neg':'')+'">'+(t?esc(moneyAbs(t,main)):'quitt')+'</b>'+
      curs.filter(c=>c!==main&&tot[c]).map(c=>', außerdem <b>'+esc((tot[c]>0?'+':'−')+moneyAbs(tot[c],c))+'</b>').join('')+'.</p>'; };
  if(!G.length){
    H.innerHTML='<div class="note">'+rosette('kasse')+'<p class="n-amt n-q">Wer hat was bezahlt?</p>'+
      '<p class="n-text">Leg eine Gruppe an, etwa für den Haushalt oder eine Reise, und trag ein, wer was bezahlt hat. Die Kasse rechnet aus, wer wem etwas schuldet.</p></div>';
  }else if(!X.length){
    H.innerHTML='<div class="note">'+rosette('kasse')+'<p class="n-who">Über alle Gruppen seid ihr</p><p class="n-amt">quitt</p></div>';
  }else{
    H.innerHTML=X.map((x,i)=>{ const g=x.net>0?'pos':x.net<0?'neg':'';
      return '<button class="note slim" data-x="'+esc(x.key)+'">'+(i?'':rosette(x.key))+
        '<p class="n-who">'+(x.net>0?esc(x.name)+' schuldet dir':x.net<0?'Du schuldest '+esc(x.name):'Mit '+esc(x.name))+'</p>'+
        '<p class="n-amt '+g+'">'+(x.net?esc(moneyAbs(x.net,x.cur)):'quitt')+'</p>'+
        '<p class="n-more">'+esc(andJoin(x.parts.map(p=>DB.recs[p.g].name)))+'</p>'+
        '<span class="n-go">Mit '+esc(x.name)+' abrechnen</span></button>'; }).join('')+(X.length>1?sumLine():'');
    H.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>openXPay(b.dataset.x,'home'));
  }
  $('homeHint').textContent=!SYNC||!SYNC.gist?'Unter Einstellungen mit GitHub verbinden, dann erscheinen Ausgaben vom anderen iPhone automatisch.':'';
}

/* ---------- Gruppe ---------- */
function syncIfStale(){ if(SYNC&&SYNC.gist&&(!SYNC.last||Date.now()-SYNC.last>3e4)) syncNow(); }
let DRAW=false;                        // Rosette nur beim Öffnen einer Gruppe einmal zeichnen
const OPENM=new Set();                 // abgerechnete Monate, die gerade aufgeklappt sind
function openGroup(id){ syncIfStale(); if(CURG&&CURG!==id&&!$('group').hidden) markSeen(CURG); CURG=id; GVIEW='list'; DRAW=true; OPENM.clear(); $('q').value=''; $('clear').style.display='none'; show('group'); renderGroup(); }
document.querySelectorAll('[data-back]').forEach(b=>b.onclick=()=>$(b.dataset.back).click());
$('gBack').onclick=$('gBack2').onclick=()=>{ markSeen(CURG); show('home'); renderHome(); };
$('gEdit').onclick=()=>openGroupForm(CURG);
document.querySelectorAll('#gSeg button').forEach(b=>b.onclick=()=>{ GVIEW=b.dataset.v; renderGroup(); });
$('q').oninput=()=>{ $('clear').style.display=$('q').value?'block':'none'; renderList(); };
$('clear').onclick=()=>{ $('q').value=''; $('clear').style.display='none'; renderList(); $('q').focus(); };
$('addExp').onclick=()=>openExpense(CURG,null);
$('addPay').onclick=()=>openPayment(CURG,null);

function renderGroup(){
  const g=DB.recs[CURG]; if(!g) return;
  const M=membersOf(g.id), me=autoMe(g.id), bal=balances(g.id);
  $('gTitle').textContent=g.name;
  $('gMem').textContent=M.map(m=>m.id===me?m.name+' (du)':m.name).join(', ')||'Noch keine Mitglieder';
  $('gMembersTop').textContent='';
  const spent=expensesOf(g.id).reduce((a,e)=>a+e.base,0), myShare=me?expensesOf(g.id).reduce((a,e)=>a+((e.owe||{})[me]||0),0):null;
  const mine=me?bal[me]||0:null;
  const B=budgetInfo(g);
  $('gHero').innerHTML='<div class="note">'+rosette(g.id)+noteBody(g,bal,me,mine,spent)+'</div>'+
    (B?budgetHtml(g,B):mine!==null&&spent?'<dl class="facts"><div><dt>Ausgaben gesamt</dt><dd>'+esc(money(spent,g.cur))+'</dd></div><div><dt>Dein Anteil</dt><dd>'+esc(money(myShare,g.cur))+'</dd></div></dl>':'');
  if(DRAW){ DRAW=false; const r=$('gHero').querySelector('.rosette'); if(r) r.classList.add('draw'); }
  $('gHero').querySelectorAll('[data-settle]').forEach(b=>b.onclick=()=>{ const [f,t,a]=b.dataset.settle.split('|'); openPayment(g.id,null,{from:f,to:t,amt:+a}); });
  $('gHero').querySelectorAll('[data-cross]').forEach(b=>b.onclick=()=>openXPay(b.dataset.cross,'group'));
  // Wer bin ich?
  const W=$('whoami');
  if(!me&&M.length){
    W.hidden=false; W.innerHTML='<b>Wer bist du in dieser Gruppe?</b> Dann zeigt die App, was du bekommst oder schuldest.<div class="chips"></div>';
    M.forEach(m=>{ const c=document.createElement('button'); c.className='pill'; c.textContent=m.name;
      c.onclick=()=>{ ME[g.id]=m.id; saveJ('me',ME); if(!MYNAME){ MYNAME=m.name; store.set('name',MYNAME); } renderGroup(); };
      W.querySelector('.chips').appendChild(c); });
  }else W.hidden=true;
  document.querySelectorAll('#gSeg button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===GVIEW));
  $('gView-list').hidden=GVIEW!=='list'; $('gView-bal').hidden=GVIEW!=='bal'; $('gView-stat').hidden=GVIEW!=='stat';
  $('addExp').disabled=$('addPay').disabled=M.length<1;
  if(GVIEW==='list') renderList();
  if(GVIEW==='bal') renderBal();
  if(GVIEW==='stat') renderStat();
}
function budgetHtml(g,B){
  const over=B.left<0, pct=Math.min(100,B.spent/g.budget*100);
  const mark=B.phase==='during'?'<em style="left:'+(B.plan/g.budget*100).toFixed(1)+'%" title="Plan bis heute"></em>':'';
  let line, sub='';
  line=over?'<b class="neg">'+esc(moneyAbs(B.left,g.cur))+' über Budget</b>, '+esc(money(B.spent,g.cur))+' ausgegeben'
           :'<b>'+esc(money(B.left,g.cur))+' übrig</b>, '+esc(money(B.spent,g.cur))+' ausgegeben';
  if(B.phase==='before') sub='Beginnt '+(B.startsIn===1?'morgen':'in '+B.startsIn+' Tagen')+'. Geplant sind '+money(B.perDay,g.cur)+' pro Tag.';
  else if(B.phase==='during'){
    const d=B.spent-B.plan, tol=Math.max(100,g.budget*.02);
    sub='Tag '+B.day+' von '+B.days+(over?'.':': noch '+money(B.perDay,g.cur)+' pro Tag.')+
      (Math.abs(d)<=tol?' Genau im Plan.':d>0?' '+money(d,g.cur)+' über Plan.':' '+money(-d,g.cur)+' unter Plan.');
  }
  else if(B.phase==='after') sub='Die Reise ist vorbei.';
  return '<div class="budget"><div class="bhead"><span>Reisebudget</span><b>'+esc(money(g.budget,g.cur))+'</b></div>'+
    '<div class="btrack'+(over?' over':'')+'"><i style="width:'+pct.toFixed(1)+'%"></i>'+mark+'</div>'+
    '<p class="bline">'+line+'</p>'+(sub?'<p class="bsub">'+esc(sub)+'</p>':'')+'</div>';
}
/* Der Saldo spricht einen Satz: „Jonas schuldet dir 13,34 €" — bei mehreren Gegenübern als Zeilen darunter */
function noteBody(g,bal,me,mine,spent){
  const btn=s=>'<button class="pill" data-settle="'+s.from+'|'+s.to+'|'+s.amt+'">Ausgleichen</button>';
  if(mine===null) return '<p class="n-who">Ausgaben in dieser Gruppe</p><p class="n-amt">'+esc(money(spent,g.cur))+'</p>';
  if(!mine) return '<p class="n-who">'+(spent?'Du und die anderen seid':'Noch nichts erfasst. Ihr seid')+'</p><p class="n-amt">quitt</p>';
  const S=settle(bal).filter(s=>s.from===me||s.to===me), cls=mine>0?'pos':'neg';
  if(S.length===1){ const s=S[0], oid=s.from===me?s.to:s.from, o=esc(nameOf(oid));
    const X=crossDebts().find(x=>x.key===normName(DB.recs[oid].name)+'|'+g.cur&&x.parts.length>1);
    const more=X?'<p class="n-more">Mit deinen anderen Gruppen zusammen '+(X.net>0?'schuldet '+o+' dir '+esc(moneyAbs(X.net,g.cur)):X.net<0?'schuldest du '+o+' '+esc(moneyAbs(X.net,g.cur)):'seid ihr quitt')+'.</p>':'';
    return '<p class="n-who">'+(mine>0?o+' schuldet dir':'Du schuldest '+o)+'</p><p class="n-amt '+cls+'">'+esc(moneyAbs(mine,g.cur))+'</p>'+more+
      '<div class="n-act">'+btn(s)+(X?'<button class="pill" data-cross="'+esc(X.key)+'">Alles mit '+o+' begleichen</button>':'')+'</div>'; }
  const CX=crossDebts().filter(x=>x.cur===g.cur&&x.parts.length>1&&S.some(s=>normName(nameOf(s.from===me?s.to:s.from))===x.key.split('|')[0]));
  return '<p class="n-who">'+(mine>0?'Du bekommst':'Du schuldest')+'</p><p class="n-amt '+cls+'">'+esc(moneyAbs(mine,g.cur))+'</p>'+
    '<ul class="n-lines">'+S.map(s=>'<li><span class="t">'+(s.to===me?'von <b>'+esc(nameOf(s.from))+'</b>':'an <b>'+esc(nameOf(s.to))+'</b>')+'<br>'+esc(money(s.amt,g.cur))+'</span>'+btn(s)+'</li>').join('')+'</ul>'+
    CX.map(X=>'<p class="n-more">Mit deinen anderen Gruppen zusammen '+(X.net>0?'schuldet '+esc(X.name)+' dir '+esc(moneyAbs(X.net,g.cur)):X.net<0?'schuldest du '+esc(X.name)+' '+esc(moneyAbs(X.net,g.cur)):'seid du und '+esc(X.name)+' quitt')+'.</p>'+
      '<div class="n-act"><button class="pill" data-cross="'+esc(X.key)+'">Alles mit '+esc(X.name)+' begleichen</button></div>').join('');
}
const MON=['Jan','Feb','Mär','Apr','Mai','Jun','Jul','Aug','Sep','Okt','Nov','Dez'];
const MONL=['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];
function monthLabel(ym,full){ const [y,m]=ym.split('-'); return MONL[+m-1]+(full||+y!==new Date().getFullYear()?' '+y:''); }
function renderList(){
  const g=DB.recs[CURG]; if(!g) return;
  const me=meIn(g.id), q=$('q').value.trim().toLowerCase(), since=seenOf(g.id);
  let items=[...expensesOf(g.id).map(e=>({k:'e',r:e})),...paymentsOf(g.id).map(p=>({k:'p',r:p}))];
  if(q) items=items.filter(({k,r})=>{
    const hay=(k==='e'?[r.title,r.note,nameOf(r.payer),CAT[r.cat]?.lbl,centsStr(r.amt),r.cur]:['ausgleich',nameOf(r.from),nameOf(r.to),r.note,centsStr(r.amt)]).join(' ').toLowerCase();
    return q.split(/\s+/).every(w=>hay.includes(w)); });
  items.sort((a,b)=>b.r.date.localeCompare(a.r.date)||b.r.c-a.r.c);
  const L=$('expList'); L.innerHTML='';
  // Was andere seit deinem letzten Blick gelöscht haben, steht nicht mehr in der Liste — darum ein Hinweis
  const gone=q?[]:Object.values(DB.recs).filter(r=>r.g===g.id&&(r.t==='e'||r.t==='p')&&r.del&&isNew(r,since));
  if(gone.length){ const who=[...new Set(gone.map(r=>r.by))].join(' und ');
    L.insertAdjacentHTML('beforeend','<p class="gonenote">'+esc(who)+' hat '+(gone.length===1?(gone[0].t==='e'?'„'+esc(gone[0].title)+'“':'einen Ausgleich'):gone.length+' Einträge')+' gelöscht.</p>'); }
  if(!items.length){ L.insertAdjacentHTML('beforeend','<p class="empty">'+(q?'Keine Ausgabe passt zu „'+esc($('q').value.trim())+'“.':membersOf(g.id).length?'Noch keine Ausgaben. Tipp unten auf „Ausgabe erfassen“, sobald jemand etwas bezahlt hat.':'Diese Gruppe hat noch keine Mitglieder. Oben rechts auf den Stift tippen und Namen hinzufügen.')+'</p>'); return; }
  const byM=new Map(); items.forEach(x=>{ const k=x.r.date.slice(0,7); if(!byM.has(k)) byM.set(k,[]); byM.get(k).push(x); });
  const nowM=isoDay().slice(0,7), memo={};
  for(const [ym,list] of byM){
    const sum=list.filter(x=>x.k==='e').reduce((a,x)=>a+x.r.base,0);
    const st=q?{settled:false}:monthState(g.id,ym,memo), folded=st.settled&&!OPENM.has(ym);
    const h=document.createElement('h3'); h.className='h2 month';
    h.innerHTML='<span>'+monthLabel(ym)+'</span><span class="sum"></span>';
    const right=h.querySelector('.sum');
    if(!q&&!st.settled&&ym<nowM&&list.some(x=>x.k==='e')){
      right.innerHTML='<button class="pill sm">'+(st.own?'Neu abrechnen':'Abrechnen')+'</button>';
      right.firstChild.onclick=()=>openMonth(g.id,ym);
    }else if(st.settled&&!folded){
      right.innerHTML='<button class="pill sm quietpill">Bilanz</button>';
      right.firstChild.onclick=()=>openMonth(g.id,ym);
    }else right.textContent=money(sum,g.cur);
    L.appendChild(h);
    const box=document.createElement('div'); box.className='sheet'; L.appendChild(box);
    if(folded){
      const ne=list.filter(x=>x.k==='e').length, np=list.length-ne, fresh=list.filter(x=>isNew(x.r,since)).length;
      const b=document.createElement('button'); b.className='row closedrow';
      b.innerHTML=icon('month')+'<span class="t"><b></b><small></small></span><span class="amt"><small>ausgegeben</small><b></b></span>';
      b.querySelector('.t b').textContent=st.by.m===ym?'Abgerechnet':'Abgerechnet mit '+monthLabel(st.by.m);
      if(fresh) b.querySelector('.t b').insertAdjacentHTML('beforeend',' <span class="newtag">'+fresh+' neu</span>');
      b.querySelector('.t small').textContent=ne+(ne===1?' Ausgabe':' Ausgaben')+(np?', '+np+(np===1?' Ausgleich':' Ausgleiche'):'');
      b.querySelector('.amt b').textContent=money(sum,g.cur);
      b.onclick=()=>{ OPENM.add(ym); renderList(); };
      box.appendChild(b); continue;
    }
    for(const {k,r} of list) box.appendChild(listRow(g,me,k,r,since));
  }
}
function listRow(g,me,k,r,since){
  const b=document.createElement('button'); b.className='row erow'+(k==='p'?' payrow':'');
  const d=r.date.split('-');
  b.innerHTML='<span class="edate"><b>'+(+d[2])+'</b><small>'+MON[+d[1]-1]+'</small></span>'+icon(k==='e'?r.cat:'pay')+'<span class="t"><b></b><small></small></span><span class="amt"><small></small><b></b></span>';
  if(k==='e'){
    b.querySelector('.t b').textContent=r.title;
    b.querySelector('.t small').textContent=(r.payer===me?'Du hast ':nameOf(r.payer)+' hat ')+(r.cur!==g.cur?money(r.amt,r.cur):money(r.base,g.cur))+' bezahlt';
    const x=myEffect(r,me), [lbl,cls,val]=x===null?['gesamt','',money(r.base,g.cur)]:x>0?['du bekommst','pos',moneyAbs(x,g.cur)]:x<0?['du schuldest','neg',moneyAbs(x,g.cur)]:['','zero','nicht dabei'];
    b.querySelector('.amt small').textContent=lbl; const ab=b.querySelector('.amt b'); ab.textContent=val; ab.className=cls;
    if(!x&&x!==null) ab.style.fontWeight='450';
    b.onclick=()=>openExpense(g.id,r.id);
  }else{
    b.querySelector('.t b').textContent=(r.from===me?'Du':nameOf(r.from))+' an '+(r.to===me?'dich':nameOf(r.to));
    b.querySelector('.t small').textContent=(r.close?'Monatsabschluss':r.x?((o=>o.length?'Mit '+andJoin(o)+' verrechnet':'Ausgleich')(xGroups(r.x.id).filter(n=>n!==g.name))):'Ausgleich')+(r.note&&!r.close?', '+r.note:'');
    b.querySelector('.amt b').textContent=money(r.amt,g.cur);
    b.onclick=()=>openPayment(g.id,r.id);
  }
  if(isNew(r,since)){ b.classList.add('isnew');
    b.querySelector('.t b').insertAdjacentHTML('beforeend',' <span class="newtag">'+(r.u-r.c>2000?'geändert':'neu')+'</span>'); }
  return b;
}
function renderBal(){
  const g=DB.recs[CURG], me=meIn(g.id), bal=balances(g.id), V=$('gView-bal');
  const ids=Object.keys(bal).sort((a,b)=>bal[b]-bal[a]), mx=Math.max(1,...ids.map(k=>Math.abs(bal[k])));
  const paid={},share={};
  expensesOf(g.id).forEach(e=>{ paid[e.payer]=(paid[e.payer]||0)+e.base; for(const [k,v] of Object.entries(e.owe||{})) share[k]=(share[k]||0)+v; });
  let h='<h3 class="h2">Wer liegt vorn</h3><div class="sheet pad">';
  ids.forEach(k=>{ const v=bal[k], w=Math.round(Math.abs(v)/mx*50);
    h+='<div class="brow"><span class="ava'+(k===me?' me':'')+'">'+esc(initial(nameOf(k)))+'</span><span class="bn">'+esc(nameOf(k))+(k===me?' (du)':'')+
      '<small>bezahlt '+esc(money(paid[k]||0,g.cur))+', Anteil '+esc(money(share[k]||0,g.cur))+'</small>'+
      '<div class="bbar"><i style="'+(v>=0?'left:50%;width:'+w+'%;background:var(--ok)':'right:50%;width:'+w+'%;background:var(--alert)')+'"></i></div></span>'+
      '<span class="amt"><small>'+(v>0?'bekommt':v<0?'schuldet':'')+'</small><b class="'+(v>0?'pos':v<0?'neg':'zero')+'">'+(v?esc(moneyAbs(v,g.cur)):'quitt')+'</b></span></div>'; });
  h+='</div><h3 class="h2">So wird ausgeglichen</h3><div class="sheet pad">';
  const S=settle(bal);
  if(!S.length) h+='<p class="quitt">Alle sind quitt.</p>';
  S.forEach(s=>{ h+='<div class="srow"><span class="ava'+(s.from===me?' me':'')+'">'+esc(initial(nameOf(s.from)))+'</span><span class="t"><b>'+esc(s.from===me?'Du':nameOf(s.from))+'</b> an <b>'+esc(s.to===me?'dich':nameOf(s.to))+'</b><small>'+esc(money(s.amt,g.cur))+'</small></span>'+
    '<button class="pill" data-settle="'+s.from+'|'+s.to+'|'+s.amt+'">Ausgleichen</button></div>'; });
  h+='</div><p class="shint">Vereinfacht: So kommt ihr mit möglichst wenigen Überweisungen aus. „Ausgleichen“ trägt die Zahlung ein, sobald sie erfolgt ist.</p>';
  V.innerHTML=h;
  V.querySelectorAll('[data-settle]').forEach(b=>b.onclick=()=>{ const [f,t,a]=b.dataset.settle.split('|'); openPayment(g.id,null,{from:f,to:t,amt:+a}); });
}
function renderStat(){
  const g=DB.recs[CURG], me=meIn(g.id), E=expensesOf(g.id), V=$('gView-stat');
  if(!E.length){ V.innerHTML='<p class="empty">Die Statistik füllt sich mit der ersten Ausgabe.</p>'; return; }
  const by={}, byMe={}; let tot=0, totMe=0;
  E.forEach(e=>{ by[e.cat]=(by[e.cat]||0)+e.base; tot+=e.base; if(me){ const s=(e.owe||{})[me]||0; byMe[e.cat]=(byMe[e.cat]||0)+s; totMe+=s; } });
  const rows=Object.keys(by).sort((a,b)=>by[b]-by[a]), mx=by[rows[0]];
  let h='<h3 class="h2">Wofür das Geld ging</h3><div class="sheet pad">';
  rows.forEach(c=>{ const k=CAT[c]||CAT.other;
    h+='<div class="statrow">'+icon(c)+'<span class="lbl">'+k.lbl+'<small>'+Math.round(by[c]/tot*100)+' %</small></span><span class="val">'+esc(money(by[c],g.cur))+'</span>'+
      '<span class="bar"><i style="width:'+(by[c]/mx*100).toFixed(1)+'%"></i></span>'+
      (me?'<span class="mine">dein Anteil '+esc(money(byMe[c]||0,g.cur))+'</span>':'')+'</div>'; });
  h+='</div>';
  // Monate
  const mon={}; E.forEach(e=>{ const k=e.date.slice(0,7); mon[k]=(mon[k]||0)+e.base; });
  const keys=Object.keys(mon).sort().slice(-12);
  if(keys.length>1){
    const m2=Math.max(...keys.map(k=>mon[k]));
    h+='<h3 class="h2">Pro Monat</h3><div class="sheet pad"><div class="months">'+keys.map(k=>'<div title="'+esc(MONL[+k.slice(5)-1]+': '+money(mon[k],g.cur))+'"><i style="height:'+Math.max(2,mon[k]/m2*86)+'%"></i><span>'+MON[+k.slice(5)-1]+'</span></div>').join('')+'</div></div>';
  }
  // Tage / Durchschnitt (für Reisen)
  const days=[...new Set(E.map(e=>e.date))].sort(), span=Math.round((new Date(days[days.length-1])-new Date(days[0]))/864e5)+1;
  h+='<h3 class="h2">Pro Tag</h3><div class="sheet pad"><dl class="kv"><div><dt>Zeitraum</dt><dd>'+span+(span===1?' Tag':' Tage')+'</dd></div>'+
    '<div><dt>Gruppe</dt><dd>'+esc(money(Math.round(tot/span),g.cur))+'</dd></div>'+
    (me?'<div><dt>Dein Anteil</dt><dd>'+esc(money(Math.round(totMe/span),g.cur))+'</dd></div>':'')+'</dl></div>';
  V.innerHTML=h;
}

/* ---------- Monatsbilanz und Abschluss ---------- */
let MV=null;
function openMonth(gid,ym){ MV={gid,ym}; CURG=gid; renderMonth(); show('month'); }
$('mBack').onclick=()=>{ show('group'); renderGroup(); };
function monthData(){
  const g=DB.recs[MV.gid], ym=MV.ym, end=monthEnd(ym), today=isoDay();
  const E=expensesOf(g.id).filter(e=>e.date.startsWith(ym));
  const ids=[...new Set([...membersOf(g.id).map(m=>m.id),...E.map(e=>e.payer),...E.flatMap(e=>Object.keys(e.owe||{}))])];
  const paid={},share={}; ids.forEach(k=>{paid[k]=0;share[k]=0;});
  E.forEach(e=>{ paid[e.payer]+=e.base; for(const [k,v] of Object.entries(e.owe||{})) share[k]+=v; });
  const S=settle(balancesUntil(g.id,end));
  return {g,ym,end,E,ids,paid,share,S,spent:E.reduce((a,e)=>a+e.base,0),payDate:end<=today?end:today,
    st:monthState(g.id,ym),own:closeOf(g.id,ym)};
}
const dateDE=d=>new Date(d+'T12:00').toLocaleDateString('de-DE',{day:'numeric',month:'long'});
function renderMonth(){
  const D=monthData(), {g,ym,S,st,own}=D, me=meIn(g.id), mon=MONL[+ym.slice(5)-1];
  $('mBackL').textContent=g.name; $('mTitle').textContent=monthLabel(ym,true);
  $('mSub').textContent=st.settled?'Abgerechnet am '+new Date(st.by.c).toLocaleDateString('de-DE',{day:'numeric',month:'long'})+' von '+st.by.by+(st.by.m!==ym?', zusammen mit '+monthLabel(st.by.m)+'.':'.')
    :own?'Abgerechnet, aber danach geändert. Bitte neu abrechnen.':'Noch nicht abgerechnet.';
  let h='<div class="sheet pad"><dl class="kv"><div><dt>Ausgegeben</dt><dd>'+esc(money(D.spent,g.cur))+'</dd></div><div><dt>Ausgaben</dt><dd>'+D.E.length+'</dd></div></dl></div>';
  h+='<h3 class="h2">Wer hat was getragen</h3><div class="sheet pad">';
  D.ids.forEach(k=>{ const net=D.paid[k]-D.share[k];
    h+='<div class="brow"><span class="ava'+(k===me?' me':'')+'">'+esc(initial(nameOf(k)))+'</span><span class="bn">'+esc(nameOf(k))+(k===me?' (du)':'')+
      '<small>bezahlt '+esc(money(D.paid[k],g.cur))+', Anteil '+esc(money(D.share[k],g.cur))+'</small></span>'+
      '<span class="amt"><small>'+(net>0?'mehr bezahlt':net<0?'weniger bezahlt':'genau')+'</small><b class="'+(net>0?'pos':net<0?'neg':'zero')+'">'+(net?esc(moneyAbs(net,g.cur)):'±0')+'</b></span></div>'; });
  h+='</div><h3 class="h2">Offen zum '+esc(dateDE(D.end))+'</h3><div class="sheet pad">';
  if(!S.length) h+='<p class="quitt">Alle sind quitt.</p>';
  S.forEach(s=>{ h+='<div class="srow"><span class="ava'+(s.from===me?' me':'')+'">'+esc(initial(nameOf(s.from)))+'</span><span class="t"><b>'+esc(s.from===me?'Du':nameOf(s.from))+'</b> an <b>'+esc(s.to===me?'dich':nameOf(s.to))+'</b><small>'+esc(money(s.amt,g.cur))+'</small></span></div>'; });
  h+='</div>';
  const earlier=[...new Set(expensesOf(g.id).filter(e=>e.date<ym+'-01').map(e=>e.date.slice(0,7)))].some(m=>!monthState(g.id,m).settled);
  if(!st.settled) h+='<p class="shint">'+(S.length?'Beim Abrechnen werden diese Zahlungen als Ausgleich zum '+esc(dateDE(D.payDate))+' eingetragen. Überweist das Geld danach wie gewohnt.':'Abrechnen markiert den '+mon+' als erledigt und klappt ihn in der Liste zusammen.')+
    (earlier&&S.length?' Offenes aus früheren Monaten ist darin enthalten.':'')+'</p>';
  $('mBody').innerHTML=h;
  $('mGo').hidden=st.settled; $('mGo').textContent=(own?'Neu abrechnen':mon+' abrechnen');
  $('mUndo').hidden=!own;
}
$('mGo').onclick=async()=>{
  const D=monthData(), {g,ym,S}=D, mon=MONL[+ym.slice(5)-1];
  const what=S.length?S.map(s=>nameOf(s.from)+' an '+nameOf(s.to)+' '+money(s.amt,g.cur)).join(', ')+' wird als Ausgleich eingetragen.':'Es sind keine Zahlungen nötig.';
  if(!await ask(mon+' abrechnen?',what,'Abrechnen',true)) return;
  S.forEach(s=>put({id:uid(),t:'p',g:g.id,from:s.from,to:s.to,amt:s.amt,date:D.payDate,note:'Monatsabschluss '+mon,close:ym}));
  const c={...(DB.recs[closeId(g.id,ym)]||{}),id:closeId(g.id,ym),t:'c',g:g.id,m:ym}; delete c.del; put(c);
  OPENM.delete(ym); show('group'); renderGroup();
};
$('mUndo').onclick=async()=>{
  const {g,ym}=monthData(), mon=MONL[+ym.slice(5)-1];
  const P=paymentsOf(g.id).filter(p=>p.close===ym);
  if(!await ask('Abschluss aufheben?','Der '+mon+' gilt wieder als offen.'+(P.length?' Die '+(P.length===1?'beim Abrechnen eingetragene Zahlung wird':P.length+' beim Abrechnen eingetragenen Zahlungen werden')+' entfernt.':'')+' Die Ausgaben bleiben.','Aufheben')) return;
  P.forEach(p=>del(p.id)); del(closeId(g.id,ym)); renderMonth();
};
$('mShare').onclick=async()=>{
  const D=monthData(), {g,ym,S}=D;
  const lines=[g.name+', '+monthLabel(ym,true),'Ausgegeben: '+money(D.spent,g.cur)+' ('+D.E.length+(D.E.length===1?' Ausgabe)':' Ausgaben)')];
  D.ids.forEach(k=>lines.push(nameOf(k)+': bezahlt '+money(D.paid[k],g.cur)+', Anteil '+money(D.share[k],g.cur)));
  lines.push(S.length?'Ausgleich: '+S.map(s=>nameOf(s.from)+' zahlt '+nameOf(s.to)+' '+money(s.amt,g.cur)).join('; '):'Alle sind quitt.');
  const text=lines.join('\n');
  try{ if(navigator.share){ await navigator.share({text}); return; } await navigator.clipboard.writeText(text); $('mShare').textContent='In die Zwischenablage kopiert'; setTimeout(()=>$('mShare').textContent='Zusammenfassung teilen',2000); }
  catch(e){ if(e&&e.name!=='AbortError'){ $('mShare').textContent='Teilen nicht möglich'; } }
};

/* ---------- Ausgabe bearbeiten ---------- */
let ED=null;   // Arbeitsstand des Formulars
function openExpense(gid,eid){
  const g=DB.recs[gid], M=membersOf(gid), me=meIn(gid), e=eid?DB.recs[eid]:null;
  const lastCur=loadJ('lastcur',{})[gid];
  ED={gid,eid,cat:e?e.cat:null,catTouched:!!e,mode:e?e.mode:'eq',inv:false,
      parts:e?{...e.parts}:Object.fromEntries(M.map(m=>[m.id,1])), vals:{}};
  // entfernte Mitglieder, die an dieser Ausgabe beteiligt sind, weiter anzeigen
  ED.members=[...M]; if(e) Object.keys(e.parts).concat([e.payer]).forEach(k=>{ if(!ED.members.some(m=>m.id===k)&&DB.recs[k]) ED.members.push(DB.recs[k]); });
  $('eGroup').textContent=g.name;
  $('eTitle').value=e?e.title:''; $('eNote').value=e?e.note||'':'';
  $('eAmt').value=e?centsStr(e.amt):'';
  $('eCur').innerHTML=[...new Set([g.cur,...CURS])].map(c=>'<option>'+c+'</option>').join('');
  $('eCur').value=e?e.cur:(lastCur||g.cur);
  $('eDate').value=e?e.date:isoDay();
  $('ePayer').innerHTML=ED.members.map(m=>'<option value="'+m.id+'">'+esc(m.name)+(m.id===me?' (du)':'')+'</option>').join('');
  $('ePayer').value=e?e.payer:(me||(M[0]&&M[0].id));
  const rates=loadJ('rates',{});
  ED.rate=e?e.rate:defaultRate(g,$('eCur').value);
  if(e&&e.mode!=='eq') for(const [k,v] of Object.entries(e.parts)) ED.vals[k]=e.mode==='exact'?centsStr(v):numStr(v,2);
  $('eDel').hidden=!e;
  $('eMeta').textContent=e?'Erfasst von '+e.by+' am '+new Date(e.c).toLocaleDateString('de-DE')+(e.u-e.c>2000?', zuletzt geändert am '+new Date(e.u).toLocaleString('de-DE',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+' Uhr':'')+'.':'';
  $('eSave').textContent=e?'Änderungen speichern':'Ausgabe speichern';
  renderCats(); renderRate(); renderMode(); renderSplit();
  show('edit');
  if(!e) setTimeout(()=>$('eAmt').focus(),50);       // Betrag zuerst: das ist, was man an der Kasse gerade vor Augen hat
}
function renderCats(){
  const C=$('eCats'); C.innerHTML='';
  CATS.forEach(([k,lbl])=>{ const b=document.createElement('button'); b.innerHTML=icon(k)+'<span></span>'; b.lastChild.textContent=lbl; b.setAttribute('aria-pressed',ED.cat===k);
    b.onclick=()=>{ ED.cat=k; ED.catTouched=true; renderCats(); }; C.appendChild(b);
    if(ED.cat===k) requestAnimationFrame(()=>{ C.scrollLeft=b.offsetLeft-C.clientWidth/2+b.offsetWidth/2; }); });
}
$('eTitle').oninput=()=>{
  if(ED.catTouched) return;
  const t=$('eTitle').value, hit=CAT_GUESS.find(([re])=>re.test(t));
  const nc=hit?hit[1]:null; if(nc!==ED.cat){ ED.cat=nc; renderCats(); }
};
function renderRate(){
  const g=DB.recs[ED.gid], cur=$('eCur').value, foreign=cur!==g.cur;
  $('eRateRow').hidden=!foreign; $('eRateHint').hidden=!foreign;
  if(!foreign) return;
  ED.inv=invOf(cur,ED.rate);
  $('eRateL').textContent=ED.inv?'1 '+g.cur+' =':'1 '+cur+' =';
  $('eRate').value=ED.rate?numStr(ED.inv?1/ED.rate:ED.rate,ED.inv?2:5):'';
  $('eRate').placeholder='Kurs';
  $('eRateGet').textContent='Tageskurs';
  const after=document.createElement('span'); // Einheit hinter dem Feld
  [...$('eRateRow').querySelectorAll('.unit')].forEach(x=>x.remove());
  after.className='unit'; after.textContent=ED.inv?cur:g.cur; $('eRate').after(after);
  updateRateHint();
}
function updateRateHint(){
  const g=DB.recs[ED.gid], cur=$('eCur').value, amt=toCents($('eAmt').value);
  const h=$('eRateHint');
  if(!ED.rate){ h.textContent='Kurs eintragen oder den Tageskurs laden (braucht Netz). Er wird mit der Ausgabe gespeichert.'; return; }
  h.textContent=(amt>0?'Gerechnet wird mit '+money(Math.round(amt*ED.rate),g.cur)+'.':'Wird in '+g.cur+' umgerechnet.')+
    ((g.fx||{})[cur]===ED.rate?' Fester Kurs der Gruppe.':'');
}
function defaultRate(g,cur){ return cur===g.cur?1:((g.fx||{})[cur]||loadJ('rates',{})[cur+'>'+g.cur]||null); }
$('eCur').onchange=()=>{ const g=DB.recs[ED.gid]; ED.rate=defaultRate(g,$('eCur').value); renderRate(); renderSplit(); };
$('eRate').oninput=()=>{ const n=parseNum($('eRate').value); ED.rate=n>0?(ED.inv?1/n:n):null; updateRateHint(); renderSplit(); };
$('eRateGet').onclick=async()=>{
  const g=DB.recs[ED.gid], cur=$('eCur').value, b=$('eRateGet'); b.textContent='…';
  try{
    const r=await fetch('https://open.er-api.com/v6/latest/'+cur,{cache:'no-store'}); const j=await r.json();
    const v=j&&j.rates&&j.rates[g.cur]; if(!v) throw new Error();
    ED.rate=v; const R=loadJ('rates',{}); R[cur+'>'+g.cur]=v; saveJ('rates',R);
    renderRate(); renderSplit();
    $('eRateHint').textContent+=' Kurs vom '+new Date((j.time_last_update_unix||Date.now()/1000)*1000).toLocaleDateString('de-DE')+'.';
  }catch(e){ b.textContent='Tageskurs'; $('eRateHint').textContent='Tageskurs nicht erreichbar, vermutlich offline. Kurs bitte von Hand eintragen.'; }
};
$('eAmt').oninput=()=>{ updateRateHint(); renderSplit(true); };
document.querySelectorAll('#eMode button').forEach(b=>b.onclick=()=>{
  if(ED.mode===b.dataset.m) return;
  const prev=ED.mode; ED.mode=b.dataset.m;
  // beteiligte Personen in den neuen Modus mitnehmen
  const inc=ED.members.filter(m=>prev==='eq'?ED.parts[m.id]>0:parseNum(ED.vals[m.id])>0).map(m=>m.id);
  ED.vals={}; const n=inc.length||1, amt=toCents($('eAmt').value);
  inc.forEach(k=>{ ED.vals[k]=ED.mode==='pct'?numStr(100/n,2):ED.mode==='shares'?'1':ED.mode==='exact'&&amt>0?'':''; });
  if(ED.mode==='exact'&&amt>0){ const a=allocate(amt,Object.fromEntries(inc.map(k=>[k,1]))); inc.forEach(k=>ED.vals[k]=centsStr(a[k])); }
  if(ED.mode==='eq'){ ED.parts={}; (inc.length?inc:ED.members.map(m=>m.id)).forEach(k=>ED.parts[k]=1); }
  renderMode(); renderSplit();
});
function renderMode(){ document.querySelectorAll('#eMode button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m===ED.mode)); }
/* Formularwerte in parts übersetzen (für Vorschau und Speichern) */
function readParts(){
  const p={};
  if(ED.mode==='eq'){ ED.members.forEach(m=>{ if(ED.parts[m.id]>0) p[m.id]=1; }); return p; }
  ED.members.forEach(m=>{ const v=ED.vals[m.id];
    const n=ED.mode==='exact'?toCents(v):parseNum(v); if(n>0) p[m.id]=ED.mode==='exact'?n:+n.toFixed(4); });
  return p;
}
function previewOwe(){
  const g=DB.recs[ED.gid], amt=toCents($('eAmt').value), cur=$('eCur').value, rate=cur===g.cur?1:ED.rate;
  if(!(amt>0)||!rate) return null;
  return computeOwe({mode:ED.mode,parts:readParts(),base:Math.round(amt*rate)});
}
function renderSplit(onlyNums){
  const g=DB.recs[ED.gid], me=meIn(ED.gid), S=$('eSplit'), amt=toCents($('eAmt').value), cur=$('eCur').value;
  const owe=previewOwe()||{};
  if(!onlyNums){
    S.innerHTML='';
    ED.members.forEach(m=>{
      const r=document.createElement('div'); r.className='sprow'; r.dataset.id=m.id;
      if(ED.mode==='eq'){
        r.innerHTML='<label><input type="checkbox"><span class="ava'+(m.id===me?' me':'')+'"></span><span class="nm"></span></label><span class="share"></span>';
        const cb=r.querySelector('input'); cb.checked=ED.parts[m.id]>0;
        cb.onchange=()=>{ ED.parts[m.id]=cb.checked?1:0; renderSplit(true); };
      }else{
        r.innerHTML='<label><span class="ava'+(m.id===me?' me':'')+'"></span><span class="nm"></span></label><span class="share"></span><input type="text" inputmode="decimal" autocomplete="off">';
        const inp=r.querySelector('input'); inp.value=ED.vals[m.id]||'';
        inp.placeholder=ED.mode==='exact'?'0,00':ED.mode==='pct'?'0 %':'0';
        inp.oninput=()=>{ ED.vals[m.id]=inp.value; renderSplit(true); };
      }
      r.querySelector('.ava').textContent=initial(m.name); r.querySelector('.nm').textContent=m.name+(m.id===me?' (du)':'');
      S.appendChild(r);
    });
  }
  S.querySelectorAll('.sprow').forEach(r=>{ const k=r.dataset.id, v=owe[k]||0;
    r.querySelector('.share').textContent=ED.mode==='exact'?(cur!==g.cur&&v?'≙ '+money(v,g.cur):''):(v?money(v,g.cur):'–');
    r.classList.toggle('off',!v&&!(ED.mode==='eq'&&ED.parts[k]>0)); });
  // Prüfung
  const C=$('eCheck'), p=readParts(), n=Object.keys(p).length;
  let msg='',cls='';
  if(!n){ msg='Mindestens eine Person auswählen.'; cls='bad'; }
  else if(ED.mode==='eq') msg=n===1?'Eine Person trägt alles.':n+' Personen teilen gleich.';
  else if(ED.mode==='exact'){ const s=Object.values(p).reduce((a,b)=>a+b,0), d=(amt||0)-s;
    msg=d===0?'Geht genau auf.':d>0?'Noch '+money(d,cur)+' zu verteilen.':money(-d,cur)+' zu viel verteilt.'; cls=d===0?'ok':'bad'; }
  else if(ED.mode==='pct'){ const s=Object.values(p).reduce((a,b)=>a+b,0), d=+(100-s).toFixed(2);
    msg=Math.abs(d)<0.01?'Ergibt 100 %.':d>0?'Noch '+numStr(d,2)+' % zu verteilen.':numStr(-d,2)+' % zu viel.'; cls=Math.abs(d)<0.01?'ok':'bad'; }
  else{ const s=Object.values(p).reduce((a,b)=>a+b,0); msg=numStr(s,2)+' Anteile insgesamt.'; }
  C.textContent=msg; C.className='splitcheck '+cls;
}
$('eBack').onclick=()=>{ show('group'); renderGroup(); };
$('eSave').onclick=()=>{
  const g=DB.recs[ED.gid], amt=toCents($('eAmt').value), cur=$('eCur').value, rate=cur===g.cur?1:ED.rate;
  const bad=el=>{ el.classList.add('bad'); el.focus(); setTimeout(()=>el.classList.remove('bad'),1600); };
  if(!(amt>0)) return bad($('eAmt'));
  if(!(rate>0)) return bad($('eRate'));
  const parts=readParts(); if(!Object.keys(parts).length) return renderSplit(true);
  if(ED.mode==='exact'&&Object.values(parts).reduce((a,b)=>a+b,0)!==amt) return bad($('eSplit').querySelector('input')||$('eAmt'));
  if(ED.mode==='pct'&&Math.abs(Object.values(parts).reduce((a,b)=>a+b,0)-100)>0.01) return bad($('eSplit').querySelector('input')||$('eAmt'));
  const title=$('eTitle').value.trim()||(ED.cat?CAT[ED.cat].lbl:'Ausgabe');
  const base=Math.round(amt*rate);
  const e={...(ED.eid?DB.recs[ED.eid]:{}),id:ED.eid||uid(),t:'e',g:ED.gid,title,cat:ED.cat||'other',amt,cur,rate,base,
    date:$('eDate').value||isoDay(),payer:$('ePayer').value,mode:ED.mode,parts,note:$('eNote').value.trim()};
  e.owe=computeOwe(e); delete e.del;
  put(e);
  const lc=loadJ('lastcur',{}); lc[ED.gid]=cur; saveJ('lastcur',lc);
  if(cur!==g.cur){ const R=loadJ('rates',{}); R[cur+'>'+g.cur]=rate; saveJ('rates',R); }
  show('group'); GVIEW='list'; renderGroup();
};
$('eDel').onclick=async()=>{
  if(!await ask('Ausgabe löschen?','„'+DB.recs[ED.eid].title+'" wird auf allen Geräten gelöscht.','Löschen')) return;
  del(ED.eid); show('group'); renderGroup();
};

/* ---------- Ausgleich ---------- */
let PD=null;
function openPayment(gid,pid,pre){
  const g=DB.recs[gid], M=membersOf(gid), me=meIn(gid), p=pid?DB.recs[pid]:null;
  PD={gid,pid}; syncIfStale();
  const opts=M.map(m=>'<option value="'+m.id+'">'+esc(m.name)+(m.id===me?' (du)':'')+'</option>').join('');
  $('pFrom').innerHTML=opts; $('pTo').innerHTML=opts;
  $('pGroup').textContent=g.name; $('pCur').textContent=g.cur;
  const S=settle(balances(gid)), first=S.find(s=>s.from===me||s.to===me)||S[0];
  const src=p||pre||first||{from:me||(M[0]&&M[0].id),to:(M.find(m=>m.id!==me)||M[0]||{}).id,amt:0};
  $('pFrom').value=src.from; $('pTo').value=src.to; $('pAmt').value=src.amt?centsStr(src.amt):'';
  $('pDate').value=p?p.date:isoDay(); $('pNote').value=p?p.note||'':'';
  $('pDel').hidden=!p;
  $('pMeta').textContent=p?'Erfasst von '+p.by+' am '+new Date(p.c).toLocaleDateString('de-DE')+'.'+
    (p.x?' Gehört zur Abrechnung zwischen '+p.x.from+' und '+p.x.to+' über '+andJoin(xGroups(p.x.id))+(p.x.amt?', überwiesen '+money(p.x.amt,g.cur):', ohne Überweisung')+'.':''):'';
  show('pay');
}
$('pBack').onclick=()=>{ show('group'); renderGroup(); };
$('pSave').onclick=()=>{
  const amt=toCents($('pAmt').value);
  if(!(amt>0)){ $('pAmt').classList.add('bad'); $('pAmt').focus(); return setTimeout(()=>$('pAmt').classList.remove('bad'),1600); }
  if($('pFrom').value===$('pTo').value){ $('pTo').classList.add('bad'); return setTimeout(()=>$('pTo').classList.remove('bad'),1600); }
  put({...(PD.pid?DB.recs[PD.pid]:{}),id:PD.pid||uid(),t:'p',g:PD.gid,from:$('pFrom').value,to:$('pTo').value,amt,date:$('pDate').value||isoDay(),note:$('pNote').value.trim(),del:undefined});
  show('group'); renderGroup();
};
$('pDel').onclick=async()=>{
  const p=DB.recs[PD.pid], parts=p.x?Object.values(DB.recs).filter(r=>r.t==='p'&&!r.del&&r.x&&r.x.id===p.x.id):[p];
  if(!await ask('Ausgleich löschen?',parts.length>1?'Er gehört zur Abrechnung über '+andJoin(xGroups(p.x.id))+'. Alle Teile werden auf allen Geräten entfernt.':'Die Zahlung wird auf allen Geräten entfernt.','Löschen')) return;
  parts.forEach(r=>del(r.id)); show('group'); renderGroup(); };

/* ---------- Ausgleich über Gruppen hinweg ---------- */
/* Gespeichert wird je Gruppe ein normaler Ausgleich; alle Teile tragen x = {id, from, to, amt, n} (Namen, Gesamtbetrag),
   damit Liste, Aktivität und Löschen sie als einen Vorgang erkennen. */
let XP=null;
function openXPay(key,back){ XP={key,back,touched:false,mode:'big',c:{}}; $('xDate').value=isoDay(); $('xNote').value=''; renderXPay(); show('xpay'); }
function renderXPay(keepInput){
  const X=crossDebts().find(x=>x.key===XP.key);
  if(!X){ XP.X=null; $('xTitle').textContent='Alles ausgeglichen'; $('xSub').textContent='Zwischen euch ist in keiner Gruppe mehr etwas offen.';
    $('xParts').innerHTML=''; $('xPayBox').hidden=true; $('xSave').hidden=true; $('xHint').textContent=''; return; }
  XP.X=X; $('xSave').hidden=false;
  const nm=esc(X.name);
  if(!keepInput||!XP.touched) XP.c=crossSplit(X,Math.abs(X.net),'big');
  else X.parts.forEach(p=>{ XP.c[p.g]=Math.min(XP.c[p.g]??Math.abs(p.v),Math.abs(p.v)); });
  $('xBackL').textContent=XP.back==='group'&&DB.recs[CURG]?DB.recs[CURG].name:'Gruppen';
  $('xTitle').textContent='Mit '+X.name+' abrechnen';
  $('xSub').textContent='Aus '+andJoin(X.parts.map(p=>DB.recs[p.g].name));
  $('xParts').innerHTML=X.parts.map(p=>{ const g=DB.recs[p.g];
    return '<div class="row xrow"><span class="gico">'+rosette(g.id,true)+'</span><span class="t"><b>'+esc(g.name)+'</b><small>'+(p.v>0?nm+' schuldet dir ':'Du schuldest '+nm+' ')+esc(moneyAbs(p.v,X.cur))+'</small><i class="xbar" data-g="'+p.g+'"><i></i></i></span>'+
      '<span class="amt"><input class="xin" data-g="'+p.g+'" type="text" inputmode="decimal" autocomplete="off" aria-label="Begleichen in '+esc(g.name)+'" value="'+centsStr(XP.c[p.g])+'"></span></div>'; }).join('')+
    '<div class="row xrow xsum"><span class="t"><b>Zusammen</b><small>'+(X.net>0?nm+' schuldet dir':X.net<0?'Du schuldest '+nm:'Ihr seid quitt')+'</small></span>'+
    '<span class="amt"><b class="'+(X.net>0?'pos':X.net<0?'neg':'zero')+'">'+esc(money(Math.abs(X.net),X.cur))+'</b></span></div>';
  $('xParts').querySelectorAll('.xin').forEach(i=>{ i.oninput=()=>{ XP.touched=true; const p=X.parts.find(q=>q.g===i.dataset.g), v=toCents(i.value);
    XP.c[p.g]=isNaN(v)||v<0?0:Math.min(v,Math.abs(p.v)); xTotal(); xBars(); xHint(); };
    i.onblur=()=>{ i.value=centsStr(XP.c[i.dataset.g]||0); }; });
  $('xPayBox').hidden=!X.net;
  $('xCur').textContent=X.cur;
  $('xMode').hidden=X.parts.length<2||!X.net;
  $('xMode').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m===XP.mode));
  xTotal(); xBars(); $('xSave').textContent='Begleichen';
  xHint();
}
function xBars(){            // Streifen je Gruppe: gefüllt = jetzt beglichen, gestrichelt = bleibt offen
  XP.X.parts.forEach(p=>{ const b=$('xParts').querySelector('.xbar[data-g="'+p.g+'"] i'); if(b) b.style.width=Math.round(100*(XP.c[p.g]||0)/Math.abs(p.v))+'%'; });
}
function xTotal(){            // Überweisungsbetrag aus den Gruppenbeträgen
  const X=XP.X, T=xNet(X,XP.c);
  $('xAmt').value=centsStr(Math.abs(T));
  $('xDir').textContent=!T?'Keine Überweisung nötig':T<0?'Du überweist '+X.name:X.name+' überweist dir';
}
function xHint(){
  const X=XP.X; if(!X) return;
  const left=X.parts.filter(p=>Math.abs(p.v)-(XP.c[p.g]||0)>0);
  $('xHint').textContent=!X.net?'Was ihr euch gegenseitig schuldet, hebt sich genau auf. Niemand muss etwas überweisen, die Gruppen werden nur miteinander verrechnet.'
    :(left.length?'Offen bleibt '+left.map(p=>DB.recs[p.g].name+' '+money(Math.abs(p.v)-(XP.c[p.g]||0),X.cur)).join(', ')+'. ':'')+
     (X.parts.length>1?'Überwiesen wird nur der Betrag oben, der Rest wird zwischen den Gruppen verrechnet.':'Wird als Ausgleich in der Gruppe eingetragen.');
}
$('xAmt').oninput=()=>{                // Gesamtbetrag getippt: nach gewählter Art auf die Gruppen verteilen
  const X=XP.X; if(!X||!X.net) return; XP.touched=true;
  const P=toCents($('xAmt').value); if(!(P>=0)) return;
  XP.c=crossSplit(X,Math.min(P,Math.abs(X.net)),XP.mode);
  $('xParts').querySelectorAll('.xin').forEach(i=>i.value=centsStr(XP.c[i.dataset.g]||0));
  xBars(); xHint();
  $('xDir').textContent=X.net<0?'Du überweist '+X.name:X.name+' überweist dir';
};
$('xMode').querySelectorAll('button').forEach(b=>b.onclick=()=>{ XP.mode=b.dataset.m; XP.touched=true;
  $('xMode').querySelectorAll('button').forEach(q=>q.setAttribute('aria-pressed',q===b));
  if(XP.X&&XP.X.net){ XP.c=crossSplit(XP.X,Math.abs(xNet(XP.X,XP.c)),XP.mode); renderXPay(true); } });
$('xBack').onclick=()=>{ if(XP.back==='group'&&DB.recs[CURG]&&!DB.recs[CURG].del){ show('group'); renderGroup(); } else { show('home'); renderHome(); } };
$('xSave').onclick=()=>{
  const X=XP.X; if(!X) return;
  const plan=X.parts.filter(p=>XP.c[p.g]>0).map(p=>({...p,c:XP.c[p.g]})), T=xNet(X,XP.c);
  if(!plan.length||(X.net&&T*X.net<=0)){ $('xAmt').classList.add('bad'); $('xHint').textContent=plan.length?'Das würde in die falsche Richtung überweisen. Gegenläufiges nur zusammen mit mehr in Zahlrichtung.':'Bitte einen Betrag eintragen.'; return setTimeout(()=>$('xAmt').classList.remove('bad'),1600); }
  const xid=uid(), meName=MYNAME||nameOf(X.parts[0].me), dir=T?T:X.net||1;
  const x={id:xid,from:dir<0?meName:X.name,to:dir<0?X.name:meName,amt:Math.abs(T),full:plan.length===X.parts.length&&plan.every(p=>p.c===Math.abs(p.v)),n:plan.length};
  const date=$('xDate').value||isoDay(), note=$('xNote').value.trim();
  plan.forEach(p=>put({id:uid(),t:'p',g:p.g,from:p.v<0?p.me:p.other,to:p.v<0?p.other:p.me,amt:p.c,date,note,x}));
  if(XP.back==='group'&&DB.recs[CURG]){ show('group'); renderGroup(); } else { show('home'); renderHome(); }
};

/* ---------- Gruppe anlegen / bearbeiten ---------- */
let GF=null;
function openGroupForm(gid){
  const g=gid?DB.recs[gid]:null, me=gid?meIn(gid):null;
  GF={gid,rows:g?membersOf(gid).map(m=>({id:m.id,name:m.name,me:m.id===me})):[{id:null,name:MYNAME,me:true}]};
  $('gfHead').textContent=g?'Gruppe bearbeiten':'Neue Gruppe';
  $('gfName').value=g?g.name:'';
  $('gfCur').innerHTML=CURS.map(c=>'<option>'+c+'</option>').join('');
  $('gfCur').value=g?g.cur:'EUR';
  const used=g&&(expensesOf(gid).length||paymentsOf(gid).length);
  $('gfCur').disabled=!!used;
  $('gfCurHint').textContent=used?'Die Währung bleibt fest, weil schon Beträge erfasst sind.':'In dieser Währung werden die Salden geführt. Einzelne Ausgaben lassen sich trotzdem in Dollar oder Colones erfassen, mit Kurs.';
  $('gfDel').hidden=$('gfCsv').hidden=!g;
  $('gfSave').textContent=g?'Speichern':'Gruppe anlegen';
  $('gfNew').value='';
  $('gfBudget').value=g&&g.budget>0?centsStr(g.budget):''; $('gfFrom').value=g&&g.from||''; $('gfTo').value=g&&g.to||'';
  GF.fx=Object.entries((g&&g.fx)||{}).map(([cur,rate])=>({cur,rate}));
  renderGfMembers(); renderGfFx(); show('gform');
  if(!g) setTimeout(()=>$('gfName').focus(),50);
}
function involved(gid,mid){
  return expensesOf(gid).some(e=>e.payer===mid||(e.parts&&e.parts[mid]>0))||paymentsOf(gid).some(p=>p.from===mid||p.to===mid);
}
function renderGfMembers(){
  const L=$('gfMembers'); L.innerHTML='';
  GF.rows.forEach((r,i)=>{ if(r.del) return;
    const d=document.createElement('div'); d.className='mrow';
    d.innerHTML='<span class="ava'+(r.me?' me':'')+'"></span><input type="text" autocomplete="off"><button aria-label="Entfernen">✕</button>';
    const inp=d.querySelector('input'); inp.value=r.name; inp.placeholder=r.me?'Dein Name':'Name';
    d.querySelector('.ava').textContent=initial(r.name);
    inp.oninput=()=>{ r.name=inp.value; d.querySelector('.ava').textContent=initial(r.name); };
    if(r.me){ const s=document.createElement('small'); s.textContent='du'; d.insertBefore(s,d.lastChild); }
    const b=d.querySelector('button');
    if(r.id&&GF.gid&&involved(GF.gid,r.id)){ b.disabled=true; b.style.opacity=.3; b.title='Hat Ausgaben – kann nicht entfernt werden'; }
    b.onclick=()=>{ if(r.id) r.del=true; else GF.rows.splice(i,1); renderGfMembers(); };
    L.appendChild(d);
  });
}
function renderGfFx(){
  const L=$('gfFx'), gc=$('gfCur').value; L.innerHTML=''; L.hidden=!GF.fx.length;
  GF.fx.forEach((x,i)=>{
    const d=document.createElement('div'); d.className='fxrow';
    d.innerHTML='<select aria-label="Währung"></select><input type="text" inputmode="decimal" autocomplete="off" aria-label="Kurs"><button aria-label="Kurs entfernen">✕</button><small></small>';
    const sel=d.querySelector('select'), inp=d.querySelector('input'), cap=d.querySelector('small');
    sel.innerHTML=CURS.filter(c=>c!==gc).map(c=>'<option>'+c+'</option>').join(''); sel.value=x.cur;
    const label=()=>{ const inv=invOf(x.cur,x.rate); const v=x.rate?numStr(inv?1/x.rate:x.rate,inv?2:4):'…';
      cap.textContent=inv?'1 '+gc+' = '+v+' '+x.cur:'1 '+x.cur+' = '+v+' '+gc; return inv; };
    if(x.rate){ const inv=invOf(x.cur,x.rate); inp.value=numStr(inv?1/x.rate:x.rate,inv?2:4); }
    inp.placeholder=invOf(x.cur,null)?x.cur+' je '+gc:gc+' je '+x.cur; label();
    inp.oninput=()=>{ const n=parseNum(inp.value), inv=x.rate?invOf(x.cur,x.rate):invOf(x.cur,null); x.rate=n>0?(inv?1/n:n):null; label(); };
    sel.onchange=()=>{ x.cur=sel.value; x.rate=null; renderGfFx(); };
    d.querySelector('button').onclick=()=>{ GF.fx.splice(i,1); renderGfFx(); };
    L.appendChild(d);
  });
}
$('gfFxAdd').onclick=()=>{ const gc=$('gfCur').value, used=GF.fx.map(x=>x.cur);
  const cur=['USD','CRC','EUR','CHF','GBP',...CURS].find(c=>c!==gc&&!used.includes(c));
  GF.fx.push({cur,rate:loadJ('rates',{})[cur+'>'+gc]||null}); renderGfFx(); };
$('gfCur').onchange=()=>{ GF.fx=GF.fx.filter(x=>x.cur!==$('gfCur').value); renderGfFx(); };
$('gfAdd').onclick=()=>{ const n=$('gfNew').value.trim(); if(!n) return $('gfNew').focus();
  GF.rows.push({id:null,name:n,me:false}); $('gfNew').value=''; renderGfMembers(); $('gfNew').focus(); };
$('gfNew').onkeydown=e=>{ if(e.key==='Enter'){ e.preventDefault(); $('gfAdd').click(); } };
$('gfBack').onclick=()=>{ if(GF.gid){ show('group'); renderGroup(); } else { show('home'); renderHome(); } };
$('gfSave').onclick=()=>{
  const name=$('gfName').value.trim(); if(!name){ $('gfName').classList.add('bad'); $('gfName').focus(); return setTimeout(()=>$('gfName').classList.remove('bad'),1600); }
  const live=GF.rows.filter(r=>!r.del&&r.name.trim());
  if(!live.length){ $('gfNew').focus(); return; }
  const budget=toCents($('gfBudget').value), from=$('gfFrom').value, to=$('gfTo').value;
  if($('gfBudget').value.trim()&&!(budget>0)){ $('gfBudget').classList.add('bad'); $('gfBudget').focus(); return setTimeout(()=>$('gfBudget').classList.remove('bad'),1600); }
  if(from&&to&&to<from){ $('gfTo').classList.add('bad'); return setTimeout(()=>$('gfTo').classList.remove('bad'),1600); }
  const fx={}; GF.fx.forEach(x=>{ if(x.rate>0&&x.cur!==$('gfCur').value) fx[x.cur]=+x.rate.toPrecision(8); });
  const g=put({...(GF.gid?DB.recs[GF.gid]:{}),id:GF.gid||uid(),t:'g',name,cur:$('gfCur').value,
    budget:budget>0?budget:0,from:from||'',to:to||'',fx});
  let ord=0;
  GF.rows.forEach(r=>{
    if(r.del&&r.id){ del(r.id); return; }
    if(!r.name.trim()) return;
    const old=r.id&&DB.recs[r.id];
    if(old&&old.name===r.name.trim()&&old.ord===ord){ ord++; return; }
    const m=put({...(old||{}),id:r.id||uid(),t:'m',g:g.id,name:r.name.trim(),ord:ord++});
    if(r.me){ ME[g.id]=m.id; saveJ('me',ME); if(!MYNAME){ MYNAME=m.name; store.set('name',MYNAME); } }
  });
  CURG=g.id; show('group'); renderGroup();
};
$('gfDel').onclick=async()=>{
  const g=DB.recs[GF.gid];
  if(!await ask('Gruppe „'+g.name+'" löschen?','Alle Ausgaben und Ausgleiche dieser Gruppe verschwinden auf allen Geräten. Über die Wiederherstellungspunkte lässt sich das zurückholen.','Gruppe löschen')) return;
  snapshot('vor Löschen „'+g.name+'"');
  del(GF.gid); show('home'); renderHome();
};
$('gfCsv').onclick=()=>{
  const g=DB.recs[GF.gid], M=allMembersOf(g.id).filter(m=>!m.del||involved(g.id,m.id));
  const n=c=>(c/100).toFixed(2).replace('.',','), q=s=>'"'+String(s??'').replace(/"/g,'""')+'"';
  const rows=[['Datum','Art','Beschreibung','Kategorie','Betrag','Währung','Kurs','Betrag '+g.cur,'Bezahlt von',...M.map(m=>'Anteil '+m.name),'Notiz']];
  [...expensesOf(g.id)].sort((a,b)=>a.date.localeCompare(b.date)).forEach(e=>rows.push([e.date,'Ausgabe',e.title,(CAT[e.cat]||CAT.other).lbl,n(e.amt),e.cur,String(e.rate).replace('.',','),n(e.base),nameOf(e.payer),...M.map(m=>n((e.owe||{})[m.id]||0)),e.note||'']));
  [...paymentsOf(g.id)].sort((a,b)=>a.date.localeCompare(b.date)).forEach(p=>rows.push([p.date,'Ausgleich',nameOf(p.from)+' an '+nameOf(p.to),'',n(p.amt),g.cur,'1',n(p.amt),nameOf(p.from),...M.map(()=>''),p.note||'']));
  const bal=balances(g.id); rows.push([]); rows.push(['','Saldo','','','','','','','',...M.map(m=>n(bal[m.id]||0)),'']);
  const text='﻿'+rows.map(r=>r.map(q).join(';')).join('\r\n');
  shareFile(text,'kasse-'+slug(g.name)+'-'+isoDay()+'.csv','text/csv',g.name);
};

/* ---------- Aktivität ---------- */
function renderAct(){
  const L=$('actList'); L.innerHTML='';
  const list=Object.values(DB.recs).filter(actVisible).sort((a,b)=>b.u-a.u).slice(0,150);
  if(!list.length){ L.innerHTML='<p class="empty">Hier erscheint, was du und die anderen erfassen, ändern oder löschen.</p>'; return; }
  const box=document.createElement('div'); box.className='sheet'; L.appendChild(box);
  const seenX=new Set();
  list.forEach(r=>{
    if(r.x){ if(seenX.has(r.x.id+(r.del?'d':''))) return; seenX.add(r.x.id+(r.del?'d':'')); }
    const g=DB.recs[r.g||r.id], me=meIn(g.id), verb=r.del?'gelöscht':(r.u-r.c<2000?'erfasst':'geändert');
    const mine=r.dev===DEV.id, who=mine?'Du hast ':esc(r.by)+' hat ';
    const d=document.createElement('div'); d.className='row arow'+(r.del?' del':'')+(isNew(r,SEENACT)?' isnew':'');
    let ico,txt,sub='';
    if(r.t==='e'){ ico=r.cat; txt=who+'<b>'+esc(r.title)+'</b> in '+esc(g.name)+' '+verb+'.';
      const x=myEffect(r,me); sub=money(r.base,g.cur)+(x>0?', du bekommst '+moneyAbs(x,g.cur):x<0?', du schuldest '+moneyAbs(x,g.cur):''); }
    else if(r.t==='p'&&r.x){ ico='pay'; const mineName=normName(MYNAME);
      const actor=mine?mineName:normName(r.by), other=[r.x.from,r.x.to].find(n=>normName(n)!==actor)||r.x.to;
      const withWhom=normName(other)===mineName?'dir':'<b>'+esc(other)+'</b>', gs=esc(andJoin(xGroups(r.x.id)));
      const isMe=n=>normName(n)===mineName, payer=isMe(r.x.from)?'Du hast':'<b>'+esc(r.x.from)+'</b> hat', payee=isMe(r.x.to)?'dir':'<b>'+esc(r.x.to)+'</b>';
      if(r.del) txt=who+'die Abrechnung mit '+withWhom+' gelöscht.';
      else if(r.x.full===false) txt=payer+' '+payee+' '+esc(money(r.x.amt,g.cur))+' überwiesen, verrechnet über '+gs+'.';
      else txt=who+'mit '+withWhom+' alles beglichen.';
      const gsRaw=andJoin(xGroups(r.x.id));
      sub=r.x.full===false?'':r.x.amt?gsRaw+', überwiesen '+money(r.x.amt,g.cur):gsRaw+', ohne Überweisung'; }
    else if(r.t==='p'){ ico='pay'; txt=who+'den Ausgleich <b>'+esc(nameOf(r.from))+' an '+esc(nameOf(r.to))+'</b> in '+esc(g.name)+' '+verb+'.'; sub=money(r.amt,g.cur); }
    else if(r.t==='c'){ ico='month'; txt=who+(r.del?'den Abschluss für <b>'+esc(monthLabel(r.m,true))+'</b> in '+esc(g.name)+' aufgehoben.':'den <b>'+esc(monthLabel(r.m,true))+'</b> in '+esc(g.name)+' abgerechnet.'); }
    else { ico='group'; txt=who+'die Gruppe <b>'+esc(r.name)+'</b> '+(r.del?'gelöscht':r.u-r.c<2000?'angelegt':'geändert')+'.'; }
    d.innerHTML=icon(ico)+'<span class="at">'+txt+'<small>'+esc(cap(rel(r.u)))+(sub?', '+esc(sub):'')+'</small></span>';
    if(!r.del&&!g.del) d.dataset.go='1';
    if(!r.del&&!g.del) d.onclick=()=>{ tab('groups'); if(r.t==='g') openGroup(g.id); else if(r.t==='c'){ openGroup(g.id); openMonth(g.id,r.m); } else { CURG=g.id; if(r.t==='e') openExpense(g.id,r.id); else openPayment(g.id,r.id); } };
    box.appendChild(d);
  });
}
function rel(t){ const m=Math.round((Date.now()-t)/6e4);
  return m<1?'gerade eben':m<60?'vor '+m+' Min.':m<1440?'vor '+Math.round(m/60)+' Std.':m<2880?'gestern':new Date(t).toLocaleDateString('de-DE',{day:'numeric',month:'short',year:m>5e5?'numeric':undefined}); }

/* ---------- Bestätigen ---------- */
function ask(title,text,ok,neutral){
  return new Promise(res=>{
    const S=$('sheet'), B=$('sbox');
    B.innerHTML='<h3></h3><p></p><div class="stack"><button class="act warn"></button><button class="act">Abbrechen</button></div>';
    B.querySelector('h3').textContent=title; B.querySelector('p').textContent=text;
    const [y,n]=B.querySelectorAll('button'); y.textContent=ok; if(neutral) y.className='act pri';
    const done=v=>{ S.hidden=true; res(v); };
    y.onclick=()=>done(true); n.onclick=()=>done(false); S.onclick=e=>{ if(e.target===S) done(false); };
    S.hidden=false;
  });
}

/* ===================== Einstellungen ===================== */
function renderSet(){
  $('myName').value=MYNAME; $('devName').value=DEV.name;
  askPersist(); syncStatus(); renderSnaps(); bkStatus(); renderDiag();
}
$('myName').onchange=()=>{ MYNAME=$('myName').value.trim(); store.set('name',MYNAME); };
$('devName').onchange=()=>{ DEV.name=$('devName').value.trim()||DEV.name; saveJ('dev',DEV); scheduleSync(); };

/* 1. Dauerhaften Speicher anfordern, damit iOS die Daten nicht bei Platzmangel räumt */
async function askPersist(){
  const el=$('stPersist');
  try{
    if(!(navigator.storage&&navigator.storage.persist)){ el.textContent='nicht abfragbar'; return; }
    const p=(await navigator.storage.persisted())||(await navigator.storage.persist());
    el.textContent=p?'dauerhaft geschützt':'kann bei Platzmangel geräumt werden'; el.className=p?'ok':'warn';
  }catch(e){ el.textContent='nicht abfragbar'; }
}

/* 2. Wiederherstellungspunkte: automatisch, lokal, die letzten 10 */
const SNAP_MAX=10;
const liveCount=()=>Object.values(DB.recs).filter(r=>(r.t==='e'||r.t==='p')&&!r.del).length;
function snapshot(reason){
  const list=loadJ('snaps',[]);
  list.unshift({t:Date.now(),r:reason,n:liveCount(),s:JSON.stringify(DB)});
  for(let keep=SNAP_MAX;keep>=1;keep--){ try{ localStorage.setItem(P+'snaps',JSON.stringify(list.slice(0,keep))); return; }catch(e){} }
}
function renderSnaps(){
  const list=loadJ('snaps',[]), sel=$('snapSel');
  $('snapN').textContent=list.length?list.length+' gespeichert':'noch keine';
  sel.innerHTML=list.map((x,i)=>'<option value="'+i+'">'+new Date(x.t).toLocaleString('de-DE',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+' Uhr, '+esc(x.r)+', '+x.n+' Einträge</option>').join('');
  sel.hidden=$('snapGo').hidden=!list.length;
}
$('snapGo').onclick=async()=>{
  const list=loadJ('snaps',[]), x=list[+$('snapSel').value]; if(!x) return;
  if(!await ask('Zurücksetzen?','Stand vom '+new Date(x.t).toLocaleString('de-DE')+' wiederherstellen. Der jetzige Stand wird vorher gesichert. Mit Cloud-Sync gilt das auch für die anderen Geräte.','Zurücksetzen')) return;
  snapshot('vor Zurücksetzen');
  restoreDB(JSON.parse(x.s)); renderSnaps();
};
/* Ein alter Stand wird als neue Änderung eingespielt: Datensätze, die es damals gab, bekommen eine frische Zeit,
   alles danach Hinzugekommene wird gelöscht — so überschreibt er beim Abgleich auch die anderen Geräte. */
function restoreDB(old){
  const now=Date.now();
  for(const [id,r] of Object.entries(old.recs||{})) DB.recs[id]={...r,u:now,dev:DEV.id,by:MYNAME||DEV.name};
  for(const [id,r] of Object.entries(DB.recs)) if(!(id in (old.recs||{}))&&!r.del) DB.recs[id]={...r,del:true,u:now,dev:DEV.id,by:MYNAME||DEV.name};
  saveDB(); scheduleSync(true); rerender();
}
function dailySnap(){
  const list=loadJ('snaps',[]);
  if(liveCount()&&(!list.length||isoDay(new Date(list[0].t))!==isoDay())) snapshot('täglich');
}

/* 3. Cloud-Sync über ein geheimes GitHub-Gist — eine Datei pro Gerät, zusammengeführt pro Datensatz */
const GH='https://api.github.com', FILE_RE=/^kasse-.*\.json$/;
const slug=n=>String(n).toLowerCase().replace(/ä/g,'ae').replace(/ö/g,'oe').replace(/ü/g,'ue').replace(/ß/g,'ss')
  .normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'x';
const myFile=()=>'kasse-'+DEV.id+'.json';
const payload=()=>JSON.stringify({app:'geteilte-kasse',v:1,dev:DEV.name,by:MYNAME,saved:new Date().toISOString(),recs:DB.recs});
let SYNC=loadJ('sync',null), syncTimer=null, syncing=false, CLOUD=[];
async function gh(path,opt={}){
  const r=await fetch(GH+path,{...opt,cache:'no-store',headers:{Authorization:'Bearer '+SYNC.token,Accept:'application/vnd.github+json',
    ...(opt.body?{'Content-Type':'application/json'}:{})}});
  if(r.status===401) throw new Error('Token ungültig oder abgelaufen');
  if(r.status===404) throw new Error('Gist nicht gefunden');
  if(!r.ok) throw new Error('GitHub antwortet '+r.status);
  if(r.status===204) return null;
  return r.json();
}
function mergeRecs(rem){              // pro Datensatz gewinnt der neuere Stand; bei Gleichstand entscheidet die Geräte-ID
  let n=0;
  for(const [id,r] of Object.entries(rem||{})){
    if(!r||!r.id||!r.t) continue;
    const l=DB.recs[id];
    if(!l||r.u>l.u||(r.u===l.u&&String(r.dev)>String(l.dev))){ DB.recs[id]=r; n++; }
  }
  return n;
}
function setDot(state){ const d=$('syncDot'); d.hidden=!(SYNC&&SYNC.gist); d.className='syncdot '+state; }
function syncStatus(msg,err){
  const el=$('syStat'), on=!!(SYNC&&SYNC.gist);
  $('syOffBox').hidden=on; $('syOnBox').hidden=!on;
  if(msg){ el.textContent=msg; el.className=err?'warn':''; setDot(err?'err':'busy'); return; }
  if(!on){
    el.textContent='aus'; el.className=''; setDot('');
    let shared=null; try{shared=JSON.parse(raw.get('app.gh')||'null')}catch(e){}     // Zugang der Spanisch-App auf diesem Gerät
    if(shared&&shared.token&&!$('syToken').value){ $('syToken').value=shared.token; $('syReuse').hidden=false; }
    return;
  }
  const m=SYNC.last?Math.round((Date.now()-SYNC.last)/6e4):null;
  el.textContent=m===null?'verbunden':'abgeglichen '+(m<1?'gerade eben':m<60?'vor '+m+' Min.':m<1440?'vor '+Math.round(m/60)+' Std.':'vor '+Math.round(m/1440)+' Tagen');
  el.className=SYNC.pending?'warn':'ok';
  if(SYNC.pending) el.textContent+=', Änderungen offen';
  setDot(SYNC.pending?'':'ok');
}
async function syncNow(){
  if(!SYNC||!SYNC.gist||syncing) return;
  syncing=true; syncStatus('gleiche ab …');
  try{
    const g=await gh('/gists/'+SYNC.gist); let changed=0; CLOUD=[];
    for(const [fn,v] of Object.entries(g.files||{})){
      if(!FILE_RE.test(fn)) continue;
      let txt=v.content;
      if(v.truncated){ try{ txt=await (await fetch(v.raw_url,{cache:'no-store'})).text(); }catch(e){ continue; } }
      let d=null; try{ d=JSON.parse(txt); }catch(e){ continue; }
      if(!d||d.app!=='geteilte-kasse') continue;
      CLOUD.push({file:fn,dev:d.dev,by:d.by,saved:d.saved,n:Object.keys(d.recs||{}).length});
      if(fn!==myFile()) changed+=mergeRecs(d.recs);
    }
    if(changed){ saveDB(); rerender(); }
    await gh('/gists/'+SYNC.gist,{method:'PATCH',body:JSON.stringify({files:{[myFile()]:{content:payload()}}})});
    SYNC.last=Date.now(); SYNC.pending=false; saveJ('sync',SYNC); syncStatus();
    if(TAB==='set') renderDiag();
  }catch(e){
    SYNC.pending=true; saveJ('sync',SYNC);
    syncStatus(navigator.onLine===false?'offline, wird nachgeholt':e.message,true);
  }finally{ syncing=false; }
}
function scheduleSync(now){
  if(!SYNC||!SYNC.gist) return;
  SYNC.pending=true; saveJ('sync',SYNC); setDot('');
  clearTimeout(syncTimer); syncTimer=setTimeout(syncNow,now?0:2000);
}
const isKasse=x=>x.files&&Object.keys(x.files).some(f=>FILE_RE.test(f));
$('syConnect').onclick=async()=>{
  const token=$('syToken').value.trim(); if(!token) return $('syToken').focus();
  SYNC={token}; syncStatus('verbinde …');
  try{
    const list=await gh('/gists?per_page=100'); let hit=list.find(isKasse);
    if(!hit){                                       // erstes Gerät überhaupt: Gist anlegen
      const g=await gh('/gists',{method:'POST',body:JSON.stringify({description:'Geteilte Kasse – Daten',public:false,files:{[myFile()]:{content:payload()}}})});
      const dup=(await gh('/gists?per_page=100')).filter(x=>x.id!==g.id&&isKasse(x)).sort((p,q)=>(p.created_at+p.id<q.created_at+q.id?-1:1))[0];
      if(dup&&(dup.created_at+dup.id)<(g.created_at+g.id)){ await gh('/gists/'+g.id,{method:'DELETE'}); hit=dup; }   // anderes Gerät war schneller
      else hit=g;
    }
    if(liveCount()) snapshot('vor erstem Abgleich');
    SYNC.gist=hit.id; saveJ('sync',SYNC); $('syToken').value=''; $('syReuse').hidden=true;
    await syncNow(); renderDiag();
  }catch(e){ SYNC=null; saveJ('sync',null); syncStatus(e.message,true); $('syOffBox').hidden=false; }
};
$('syNow').onclick=()=>syncNow();
$('syOff').onclick=async()=>{
  if(!await ask('Cloud-Sync trennen?','Das Gist bleibt auf GitHub erhalten, dieses Gerät gleicht nur nicht mehr ab. Die Daten auf dem Gerät bleiben.','Trennen')) return;
  SYNC=null; saveJ('sync',null); syncStatus(); renderDiag();
};
const APP_VERSION='2026-12-30 (10)';
function renderDiag(){
  $('verInfo').textContent='App '+APP_VERSION;
  if(window.caches&&caches.keys) caches.keys().then(k=>{ k=k.filter(x=>x.startsWith('kasse-')); if(k.length) $('verInfo').textContent='App '+APP_VERSION+', Offline-Speicher '+k.join(', '); }).catch(()=>{});
  const on=!!(SYNC&&SYNC.gist); if(!on) return;
  const L=$('diagList'); L.innerHTML='';
  $('diagN').textContent=CLOUD.length?CLOUD.length+(CLOUD.length===1?' Gerät':' Geräte'):'–';
  CLOUD.slice().sort((a,b)=>(b.file===myFile())-(a.file===myFile())).forEach(c=>{
    const me=c.file===myFile(), r=document.createElement('div'); r.className='drow2'+(me?' me':'');
    r.innerHTML='<span class="ava"></span><span class="dn"><b></b><small></small></span>';
    r.querySelector('.ava').textContent=initial(c.by||c.dev); r.querySelector('b').textContent=(c.by?c.by+', ':'')+(c.dev||'Gerät')+(me?' (dieses)':'');
    r.querySelector('small').textContent=c.n+' Datensätze, zuletzt '+(c.saved?rel(new Date(c.saved).getTime()):'');
    L.appendChild(r);
  });
  if(CLOUD.length<2){ const p=document.createElement('p'); p.className='shint'; p.textContent='Noch kein zweites Gerät. Auf dem anderen iPhone die App öffnen und denselben Token eingeben.'; L.appendChild(p); }
}
// Abgleich beim Öffnen, beim Zurückkehren in die App und wenn das Netz wiederkommt
document.addEventListener('visibilitychange',()=>{     // beim Verlassen der App gilt Gesehenes als gesehen
  if(document.visibilityState==='hidden'){ if(TAB==='groups'&&!$('group').hidden) markSeen(CURG); if(TAB==='act') markActSeen(); }
});
document.addEventListener('visibilitychange',()=>{
  if(!SYNC||!SYNC.gist) return;
  if(document.visibilityState==='visible'&&(!SYNC.last||Date.now()-SYNC.last>3e4||SYNC.pending)) syncNow();
  if(document.visibilityState==='hidden'&&SYNC.pending) syncNow();
});
addEventListener('online',()=>{ if(SYNC&&SYNC.pending) syncNow(); });

/* 4. Alles als Datei sichern / wiederherstellen */
async function shareFile(text,name,type,title){
  try{
    const file=new File([text],name,{type});
    if(navigator.canShare&&navigator.canShare({files:[file]})){ await navigator.share({files:[file],title}); return true; }
    const a=document.createElement('a'); a.href=URL.createObjectURL(file); a.download=name; document.body.appendChild(a); a.click(); a.remove(); return true;
  }catch(e){
    if(e&&e.name==='AbortError') return false;
    try{ await navigator.clipboard.writeText(text); return 'clip'; }catch(_){ throw e; }
  }
}
function bkStatus(){
  const last=loadJ('backup',null), el=$('bkLast');
  const days=last===null?null:Math.round((new Date(isoDay())-new Date(last))/864e5);
  el.textContent=last===null?'noch nie gesichert':days===0?'heute gesichert':'vor '+days+(days===1?' Tag':' Tagen');
  const synced=SYNC&&SYNC.last&&Date.now()-SYNC.last<14*864e5;
  el.className=liveCount()>=10&&!synced&&(last===null||days>=14)?'warn':'';
}
function bkMsg(t,err){ const m=$('bkMsg'); m.textContent=t; m.className='bkmsg'+(err?' err':''); m.hidden=false; }
$('bkOut').onclick=async()=>{
  const text=JSON.stringify({app:'geteilte-kasse',v:1,saved:new Date().toISOString(),db:DB,me:ME,name:MYNAME});
  const name='kasse-sicherung-'+isoDay()+'.json';
  try{
    const r=await shareFile(text,name,'application/json','Geteilte Kasse – Sicherung'); if(!r) return;
    saveJ('backup',isoDay()); bkStatus();
    bkMsg(r==='clip'?'Als Text in die Zwischenablage kopiert.':'Gesichert. Am besten in „Dateien" oder iCloud Drive ablegen.');
  }catch(e){ bkMsg('Sichern nicht möglich: '+(e&&e.message||e),true); }
};
const readText=f=>f.text?f.text():new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(r.error);r.readAsText(f)});
$('bkIn').onclick=()=>$('bkFile').click();
$('bkFile').onchange=async e=>{
  const f=e.target.files[0]; e.target.value=''; if(!f) return;
  try{
    const d=JSON.parse(await readText(f));
    if(d.app!=='geteilte-kasse'||!d.db||typeof d.db.recs!=='object') throw new Error('keine gültige Sicherung');
    const n=Object.values(d.db.recs).filter(r=>(r.t==='e'||r.t==='p')&&!r.del).length;
    if(!await ask('Sicherung laden?','Stand vom '+new Date(d.saved).toLocaleDateString('de-DE')+' mit '+n+' Einträgen. Der aktuelle Stand wird ersetzt und vorher als Wiederherstellungspunkt gesichert.','Laden')) return;
    snapshot('vor Laden einer Datei');
    if(d.me){ ME={...d.me,...ME}; saveJ('me',ME); }
    if(d.name&&!MYNAME){ MYNAME=d.name; store.set('name',MYNAME); }
    restoreDB(d.db); bkStatus(); renderSnaps();
    bkMsg('Sicherung vom '+new Date(d.saved).toLocaleDateString('de-DE')+' geladen ('+n+' Einträge).');
  }catch(err){ bkMsg('Datei konnte nicht gelesen werden: '+err.message,true); }
};

/* ===================== Start ===================== */
$('newGroup').onclick=()=>openGroupForm(null);
updateBadge();
renderHome();
dailySnap();
if(SYNC&&SYNC.gist){ setDot(SYNC.pending?'':'ok'); setTimeout(syncNow,600); }

/* ===================== Offline ===================== */
if('serviceWorker' in navigator){
  const hadCtl=!!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{    // neue Version hat übernommen: Neustart anbieten
    if(!hadCtl) return;
    const u=document.createElement('div'); u.className='upd';
    u.innerHTML='<span>Neue Version geladen</span><button>Neu starten</button>';
    u.querySelector('button').onclick=()=>location.reload(); document.body.appendChild(u);
  });
  addEventListener('load',()=>{
    navigator.serviceWorker.register('sw.js').catch(()=>{});
    // Falls eine andere App auf derselben Adresse unseren Offline-Speicher geräumt hat: neu befüllen
    if(window.caches&&navigator.onLine!==false) caches.keys().then(k=>{
      if(!k.some(x=>x.startsWith('kasse-'))) navigator.serviceWorker.ready.then(r=>r.active&&r.active.postMessage('recache'));
    }).catch(()=>{});
  });
}

/* ===================== Wischgesten =====================
   Nach rechts wischen = zurück, wie in der Spanisch-App (espanol/wisch.js). Die Geste drückt nur den vorhandenen Zurück-Knopf
   des sichtbaren Bildschirms, eigene Navigation gibt es hier nicht. Ausgelöst wird erst beim Loslassen und nur über der Schwelle:
   Zurückziehen bricht ab. In Formularen mit ungespeicherten Eingaben (swDirty) geht Zurück nur über den Knopf. */
const SW_LOCK=12;                                            // ab so vielen px steht fest: waagerecht oder senkrecht
const swMin=()=>Math.min(110,innerWidth*.26);                // Schwelle zum Auslösen
const SW_BACK={group:'gBack',edit:'eBack',pay:'pBack',xpay:'xBack',month:'mBack',gform:'gfBack'};
const SW_FORMS='#edit,#pay,#xpay,#gform';
const swCalm=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
const swBadge=document.createElement('div'); swBadge.id='swb'; swBadge.hidden=true; swBadge.setAttribute('aria-hidden','true'); document.body.appendChild(swBadge);

/* Ungespeicherte Eingaben: jede Eingabe und jeder Knopf im Formular zählt; show() in app.js setzt zurück */
['input','change'].forEach(n=>document.addEventListener(n,e=>{ if(e.target.closest(SW_FORMS)) swDirty=true; },true));
document.addEventListener('click',e=>{
  const b=e.target.closest('button'); if(b&&b.closest(SW_FORMS)&&!b.matches('.back,.fabback,.warn,#gfCsv')) swDirty=true;
},true);

/* Was bedeutet Wischen hier? → {el: bewegter Bildschirm, btn, label, lock: nur Hinweis} oder null */
function swAct(target){
  if(TAB!=='groups' || target.closest('input,textarea,select')) return null;
  const el=target.closest('.screen'), id=el&&SW_BACK[el.id]; if(!id) return null;
  const lock=swDirty&&el.matches(SW_FORMS);
  return {el,btn:$(id),lock,label:lock?'Noch nicht gespeichert':$(id).textContent.trim()};
}
function swScrolls(n){                                       // seitlich verschiebbare Leisten behalten ihr eigenes Verschieben
  for(;n&&n!==document.body;n=n.parentElement) if(n.scrollWidth>n.clientWidth+1&&/auto|scroll/.test(getComputedStyle(n).overflowX)) return true;
  return false;
}

let SW=null;                                                 // laufende Geste {x,y,t,A,on,armed}
/* Bewegung und Ende hängen am berührten Element: Zeichnet ein Abgleich die Liste währenddessen neu, kämen sie am Dokument nicht mehr an */
function swListen(t,on){
  const f=on?'addEventListener':'removeEventListener';
  t[f]('touchmove',swMove,{passive:false}); t[f]('touchend',swEnd); t[f]('touchcancel',swClear);
}
function swClear(){
  if(!SW) return;
  const e=SW.A.el, moved=SW.on; swListen(SW.t,false); SW=null; swBadge.hidden=true;
  if(!moved) return;
  e.style.transition=swCalm()?'':'transform .16s ease-out'; e.style.transform='';
  setTimeout(()=>{ if(!SW||SW.A.el!==e) e.style.transition=''; },180);
}
document.addEventListener('touchstart',e=>{
  if(e.touches.length>1){ swClear(); return; }               // zweiter Finger: Zoomen
  swClear();
  const p=e.touches[0], sel=getSelection();
  if(!(e.target instanceof Element) || (sel&&!sel.isCollapsed)) return;
  if(!navigator.standalone && (p.clientX<20||p.clientX>innerWidth-20)) return;       // im Browser gehört der Rand Safari
  if(swScrolls(e.target)) return;
  const A=swAct(e.target); if(!A) return;
  SW={x:p.clientX,y:p.clientY,t:e.target,A,on:false,armed:false}; swListen(e.target,true);
},{passive:true});
function swMove(e){
  if(!SW) return;
  const p=e.touches[0], dx=p.clientX-SW.x, dy=p.clientY-SW.y, {A}=SW;
  if(!SW.on){
    if(Math.abs(dx)<SW_LOCK && Math.abs(dy)<SW_LOCK) return;
    if(!e.cancelable || dx<Math.abs(dy)*1.4){ swClear(); return; }                   // Scrollen oder nach links
    SW.on=true;
  }
  if(e.cancelable) e.preventDefault();                       // kein Scrollen, kein Klick nach dem Loslassen
  const d=Math.max(0,dx); SW.armed=!A.lock&&d>=swMin();
  A.el.style.transition='none'; A.el.style.transform=swCalm()?'':'translateX('+(d*(A.lock?.12:.45)).toFixed(1)+'px)';
  swBadge.hidden=!d; swBadge.textContent=A.label; swBadge.className=SW.armed?'on':''; swBadge.style.opacity=Math.min(1,d/swMin()).toFixed(2);
}
function swEnd(){
  if(!SW) return;
  const {armed,A}=SW; swClear();
  if(armed && !A.el.hidden && TAB==='groups'){ A.el.style.transition=''; A.btn.click(); }
}

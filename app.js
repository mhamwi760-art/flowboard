/* Flowboard — daily tasks and campaigns.
   Data lives in this browser's IndexedDB ("flowboard" database), never in these files,
   so publishing a new version of the site keeps everyone's data. When the data shape
   changes, bump DATA_VERSION and teach migrate() to convert older data. */
{
const DATA_VERSION=3;

/* ---------- small helpers ---------- */
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Math.random().toString(36).slice(2,9)+Date.now().toString(36);
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const EASE='cubic-bezier(.22,1,.36,1)';
const ST=[['todo','To do','var(--todo)'],['doing','In progress','var(--doing)'],['review','In review','var(--review)'],['done','Done','var(--done)']];
const ST_DAILY=[['todo','To do','var(--todo)'],['done','Done','var(--done)']];
const STN=Object.fromEntries(ST.map(s=>[s[0],s[1]]));
const PRN={low:'Low',med:'Medium',high:'High',urgent:'Urgent'};
const COLS=['#2f5bff','#7c5cff','#12b76a','#f59e0b','#ef4444','#0ea5e9'];
const CURS=['USD','EUR','GBP','AED','SAR','QAR','KWD','BHD','OMR','JOD','EGP','TRY','CAD','AUD','INR'];
const okCol=c=>/^#[0-9a-f]{6}$/i.test(c||'')?c:COLS[0];
const okUrl=u=>typeof u==='string'&&/^(https:\/\/|data:(image|video)\/|blob:)/.test(u);
const pad=n=>String(n).padStart(2,'0');
const dstr=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const today=()=>dstr(new Date());
const pdate=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const shift=(s,n)=>{const x=pdate(s);x.setDate(x.getDate()+n);return dstr(x)};
const addDays=n=>shift(today(),n);
const weekDays=s=>{const x=pdate(s),k=(x.getDay()+6)%7;x.setDate(x.getDate()-k);return [...Array(7)].map((_,i)=>{const y=new Date(x);y.setDate(x.getDate()+i);return dstr(y)})};
const isDate=s=>/^\d{4}-\d\d-\d\d$/.test(s||'');
const fdate=s=>isDate(s)?pdate(s).toLocaleDateString(undefined,{month:'short',day:'numeric'}):'';
const fwhen=ms=>{const x=new Date(ms),d=dstr(x),tm=x.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'});return (d===today()?'Today':d===shift(today(),-1)?'Yesterday':x.toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric',year:x.getFullYear()===new Date().getFullYear()?undefined:'numeric'}))+' at '+tm};
const ftime=ms=>new Date(ms).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
const fclock=s=>{if(!/^\d\d:\d\d/.test(s||''))return'';const [h,m]=s.split(':').map(Number);return new Date(2000,0,1,h,m).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'})};
const initials=n=>String(n||'').trim().split(/\s+/).slice(0,2).map(w=>w[0]||'').join('').toUpperCase();
const late=t=>t.due&&t.status!=='done'&&t.due<today();
const ord=t=>typeof t.order==='number'?t.order:(t.created||0);
const num=v=>{const n=parseFloat(String(v??'').replace(/,/g,''));return isFinite(n)?n:0};
const nf={};
const money=(n,c)=>{c=c||'USD';try{return (nf[c]||(nf[c]=new Intl.NumberFormat(undefined,{style:'currency',currency:c}))).format(n||0)}catch(e){return (n||0).toFixed(2)+' '+c}};
const pop=el=>{if(el&&!reduce)el.animate([{opacity:0,transform:'translateY(6px) scale(.98)'},{opacity:1,transform:'none'}],{duration:300,easing:EASE})};
const I={
 plus:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
 all:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="10" y="4" width="5" height="11" rx="1.5"/><rect x="17" y="4" width="4" height="7" rx="1.5"/></svg>',
 sun:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
 cal:'<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
 clock:'<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
 ck:'<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 12l4 4 10-10"/></svg>',
 tick:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l4 4 10-10"/></svg>',
 clip:'<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M21 11l-8.5 8.5a5 5 0 01-7-7L14 4a3.3 3.3 0 014.7 4.7L10.2 17a1.7 1.7 0 01-2.4-2.4L15.5 7"/></svg>',
 note:'<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 5h16v11H9l-5 4z"/></svg>',
 play:'<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
 x:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
 edit:'<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
 xl:'<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 9h18M3 15h18M9 9v12"/></svg>',
 left:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 5l-7 7 7 7"/></svg>',
 right:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 5l7 7-7 7"/></svg>',
 board:'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="5" height="16" rx="1"/><rect x="10" y="4" width="5" height="11" rx="1"/><rect x="17" y="4" width="4" height="7" rx="1"/></svg>',
 list:'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/></svg>',
 dots:'<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>',
 coin:'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="2" y="6" width="20" height="13" rx="2"/><circle cx="12" cy="12.5" r="2.5"/><path d="M6 9.5v6M18 9.5v6"/></svg>'
};

/* label table cells for the phone layout */
new MutationObserver(()=>{for(const c of document.querySelectorAll('.stack td:not([data-l])')){let i=0,p=c;while(p=p.previousElementSibling)i+=p.colSpan;c.dataset.l=c.closest('table').rows[0].cells[i]?.textContent||''}}).observe(document.body,{childList:true,subtree:true});

/* ---------- storage: IndexedDB, with the old localStorage data imported once ---------- */
let idb=null;
const idbOpen=()=>new Promise((ok,no)=>{if(!window.indexedDB)return no(new Error('IndexedDB unavailable'));
 const r=indexedDB.open('flowboard',1);
 r.onupgradeneeded=()=>{const d=r.result;if(!d.objectStoreNames.contains('state'))d.createObjectStore('state');if(!d.objectStoreNames.contains('files'))d.createObjectStore('files')};
 r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);r.onblocked=()=>no(new Error('Database blocked'))});
const tx=(store,mode,fn)=>new Promise((ok,no)=>{const t=idb.transaction(store,mode),q=fn(t.objectStore(store));let res;if(q)q.onsuccess=()=>res=q.result;t.oncomplete=()=>ok(res);t.onerror=t.onabort=()=>no(t.error)});
const iget=(st,k)=>tx(st,'readonly',s=>s.get(k));
const iset=(st,k,v)=>tx(st,'readwrite',s=>s.put(v,k));
const idel=(st,k)=>tx(st,'readwrite',s=>s.delete(k));
const iall=st=>new Promise((ok,no)=>{const out=[],t=idb.transaction(st,'readonly'),c=t.objectStore(st).openCursor();c.onsuccess=()=>{const r=c.result;if(r){out.push([r.key,r.value]);r.continue()}};t.oncomplete=()=>ok(out);t.onerror=()=>no(t.error)});

function migrate(d){
 d=d&&typeof d==='object'?d:{};
 const o={v:DATA_VERSION,campaigns:{...(d.campaigns||{})},tasks:{...(d.tasks||{})},items:{...(d.items||{})},meta:{...(d.meta||{})}};
 // v1 → v2: tasks get a kind, campaigns get a currency, items are new
 for(const t of Object.values(o.tasks)){if(!t.kind)t.kind='campaign';t.checklist=t.checklist||[];t.media=t.media||[];t.notes=t.notes||[];t.tags=t.tags||[];t.status=t.status||'todo'}
 for(const c of Object.values(o.campaigns))if(!c.currency)c.currency=o.meta.currency||'USD';
 // v2 → v3: your own daily categories (Today, Tomorrow and Later are built in)
 o.meta.cats=Array.isArray(o.meta.cats)?o.meta.cats.filter(c=>c&&c.id&&typeof c.name==='string'):[];
 return o;
}
const S=migrate(null);
let saveT=null;
function save(){clearTimeout(saveT);saveT=setTimeout(flushSave,250)}
function flushSave(){clearTimeout(saveT);saveT=null;const snap=JSON.parse(JSON.stringify(S));
 if(typeof applying!=='undefined'&&!applying)syncSoon(2500);
 if(idb)iset('state','main',snap).catch(e=>toast('Could not save: '+(e?.message||'storage error')));
 else try{localStorage.setItem('fb-state',JSON.stringify(snap))}catch(e){toast('This browser is out of space — make a backup')}}
addEventListener('visibilitychange',()=>{if(document.hidden&&saveT)flushSave()});
addEventListener('pagehide',()=>{if(saveT)flushSave()});
function put(kind,o,quiet){o.updated=Date.now();S[kind][o.id]=o;save();if(!quiet)render()}
function del(kind,id){delete S[kind][id];save();render()}

/* files (images and videos) live in their own store, as blobs */
const blobUrls=new Map();
const murl=m=>m.file?(blobUrls.get(m.id)||''):m.url;
const readURL=f=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(f)});
const used=id=>Object.values(S.tasks).some(x=>(x.media||[]).some(y=>y.id===id));
function dropFileLater(m){setTimeout(()=>{if(!m.file||used(m.id))return;if(idb&&!cfgOk())idel('files',m.id).catch(()=>{});const u=blobUrls.get(m.id);if(u){URL.revokeObjectURL(u);blobUrls.delete(m.id)}},10000)}

/* ---------- view state ---------- */
let ready=false,sec='daily',cur='all',ctab='board',dview='board',theme='auto',day=today(),q='',pf='',openId=null,editC=null,pickCol=COLS[0],renaming=null;
try{const v=JSON.parse(localStorage.getItem('ctb-ui')||'{}');sec=v.sec==='camp'?'camp':v.sec==='daily'?'daily':(v.cur?'camp':'daily');cur=v.cur||'all';ctab=['board','list','items'].includes(v.ctab)?v.ctab:(v.view==='list'?'list':'board');dview=v.dview==='day'?'day':'board';theme=['light','dark'].includes(v.theme)?v.theme:'auto'}catch(e){}
const saveUi=()=>{try{localStorage.setItem('ctb-ui',JSON.stringify({sec,cur,ctab,dview,theme}))}catch(e){}};
const applyTheme=()=>{if(theme==='auto')document.documentElement.removeAttribute('data-theme');else document.documentElement.dataset.theme=theme;
 document.querySelectorAll('#theme button').forEach(b=>b.classList.toggle('on',b.dataset.theme===theme))};
applyTheme();
function smoothTheme(){
 if(reduce){applyTheme();return}
 if(document.startViewTransition){document.documentElement.classList.add('vt-theme');const v=document.startViewTransition(applyTheme);v.finished.finally(()=>document.documentElement.classList.remove('vt-theme'));return}
 const r=document.documentElement;r.classList.add('theme-fade');applyTheme();setTimeout(()=>r.classList.remove('theme-fade'),520);
}
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change',()=>{if(theme==='auto'){const r=document.documentElement;r.classList.add('theme-fade');setTimeout(()=>r.classList.remove('theme-fade'),520)}});

/* ---------- daily categories: Today, Tomorrow, Later, then your own ---------- */
const BUILT=[{id:'today',name:'Today',color:'var(--acc)'},{id:'tomorrow',name:'Tomorrow',color:'var(--review)'},{id:'later',name:'Later',color:'var(--todo)'}];
const userCats=()=>S.meta.cats||(S.meta.cats=[]);
const DONE_COL={id:'done',name:'Done',color:'var(--done)'};
function allCats(){
 const base=[...BUILT,...userCats(),DONE_COL],order=Array.isArray(S.meta.colOrder)?S.meta.colOrder:[];
 const byId=new Map(base.map(c=>[c.id,c])),out=order.map(id=>byId.get(id)).filter(Boolean);
 for(const c of base)if(!out.includes(c)){const d=out.indexOf(DONE_COL);d>=0&&d===out.length-1&&c!==DONE_COL?out.splice(d,0,c):out.push(c)} // new columns go before Done
 return out;
}
function setColOrder(ids){S.meta.colOrder=ids;save();render()}
const catOf=id=>allCats().find(c=>c.id===id);
function bucket(t){
 if(t.status==='done')return 'done';
 if(t.cat&&userCats().some(c=>c.id===t.cat))return t.cat;
 const d=today();
 if(t.due&&t.due<=d)return 'today';
 if(t.due===shift(d,1))return 'tomorrow';
 return 'later';
}
const doneToday=t=>t.status==='done'&&(t.doneAt?dstr(new Date(t.doneAt))===today():t.due===today());
/* history: every task keeps a short log of what happened, with the time */
function logT(t,text,key){
 const L=t.log||(t.log=[]),now=Date.now(),last=L[L.length-1];
 if(key&&last&&last.k===key&&now-last.at<90000){last.t=text;last.at=now}else L.push({at:now,t:text,k:key||''});
 if(L.length>200)L.splice(0,L.length-200);
}
function setStatus(t,s){
 if(t.status===s)return;t.status=s;t.doneAt=s==='done'?Date.now():null;
 logT(t,s==='done'?'Marked done':t.kind==='daily'?'Reopened':'Status changed to '+(STN[s]||s),'status');
}
function moveToCat(t,k){
 const d=today(),from=bucket(t);
 if(k==='done'){setStatus(t,'done');return}
 if(t.status==='done')setStatus(t,'todo');
 if(from!==k)logT(t,'Moved to '+(catOf(k)?.name||k),'move');
 if(k==='today'){t.cat='';t.due=d}
 else if(k==='tomorrow'){t.cat='';t.due=shift(d,1)}
 else if(k==='later'){t.cat='';if(t.due&&t.due<=shift(d,1))t.due=''}
 else t.cat=k;
}

/* ---------- selectors ---------- */
const camp=id=>S.campaigns[id];
const campList=()=>Object.values(S.campaigns).sort((a,b)=>(a.created||0)-(b.created||0));
const campTasks=()=>Object.values(S.tasks).filter(t=>t.kind!=='daily');
const daily=()=>Object.values(S.tasks).filter(t=>t.kind==='daily');
const inCur=()=>campTasks().filter(t=>cur==='all'||t.campaign===cur);
const byOrd=(a,b)=>ord(a)-ord(b)||String(a.id).localeCompare(String(b.id));
const stI=Object.fromEntries(ST.map((s,i)=>[s[0],i]));
const match=(s,parts)=>!s||parts.join(' ').toLowerCase().includes(s);
function visible(){const s=q.trim().toLowerCase();return inCur().filter(t=>(!pf||t.priority===pf)&&match(s,[t.title,t.desc,t.assignee,(t.tags||[]).join(' '),camp(t.campaign)?.name])).sort(byOrd)}
const itemTotal=i=>num(i.qty)*num(i.price);
const lineTotal=l=>num(l.qty)*num(l.price);
const taskCost=t=>(t.costs||[]).reduce((s,l)=>s+lineTotal(l),0);
const taskCur=t=>(t.kind!=='daily'&&camp(t.campaign)?.currency)||S.meta.currency||'USD';
function campCalc(c){ // one campaign's own numbers
 const ts=campTasks().filter(t=>t.campaign===c.id),is=Object.values(S.items).filter(i=>i.campaign===c.id);
 const tc=ts.reduce((s,t)=>s+taskCost(t),0),it=is.reduce((s,i)=>s+itemTotal(i),0),paid=is.reduce((s,i)=>s+num(i.paid),0),b=num(c.budget);
 return{cur:c.currency||'USD',tasks:tc,items:it,total:tc+it,paid,due:Math.max(it-paid,0),budget:b,left:b?b-(tc+it):null,nItems:is.length,nCost:ts.filter(t=>taskCost(t)>0).length};
}
const payState=i=>{const t=itemTotal(i),p=num(i.paid);return t>0&&p>=t-0.005?'paid':p>0?'part':'unpaid'};
const PAYN={paid:'Paid',part:'Part paid',unpaid:'Unpaid'};
const campIdx=()=>Object.fromEntries(campList().map((c,i)=>[c.id,i]));
function itemsIn(){const s=q.trim().toLowerCase(),ci=campIdx();return Object.values(S.items).filter(i=>(cur==='all'?camp(i.campaign):i.campaign===cur)&&match(s,[i.name,i.supplier])).sort((a,b)=>(ci[a.campaign]??0)-(ci[b.campaign]??0)||byOrd(a,b))}
function moneyBy(items){const g={};for(const i of items){const c=camp(i.campaign)?.currency||'USD',x=g[c]||(g[c]={total:0,paid:0});x.total+=itemTotal(i);x.paid+=Math.min(num(i.paid),Infinity)}return g}

/* ---------- toast and confirm dialog ---------- */
let tt;
function toast(msg,undo){$('#toast-t').textContent=msg;const u=$('#toast-u');u.hidden=!undo;u.onclick=()=>{undo();hideToast()};$('#toast').classList.add('on');clearTimeout(tt);tt=setTimeout(hideToast,undo?7000:3500)}
function hideToast(){$('#toast').classList.remove('on')}
let dlgDone=null;
function ask(h,t,ok){return new Promise(res=>{$('#dlg-h').textContent=h;$('#dlg-t').textContent=t;$('#dlg-ok').textContent=ok||'OK';
 const m=$('#dlg');m.classList.add('on');m.setAttribute('aria-hidden','false');
 dlgDone=v=>{dlgDone=null;m.classList.remove('on');m.setAttribute('aria-hidden','true');res(v)};
 setTimeout(()=>$('#dlg-ok').focus(),50)})}
$('#dlg-ok').onclick=()=>dlgDone&&dlgDone(true);$('#dlg-no').onclick=()=>dlgDone&&dlgDone(false);
$('#dlg').addEventListener('click',e=>{if(e.target.id==='dlg'&&dlgDone)dlgDone(false)});

/* ---------- render ---------- */
const V=$('#view');
let ctx='',toolsKey='',skipPop=null,heldRender=false;
function render(){
 if(!ready)return;
 if(cur!=='all'&&!camp(cur))cur='all';
 renderNav();renderHead();renderTools();renderView();if(openId)refreshDrawer();
}
function ago(ms){const d=Math.floor((Date.now()-ms)/864e5);return d<=0?'today':d===1?'yesterday':d+' days ago'}
function renderNavFoot(){
 const has=Object.keys(S.tasks).length+Object.keys(S.items).length>0,lb=S.meta.lastBackup,synced=typeof cfgOk==='function'&&cfgOk(),stale=!synced&&has&&(!lb||Date.now()-lb>7*864e5);
 $('#sync-t').innerHTML=syncLine()+'<br>'+(lb?`Last backup ${esc(ago(lb))}`:'No backup yet');
 $('#sync-t').classList.toggle('warn',stale);
 $('#foot').classList.toggle('synced',synced&&!syncErr);
}
function renderNav(){
 const all=campTasks(),t=today(),dOpen=daily().filter(x=>x.status!=='done'&&x.due&&x.due<=t).length;
 const item=(id,name,icon,count,list)=>{const on=(id==='daily'&&sec==='daily')||(sec==='camp'&&cur===id),d=list?list.filter(x=>x.status==='done').length:0,col=icon.startsWith('#');
  return `<button class="nav ${on?'on':''}" data-c="${esc(id)}">${col?`<span class="dot" style="background:${okCol(icon)}"></span>`:icon}<span class="nm">${esc(name)}</span><span class="n">${count}</span>${col?`<i class="mini"><b style="width:${list.length?d/list.length*100:0}%;background:${okCol(icon)}"></b></i>`:''}</button>`};
 $('#nav').innerHTML=item('daily','Daily tasks',I.sun,dOpen||'')+
  `<div class="sec"><span>Campaigns</span><button class="icon sm" id="new-c" title="New campaign" aria-label="New campaign">${I.plus}</button></div>`+
  item('all','All campaigns',I.all,all.length)+
  campList().map(c=>{const l=all.filter(x=>x.campaign===c.id);return item(c.id,c.name,c.color||COLS[0],l.length,l)}).join('');
 renderNavFoot();
}
function segPill(){const b=$('#seg button.on'),p=$('#seg-pill');if(!b||!p)return;p.style.width=b.offsetWidth+'px';p.style.transform=`translateX(${b.offsetLeft}px)`}
function dayName(d){const t=today();return d===t?'Today':d===shift(t,1)?'Tomorrow':d===shift(t,-1)?'Yesterday':pdate(d).toLocaleDateString(undefined,{weekday:'long'})}
function renderHead(){
 let title,sub,done=0,total=0,extra=[],acts=`<button class="btn ghost" id="x-open">${I.xl}Excel report</button>`,dot='';
 if(sec==='daily'&&dview==='board'){
  const t=today(),ts=daily().filter(x=>bucket(x)==='today'&&(x.status!=='done'||doneToday(x)));total=ts.length;done=ts.filter(x=>x.status==='done').length;
  title='Daily tasks';sub='Today is '+pdate(t).toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})+'.';
  const od=daily().filter(late).length;if(od)extra.push(`<span class="warn">${od} overdue</span>`);
  acts+=`<button class="btn" id="new-t">${I.plus}New task</button>`;
 }else if(sec==='daily'){
  const ts=daily().filter(t=>t.due===day);total=ts.length;done=ts.filter(t=>t.status==='done').length;
  title=dayName(day);sub=pdate(day).toLocaleDateString(undefined,{weekday:'long',year:'numeric',month:'long',day:'numeric'});
  const od=day===today()?daily().filter(t=>t.status!=='done'&&t.due&&t.due<day).length:0;if(od)extra.push(`<span class="warn">${od} overdue</span>`);
  acts+=`<button class="btn" id="new-t">${I.plus}New task</button>`;
 }else{
  const c=cur==='all'?null:camp(cur),list=inCur();total=list.length;done=list.filter(t=>t.status==='done').length;
  title=c?c.name:'All campaigns';sub=c?(c.desc||''):'Every campaign’s tasks, items and payments in one place.';
  if(c)dot=`<span class="dot" style="background:${okCol(c.color)}"></span>`;
  const lt=list.filter(late).length;if(lt)extra.push(`<span class="warn">${lt} overdue</span>`);
  if(c&&(c.start||c.end))extra.push(`<span>${I.cal} ${esc(fdate(c.start)||'…')} – ${esc(fdate(c.end)||'…')}</span>`);
  if(c&&c.goal)extra.push(`<span>Goal: ${esc(c.goal)}</span>`);
  if(c){const k=campCalc(c);if(k.total||k.budget)extra.push(`<span class="${k.left!==null&&k.left<0?'warn':''}">${I.coin} ${esc(money(k.total,k.cur))}${k.budget?(k.left>=0?' · '+esc(money(k.left,k.cur))+' left':' · '+esc(money(-k.left,k.cur))+' over budget'):''}</span>`)}
  if(c)acts+=`<button class="btn ghost" id="edit-c">${I.edit}Edit campaign</button>`;
  acts+=ctab==='items'?`<button class="btn" id="add-item">${I.plus}Add item</button>`:`<button class="btn" id="new-t">${I.plus}New task</button>`;
 }
 $('#h1').innerHTML=dot+'<span></span>';$('#h1').lastChild.textContent=title;
 $('#sub').textContent=sub;
 $('#bar').style.display=total?'':'none';$('#bar-b').style.width=(total?done/total*100:0)+'%';
 $('#prog-t').textContent=total?`${done} of ${total} done`:'';
 $('#prog').querySelectorAll('.x').forEach(e=>e.remove());
 $('#prog').insertAdjacentHTML('beforeend',extra.map(h=>h.replace(/^<span( class="([^"]*)")?/,(m,a,c)=>`<span class="x ${c||''}"`)).join(''));
 const empty=sec==='camp'&&!campList().length&&!campTasks().length;
 $('#acts').innerHTML=empty?'':acts;
}
function renderTools(){
 const T=$('#tools');
 if(sec==='daily'){
  toolsKey='daily';const t=today(),open={};for(const x of daily())if(x.status!=='done'&&x.due)open[x.due]=(open[x.due]||0)+1;
  const seg=`<div class="seg" id="seg"><i class="seg-pill" id="seg-pill"></i>${[['board','Board',I.board],['day','By day',I.cal]].map(([k,n,ic])=>`<button data-dv="${k}" class="${dview===k?'on':''}">${ic}${n}</button>`).join('')}</div>`;
  if(dview==='board'){T.innerHTML=`<p class="hint2">Drag cards between columns. Today and Tomorrow set the date for you.</p>${seg}`;T.style.display='';requestAnimationFrame(segPill);return}
  T.innerHTML=seg+`<div class="days"><button class="icon" data-shift="-7" aria-label="Previous week">${I.left}</button><div class="strip">${weekDays(day).map(d=>{const x=pdate(d);
   return `<button class="day ${d===day?'on':''} ${d===t?'today':''} ${open[d]?'has':''}" data-day="${d}" aria-label="${esc(x.toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'}))}"><small>${esc(x.toLocaleDateString(undefined,{weekday:'short'}))}</small><b>${x.getDate()}</b><i></i></button>`}).join('')}</div><button class="icon" data-shift="7" aria-label="Next week">${I.right}</button>${day!==t?'<button class="btn ghost sm" data-day="'+t+'">Today</button>':''}</div>`;
  T.style.display='';requestAnimationFrame(segPill);return;
 }
 const empty=!campList().length&&!campTasks().length;T.style.display=empty?'none':'';
 const key='camp|'+ctab;if(key===toolsKey){segPill();return}toolsKey=key;
 T.innerHTML=`<div class="search"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input id="q" type="search" placeholder="${ctab==='items'?'Search items and suppliers':'Search tasks, tags, people'}" aria-label="Search" value="${esc(q)}"></div>
  ${ctab==='items'?'':`<select id="pf" aria-label="Filter by priority"><option value="">All priorities</option>${['urgent','high','med','low'].map(p=>`<option value="${p}" ${pf===p?'selected':''}>${PRN[p]}</option>`).join('')}</select>`}
  <div class="seg" id="seg"><i class="seg-pill" id="seg-pill"></i>${[['board','Board',I.board],['list','List',I.list],['items','Items & payments',I.coin]].map(([k,n,ic])=>`<button data-v="${k}" class="${ctab===k?'on':''}">${ic}${n}</button>`).join('')}</div>`;
 requestAnimationFrame(segPill);
}
function thumb(t){const m=(t.media||[]).find(m=>okUrl(murl(m)));if(!m)return'';const u=esc(murl(m));
 return `<div class="th">${m.type==='video'?`<video src="${u}#t=0.1" muted preload="metadata" playsinline></video><span class="pl"><span>${I.play}</span></span>`:`<img src="${u}" alt="" loading="lazy" draggable="false">`}</div>`}
function chips(t,withDate){
 const ck=t.checklist||[],cd=ck.filter(x=>x.done).length,ch=[];
 if(t.time&&t.kind==='daily')ch.push(`<span class="chip">${I.clock}${esc(fclock(t.time))}</span>`);
 if(t.priority==='urgent'||t.priority==='high')ch.push(`<span class="chip p-${t.priority}">${PRN[t.priority]}</span>`);
 if(withDate&&t.due)ch.push(`<span class="chip ${late(t)?'late':''}">${I.cal}${esc(fdate(t.due))}</span>`);
 if(ck.length)ch.push(`<span class="chip">${I.ck}${cd}/${ck.length}</span>`);
 const tcost=taskCost(t);if(tcost)ch.push(`<span class="chip cost">${I.coin}${esc(money(tcost,taskCur(t)))}</span>`);
 if((t.media||[]).length)ch.push(`<span class="chip">${I.clip}${t.media.length}</span>`);
 if((t.notes||[]).length)ch.push(`<span class="chip">${I.note}${t.notes.length}</span>`);
 for(const g of (t.tags||[]).slice(0,2))ch.push(`<span class="chip">${esc(g)}</span>`);
 return ch.length||t.assignee?`<div class="chips">${ch.join('')}${t.assignee?`<span class="av" title="${esc(t.assignee)}">${esc(initials(t.assignee))}</span>`:''}</div>`:'';
}
function card(t){
 const c=camp(t.campaign);
 return `<article class="card ${t.status==='done'?'isdone':''}" data-t="${esc(t.id)}" tabindex="0" role="button" aria-label="${esc(t.title||'Untitled task')}">${thumb(t)}
  ${cur==='all'&&c?`<div class="cc"><span class="dot" style="background:${okCol(c.color)};width:8px;height:8px"></span>${esc(c.name)}</div>`:''}
  <div class="ct">${esc(t.title||'Untitled task')}</div>${t.desc?`<p class="cd">${esc(t.desc)}</p>`:''}${chips(t,true)}</article>`}
function drow(t,showDate){
 return `<div class="drow ${t.status==='done'?'isdone':''}" data-t="${esc(t.id)}" tabindex="0" role="button" aria-label="${esc(t.title||'Untitled task')}">
  <button class="tick" data-tick="${esc(t.id)}" aria-label="${t.status==='done'?'Mark not done':'Mark done'}">${I.tick}</button>
  <div class="dm"><div class="dt">${esc(t.title||'Untitled task')}</div>${chips(t,showDate)}</div>
  ${showDate?`<button class="btn ghost sm" data-today="${esc(t.id)}">Move to today</button>`:''}</div>`}
function renderView(){
 if(!ready)return;
 if((drag&&drag.on)||(cdrag&&cdrag.on)){heldRender=true;return}
 const key=[sec,cur,ctab,day,dview].join('|'),same=key===ctx;ctx=key;
 const before=new Map();
 if(same&&!reduce)V.querySelectorAll('.card[data-t],.drow[data-t]').forEach(e=>{const r=e.getBoundingClientRect();if(r.width)before.set(e.dataset.t,r)});
 const bl=V.querySelector('.board')?.scrollLeft||0,vt=V.scrollTop,ct={};
 V.querySelectorAll('.col[data-col]').forEach(c=>ct[c.dataset.col]=c.querySelector('.cards').scrollTop);
 const ae=document.activeElement,keepQa=ae&&ae.id==='qa-in',qaVal=keepQa?ae.value:'';
 const keepCol=ae&&ae.closest&&ae.closest('.cadd')?.dataset.cadd,keepCat=ae&&ae.id==='cat-in',keepVal=ae&&ae.value||'';

 if(sec==='daily')V.innerHTML=dview==='board'?dailyBoardHtml():dailyHtml();
 else if(!campList().length&&!campTasks().length){
  V.innerHTML=`<div class="empty"><div><div class="ghostboard"><div><i></i><i></i></div><div><i></i><i></i><i></i></div><div><i></i></div><div><i></i><i></i></div></div>
   <h2>Plan your first campaign</h2><p>Group work into campaigns, move tasks across the board, and track every item you buy and what you’ve paid.</p>
   <div class="acts" style="justify-content:center"><button class="btn" id="e-new">${I.plus}Create a campaign</button><button class="btn ghost" id="e-ex">Load an example</button></div></div></div>`;
 }
 else if(ctab==='items')V.innerHTML=itemsHtml();
 else if(ctab==='list')V.innerHTML=listHtml();
 else V.innerHTML=boardHtml();

 if(keepQa){const i=$('#qa-in');if(i){i.value=qaVal;i.focus()}}
 if(keepCol!=null){const i=[...V.querySelectorAll('.cadd')].find(f=>f.dataset.cadd===keepCol)?.querySelector('input');if(i){i.value=keepVal;i.focus({preventScroll:true})}}
 if(keepCat){const i=$('#cat-in');if(i){i.value=keepVal;i.focus({preventScroll:true})}}
 if(renaming){const i=$('#cren');if(i&&document.activeElement!==i){i.focus();i.select()}}
 if(same){
  const b=V.querySelector('.board');if(b)b.scrollLeft=bl;V.scrollTop=vt;
  V.querySelectorAll('.col[data-col]').forEach(c=>c.querySelector('.cards').scrollTop=ct[c.dataset.col]||0);
  if(!reduce)V.querySelectorAll('.card[data-t],.drow[data-t]').forEach(e=>{
   const id=e.dataset.t;if(id===skipPop)return;
   const a=before.get(id);if(!a){pop(e);return}
   const r=e.getBoundingClientRect(),dx=a.left-r.left,dy=a.top-r.top;
   if(Math.abs(dx)>.5||Math.abs(dy)>.5)e.animate([{transform:`translate(${dx}px,${dy}px)`},{transform:'none'}],{duration:320,easing:EASE});
  });
 }else if(!reduce)V.firstElementChild?.animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:320,easing:EASE});
 skipPop=null;
}
function dailyHtml(){
 const t=today(),all=daily(),ts=all.filter(x=>x.due===day);
 const byTime=(a,b)=>(a.time||'99').localeCompare(b.time||'99')||byOrd(a,b);
 const open=ts.filter(x=>x.status!=='done').sort(byTime),done=ts.filter(x=>x.status==='done').sort(byOrd);
 const od=day===t?all.filter(x=>x.status!=='done'&&x.due&&x.due<t).sort((a,b)=>a.due.localeCompare(b.due)):[];
 return `<div class="daily">
  <form class="qa" id="qa"><input type="text" id="qa-in" placeholder="Add a task for ${esc(dayName(day).toLowerCase()==='today'?'today':dayName(day))}…" autocomplete="off" aria-label="New task"><input type="time" id="qa-time" aria-label="Time (optional)"><button class="btn">${I.plus}Add</button></form>
  ${od.length?`<div class="dsec late"><div>Overdue<span>${od.length}</span></div><button class="btn ghost sm" data-act="carry">Move all to today</button></div>${od.map(x=>drow(x,true)).join('')}`:''}
  <div class="dsec"><div>Planned<span>${open.length}</span></div></div>
  ${open.length?open.map(x=>drow(x)).join(''):`<div class="dempty">${ts.length?'All done for this day. Nice work.':'Nothing planned yet. Add your first task above.'}</div>`}
  ${done.length?`<div class="dsec"><div>Done<span>${done.length}</span></div></div>${done.map(x=>drow(x)).join('')}`:''}
 </div>`;
}
function dcard(t){
 const b=bucket(t),d=today(),showDate=b==='done'?false:!!t.due&&!((b==='today'&&t.due===d)||(b==='tomorrow'&&t.due===shift(d,1)));
 return `<article class="card dcard ${t.status==='done'?'isdone':''}" data-t="${esc(t.id)}" tabindex="0" role="button" aria-label="${esc(t.title||'Untitled task')}">${thumb(t)}
  <div class="dtop"><button class="tick" data-tick="${esc(t.id)}" aria-label="${t.status==='done'?'Mark not done':'Mark done'}">${I.tick}</button><div class="ct">${esc(t.title||'Untitled task')}</div></div>
  ${t.desc&&b!=='done'?`<p class="cd">${esc(t.desc)}</p>`:''}${b==='done'&&t.doneAt?`<div class="chips"><span class="chip">${I.tick}Done ${esc(fwhen(t.doneAt))}</span></div>`:chips(t,showDate)}</article>`;
}
function dailyBoardHtml(){
 const d=today(),wk=Date.now()-7*864e5,list=daily().filter(t=>t.status!=='done'||(t.doneAt?t.doneAt>=wk:(t.due||'')>=shift(d,-7)));
 const cols=allCats().map(c=>{
  const isDone=c.id==='done',ts=list.filter(t=>bucket(t)===c.id).sort(isDone?(a,b)=>(b.doneAt||0)-(a.doneAt||0):byOrd);
  const own=userCats().some(x=>x.id===c.id),open=ts.length;
  const sub=c.id==='today'?fdate(d):c.id==='tomorrow'?fdate(shift(d,1)):isDone?'Last 7 days':'';
  const title=renaming===c.id?`<input class="cren" id="cren" value="${esc(c.name)}" aria-label="Category name" maxlength="40" autocomplete="off">`:`<span class="cn">${esc(c.name)}</span>`;
  return `<section class="col tall" data-col="${esc(c.id)}"><div class="ch"><span class="dot" style="background:${own?okCol(c.color):c.color}"></span><div class="cht">${title}${sub?`<small>${esc(sub)}</small>`:''}</div><span class="n">${open}</span>${own?`<button class="icon sm" data-cmenu="${esc(c.id)}" aria-label="Options for ${esc(c.name)}">${I.dots}</button>`:''}</div>
   <div class="cards">${ts.map(dcard).join('')}${isDone?(ts.length?'':'<p class="cempty">Finished tasks land here.</p>'):`<button class="cadd" data-dadd="${esc(c.id)}" aria-label="Add a task to ${esc(c.name)}">${I.plus}Add task</button>`}</div></section>`;
 });
 return `<div class="board dboard">${cols.join('')}<section class="col addcol"><form id="cat-add"><b>New category</b><span>Group tasks your way: waiting on others, errands, ideas.</span><input id="cat-in" placeholder="Category name" maxlength="40" autocomplete="off" aria-label="New category name"><button class="btn ghost">${I.plus}Add category</button></form></section></div>`;
}
function boardHtml(){
 const list=visible();
 return `<div class="board">${ST.map(([k,n,col])=>{const ts=list.filter(t=>(t.status||'todo')===k);
  return `<section class="col" data-col="${k}"><div class="ch"><span class="dot" style="background:${col}"></span>${n}<span class="n">${ts.length}</span><button class="icon sm" data-add="${k}" title="Add to ${n}" aria-label="Add task to ${n}">${I.plus}</button></div>
  <div class="cards">${ts.map(card).join('')}${!ts.length&&k==='todo'&&!q&&!pf?'<p class="hint">Drag cards between columns to change their status.</p>':''}<button class="add" data-add="${k}">${I.plus}Add task</button></div></section>`}).join('')}</div>`;
}
function listHtml(){
 const list=visible().sort((a,b)=>stI[a.status]-stI[b.status]||byOrd(a,b));
 if(!list.length)return `<div class="empty"><div><h2>No tasks here</h2><p>${q||pf?'Nothing matches your search.':'Add the first task to get going.'}</p><button class="btn" id="new-t2">${I.plus}New task</button></div></div>`;
 return `<table class="stack"><thead><tr><th>Task</th><th>Status</th><th>Priority</th><th>Due</th><th>Assignee</th>${cur==='all'?'<th>Campaign</th>':''}</tr></thead><tbody>${list.map(t=>{const c=camp(t.campaign);return `<tr data-t="${esc(t.id)}"><td><span class="ttl">${esc(t.title||'Untitled task')}</span></td>
  <td><select data-st="${esc(t.id)}" aria-label="Status">${ST.map(s=>`<option value="${s[0]}" ${t.status===s[0]?'selected':''}>${s[1]}</option>`).join('')}</select></td>
  <td>${PRN[t.priority]||'Medium'}</td><td style="${late(t)?'color:var(--red)':''}">${esc(fdate(t.due))}</td><td>${esc(t.assignee||'')}</td>${cur==='all'?`<td>${c?`<span class="sd" style="background:${okCol(c.color)}"></span>${esc(c.name)}`:''}</td>`:''}</tr>`}).join('')}</tbody></table>`;
}

/* ---------- items & payments ---------- */
function moneyHtml(){
 const c0=cur==='all'?null:camp(cur);
 if(c0){const k=campCalc(c0),m=v=>esc(money(v,k.cur));
  return `<div class="mstat tot"><small>Campaign total</small><b>${m(k.total)}</b><span class="sm2">Items ${m(k.items)} + task costs ${m(k.tasks)}</span></div>
  <div class="mstat paid"><small>Items paid</small><b>${m(k.paid)}</b><span class="sm2">${k.nItems} item${k.nItems===1?'':'s'}</span></div>
  <div class="mstat due"><small>Items still to pay</small><b>${m(k.due)}</b><span class="sm2">&nbsp;</span></div>
  <div class="mstat ${k.left!==null&&k.left<0?'over':''}"><small>Budget</small><b>${k.budget?m(k.budget):'Not set'}</b><span class="sm2">${k.budget?(k.left>=0?m(k.left)+' left':m(-k.left)+' over budget'):'Set it in Edit campaign'}</span></div>`}
 const items=itemsIn(),g=moneyBy(items),curs=Object.keys(g),c=cur==='all'?null:camp(cur);
 const cc=c?.currency||curs[0]||S.meta.currency||'USD';
 const line=f=>curs.length?curs.map(k=>esc(money(f(g[k]),k))).join('<br>'):esc(money(0,cc));
 const tot=curs.length===1?g[curs[0]].total:0,paid=curs.length===1?g[curs[0]].paid:0;
 const budget=c&&num(c.budget)>0?num(c.budget):0;
 const nPaid=items.filter(i=>payState(i)==='paid').length;
 return `<div class="mstat"><small>Total cost</small><b>${line(x=>x.total)}</b><span class="sm2">${items.length} item${items.length===1?'':'s'}${budget?` · budget ${esc(money(budget,cc))}`:''}</span></div>
  <div class="mstat paid"><small>Paid</small><b>${line(x=>Math.min(x.paid,Infinity))}</b><span class="sm2">${nPaid} of ${items.length} fully paid</span></div>
  <div class="mstat due"><small>Still to pay</small><b>${line(x=>Math.max(x.total-x.paid,0))}</b><span class="sm2">${budget?(budget-tot>=0?esc(money(budget-tot,cc))+' left in budget':esc(money(tot-budget,cc))+' over budget'):(tot?Math.round(paid/tot*100)+'% paid':'&nbsp;')}</span></div>`;
}
function itemRow(i){
 const c=camp(i.campaign),cu=c?.currency||'USD',st=payState(i);
 const inp=(k,ph,lbl,n)=>`<input data-k="${k}" ${n?'class="num" type="number" min="0" step="any" inputmode="decimal"':'autocomplete="off"'} value="${esc(i[k]??'')}" placeholder="${ph}" aria-label="${lbl}">`;
 return `<tr data-item="${esc(i.id)}">${cur==='all'?`<td>${c?`<span class="sd" style="background:${okCol(c.color)}"></span>${esc(c.name)}`:''}</td>`:''}
  <td class="c-name">${inp('name','Item name','Item')}</td><td>${inp('supplier','Supplier','Supplier')}</td>
  <td class="c-qty">${inp('qty','0','Quantity',1)}</td><td class="c-price">${inp('price','0.00','Unit price',1)}</td>
  <td class="c-total num" data-tot>${esc(money(itemTotal(i),cu))}</td><td class="c-paid">${inp('paid','0.00','Amount paid',1)}</td>
  <td class="c-st"><button type="button" class="pay ${st}" data-pay title="${st==='paid'?'Click to mark unpaid':'Click to mark fully paid'}">${PAYN[st]}</button></td>
  <td class="c-x"><button type="button" class="icon sm" data-ix aria-label="Delete item">${I.x}</button></td></tr>`;
}
function footHtml(items){
 const g=moneyBy(items),k=Object.keys(g);if(k.length!==1)return'';
 const x=g[k[0]],n=cur==='all'?5:4;
 return `<tr><td colspan="${n}">Total</td><td class="num">${esc(money(x.total,k[0]))}</td><td class="num">${esc(money(x.paid,k[0]))}</td><td colspan="2">${esc(money(Math.max(x.total-x.paid,0),k[0]))} to pay</td></tr>`;
}
function campTableHtml(){
 const cs=campList();if(!cs.length)return'';
 return `<h3 class="ctab-h">Each campaign</h3><div class="scroll"><table class="items ctab stack"><thead><tr><th>Campaign</th><th class="num">Task costs</th><th class="num">Items</th><th class="num">Total</th><th class="num">Paid</th><th class="num">Still to pay</th><th class="num">Budget left</th></tr></thead><tbody>${cs.map(c=>{const k=campCalc(c),m=v=>esc(money(v,k.cur));
  return `<tr><td data-l="Campaign"><button class="cname" data-c="${esc(c.id)}"><span class="dot" style="background:${okCol(c.color)}"></span>${esc(c.name)}</button></td><td class="num" data-l="Task costs">${m(k.tasks)}</td><td class="num" data-l="Items">${m(k.items)}</td><td class="num" data-l="Total"><b>${m(k.total)}</b></td><td class="num" data-l="Paid">${m(k.paid)}</td><td class="num" data-l="Still to pay">${m(k.due)}</td><td class="num ${k.left!==null&&k.left<0?'neg':''}" data-l="Budget left">${k.budget?m(k.left):'—'}</td></tr>`}).join('')}</tbody></table></div>`;
}
function itemsHtml(){
 const items=itemsIn();
 if(!items.length)return `<div class="money" id="money">${moneyHtml()}</div><div class="empty" style="min-height:280px"><div><h2>No items yet</h2><p>${q?'Nothing matches your search.':'List what this campaign needs to buy, how many, the price, and what you’ve paid so far.'}</p><button class="btn" id="add-item2">${I.plus}Add the first item</button></div></div>`;
 return `<div class="money" id="money">${moneyHtml()}</div>${cur==='all'?campTableHtml()+'<h3 class="ctab-h">All items</h3>':''}
  <div class="scroll"><table class="items stack"><thead><tr>${cur==='all'?'<th>Campaign</th>':''}<th>Item</th><th>Supplier</th><th class="num">Qty</th><th class="num">Unit price</th><th class="num">Total</th><th class="num">Paid</th><th>Status</th><th></th></tr></thead>
  <tbody>${items.map(itemRow).join('')}</tbody><tfoot id="ifoot">${footHtml(items)}</tfoot></table></div>
  <button class="add wide" id="add-item3">${I.plus}Add item</button>`;
}
function refreshMoney(tr){
 const i=S.items[tr.dataset.item];if(!i)return;
 const cu=camp(i.campaign)?.currency||'USD',st=payState(i),b=tr.querySelector('[data-pay]');
 tr.querySelector('[data-tot]').textContent=money(itemTotal(i),cu);
 b.className='pay '+st;b.textContent=PAYN[st];b.title=st==='paid'?'Click to mark unpaid':'Click to mark fully paid';
 $('#money').innerHTML=moneyHtml();const f=$('#ifoot');if(f)f.innerHTML=footHtml(itemsIn());
}
function addItem(){
 const cid=cur!=='all'&&camp(cur)?cur:campList()[0]?.id;
 if(!cid){toast('Create a campaign first');return}
 const i={id:uid(),campaign:cid,name:'',supplier:'',qty:1,price:'',paid:'',created:Date.now(),order:Date.now()};
 put('items',i);const inp=V.querySelector(`tr[data-item="${i.id}"] input[data-k=name]`);if(inp){inp.focus();pop(inp.closest('tr'))}
}

/* ---------- drag and drop on the board (mouse, pen and touch) ---------- */
let drag=null,suppress=false;
function flip(fn){
 if(reduce){fn();return}
 const els=[...V.querySelectorAll('.card:not(.src),.add,.cadd')],before=new Map(els.map(e=>[e,e.getBoundingClientRect()]));
 fn();
 for(const e of els){const a=before.get(e),b=e.getBoundingClientRect(),dx=a.left-b.left,dy=a.top-b.top;
  if(Math.abs(dx)>.5||Math.abs(dy)>.5)e.animate([{transform:`translate(${dx}px,${dy}px)`},{transform:'none'}],{duration:240,easing:EASE})}
}
V.addEventListener('pointerdown',e=>{
 const onBoard=(sec==='camp'&&ctab==='board')||(sec==='daily'&&dview==='board');
 if(!onBoard||e.button>0||drag||e.target.closest('button,input,select,textarea'))return;
 const c=e.target.closest('.card');if(!c)return;
 drag={id:c.dataset.t,el:c,sx:e.clientX,sy:e.clientY,x:e.clientX,y:e.clientY,pid:e.pointerId,on:false,touch:e.pointerType!=='mouse'};
 if(drag.touch){c.classList.add('press');drag.timer=setTimeout(()=>{if(drag&&!drag.on)begin()},260)}
});
function cancelPending(){clearTimeout(drag.timer);drag.el.classList.remove('press');drag=null}
addEventListener('pointermove',e=>{
 if(!drag||e.pointerId!==drag.pid)return;
 drag.x=e.clientX;drag.y=e.clientY;
 if(!drag.on){const d=Math.hypot(drag.x-drag.sx,drag.y-drag.sy);
  if(drag.touch){if(d>10)cancelPending();return}
  if(d<6)return;begin();return}
 move();
});
addEventListener('pointerup',e=>{if(!drag||e.pointerId!==drag.pid)return;drag.on?finish():cancelPending()});
addEventListener('pointercancel',e=>{if(!drag||e.pointerId!==drag.pid)return;if(!drag.on)return cancelPending();if(!drag.touch)finish(true)});
document.addEventListener('touchmove',e=>{if(!drag||!drag.on)return;e.preventDefault();const t=e.touches[0];if(t){drag.x=t.clientX;drag.y=t.clientY;move()}},{passive:false});
document.addEventListener('touchend',()=>{if(drag&&drag.on&&drag.touch)finish()});
document.addEventListener('contextmenu',e=>{if(drag)e.preventDefault()});
function begin(){
 const d=drag,r=d.el.getBoundingClientRect();
 d.on=true;d.el.classList.remove('press');d.ox=d.x-r.left;d.oy=d.y-r.top;
 const g=d.el.cloneNode(true);g.classList.add('lift');g.removeAttribute('tabindex');g.style.width=r.width+'px';
 g.style.transform=`translate(${r.left}px,${r.top}px)`;document.body.append(g);d.g=g;
 requestAnimationFrame(()=>{if(d.g){g.style.rotate='2deg';g.style.scale='1.04'}});
 const ph=document.createElement('div');ph.className='ph';ph.style.height=r.height+'px';
 d.el.before(ph);d.ph=ph;d.el.classList.add('src');d.el.style.display='none';
 document.body.classList.add('dragging');
 if(d.touch&&navigator.vibrate)try{navigator.vibrate(8)}catch(e){}
 d.raf=requestAnimationFrame(tick);move();
}
function colAt(x,y){
 const u=document.elementFromPoint(x,y),c=u&&u.closest('.col[data-col]');if(c)return c;
 for(const c of V.querySelectorAll('.col[data-col]')){const r=c.getBoundingClientRect();if(x>=r.left&&x<=r.right&&y>=r.top-40&&y<=r.bottom+80)return c}
 return null;
}
function move(){
 const d=drag;if(!d||!d.on)return;
 d.g.style.transform=`translate(${d.x-d.ox}px,${d.y-d.oy}px)`;
 const col=colAt(d.x,d.y);
 V.querySelectorAll('.col.over').forEach(c=>c!==col&&c.classList.remove('over'));
 if(!col)return;col.classList.add('over');
 const list=col.querySelector('.cards'),cards=[...list.querySelectorAll('.card')].filter(c=>c!==d.el);
 let ref=null;for(const c of cards){const r=c.getBoundingClientRect();if(d.y<r.top+r.height/2){ref=c;break}}
 ref=ref||list.querySelector('.add,.cadd');
 let n=d.ph.nextElementSibling;while(n===d.el)n=n.nextElementSibling;
 if(d.ph.parentNode===list&&n===ref)return;
 flip(()=>list.insertBefore(d.ph,ref));
}
function tick(){
 const d=drag;if(!d||!d.on)return;
 let moved=false;const cl=v=>Math.max(-18,Math.min(18,v)),b=V.querySelector('.board');
 if(b){const r=b.getBoundingClientRect(),e=70;let vx=0;
  if(d.x<r.left+e)vx=-(r.left+e-d.x)/4;else if(d.x>r.right-e)vx=(d.x-(r.right-e))/4;
  if(vx){const o=b.scrollLeft;b.scrollLeft+=cl(vx);moved=b.scrollLeft!==o}}
 const list=colAt(d.x,d.y)?.querySelector('.cards');
 if(list){const r=list.getBoundingClientRect(),e=60;let vy=0;
  if(d.y<r.top+e)vy=-(r.top+e-d.y)/4;else if(d.y>r.bottom-e)vy=(d.y-(r.bottom-e))/4;
  if(vy){const o=list.scrollTop;list.scrollTop+=cl(vy);moved=moved||list.scrollTop!==o}}
 if(moved)move();
 d.raf=requestAnimationFrame(tick);
}
function finish(cancel){
 const d=drag;drag=null;cancelAnimationFrame(d.raf);clearTimeout(d.timer);
 document.body.classList.remove('dragging');V.querySelectorAll('.col.over').forEach(c=>c.classList.remove('over'));
 suppress=true;setTimeout(()=>suppress=false,80);
 if(!colAt(d.x,d.y))cancel=true; // let go away from the board: the card flies back
 const col=!cancel&&d.ph.isConnected?d.ph.closest('.col'):null;
 let target;
 if(col)target=d.ph.getBoundingClientRect();
 else{d.ph.remove();d.el.style.display='';target=d.el.getBoundingClientRect()}
 const g=d.g;
 const done=()=>{
  g.remove();const t=S.tasks[d.id];
  if(col&&t){
   const k=col.dataset.col,ids=[...col.querySelectorAll('.cards>.card,.cards>.ph')].filter(n=>n!==d.el).map(n=>n===d.ph?d.id:n.dataset.t).filter(id=>S.tasks[id]);
   const inOrder=ids.every((id,i)=>!i||ord(S.tasks[ids[i-1]])<ord(S.tasks[id]));
   const isD=t.kind==='daily',was=isD?bucket(t):t.status,changed=was!==k||!inOrder;
   d.ph.remove();d.el.style.display='';d.el.classList.remove('src');
   if(changed){
    if(isD)moveToCat(t,k);else setStatus(t,k);skipPop=t.id;
    const dirty=inOrder?[t]:ids.map((id,i)=>{const x=S.tasks[id];if(x.order===(i+1)*1024&&x!==t)return null;x.order=(i+1)*1024;return x}).filter(Boolean);
    if(!dirty.includes(t))dirty.push(t);
    dirty.forEach((x,i)=>put('tasks',x,i<dirty.length-1));
    if(k==='done'&&was!=='done')toast(`“${t.title||'Task'}” is done`);
   }else if(heldRender){heldRender=false;renderView()}
  }else{d.el.classList.remove('src');if(heldRender){heldRender=false;renderView()}}
 };
 if(reduce){done();return}
 g.style.transition='transform .28s cubic-bezier(.32,.72,0,1),rotate .28s,scale .28s,box-shadow .28s';
 g.style.transform=`translate(${target.left}px,${target.top}px)`;g.style.rotate='0deg';g.style.scale='1';g.style.boxShadow='var(--sh1)';
 let fired=false;const end=()=>{if(fired)return;fired=true;done()};
 g.addEventListener('transitionend',e=>{if(e.propertyName==='transform')end()});setTimeout(end,340);
}

/* ---------- task drawer ---------- */
[...$('.dbody').children].forEach((c,i)=>c.style.setProperty('--i',Math.min(i,12)));
let statKind='';
function buildStat(kind){if(statKind===kind)return;statKind=kind;
 $('#t-status').innerHTML='<i class="pill"></i>'+(kind==='daily'?ST_DAILY:ST).map(([k,n,c])=>`<button type="button" data-s="${k}"><span class="dot" style="background:${c}"></span>${n}</button>`).join('');
 $('#t-status').style.gridTemplateColumns=kind==='daily'?'repeat(2,minmax(0,1fr))':''}
function statPill(){const b=$('#t-status button.on'),p=$('#t-status .pill');if(!b||!p)return;p.style.width=b.offsetWidth+'px';p.style.height=b.offsetHeight+'px';p.style.transform=`translate(${b.offsetLeft}px,${b.offsetTop}px)`}
function newTask(status,col,title){
 const isDaily=sec==='daily',c=!isDaily&&cur!=='all'&&camp(cur)?cur:'';
 const t={id:uid(),kind:isDaily?'daily':'campaign',title:'',desc:'',status:status||'todo',priority:'med',due:isDaily?(dview==='board'?today():day):'',time:'',assignee:'',tags:[],campaign:c,cat:'',checklist:[],media:[],notes:[],created:Date.now(),order:Date.now()};
 if(isDaily&&col)moveToCat(t,col);if(title)t.title=title;
 S.tasks[t.id]=t;openTask(t.id);setTimeout(()=>{const e=$('#t-title');e.focus({preventScroll:true});e.setSelectionRange(e.value.length,e.value.length)},320);
}
const sig={ck:'',m:'',n:'',co:''};
function openTask(id){
 const t=S.tasks[id];if(!t)return;openId=id;sig.ck=sig.m=sig.n=sig.co='';
 const isDaily=t.kind==='daily';
 buildStat(t.kind);
 $('#t-campaign').hidden=isDaily;$('#t-cat').hidden=!isDaily;
 $('#t-cat').innerHTML='<option value="">Sort by date (Today, Tomorrow, Later)</option>'+userCats().map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
 $('#t-cat').value=t.cat&&userCats().some(c=>c.id===t.cat)?t.cat:'';
 $('#t-time-w').style.display=isDaily?'':'none';$('#t-due-l').textContent=isDaily?'Date':'Due date';
 $('#t-campaign').innerHTML='<option value="">No campaign</option>'+campList().map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
 $('#t-campaign').value=t.campaign&&camp(t.campaign)?t.campaign:'';
 $('#t-title').value=t.title||'';$('#t-desc').value=t.desc||'';$('#t-priority').value=t.priority||'med';
 $('#t-due').value=t.due||'';$('#t-time').value=t.time||'';$('#t-assignee').value=t.assignee||'';$('#t-tags').value=(t.tags||[]).join(', ');
 $('.dbody').scrollTop=0;
 refreshDrawer();fit();
 $('#drawer').classList.add('on');$('#drawer').setAttribute('aria-hidden','false');$('#scrim').classList.add('on');
 requestAnimationFrame(statPill);
}
let dt=null;
function saveOpen(now){clearTimeout(dt);const go=()=>{dt=null;const t=S.tasks[openId];if(t)put('tasks',t)};now?go():dt=setTimeout(go,600)}
function hideDrawer(){openId=null;$('#drawer').classList.remove('on');$('#drawer').setAttribute('aria-hidden','true');$('#scrim').classList.remove('on')}
function closeTask(){
 if(!openId)return;
 const id=openId,t=S.tasks[id],had=dt!==null;
 if(t&&!t.title.trim()&&!t.desc.trim()&&!(t.media||[]).length&&!(t.checklist||[]).length&&!(t.costs||[]).length&&!(t.notes||[]).length){clearTimeout(dt);dt=null;delete S.tasks[id];save()}
 else if(had)saveOpen(true);
 hideDrawer();render();
}
function costRows(t){
 const cu=taskCur(t),ls=t.costs||[];
 return (ls.length?`<div class="co-h"><span>Item</span><span>Price per unit</span><span>Qty</span><span>Total</span><span></span></div>`:'')+ls.map(l=>`<div class="co-row" data-line="${esc(l.id)}"><input data-co="name" value="${esc(l.name)}" placeholder="Item" aria-label="Item"><label class="co-f co-p"><small>Price per unit</small><input data-co="price" inputmode="decimal" value="${esc(l.price??'')}" placeholder="0.00" aria-label="Price per unit"></label><label class="co-f co-q"><small>Qty</small><input data-co="qty" inputmode="decimal" value="${esc(l.qty??'')}" placeholder="1" aria-label="Quantity"></label><b class="co-t">${esc(money(lineTotal(l),cu))}</b><button type="button" class="icon sm" data-cox="${esc(l.id)}" aria-label="Remove line">${I.x}</button></div>`).join('')
  +(ls.length?`<div class="co-sum"><span>Task total</span><b id="co-total">${esc(money(taskCost(t),cu))}</b></div>`:'<p class="cempty">Add what this task needs: an item, its price per unit and how many.</p>');
}
function refreshCosts(t,force){
 const key=JSON.stringify((t.costs||[]).map(l=>l.id))+taskCur(t);
 if(force||key!==sig.co){sig.co=key;$('#costs').innerHTML=costRows(t)}
 else{const cu=taskCur(t);for(const l of t.costs||[]){const r=$('#costs').querySelector(`[data-line="${CSS.escape(l.id)}"] .co-t`);if(r)r.textContent=money(lineTotal(l),cu)}const e=$('#co-total');if(e)e.textContent=money(taskCost(t),cu)}
 $('#co-n').textContent=(t.costs||[]).length?money(taskCost(t),taskCur(t)):'';$('#co-cur').textContent=taskCur(t);
}
function refreshDrawer(){
 const t=S.tasks[openId];if(!t){hideDrawer();return}
 refreshCosts(t);
 $('#t-status').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.s===(t.status==='done'||t.kind!=='daily'?t.status||'todo':'todo')));statPill();
 const ck=t.checklist||[],cd=ck.filter(x=>x.done).length;
 $('#ck-n').textContent=ck.length?`${cd} of ${ck.length}`:'';
 $('#ck-bar').style.display=ck.length?'':'none';$('#ck-bar b').style.width=(ck.length?cd/ck.length*100:0)+'%';
 const ae=document.activeElement,typing=ae&&ae.closest&&ae.closest('#ck')&&ae.classList.contains('tx'),s1=JSON.stringify(ck);
 if(!typing&&s1!==sig.ck){sig.ck=s1;$('#ck').innerHTML=ck.map((x,i)=>`<div class="ck ${x.done?'dn':''}"><input type="checkbox" data-i="${i}" ${x.done?'checked':''} aria-label="Done"><input class="tx" data-ci="${i}" value="${esc(x.t)}" aria-label="Step"><button type="button" class="icon sm" data-cx="${i}" aria-label="Remove step">${I.x}</button></div>`).join('')}
 const md=t.media||[],s2=JSON.stringify(md.map(m=>m.id+murl(m).length))+uploading.size;$('#m-n').textContent=md.length||'';
 if(s2!==sig.m){sig.m=s2;$('#media').innerHTML=md.map((m,i)=>{const u=murl(m);return okUrl(u)?`<div class="mi">${m.type==='video'?`<video src="${esc(u)}#t=0.1" muted preload="metadata" playsinline></video><span class="vt">Video</span>`:`<img src="${esc(u)}" alt="${esc(m.name||'')}" loading="lazy">`}<button class="op" data-mo="${i}" aria-label="Open ${esc(m.name||'file')}"></button><button class="x" type="button" data-mx="${i}" aria-label="Remove file">${I.x}</button></div>`:''}).join('')+[...uploading].map(()=>'<div class="mi up"><div class="spin"></div></div>').join('')}
 const ns=t.notes||[],showH=$('#h-show').checked,s3=JSON.stringify([ns,showH?t.log:0,t.created]);$('#n-n').textContent=ns.length||'';
 if(s3!==sig.n){sig.n=s3;
  const ev=[...ns.map(n=>({...n,c:1})),...(showH?[...(t.log||[]),...(t.created?[{at:t.created,t:'Task created'}]:[])]:[])].sort((a,b)=>b.at-a.at);
  $('#notes').innerHTML=ev.length?ev.map(n=>n.c?`<div class="note"><small><span>${I.clock}${esc(fwhen(n.at))}</span><button type="button" class="icon sm" data-nx="${esc(n.id)}" aria-label="Delete comment">${I.x}</button></small><p>${esc(n.t)}</p></div>`
   :`<div class="hist"><i></i><span>${esc(n.t)}</span><time>${esc(fwhen(n.at))}</time></div>`).join(''):'<p class="cempty">No comments yet. Post updates here to keep a record of what happened.</p>'}
 $('#t-meta').textContent=t.created?`Created ${ftime(t.created)}`+(t.updated&&t.updated-t.created>60000?` · Updated ${ftime(t.updated)}`:''):'';
}
const fit=()=>{const e=$('#t-title');e.style.height='auto';e.style.height=e.scrollHeight+'px'};

/* ---------- media ---------- */
const uploading=new Set();
async function addFiles(files){
 const id=openId;if(!id)return;
 for(const f of files){
  if(!/^(image|video)\//.test(f.type)){toast(`${f.name} isn’t an image or video`);continue}
  const type=f.type.startsWith('video')?'video':'image',tok={};uploading.add(tok);refreshDrawer();
  try{let m;
   if(idb){const fid=uid();await iset('files',fid,f);blobUrls.set(fid,URL.createObjectURL(f));m={id:fid,file:true,type,name:f.name,size:f.size,mime:f.type}}
   else{if(f.size>4e6)throw new Error(`${f.name} is over 4 MB`);m={id:uid(),url:await readURL(f),type,name:f.name}}
   uploading.delete(tok);
   const t=S.tasks[id];if(t){t.media=[...(t.media||[]),m];put('tasks',t);if(openId===id)pop($('#media .mi:last-of-type'))}
  }catch(e){uploading.delete(tok);toast(e?.name==='QuotaExceededError'?'This browser is out of space for files':(e?.message||'Upload failed'))}
  if(openId)refreshDrawer();
 }
}
let lbList=[],lbI=0;
function showLb(i){lbI=(i+lbList.length)%lbList.length;const m=lbList[lbI],u=m&&murl(m);if(!okUrl(u))return;
 $('#lb-st').innerHTML=m.type==='video'?`<video src="${esc(u)}" controls autoplay playsinline></video>`:`<img src="${esc(u)}" alt="${esc(m.name||'')}">`;
 $('#lb-cap').textContent=(m.name||'')+(lbList.length>1?`  ·  ${lbI+1} of ${lbList.length}`:'');
 $('#lb-p').style.display=$('#lb-n').style.display=lbList.length>1?'':'none';$('#lb').classList.add('on');$('#lb').setAttribute('aria-hidden','false')}
function hideLb(){$('#lb').classList.remove('on');$('#lb').setAttribute('aria-hidden','true');const v=$('#lb video');if(v)v.pause();setTimeout(()=>{if(!$('#lb').classList.contains('on'))$('#lb-st').innerHTML=''},260)}

/* ---------- campaigns ---------- */
$('#c-cur').innerHTML=CURS.map(c=>`<option value="${c}">${c}</option>`).join('');
function openCamp(id){
 editC=id||null;const c=id?camp(id):null;
 $('#cf-h').textContent=c?'Edit campaign':'New campaign';$('#c-save').textContent=c?'Save changes':'Create campaign';
 $('#c-name').value=c?.name||'';$('#c-desc').value=c?.desc||'';$('#c-goal').value=c?.goal||'';$('#c-start').value=c?.start||'';$('#c-end').value=c?.end||'';
 $('#c-budget').value=c?.budget??'';$('#c-cur').value=c?.currency||S.meta.currency||'USD';
 pickCol=c?okCol(c.color):COLS[campList().length%COLS.length];drawSw();
 $('#c-del').style.display=c?'':'none';openModal('#cm');setTimeout(()=>$('#c-name').focus(),60);
}
function drawSw(){$('#c-sw').innerHTML=COLS.map(c=>`<button type="button" data-sw="${c}" class="${c===pickCol?'on':''}" style="background:${c}" aria-label="Colour ${c}"></button>`).join('')}
const openModal=s=>{$(s).classList.add('on');$(s).setAttribute('aria-hidden','false')};
const closeModal=s=>{$(s).classList.remove('on');$(s).setAttribute('aria-hidden','true')};
$('#cf').addEventListener('submit',e=>{e.preventDefault();
 const name=$('#c-name').value.trim();if(!name)return;
 const c=editC&&camp(editC)?{...camp(editC)}:{id:uid(),created:Date.now()};
 Object.assign(c,{name,desc:$('#c-desc').value.trim(),goal:$('#c-goal').value.trim(),start:$('#c-start').value,end:$('#c-end').value,color:pickCol,
  budget:$('#c-budget').value===''?'':num($('#c-budget').value),currency:$('#c-cur').value});
 S.meta.currency=c.currency;
 closeModal('#cm');if(!editC){sec='camp';cur=c.id;saveUi()}put('campaigns',c);if(!editC)toast('Campaign created');
});
$('#c-del').onclick=async()=>{const c=camp(editC);if(!c)return;
 const ts=Object.values(S.tasks).filter(t=>t.campaign===c.id).map(t=>({...t})),its=Object.values(S.items).filter(i=>i.campaign===c.id).map(i=>({...i}));
 closeModal('#cm');
 for(const t of ts)delete S.tasks[t.id];for(const i of its)delete S.items[i.id];delete S.campaigns[c.id];save();cur='all';saveUi();render();
 toast(`Deleted “${c.name}”`,()=>{S.campaigns[c.id]=c;for(const t of ts)S.tasks[t.id]=t;for(const i of its)S.items[i.id]=i;save();sec='camp';cur=c.id;saveUi();render()})};
$('#c-cancel').onclick=()=>closeModal('#cm');

function loadExample(){
 const c={id:uid(),created:Date.now(),name:'Spring product launch',desc:'Launch the new collection across social, email and the website.',goal:'2,000 pre-orders in the first week',start:addDays(-10),end:addDays(24),color:'#2f5bff',budget:5000,currency:S.meta.currency||'USD'};
 let n=0;
 const mk=(title,status,priority,due,assignee,tags,desc,checklist=[])=>({id:uid(),kind:'campaign',title,status,priority,due:due===null?'':addDays(due),time:'',assignee,tags,desc,campaign:c.id,checklist:checklist.map(([t,d])=>({t,done:!!d})),media:[],notes:[],created:Date.now(),order:Date.now()+(n++)});
 const ts=[
  mk('Write the launch brief','done','high',-6,'Sara Kim',['strategy'],'One page: audience, message, channels and the offer.',[['Audience and message',1],['Channel plan',1],['Sign-off from leads',1]]),
  mk('Shoot product photos','review','high',-1,'Leo Grant',['content','photo'],'Studio shoot for all six products, plus three lifestyle shots.',[['Book studio',1],['Shot list',1],['Retouch selects',0]]),
  mk('Teaser video for Reels and TikTok','doing','urgent',3,'Maya Ortiz',['video','social'],'15-second vertical teaser. Product reveal in the last 3 seconds.',[['Storyboard',1],['Edit first cut',0],['Captions and music',0]]),
  mk('Landing page copy','doing','med',5,'Sara Kim',['web'],'Hero line, three benefits, FAQ and the pre-order button.'),
  mk('Paid ads budget plan','todo','high',2,'Omar Haddad',['ads'],'Split between Meta and Google, with daily caps for launch week.'),
  mk('Email sequence: 3 sends','todo','med',8,'Omar Haddad',['email'],'Teaser, launch day and last-chance reminder.',[['Teaser',0],['Launch day',0],['Last chance',0]])
 ];
 ts[2].notes=[{id:uid(),t:'First cut is ready for review tomorrow morning.',at:Date.now()-3600e3}];
 const it=(name,supplier,qty,price,paid)=>({id:uid(),campaign:c.id,name,supplier,qty,price,paid,created:Date.now(),order:Date.now()+(n++)});
 const items=[it('Photo studio rental (1 day)','Northlight Studio',1,450,450),it('Product samples','Main warehouse',12,35,200),it('Gift boxes for creators','PackRight',20,18,0),it('Meta and Google ads','Ad platforms',1,1500,500)];
 S.campaigns[c.id]=c;for(const t of ts)S.tasks[t.id]=t;for(const i of items)S.items[i.id]=i;save();
 sec='camp';cur=c.id;saveUi();render();toast('Example campaign added');
}

/* ---------- reorder daily columns by dragging their header ---------- */
let cdrag=null;
V.addEventListener('pointerdown',e=>{
 if(sec!=='daily'||dview!=='board'||e.button>0||drag||cdrag)return;
 const h=e.target.closest('.dboard .col.tall .ch');if(!h||e.target.closest('button,input,select,textarea'))return;
 const col=h.closest('.col');
 cdrag={col,id:col.dataset.col,sx:e.clientX,sy:e.clientY,x:e.clientX,pid:e.pointerId,on:false,touch:e.pointerType!=='mouse'};
 if(cdrag.touch){col.classList.add('cpress');cdrag.timer=setTimeout(()=>{if(cdrag&&!cdrag.on)cBegin()},300)}
});
function cCancelPending(){clearTimeout(cdrag.timer);cdrag.col.classList.remove('cpress');cdrag=null}
addEventListener('pointermove',e=>{
 if(!cdrag||e.pointerId!==cdrag.pid)return;cdrag.x=e.clientX;
 if(!cdrag.on){const d=Math.hypot(e.clientX-cdrag.sx,e.clientY-cdrag.sy);if(cdrag.touch){if(d>10)cCancelPending();return}if(d<6)return;cBegin();return}
 cMove();
});
addEventListener('pointerup',e=>{if(!cdrag||e.pointerId!==cdrag.pid)return;cdrag.on?cFinish():cCancelPending()});
addEventListener('pointercancel',e=>{if(!cdrag||e.pointerId!==cdrag.pid)return;if(!cdrag.on)return cCancelPending();if(!cdrag.touch)cFinish()});
document.addEventListener('touchmove',e=>{if(!cdrag||!cdrag.on)return;e.preventDefault();const t=e.touches[0];if(t){cdrag.x=t.clientX;cMove()}},{passive:false});
document.addEventListener('touchend',()=>{if(cdrag&&cdrag.on&&cdrag.touch)cFinish()});
function cBegin(){
 const d=cdrag,r=d.col.getBoundingClientRect();d.on=true;d.col.classList.remove('cpress');d.col.classList.add('cdrag');
 d.gx=d.x-r.left;document.body.classList.add('dragging','coldrag');
 if(d.touch&&navigator.vibrate)try{navigator.vibrate(8)}catch(e){}
 d.raf=requestAnimationFrame(cTick);cMove();
}
function cPlace(){const d=cdrag;d.col.style.transform='none';const n=d.col.getBoundingClientRect();d.col.style.transform=`translateX(${d.x-d.gx-n.left}px) rotate(1deg)`}
function cMove(){
 const d=cdrag;if(!d||!d.on)return;
 const board=d.col.parentNode,others=[...board.querySelectorAll('.col.tall')].filter(c=>c!==d.col);
 let ref=board.querySelector('.addcol');
 for(const c of others){const r=c.getBoundingClientRect();if(d.x<r.left+r.width/2){ref=c;break}}
 if(d.col.nextElementSibling!==ref){
  const before=new Map(others.map(c=>[c,c.getBoundingClientRect().left]));
  board.insertBefore(d.col,ref);
  if(!reduce)for(const c of others){const dx=before.get(c)-c.getBoundingClientRect().left;if(Math.abs(dx)>.5)c.animate([{transform:`translateX(${dx}px)`},{transform:'none'}],{duration:260,easing:EASE})}
 }
 cPlace();
}
function cTick(){
 const d=cdrag;if(!d||!d.on)return;
 const b=V.querySelector('.board');if(b){const r=b.getBoundingClientRect(),e=80;let vx=0;
  if(d.x<r.left+e)vx=-(r.left+e-d.x)/4;else if(d.x>r.right-e)vx=(d.x-(r.right-e))/4;
  if(vx){const o=b.scrollLeft;b.scrollLeft+=Math.max(-20,Math.min(20,vx));if(b.scrollLeft!==o)cMove()}}
 d.raf=requestAnimationFrame(cTick);
}
function cFinish(){
 const d=cdrag;cdrag=null;cancelAnimationFrame(d.raf);clearTimeout(d.timer);
 document.body.classList.remove('dragging','coldrag');suppress=true;setTimeout(()=>suppress=false,80);
 const ids=[...d.col.parentNode.querySelectorAll('.col.tall')].map(c=>c.dataset.col),was=allCats().map(c=>c.id);
 const end=()=>{d.col.classList.remove('cdrag');d.col.style.transition='';d.col.style.transform='';
  if(J(ids)!==J(was))setColOrder(ids);else if(heldRender){heldRender=false;renderView()}};
 if(reduce){end();return}
 d.col.style.transition='transform .28s cubic-bezier(.32,.72,0,1)';d.col.style.transform='none';
 let fired=false;const go=()=>{if(!fired){fired=true;end()}};d.col.addEventListener('transitionend',go,{once:true});setTimeout(go,320);
}

/* ---------- daily categories: menu, rename, add, delete ---------- */
const CM=$('#cmenu');
function openCatMenu(btn){
 const id=btn.dataset.cmenu;if(!userCats().some(c=>c.id===id))return;
 if(!CM.hidden&&CM.dataset.id===id){closeCatMenu();return}
 const ids=allCats().map(c=>c.id),i=ids.indexOf(id),n=ids.length;
 CM.innerHTML=[['rename','Rename'],i>0&&['left','Move left'],i<n-1&&['right','Move right'],['delete','Delete category']].filter(Boolean)
  .map(([k,l])=>`<button type="button" data-cm="${k}" data-id="${esc(id)}" class="${k==='delete'?'danger':''}">${l}</button>`).join('');
 CM.dataset.id=id;CM.hidden=false;
 const r=btn.getBoundingClientRect(),w=CM.offsetWidth;
 CM.style.left=Math.max(8,Math.min(innerWidth-w-8,r.right-w))+'px';CM.style.top=(r.bottom+6)+'px';
 if(!reduce)CM.animate([{opacity:0,transform:'translateY(-4px) scale(.97)'},{opacity:1,transform:'none'}],{duration:180,easing:EASE});
 CM.querySelector('button').focus();
}
function closeCatMenu(){CM.hidden=true;CM.dataset.id=''}
function catAction(k,id){
 closeCatMenu();const list=userCats(),i=list.findIndex(c=>c.id===id);if(i<0)return;
 if(k==='rename'){renaming=id;renderView();return}
 if(k==='left'||k==='right'){const ids=allCats().map(c=>c.id),a=ids.indexOf(id),j=k==='left'?a-1:a+1;if(j<0||j>=ids.length)return;[ids[a],ids[j]]=[ids[j],ids[a]];setColOrder(ids);return}
 if(k==='delete'){
  const c=list[i],moved=daily().filter(t=>t.cat===id);
  list.splice(i,1);for(const t of moved){t.cat='';t.updated=Date.now()}save();render();
  toast(`Deleted “${c.name}”${moved.length?`, its tasks are back under their dates`:''}`,()=>{userCats().splice(Math.min(i,userCats().length),0,c);for(const t of moved)t.cat=id;save();render()});
 }
}
function finishRename(keep){
 if(!renaming)return;const c=userCats().find(x=>x.id===renaming),i=$('#cren');
 if(keep&&c&&i&&i.value.trim())c.name=i.value.trim().slice(0,40);
 renaming=null;save();render();
}
V.addEventListener('keydown',e=>{if(e.target.id!=='cren')return;if(e.key==='Enter'){e.preventDefault();finishRename(true)}else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();finishRename(false)}});
V.addEventListener('focusout',e=>{if(e.target.id==='cren')setTimeout(()=>{if(renaming&&document.activeElement?.id!=='cren')finishRename(true)},0)});
function addCat(name){
 const c={id:'c'+uid(),name:name.slice(0,40),color:COLS[(userCats().length+1)%COLS.length]};
 userCats().push(c);save();render();
 const b=V.querySelector('.board');if(b&&!reduce)b.scrollTo({left:b.scrollWidth,behavior:'smooth'});
 toast(`Added “${c.name}”`);
}

/* ---------- daily actions ---------- */
function addDaily(title,time){
 const t={id:uid(),kind:'daily',title,desc:'',status:'todo',priority:'med',due:day,time:time||'',assignee:'',tags:[],campaign:'',checklist:[],media:[],notes:[],created:Date.now(),order:Date.now()};
 put('tasks',t);
}

/* ---------- Excel report ---------- */
let xl=null;
function loadXLSX(){return xl||(xl=new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';s.onload=()=>window.XLSX?ok(window.XLSX):no(new Error('Excel library failed to start'));s.onerror=()=>{xl=null;no(new Error('Could not load the Excel tool. Check your internet connection.'))};document.head.append(s)}))}
function openExport(){
 $('#x-camp').innerHTML='<option value="all">All campaigns</option>'+campList().map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
 $('#x-camp').value=sec==='camp'&&cur!=='all'?cur:'all';
 const d=sec==='daily';$('#x-tasks').checked=!d;$('#x-items').checked=!d;$('#x-daily').checked=d;
 openModal('#xm');loadXLSX().catch(()=>{});
}
async function exportExcel(){
 const inc={tasks:$('#x-tasks').checked,items:$('#x-items').checked,daily:$('#x-daily').checked};
 if(!inc.tasks&&!inc.items&&!inc.daily){toast('Tick at least one thing to include');return}
 const btn=$('#x-go');btn.disabled=true;btn.textContent='Preparing…';
 try{
  const X=await loadXLSX(),wb=X.utils.book_new(),cid=$('#x-camp').value,range=$('#x-range').value;
  const camps=cid==='all'?campList():[camp(cid)].filter(Boolean),ids=new Set(camps.map(c=>c.id)),cname=id=>camp(id)?.name||'';
  const add=(name,rows,widths,moneyCols=[],pctCols=[])=>{const ws=X.utils.aoa_to_sheet(rows);ws['!cols']=widths.map(w=>({wch:w}));
   const r=X.utils.decode_range(ws['!ref']);
   for(let y=1;y<=r.e.r;y++){for(const c of moneyCols){const a=X.utils.encode_cell({r:y,c});if(ws[a]&&ws[a].t==='n')ws[a].z='#,##0.00'}for(const c of pctCols){const a=X.utils.encode_cell({r:y,c});if(ws[a]&&ws[a].t==='n')ws[a].z='0%'}}
   if(rows.length>1)ws['!autofilter']={ref:X.utils.encode_range({s:{r:0,c:0},e:{r:0,c:rows[0].length-1}})};
   X.utils.book_append_sheet(wb,ws,name)};
  const tasks=campTasks().filter(t=>ids.has(t.campaign)).sort((a,b)=>cname(a.campaign).localeCompare(cname(b.campaign))||stI[a.status]-stI[b.status]||byOrd(a,b));
  const costTasks=[];
  const items=Object.values(S.items).filter(i=>ids.has(i.campaign)).sort((a,b)=>cname(a.campaign).localeCompare(cname(b.campaign))||byOrd(a,b));
  if((inc.tasks||inc.items)&&camps.length){
   const rows=[['Campaign','Start','End','Goal','Currency','Budget','Tasks','Done','Progress','Task costs','Items cost','Campaign total','Items paid','Items still to pay','Budget left']];
   for(const c of camps){const ts=tasks.filter(t=>t.campaign===c.id),d=ts.filter(t=>t.status==='done').length,k=campCalc(c);
    rows.push([c.name,c.start||'',c.end||'',c.goal||'',k.cur,k.budget||'',ts.length,d,ts.length?d/ts.length:0,k.tasks,k.items,k.total,k.paid,k.due,k.budget?k.left:''])}
   add('Summary',rows,[28,12,12,30,9,12,7,7,9,13,13,14,13,15,13],[5,9,10,11,12,13,14],[8]);
  }
  if(inc.tasks){
   const rows=[['Campaign','Task','Status','Priority','Due date','Assignee','Tags','Checklist','Description','Notes','Files','Created']];
   for(const t of tasks){const ck=t.checklist||[];rows.push([cname(t.campaign),t.title||'Untitled task',STN[t.status]||'To do',PRN[t.priority]||'Medium',t.due||'',t.assignee||'',(t.tags||[]).join(', '),ck.length?`${ck.filter(x=>x.done).length}/${ck.length}`:'',t.desc||'',(t.notes||[]).map(n=>n.t).join(' | '),(t.media||[]).length||'',t.created?dstr(new Date(t.created)):''])}
   rows[0].push('Cost','Currency');tasks.forEach((t,i)=>rows[i+1].push(taskCost(t),taskCur(t)));
   add('Campaign tasks',rows,[24,36,12,10,12,16,18,10,50,40,6,12,12,9],[12]);
  }
  if(inc.items){
   const rows=[['Campaign','Item','Supplier','Quantity','Unit price','Total','Paid','Still to pay','Payment status','Currency']];
   for(const i of items){const t=itemTotal(i),p=num(i.paid);rows.push([cname(i.campaign),i.name||'',i.supplier||'',num(i.qty),num(i.price),t,p,Math.max(t-p,0),PAYN[payState(i)],camp(i.campaign)?.currency||'USD'])}
   const cs=new Set(items.map(i=>camp(i.campaign)?.currency||'USD'));
   if(items.length&&cs.size===1){const t=items.reduce((s,i)=>s+itemTotal(i),0),p=items.reduce((s,i)=>s+num(i.paid),0);rows.push([]);rows.push(['Total','','','','',t,p,Math.max(t-p,0),'',[...cs][0]])}
   add('Items & payments',rows,[24,32,22,9,12,13,13,13,14,9],[4,5,6,7]);
  }
  if(inc.daily){
   const t=today(),wk=new Set(weekDays(t)),mo=t.slice(0,7);
   const ds=daily().filter(x=>range==='all'||(range==='week'?wk.has(x.due):(x.due||'').startsWith(mo))).sort((a,b)=>(a.due||'').localeCompare(b.due||'')||(a.time||'99').localeCompare(b.time||'99'));
   const rows=[['Date','Day','Time','Task','Status','Priority','Assignee','Tags','Checklist','Description']];
   for(const x of ds){const ck=x.checklist||[];rows.push([x.due||'',isDate(x.due)?pdate(x.due).toLocaleDateString(undefined,{weekday:'long'}):'',x.time||'',x.title||'Untitled task',x.status==='done'?'Done':(late(x)?'Overdue':'To do'),PRN[x.priority]||'Medium',x.assignee||'',(x.tags||[]).join(', '),ck.length?`${ck.filter(c=>c.done).length}/${ck.length}`:'',x.desc||''])}
   rows[0].push('Cost');ds.forEach((x,i)=>rows[i+1].push(taskCost(x)));
   add('Daily tasks',rows,[12,11,7,40,10,10,16,18,10,50,12],[10]);
   costTasks.push(...ds);
  }
  if(inc.tasks)costTasks.push(...tasks);
  const lines=[['Where','Task','Item','Price per unit','Quantity','Line total','Currency']];
  for(const t of costTasks)for(const l of t.costs||[])lines.push([t.kind==='daily'?'Daily tasks':cname(t.campaign),t.title||'Untitled task',l.name||'',num(l.price),num(l.qty),lineTotal(l),taskCur(t)]);
  if(lines.length>1)add('Task costs',lines,[24,36,30,14,10,14,9],[3,5]);
  if(!wb.SheetNames.length){toast('Nothing to export yet');return}
  const label=cid!=='all'&&camp(cid)?camp(cid).name:'report';
  X.writeFile(wb,`Flowboard ${label} ${today()}.xlsx`.replace(/[\\/:*?"<>|]/g,'-'));
  closeModal('#xm');toast('Excel report downloaded');
 }catch(e){toast(e?.message||'Could not make the report')}
 finally{btn.disabled=false;btn.textContent='Download Excel file'}
}

/* ---------- backup and restore ---------- */
function download(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
async function backup(){
 const b=$('#backup');b.disabled=true;b.textContent='Saving…';
 try{
  const files={};
  if(idb)for(const t of Object.values(S.tasks))for(const m of t.media||[])if(m.file&&!files[m.id]){const blob=await iget('files',m.id);if(blob)files[m.id]=await readURL(blob)}
  S.meta.lastBackup=Date.now();flushSave();
  download(new Blob([JSON.stringify({app:'flowboard',v:DATA_VERSION,exported:new Date().toISOString(),state:S,files})],{type:'application/json'}),`flowboard-backup-${today()}.json`);
  renderNav();toast('Backup downloaded. Keep it somewhere safe.');
 }catch(e){toast('Backup failed: '+(e?.message||'unknown error'))}
 finally{b.disabled=false;b.textContent='Backup'}
}
async function restore(file){
 let d;try{d=JSON.parse(await file.text())}catch(e){toast('That file isn’t a Flowboard backup');return}
 if(!d||d.app!=='flowboard'||!d.state){toast('That file isn’t a Flowboard backup');return}
 const inc=migrate(d.state),nc=Object.keys(inc.campaigns).length,nt=Object.keys(inc.tasks).length,ni=Object.keys(inc.items).length;
 const when=d.exported?new Date(d.exported).toLocaleDateString(undefined,{year:'numeric',month:'long',day:'numeric'}):'an unknown date';
 if(!await ask('Restore this backup?',`It has ${nc} campaign${nc===1?'':'s'}, ${nt} task${nt===1?'':'s'} and ${ni} item${ni===1?'':'s'}, saved on ${when}. They’ll be added to what’s here. Anything in both is replaced by the backup’s version; nothing else is removed.`,'Restore'))return;
 try{
  for(const [id,url] of Object.entries(d.files||{})){
   if(typeof url!=='string'||!/^data:(image|video)\//.test(url))continue;
   const blob=await (await fetch(url)).blob();
   if(idb)await iset('files',id,blob);
   if(blobUrls.has(id))URL.revokeObjectURL(blobUrls.get(id));blobUrls.set(id,URL.createObjectURL(blob));
  }
  for(const k of ['campaigns','tasks','items'])Object.assign(S[k],inc[k]);
  flushSave();render();toast('Backup restored');
 }catch(e){toast('Restore failed: '+(e?.message||'unknown error'))}
}

/* ---------- sync across devices: a private GitHub repository ----------
   The repo holds flowboard.json (tasks, campaigns, items, categories) and files/<id>
   for images and videos. Each device keeps its full copy in IndexedDB and merges
   changes record by record against the last version it synced ("syncbase"). */
const GH='https://api.github.com',SYNC_FILE='flowboard.json',MAX_UP=25e6;
let cfg=null;try{cfg=JSON.parse(localStorage.getItem('fb-sync')||'null')}catch(e){}
const cfgOk=()=>!!(cfg&&cfg.repo&&cfg.token&&idb);
var applying=false;let syncing=false,again=false,syncT=null,lastSync=0,syncErr='',skippedBig=new Set();
function syncSoon(ms){if(!cfgOk()||!ready)return;clearTimeout(syncT);syncT=setTimeout(runSync,ms??3000)}
class GhErr extends Error{constructor(m,s){super(m);this.status=s}}
async function gh(path,o={}){
 let r;
 try{r=await fetch(GH+'/repos/'+cfg.repo+path,{method:o.method||'GET',cache:'no-store',body:o.body?JSON.stringify(o.body):undefined,
  headers:{Authorization:'Bearer '+cfg.token,Accept:o.raw?'application/vnd.github.raw':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28',...(o.body?{'Content-Type':'application/json'}:{})}})}
 catch(e){throw new GhErr('offline',0)}
 if(r.status===401)throw new GhErr('The token was not accepted. It may have expired: open Sync and paste a new one.',401);
 if(r.status===403&&r.headers.get('x-ratelimit-remaining')==='0')throw new GhErr('GitHub asked Flowboard to slow down. It will try again shortly.',429);
 if(r.status===403||(r.status===404&&o.need))throw new GhErr('This token can’t reach '+cfg.repo+'. Check the repository name, and that the token has Contents: Read and write for it.',r.status);
 return r;
}
const b64e=s=>{const b=new TextEncoder().encode(s);let o='';for(let i=0;i<b.length;i+=0x8000)o+=String.fromCharCode.apply(null,b.subarray(i,i+0x8000));return btoa(o)};
const b64d=s=>new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g,'')),c=>c.charCodeAt(0)));
const blob64=b=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]||'');r.onerror=()=>no(r.error);r.readAsDataURL(b)});
async function readRemote(){
 const r=await gh('/contents/'+SYNC_FILE);
 if(r.status===404)return{sha:null,data:null};
 if(!r.ok)throw new GhErr('GitHub error '+r.status,r.status);
 const j=await r.json();let text;
 if(j.encoding==='base64'&&j.content)text=b64d(j.content);
 else{const x=await gh('/contents/'+SYNC_FILE,{raw:true});if(!x.ok)throw new GhErr('GitHub error '+x.status,x.status);text=await x.text()}
 let data=null;try{data=JSON.parse(text)}catch(e){throw new GhErr('The synced file on GitHub is damaged, so Flowboard left it alone.',0)}
 return{sha:j.sha,data};
}
async function writeRemote(m,sha){
 const doc={app:'flowboard',v:DATA_VERSION,saved:new Date().toISOString(),state:{campaigns:m.campaigns,tasks:m.tasks,items:m.items,meta:{cats:m.cats,colOrder:m.order}}};
 const r=await gh('/contents/'+SYNC_FILE,{method:'PUT',body:{message:'Sync '+new Date().toISOString().slice(0,16).replace('T',' '),content:b64e(JSON.stringify(doc,null,1)),...(sha?{sha}:{})}});
 if(r.status===409||r.status===422)return false; // someone else saved first: merge again
 if(!r.ok)throw new GhErr('GitHub error '+r.status,r.status);
 return true;
}
const J=x=>x===undefined?undefined:JSON.stringify(x);
function snapLocal(){
 const c=JSON.parse(JSON.stringify({tasks:S.tasks,campaigns:S.campaigns,items:S.items}));
 for(const [id,t] of Object.entries(c.tasks))if(id===openId&&!String(t.title||'').trim())delete c.tasks[id]; // a task still being created
 c.cats=JSON.parse(JSON.stringify(S.meta.cats||[]));c.order=JSON.parse(JSON.stringify(S.meta.colOrder||[]));return c;
}
function unionBy(a=[],b=[],key,base=[]){
 const gone=new Set(base.map(key)),seen=new Map();
 const inA=new Set(a.map(key)),inB=new Set(b.map(key));
 for(const x of [...a,...b]){const k=key(x);if(gone.has(k)&&!(inA.has(k)&&inB.has(k)))continue;if(!seen.has(k))seen.set(k,x)}
 return [...seen.values()];
}
function mergeCol(b={},l={},r={},kind){
 const out={};
 for(const id of new Set([...Object.keys(b),...Object.keys(l),...Object.keys(r)])){
  const bj=J(b[id]),lc=J(l[id])!==bj,rc=J(r[id])!==bj;let v;
  if(!lc)v=r[id];else if(!rc)v=l[id];
  else if(l[id]===undefined)v=r[id];else if(r[id]===undefined)v=l[id];
  else{ // changed on both devices: keep the newer one, but never lose a comment or history line
   const L=l[id],R=r[id];v=JSON.parse(JSON.stringify((R.updated||0)>(L.updated||0)?R:L));
   if(kind==='tasks'){const B=b[id]||{};
    v.notes=unionBy(L.notes,R.notes,n=>n.id,B.notes).sort((x,y)=>x.at-y.at);
    v.log=unionBy(L.log,R.log,n=>n.at+'|'+n.t).sort((x,y)=>x.at-y.at)}
  }
  if(v!==undefined)out[id]=v;
 }
 return out;
}
function merge3(b,l,r){
 const bc=J(b.cats||[]),cats=J(l.cats)!==bc?l.cats:r.cats,bo=J(b.order||[]),order=J(l.order||[])!==bo?l.order:r.order;
 return{order:order||[],tasks:mergeCol(b.tasks,l.tasks,r.tasks,'tasks'),campaigns:mergeCol(b.campaigns,l.campaigns,r.campaigns),items:mergeCol(b.items,l.items,r.items),cats:cats||[]};
}
function applyMerged(m,snap){ // only touch records the user hasn't changed while this sync was running
 let changed=false;
 for(const k of ['tasks','campaigns','items'])for(const id of new Set([...Object.keys(S[k]),...Object.keys(m[k])])){
  if(J(S[k][id])!==J(snap[k][id])){again=true;continue}
  if(J(m[k][id])===J(S[k][id]))continue;
  if(m[k][id]===undefined)delete S[k][id];else S[k][id]=m[k][id];changed=true;
 }
 if(J(S.meta.cats||[])===J(snap.cats)&&J(m.cats)!==J(snap.cats)){S.meta.cats=m.cats;changed=true}
 if(J(S.meta.colOrder||[])===J(snap.order)&&J(m.order)!==J(snap.order)){S.meta.colOrder=m.order;changed=true}
 if(!changed)return;
 applying=true;flushSave();applying=false;render();
 if(openId){if(!S.tasks[openId])hideDrawer();else{const t=S.tasks[openId],ae=document.activeElement;
  if(ae!==$('#t-title')){$('#t-title').value=t.title||'';fit()}if(ae!==$('#t-desc'))$('#t-desc').value=t.desc||'';refreshDrawer()}}
}
const extType=n=>{const e=String(n||'').split('.').pop().toLowerCase();return({jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',gif:'image/gif',webp:'image/webp',heic:'image/heic',svg:'image/svg+xml',mp4:'video/mp4',mov:'video/quicktime',webm:'video/webm',m4v:'video/mp4'})[e]||''};
async function syncFiles(m){
 const refs=new Map();for(const t of Object.values(m.tasks))for(const x of t.media||[])if(x.file&&x.id)refs.set(x.id,x);
 let known;try{known=new Set((await iget('state','syncfiles'))||[])}catch(e){known=new Set()}
 const need=[...refs.keys()].filter(id=>!known.has(id)||!blobUrls.has(id));if(!need.length)return;
 let remote=new Set();
 const r=await gh('/contents/files');
 if(r.ok){const j=await r.json();if(Array.isArray(j))remote=new Set(j.map(f=>f.name))}else if(r.status!==404)throw new GhErr('GitHub error '+r.status,r.status);
 let got=0;
 for(const id of need){const x=refs.get(id);
  if(remote.has(id)){known.add(id);
   if(!blobUrls.has(id)){const d=await gh('/contents/files/'+encodeURIComponent(id),{raw:true});
    if(d.ok){const raw=await d.blob(),blob=new Blob([raw],{type:x.mime||extType(x.name)||(x.type==='video'?'video/mp4':'image/jpeg')});
     await iset('files',id,blob);blobUrls.set(id,URL.createObjectURL(blob));got++}}}
  else if(blobUrls.has(id)){
   const blob=await iget('files',id);if(!(blob instanceof Blob))continue;
   if(blob.size>MAX_UP){if(!skippedBig.has(id)){skippedBig.add(id);toast(`“${x.name||'A file'}” is over 25 MB, so it stays on this device only`)}continue}
   const u=await gh('/contents/files/'+encodeURIComponent(id),{method:'PUT',body:{message:'Add file '+(x.name||id),content:await blob64(blob)}});
   if(u.ok||u.status===422)known.add(id);
  }}
 await iset('state','syncfiles',[...known]);
 if(got){sig.m='';renderView();if(openId)refreshDrawer()}
}
async function runSync(){
 if(!cfgOk()||!ready)return;
 if(syncing){again=true;return}
 syncing=true;syncErr='';renderSync();
 try{
  let done=false;
  for(let i=0;i<4&&!done;i++){
   const rem=await readRemote();
   if(rem.data&&(rem.data.v||0)>DATA_VERSION)throw new GhErr('Another device has a newer version of Flowboard. Reload this page to update it.',0);
   const base=(await iget('state','syncbase'))||{tasks:{},campaigns:{},items:{},cats:[]};
   const snap=snapLocal(),rs=rem.data?migrate(rem.data.state):null;
   const remote=rs?{tasks:rs.tasks,campaigns:rs.campaigns,items:rs.items,cats:rs.meta.cats||[],order:rs.meta.colOrder||[]}:{tasks:{},campaigns:{},items:{},cats:[],order:[]};
   const m=merge3(base,snap,remote);
   applyMerged(m,snap);
   await syncFiles(m);
   if(!rem.sha||J(m)!==J(remote)){if(!await writeRemote(m,rem.sha))continue}
   await iset('state','syncbase',m);done=true;
  }
  if(!done)throw new GhErr('Another device kept saving at the same moment. Flowboard will try again shortly.',0);
  lastSync=Date.now();
 }catch(e){syncErr=e&&e.status===0&&e.message==='offline'?'offline':(e?.message||'Sync failed');if(syncErr!=='offline')console.warn('Flowboard sync:',e)}
 syncing=false;renderSync();
 if(again){again=false;syncSoon(1500)}
}
function agoShort(ms){const s=(Date.now()-ms)/1000;return s<60?'just now':s<3600?Math.floor(s/60)+' min ago':s<86400?Math.floor(s/3600)+' h ago':ago(ms)}
function renderSync(){
 const el=$('#sync-t');if(!el)return;renderNavFoot();
 if($('#sm').classList.contains('on'))fillSync();
}
function syncLine(){
 if(!cfgOk())return idb?'Saved in this browser':'<span class="warn">Storage blocked — make a backup</span>';
 if(syncing)return '<span class="sy">Syncing…</span>';
 if(syncErr==='offline')return '<span class="warn">Offline — will sync later</span>';
 if(syncErr)return '<span class="warn">Sync problem — open Sync</span>';
 return lastSync?'Synced '+agoShort(lastSync):'Sync on';
}
function fillSync(){
 const on=!!(cfg&&cfg.repo&&cfg.token);
 $('#s-on').hidden=!on;$('#s-off').hidden=on;$('#s-go').hidden=on;$('#s-now').hidden=!on;$('#s-off-btn').hidden=!on;
 if(on){$('#s-state').textContent=syncing?'Syncing…':syncErr&&syncErr!=='offline'?'Not synced':'Connected to '+cfg.repo;
  $('#s-detail').textContent=syncErr==='offline'?'You’re offline. Changes are saved here and will sync when you’re back online.':lastSync?'Last synced '+agoShort(lastSync)+'.':'Waiting for the first sync.';
  $('#s-on').classList.toggle('bad',!!syncErr&&syncErr!=='offline')}
 const err=syncErr&&syncErr!=='offline'?syncErr:'';$('#s-err').hidden=!err;$('#s-err').textContent=err;
}
function openSync(){fillSync();openModal('#sm');if(!cfg)setTimeout(()=>$('#s-token').focus(),60)}
$('#sf').addEventListener('submit',async e=>{e.preventDefault();
 const repo=$('#s-repo').value.trim().replace(/^https?:\/\/github\.com\//,'').replace(/\.git$/,'').replace(/\/+$/,''),token=$('#s-token').value.trim();
 if(!/^[\w.-]+\/[\w.-]+$/.test(repo)){syncErr='Enter the repository as owner/name, for example mhamwi760-art/flowboard-data.';fillSync();return}
 if(!token){$('#s-token').focus();return}
 cfg={repo,token};const b=$('#s-go');b.disabled=true;b.textContent='Connecting…';
 try{const r=await gh('',{need:true});if(!r.ok)throw new GhErr('GitHub error '+r.status,r.status);
  localStorage.setItem('fb-sync',JSON.stringify(cfg));$('#s-token').value='';
  await iset('state','syncbase',{tasks:{},campaigns:{},items:{},cats:[]}); // first sync from this device: combine both sides
  syncErr='';fillSync();await runSync();if(!syncErr)toast('Sync is on for this device')}
 catch(err){cfg=null;syncErr=err?.message==='offline'?'You’re offline. Connect to the internet and try again.':(err?.message||'Could not connect');fillSync()}
 b.disabled=false;b.textContent='Connect';renderSync();
});
$('#s-now').onclick=()=>runSync();
$('#s-close').onclick=()=>closeModal('#sm');
$('#sm').addEventListener('click',e=>{if(e.target.id==='sm')closeModal('#sm')});
$('#s-off-btn').onclick=async()=>{
 if(!await ask('Turn off sync on this device?','Your data stays on this device and on GitHub. Other devices keep syncing. You can connect again any time.','Turn off'))return;
 cfg=null;lastSync=0;syncErr='';try{localStorage.removeItem('fb-sync')}catch(e){}
 if(idb){idel('state','syncbase').catch(()=>{});idel('state','syncfiles').catch(()=>{})}
 fillSync();renderSync();toast('Sync turned off on this device');
};
setInterval(()=>{if(!document.hidden)syncSoon(0)},90000);
setInterval(()=>{if(cfgOk()&&lastSync&&!syncing)renderNavFoot()},30000);
addEventListener('online',()=>syncSoon(0));
addEventListener('focus',()=>syncSoon(800));
document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncSoon(500)});

/* ---------- events ---------- */
document.addEventListener('click',e=>{
 if(suppress){e.preventDefault();e.stopPropagation();return}
 if(!CM.hidden&&!e.target.closest('#cmenu,[data-cmenu]'))closeCatMenu();
 const b=e.target.closest('button,[data-t]');if(!b)return;
 if(b.dataset.c!==undefined){const c=b.dataset.c;if(c==='daily'){if(sec!=='daily'){sec='daily';saveUi();render()}}else if(sec!=='camp'||cur!==c){sec='camp';cur=c;saveUi();render();V.scrollTop=0}return}
 if(b.id==='new-c'||b.id==='e-new')return openCamp();
 if(b.id==='edit-c')return openCamp(cur);
 if(b.id==='e-ex')return loadExample();
 if(b.id==='new-t'||b.id==='new-t2')return newTask();
 if(b.id==='x-open')return openExport();
 if(b.id==='add-item'||b.id==='add-item2'||b.id==='add-item3')return addItem();
 if(b.id==='backup')return backup();
 if(b.id==='sync-open')return openSync();
 if(b.id==='restore')return $('#restore-file').click();
 if(b.dataset.add)return newTask(b.dataset.add);
 if(b.dataset.dadd)return newTask('todo',b.dataset.dadd);
 if(b.dataset.v){if(ctab!==b.dataset.v){ctab=b.dataset.v;q='';saveUi();render()}return}
 if(b.dataset.day){day=b.dataset.day;render();return}
 if(b.dataset.shift){day=shift(day,+b.dataset.shift);render();return}
 if(b.dataset.tick){const t=S.tasks[b.dataset.tick];if(t){setStatus(t,t.status==='done'?'todo':'done');put('tasks',t)}return}
 if(b.dataset.dv){if(dview!==b.dataset.dv){dview=b.dataset.dv;if(dview==='day')day=today();saveUi();render()}return}
 if(b.dataset.theme){if(theme!==b.dataset.theme){theme=b.dataset.theme;saveUi();smoothTheme()}return}
 if(b.dataset.cmenu){openCatMenu(b);return}
 if(b.dataset.cm){catAction(b.dataset.cm,b.dataset.id);return}
 if(b.dataset.today){const t=S.tasks[b.dataset.today];if(t){t.due=today();logT(t,'Moved to Today','move');put('tasks',t)}return}
 if(b.dataset.act==='carry'){const t=today(),od=daily().filter(x=>x.status!=='done'&&x.due&&x.due<t);od.forEach((x,i)=>{x.due=t;put('tasks',x,i<od.length-1)});toast(`Moved ${od.length} task${od.length===1?'':'s'} to today`);return}
 if(b.dataset.sw){pickCol=b.dataset.sw;$('#c-sw').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));return}
 const tr=b.closest('tr[data-item]');
 if(tr){const i=S.items[tr.dataset.item];if(!i)return;
  if(b.hasAttribute('data-pay')){i.paid=payState(i)==='paid'?0:itemTotal(i);put('items',i,true);const p=tr.querySelector('[data-k=paid]');if(p)p.value=i.paid;refreshMoney(tr);return}
  if(b.hasAttribute('data-ix')){const copy={...i};del('items',i.id);toast(`Deleted “${copy.name||'item'}”`,()=>put('items',copy));return}
 }
 const t=S.tasks[openId];
 if(b.dataset.s&&t){if(t.status!==b.dataset.s){setStatus(t,b.dataset.s);put('tasks',t)}return}
 if(b.dataset.cx!==undefined&&t){t.checklist.splice(+b.dataset.cx,1);put('tasks',t);return}
 if(b.dataset.mo!==undefined&&t){lbList=t.media.filter(m=>okUrl(murl(m)));showLb(lbList.indexOf(t.media[+b.dataset.mo]));return}
 if(b.dataset.mx!==undefined&&t){const i=+b.dataset.mx,m=t.media[i],tid=t.id;t.media.splice(i,1);put('tasks',t);
  let undone=false;toast('File removed',()=>{undone=true;const x=S.tasks[tid];if(x){x.media.splice(Math.min(i,x.media.length),0,m);put('tasks',x)}});
  setTimeout(()=>{if(!undone)dropFileLater(m)},7500);return}
 if(b.dataset.nx&&t){t.notes=t.notes.filter(n=>n.id!==b.dataset.nx);put('tasks',t);return}
 if(b.dataset.t&&!e.target.closest('select'))return openTask(b.dataset.t);
},true);
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){if(!CM.hidden)return closeCatMenu();if(dlgDone)return dlgDone(false);if($('#lb').classList.contains('on'))return hideLb();if($('#xm').classList.contains('on'))return closeModal('#xm');if($('#sm').classList.contains('on'))return closeModal('#sm');if($('#cm').classList.contains('on'))return closeModal('#cm');if(openId)return closeTask()}
 if($('#lb').classList.contains('on')){if(e.key==='ArrowLeft')showLb(lbI-1);if(e.key==='ArrowRight')showLb(lbI+1);return}
 if(e.key==='Enter'&&e.target.dataset?.t&&!e.target.closest('tr')){openTask(e.target.dataset.t);return}
 const typing=/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
 if(!typing&&!openId&&ready&&(e.key==='n'||e.key==='N')&&!e.metaKey&&!e.ctrlKey&&!e.altKey){e.preventDefault();sec==='camp'&&ctab==='items'?addItem():newTask()}
});
$('#t-close').onclick=closeTask;$('#scrim').onclick=closeTask;
$('#t-del').onclick=()=>{const t=S.tasks[openId];if(!t)return;const copy={...t};clearTimeout(dt);dt=null;hideDrawer();del('tasks',t.id);
 toast(`Deleted “${copy.title||'Untitled task'}”`,()=>put('tasks',copy))};
$('#lb-x').onclick=hideLb;$('#lb-p').onclick=()=>showLb(lbI-1);$('#lb-n').onclick=()=>showLb(lbI+1);
$('#lb').addEventListener('click',e=>{if(e.target.id==='lb')hideLb()});
$('#cm').addEventListener('click',e=>{if(e.target.id==='cm')closeModal('#cm')});
$('#xm').addEventListener('click',e=>{if(e.target.id==='xm')closeModal('#xm')});
$('#x-cancel').onclick=()=>closeModal('#xm');
$('#xf').addEventListener('submit',e=>{e.preventDefault();exportExcel()});
$('#restore-file').addEventListener('change',e=>{const f=e.target.files[0];e.target.value='';if(f)restore(f)});
$('#tools').addEventListener('input',e=>{if(e.target.id==='q'){q=e.target.value;renderView()}});
$('#tools').addEventListener('change',e=>{if(e.target.id==='pf'){pf=e.target.value;renderView()}});
addEventListener('resize',()=>{segPill();statPill()});
document.fonts?.ready.then(()=>{segPill();statPill()});

/* quick add, list status, item editing */
V.addEventListener('submit',e=>{
 const f=e.target;
 if(f.classList.contains('cadd')){e.preventDefault();const i=f.querySelector('input'),v=i.value.trim();if(!v)return;
  const k=f.dataset.cadd,t={id:uid(),kind:'daily',title:v,desc:'',status:'todo',priority:'med',due:'',time:'',assignee:'',tags:[],campaign:'',cat:'',checklist:[],media:[],notes:[],created:Date.now(),order:Date.now()};
  moveToCat(t,k);i.value='';put('tasks',t);return}
 if(f.id==='cat-add'){e.preventDefault();const i=$('#cat-in'),v=i.value.trim();if(!v){i.focus();return}i.value='';addCat(v);return}
 if(f.id!=='qa')return;e.preventDefault();const v=$('#qa-in').value.trim();if(!v)return;const tm=$('#qa-time').value;$('#qa-in').value='';$('#qa-time').value='';newTask('todo',null,v);const t=S.tasks[openId];if(t&&tm){t.time=tm;$('#t-time').value=tm}});
V.addEventListener('change',e=>{const id=e.target.dataset.st,t=S.tasks[id];if(t){t.status=e.target.value;put('tasks',t)}});
V.addEventListener('input',e=>{const k=e.target.dataset.k,tr=e.target.closest('tr[data-item]');if(!k||!tr)return;const i=S.items[tr.dataset.item];if(!i)return;
 i[k]=['qty','price','paid'].includes(k)?(e.target.value===''?'':num(e.target.value)):e.target.value;put('items',i,true);refreshMoney(tr)});

/* drawer fields */
$('#drawer').addEventListener('input',e=>{const f=e.target.dataset.f,t=S.tasks[openId];if(!t)return;
 if(f==='title'){t.title=e.target.value.replace(/\n/g,' ');fit();saveOpen()}
 else if(f==='desc'||f==='assignee'){t[f]=e.target.value;saveOpen()}
 else if(f==='tags'){t.tags=e.target.value.split(',').map(s=>s.trim()).filter(Boolean).slice(0,8);saveOpen()}
 else if(e.target.dataset.ci!==undefined){const x=t.checklist[+e.target.dataset.ci];if(x){x.t=e.target.value;sig.ck=JSON.stringify(t.checklist);saveOpen()}}
});
$('#drawer').addEventListener('change',e=>{const f=e.target.dataset.f,t=S.tasks[openId];if(!t)return;
 if(f==='priority'||f==='due'||f==='campaign'||f==='time'||f==='cat'){const v=e.target.value;if(t[f]!==v){t[f]=v;
  const msg=f==='priority'?'Priority set to '+PRN[v]:f==='due'?(v?'Date set to '+fdate(v):'Date removed'):f==='time'?(v?'Time set to '+fclock(v):'Time removed'):f==='cat'?(v?'Moved to '+(catOf(v)?.name||'category'):'Category removed'):(v?'Moved to campaign '+(camp(v)?.name||''):'Removed from campaign');
  logT(t,msg,f);put('tasks',t)}}
 else if(e.target.type==='checkbox'&&e.target.dataset.i!==undefined){const x=t.checklist[+e.target.dataset.i];if(x){x.done=e.target.checked;logT(t,(x.done?'Checked off: ':'Unchecked: ')+x.t);e.target.closest('.ck').classList.toggle('dn',x.done);sig.ck=JSON.stringify(t.checklist);put('tasks',t)}}
 else if(e.target.id==='file'){addFiles([...e.target.files]);e.target.value=''}
});
$('#drawer').addEventListener('focusout',e=>{if(e.target.dataset.ci!==undefined)setTimeout(()=>openId&&refreshDrawer(),0);if(dt&&(e.target.dataset.f||e.target.dataset.ci!==undefined))saveOpen(true)});
$('#t-title').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('#t-desc').focus()}});
$('#ck-add').addEventListener('submit',e=>{e.preventDefault();const v=$('#ck-in').value.trim(),t=S.tasks[openId];if(!v||!t)return;t.checklist=[...(t.checklist||[]),{t:v,done:false}];$('#ck-in').value='';put('tasks',t);pop($('#ck .ck:last-child'))});
$('#co-add').onclick=()=>{const t=S.tasks[openId];if(!t)return;t.costs=[...(t.costs||[]),{id:uid(),name:'',price:'',qty:1}];put('tasks',t,true);refreshCosts(t,true);renderView();
 const r=$('#costs').querySelector('.co-row:last-of-type input');if(r){r.focus();pop(r.closest('.co-row'))}};
$('#costs').addEventListener('input',e=>{const k=e.target.dataset.co,row=e.target.closest('[data-line]'),t=S.tasks[openId];if(!k||!row||!t)return;
 const l=(t.costs||[]).find(x=>x.id===row.dataset.line);if(!l)return;l[k]=k==='name'?e.target.value:e.target.value.replace(/[^\d.,-]/g,'');
 refreshCosts(t);saveOpen()});
$('#costs').addEventListener('focusout',e=>{if(e.target.dataset.co&&dt)saveOpen(true)});
$('#costs').addEventListener('click',e=>{const b=e.target.closest('[data-cox]'),t=S.tasks[openId];if(!b||!t)return;e.stopPropagation();
 const i=(t.costs||[]).findIndex(x=>x.id===b.dataset.cox);if(i<0)return;const l=t.costs[i];t.costs.splice(i,1);if(l.name||num(l.price))logT(t,'Removed cost: '+(l.name||'line'));put('tasks',t,true);refreshCosts(t,true);renderView()});
$('#h-show').addEventListener('change',()=>{try{localStorage.setItem('fb-hist',$('#h-show').checked?'1':'0')}catch(e){}refreshDrawer()});
try{$('#h-show').checked=localStorage.getItem('fb-hist')!=='0'}catch(e){}
$('#note-add').addEventListener('submit',e=>{e.preventDefault();const v=$('#note-in').value.trim(),t=S.tasks[openId];if(!v||!t)return;t.notes=[...(t.notes||[]),{id:uid(),t:v,at:Date.now()}];$('#note-in').value='';put('tasks',t);pop($('#notes .note'))});
const drop=$('#drop');
['dragenter','dragover'].forEach(ev=>drop.addEventListener(ev,e=>{if(!e.dataTransfer.types.includes('Files'))return;e.preventDefault();drop.classList.add('over')}));
['dragleave','drop'].forEach(ev=>drop.addEventListener(ev,()=>drop.classList.remove('over')));
drop.addEventListener('drop',e=>{if(!e.dataTransfer.files.length)return;e.preventDefault();addFiles([...e.dataTransfer.files])});

/* ---------- start ---------- */
(async()=>{
 let raw=null,loaded=false;
 try{idb=await idbOpen();raw=await iget('state','main');loaded=true;
  for(const [k,v] of await iall('files'))if(v instanceof Blob)blobUrls.set(k,URL.createObjectURL(v));
 }catch(e){idb=null;try{raw=JSON.parse(localStorage.getItem('fb-state')||'null')}catch(_){}}
 let imported=false;
 if(!raw){try{const old=JSON.parse(localStorage.getItem('ctb-data')||'null');if(old){raw=old;imported=true}}catch(e){}} // data from the first version; left in place as a spare copy
 Object.assign(S,migrate(raw));
 if(imported||(raw&&raw.v!==DATA_VERSION))flushSave();
 // tidy files no task uses any more (only when the saved data loaded properly)
 if(idb&&loaded&&raw)for(const id of [...blobUrls.keys()])if(!used(id)){idel('files',id).catch(()=>{});URL.revokeObjectURL(blobUrls.get(id));blobUrls.delete(id)}
 try{navigator.storage?.persist?.()}catch(e){}
 ready=true;render();
 if(cfgOk())syncSoon(0);
 if(imported)toast('Your existing tasks were moved to the new storage');
 if(!idb)toast('This browser blocks storage, so make backups often');
})();
}

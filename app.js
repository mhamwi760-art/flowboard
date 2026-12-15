/* Flowboard — campaign task manager */
{
/* ---------- small helpers ---------- */
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Math.random().toString(36).slice(2,9)+Date.now().toString(36);
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const EASE='cubic-bezier(.22,1,.36,1)';
const ST=[['todo','To do','var(--todo)'],['doing','In progress','var(--doing)'],['review','In review','var(--review)'],['done','Done','var(--done)']];
const PRN={low:'Low',med:'Medium',high:'High',urgent:'Urgent'};
const PRR={urgent:0,high:1,med:2,low:3};
const COLS=['#2f5bff','#7c5cff','#12b76a','#f59e0b','#ef4444','#0ea5e9'];
const okCol=c=>/^#[0-9a-f]{6}$/i.test(c||'')?c:COLS[0];
const okUrl=u=>typeof u==='string'&&/^(\/_blob\/|https:\/\/|data:(image|video)\/|blob:)/.test(u);
const pad=n=>String(n).padStart(2,'0');
const dstr=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const today=()=>dstr(new Date());
const addDays=n=>{const d=new Date();d.setDate(d.getDate()+n);return dstr(d)};
const pdate=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const fdate=s=>/^\d{4}-\d\d-\d\d$/.test(s||'')?pdate(s).toLocaleDateString(undefined,{month:'short',day:'numeric'}):'';
const ftime=ms=>new Date(ms).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
const initials=n=>String(n||'').trim().split(/\s+/).slice(0,2).map(w=>w[0]||'').join('').toUpperCase();
const late=t=>t.due&&t.status!=='done'&&t.due<today();
const ord=t=>typeof t.order==='number'?t.order:(t.created||0);
const pop=el=>{if(el&&!reduce)el.animate([{opacity:0,transform:'translateY(6px) scale(.98)'},{opacity:1,transform:'none'}],{duration:300,easing:EASE})};
const I={
 plus:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
 all:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="10" y="4" width="5" height="11" rx="1.5"/><rect x="17" y="4" width="4" height="7" rx="1.5"/></svg>',
 cal:'<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
 ck:'<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 12l4 4 10-10"/></svg>',
 clip:'<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M21 11l-8.5 8.5a5 5 0 01-7-7L14 4a3.3 3.3 0 014.7 4.7L10.2 17a1.7 1.7 0 01-2.4-2.4L15.5 7"/></svg>',
 note:'<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 5h16v11H9l-5 4z"/></svg>',
 play:'<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
 x:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
 edit:'<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
 board:'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="5" height="16" rx="1"/><rect x="10" y="4" width="5" height="11" rx="1"/><rect x="17" y="4" width="4" height="7" rx="1"/></svg>',
 list:'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/></svg>'
};
$('#v-board').insertAdjacentHTML('afterbegin',I.board);$('#v-list').insertAdjacentHTML('afterbegin',I.list);

/* label table cells for the phone layout */
new MutationObserver(()=>{for(const c of document.querySelectorAll('.stack td:not([data-l])')){let i=0,p=c;while(p=p.previousElementSibling)i+=p.colSpan;c.dataset.l=c.closest('table').rows[0].cells[i]?.textContent||''}}).observe(document.body,{childList:true,subtree:true});

/* ---------- state & storage ---------- */
const S={campaigns:{},tasks:{}};
let db=null,assets=null,mode='loading',cur='all',view='board',q='',pf='',openId=null,editC=null,pickCol=COLS[0];
try{const v=JSON.parse(localStorage.getItem('ctb-ui')||'{}');cur=v.cur||'all';view=v.view==='list'?'list':'board'}catch(e){}
const saveUi=()=>{try{localStorage.setItem('ctb-ui',JSON.stringify({cur,view}))}catch(e){}};
const persist=()=>{try{localStorage.setItem('ctb-data',JSON.stringify(S))}catch(e){toast('This browser is out of space — remove a large file')}};
const W={};
async function flush(k){const w=W[k];w.busy=true;while(w.next){const o=w.next;w.next=null;try{await db.doc(k).set(JSON.parse(JSON.stringify(o)))}catch(e){toast('Could not save: '+(e?.message||'try again'))}}w.busy=false}
function put(kind,o){o.updated=Date.now();S[kind][o.id]=o;render();
 if(!db){persist();return}
 const k=kind+'/'+o.id,w=W[k]||(W[k]={busy:false,next:null});w.next=o;if(!w.busy)flush(k)}
function del(kind,id){delete S[kind][id];render();
 if(!db){persist();return}
 db.doc(kind+'/'+id).delete().catch(e=>toast('Could not delete: '+(e?.message||'try again')))}

/* ---------- selectors ---------- */
const camp=id=>S.campaigns[id];
const campList=()=>Object.values(S.campaigns).sort((a,b)=>(a.created||0)-(b.created||0));
const inCur=()=>Object.values(S.tasks).filter(t=>cur==='all'||t.campaign===cur);
const byOrd=(a,b)=>ord(a)-ord(b)||String(a.id).localeCompare(String(b.id));
const stI=Object.fromEntries(ST.map((s,i)=>[s[0],i]));
function visible(){const s=q.trim().toLowerCase();return inCur().filter(t=>(!pf||t.priority===pf)&&(!s||[t.title,t.desc,t.assignee,(t.tags||[]).join(' '),camp(t.campaign)?.name].join(' ').toLowerCase().includes(s))).sort(byOrd)}

/* ---------- toast ---------- */
let tt;
function toast(msg,undo){$('#toast-t').textContent=msg;const u=$('#toast-u');u.hidden=!undo;u.onclick=()=>{undo();hideToast()};$('#toast').classList.add('on');clearTimeout(tt);tt=setTimeout(hideToast,undo?7000:3500)}
function hideToast(){$('#toast').classList.remove('on')}

/* ---------- render ---------- */
const V=$('#view');
let ctx='',skipPop=null,heldRender=false;
function render(){
 if(cur!=='all'&&!camp(cur)&&mode!=='loading')cur='all';
 renderNav();renderHead();renderView();if(openId)refreshDrawer();
}
function renderNav(){
 const all=Object.values(S.tasks);
 const item=(id,name,color,list)=>{const d=list.filter(t=>t.status==='done').length;
  return `<button class="nav ${cur===id?'on':''}" data-c="${esc(id)}">${color?`<span class="dot" style="background:${okCol(color)}"></span>`:I.all}<span class="nm">${esc(name)}</span><span class="n">${list.length}</span>${color?`<i class="mini"><b style="width:${list.length?d/list.length*100:0}%;background:${okCol(color)}"></b></i>`:''}</button>`};
 $('#nav').innerHTML=item('all','All tasks','',all)+
  `<div class="sec"><span>Campaigns</span><button class="icon sm" id="new-c" title="New campaign" aria-label="New campaign">${I.plus}</button></div>`+
  campList().map(c=>item(c.id,c.name,c.color,all.filter(t=>t.campaign===c.id))).join('');
 const sy=$('#sync');sy.className='sync'+(mode==='db'?' ok':'');
 sy.querySelector('span').textContent=mode==='db'?'Synced to the cloud':mode==='local'?'Saved in this browser':'Connecting…';
}
function segPill(){const b=$('#seg button.on'),p=$('#seg-pill');if(!b)return;p.style.width=b.offsetWidth+'px';p.style.transform=`translateX(${b.offsetLeft}px)`}
function renderHead(){
 const c=cur==='all'?null:camp(cur),list=inCur(),done=list.filter(t=>t.status==='done').length,lt=list.filter(late).length;
 $('#h1').innerHTML=c?`<span class="dot" style="background:${okCol(c.color)}"></span><span></span>`:'<span></span>';
 $('#h1').lastChild.textContent=c?c.name:'All tasks';
 $('#sub').textContent=c?(c.desc||''):'Everything across your campaigns, in one place.';
 $('#bar').style.display=list.length?'':'none';
 $('#bar-b').style.width=(list.length?done/list.length*100:0)+'%';
 let p=list.length?`${done} of ${list.length} done`:'';
 const extra=[];
 if(lt)extra.push(`<span class="warn">${lt} overdue</span>`);
 if(c&&(c.start||c.end))extra.push(`<span>${I.cal} ${esc(fdate(c.start)||'…')} – ${esc(fdate(c.end)||'…')}</span>`);
 if(c&&c.goal)extra.push(`<span>Goal: ${esc(c.goal)}</span>`);
 $('#prog-t').textContent=p;
 $('#prog').querySelectorAll('.x').forEach(e=>e.remove());
 $('#prog').insertAdjacentHTML('beforeend',extra.map(h=>h.replace('<span','<span class="x"').replace('class="x" class="warn"','class="x warn"')).join(''));
 $('#acts').innerHTML=(c?`<button class="btn ghost" id="edit-c">${I.edit}Edit campaign</button>`:'')+`<button class="btn" id="new-t">${I.plus}New task</button>`;
 $('#v-board').classList.toggle('on',view==='board');$('#v-list').classList.toggle('on',view==='list');
 const empty=mode!=='loading'&&!Object.keys(S.tasks).length&&!Object.keys(S.campaigns).length;
 $('#tools').style.display=empty?'none':'';$('#acts').style.display=empty?'none':'';
 segPill();
}
function thumb(t){const m=(t.media||[]).find(m=>okUrl(m.url));if(!m)return'';
 return `<div class="th">${m.type==='video'?`<video src="${esc(m.url)}#t=0.1" muted preload="metadata" playsinline></video><span class="pl"><span>${I.play}</span></span>`:`<img src="${esc(m.url)}" alt="" loading="lazy" draggable="false">`}</div>`}
function card(t){
 const c=camp(t.campaign),ck=t.checklist||[],cd=ck.filter(x=>x.done).length,ch=[];
 if(t.priority==='urgent'||t.priority==='high')ch.push(`<span class="chip p-${t.priority}">${PRN[t.priority]}</span>`);
 if(t.due)ch.push(`<span class="chip ${late(t)?'late':''}">${I.cal}${esc(fdate(t.due))}</span>`);
 if(ck.length)ch.push(`<span class="chip">${I.ck}${cd}/${ck.length}</span>`);
 if((t.media||[]).length)ch.push(`<span class="chip">${I.clip}${t.media.length}</span>`);
 if((t.notes||[]).length)ch.push(`<span class="chip">${I.note}${t.notes.length}</span>`);
 for(const g of (t.tags||[]).slice(0,2))ch.push(`<span class="chip">${esc(g)}</span>`);
 return `<article class="card ${t.status==='done'?'isdone':''}" data-t="${esc(t.id)}" tabindex="0" role="button" aria-label="${esc(t.title||'Untitled task')}">${thumb(t)}
  ${cur==='all'&&c?`<div class="cc"><span class="dot" style="background:${okCol(c.color)};width:8px;height:8px"></span>${esc(c.name)}</div>`:''}
  <div class="ct">${esc(t.title||'Untitled task')}</div>${t.desc?`<p class="cd">${esc(t.desc)}</p>`:''}
  ${ch.length||t.assignee?`<div class="chips">${ch.join('')}${t.assignee?`<span class="av" title="${esc(t.assignee)}">${esc(initials(t.assignee))}</span>`:''}</div>`:''}</article>`}
function renderView(){
 if(mode==='loading')return;
 if(drag&&drag.on){heldRender=true;return}
 if(!Object.keys(S.tasks).length&&!Object.keys(S.campaigns).length){
  ctx='empty';
  V.innerHTML=`<div class="empty fadein"><div><div class="ghostboard"><div><i></i><i></i></div><div><i></i><i></i><i></i></div><div><i></i></div><div><i></i><i></i></div></div>
   <h2>Plan your first campaign</h2><p>Group work into campaigns, move tasks across the board as they progress, and keep briefs, images and videos with each task.</p>
   <div class="acts" style="justify-content:center"><button class="btn" id="e-new">${I.plus}Create a campaign</button><button class="btn ghost" id="e-ex">Load an example</button></div></div></div>`;return}
 const key=cur+'|'+view,same=key===ctx;ctx=key;
 // remember positions and scroll so the board never jumps
 const before=new Map();
 if(same&&!reduce)V.querySelectorAll('.card[data-t]').forEach(e=>{const r=e.getBoundingClientRect();if(r.width)before.set(e.dataset.t,r)});
 const bl=V.querySelector('.board')?.scrollLeft||0,vt=V.scrollTop,ct={};
 V.querySelectorAll('.col').forEach(c=>ct[c.dataset.col]=c.querySelector('.cards').scrollTop);
 const list=visible();
 if(view==='list'){
  if(!list.length)V.innerHTML=`<div class="empty"><div><h2>No tasks here</h2><p>${q||pf?'Nothing matches your search.':'Add the first task to get going.'}</p><button class="btn" id="new-t2">${I.plus}New task</button></div></div>`;
  else{list.sort((a,b)=>stI[a.status]-stI[b.status]||byOrd(a,b));
  V.innerHTML=`<table class="stack"><thead><tr><th>Task</th><th>Status</th><th>Priority</th><th>Due</th><th>Assignee</th>${cur==='all'?'<th>Campaign</th>':''}</tr></thead><tbody>${list.map(t=>{const c=camp(t.campaign);return `<tr data-t="${esc(t.id)}"><td><span class="ttl">${esc(t.title||'Untitled task')}</span></td>
   <td><select data-st="${esc(t.id)}" aria-label="Status">${ST.map(s=>`<option value="${s[0]}" ${t.status===s[0]?'selected':''}>${s[1]}</option>`).join('')}</select></td>
   <td>${PRN[t.priority]||'Medium'}</td><td style="${late(t)?'color:var(--red)':''}">${esc(fdate(t.due))}</td><td>${esc(t.assignee||'')}</td>${cur==='all'?`<td>${c?`<span class="sd" style="background:${okCol(c.color)}"></span>${esc(c.name)}`:''}</td>`:''}</tr>`}).join('')}</tbody></table>`}
 }else{
  V.innerHTML=`<div class="board">${ST.map(([k,n,col])=>{const ts=list.filter(t=>(t.status||'todo')===k);
   return `<section class="col" data-col="${k}"><div class="ch"><span class="dot" style="background:${col}"></span>${n}<span class="n">${ts.length}</span><button class="icon sm" data-add="${k}" title="Add to ${n}" aria-label="Add task to ${n}">${I.plus}</button></div>
   <div class="cards">${ts.map(card).join('')}${!ts.length&&k==='todo'&&!q&&!pf?'<p class="hint">Drag cards between columns to change their status.</p>':''}<button class="add" data-add="${k}">${I.plus}Add task</button></div></section>`}).join('')}</div>`;
 }
 if(same){
  const b=V.querySelector('.board');if(b)b.scrollLeft=bl;V.scrollTop=vt;
  V.querySelectorAll('.col').forEach(c=>c.querySelector('.cards').scrollTop=ct[c.dataset.col]||0);
  if(!reduce)V.querySelectorAll('.card[data-t]').forEach(e=>{
   const id=e.dataset.t;if(id===skipPop)return;
   const a=before.get(id);if(!a){pop(e);return}
   const r=e.getBoundingClientRect(),dx=a.left-r.left,dy=a.top-r.top;
   if(Math.abs(dx)>.5||Math.abs(dy)>.5)e.animate([{transform:`translate(${dx}px,${dy}px)`},{transform:'none'}],{duration:320,easing:EASE});
  });
 }else if(!reduce)V.firstElementChild?.animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:320,easing:EASE});
 skipPop=null;
}

/* ---------- drag and drop (mouse, pen and touch) ---------- */
let drag=null,suppress=false;
function flip(fn){
 if(reduce){fn();return}
 const els=[...V.querySelectorAll('.card:not(.src),.add')],before=new Map(els.map(e=>[e,e.getBoundingClientRect()]));
 fn();
 for(const e of els){const a=before.get(e),b=e.getBoundingClientRect(),dx=a.left-b.left,dy=a.top-b.top;
  if(Math.abs(dx)>.5||Math.abs(dy)>.5)e.animate([{transform:`translate(${dx}px,${dy}px)`},{transform:'none'}],{duration:240,easing:EASE})}
}
V.addEventListener('pointerdown',e=>{
 if(view!=='board'||e.button>0||drag)return;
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
 d.on=true;d.el.classList.remove('press');
 d.ox=d.x-r.left;d.oy=d.y-r.top;
 const g=d.el.cloneNode(true);g.classList.add('lift');g.removeAttribute('tabindex');g.style.width=r.width+'px';
 g.style.transform=`translate(${r.left}px,${r.top}px)`;document.body.append(g);d.g=g;
 requestAnimationFrame(()=>{if(d.g){g.style.rotate='2deg';g.style.scale='1.04'}});
 const ph=document.createElement('div');ph.className='ph';ph.style.height=r.height+'px';
 d.el.before(ph);d.ph=ph;d.el.classList.add('src');d.el.style.display='none';
 document.body.classList.add('dragging');
 if(d.touch&&navigator.vibrate)try{navigator.vibrate(8)}catch(e){}
 d.raf=requestAnimationFrame(tick);
 move();
}
function move(){
 const d=drag;if(!d||!d.on)return;
 d.g.style.transform=`translate(${d.x-d.ox}px,${d.y-d.oy}px)`;
 const col=colAt(d.x,d.y);
 V.querySelectorAll('.col.over').forEach(c=>c!==col&&c.classList.remove('over'));
 if(!col)return;col.classList.add('over');
 const list=col.querySelector('.cards'),cards=[...list.querySelectorAll('.card')].filter(c=>c!==d.el);
 let ref=null;for(const c of cards){const r=c.getBoundingClientRect();if(d.y<r.top+r.height/2){ref=c;break}}
 ref=ref||list.querySelector('.add');
 let n=d.ph.nextElementSibling;while(n===d.el)n=n.nextElementSibling;
 if(d.ph.parentNode===list&&n===ref)return;
 flip(()=>list.insertBefore(d.ph,ref));
}
// the column under the pointer, or the one directly above or below it
function colAt(x,y){
 const u=document.elementFromPoint(x,y),c=u&&u.closest('.col');if(c)return c;
 for(const c of V.querySelectorAll('.col')){const r=c.getBoundingClientRect();if(x>=r.left&&x<=r.right&&y>=r.top-40&&y<=r.bottom+80)return c}
 return null;
}
function tick(){
 const d=drag;if(!d||!d.on)return;
 let moved=false;const cl=v=>Math.max(-18,Math.min(18,v));
 const b=V.querySelector('.board');
 if(b){const r=b.getBoundingClientRect(),e=70;let vx=0;
  if(d.x<r.left+e)vx=-(r.left+e-d.x)/4;else if(d.x>r.right-e)vx=(d.x-(r.right-e))/4;
  if(vx){const o=b.scrollLeft;b.scrollLeft+=cl(vx);moved=moved||b.scrollLeft!==o}}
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
 if(col){target=d.ph.getBoundingClientRect()}
 else{d.ph.remove();d.el.style.display='';target=d.el.getBoundingClientRect()}
 const g=d.g;
 const done=()=>{
  g.remove();
  const t=S.tasks[d.id];
  if(col&&t){
   // the column's cards in the order shown, with the dropped card where the slot was
   const k=col.dataset.col,ids=[...col.querySelectorAll('.cards>.card,.cards>.ph')].filter(n=>n!==d.el).map(n=>n===d.ph?d.id:n.dataset.t).filter(id=>S.tasks[id]);
   const inOrder=ids.every((id,i)=>!i||ord(S.tasks[ids[i-1]])<ord(S.tasks[id]));
   const was=t.status,changed=was!==k||!inOrder;
   d.ph.remove();d.el.style.display='';d.el.classList.remove('src');
   if(changed){
    t.status=k;skipPop=t.id;
    const dirty=inOrder?[t]:ids.map((id,i)=>{const x=S.tasks[id];if(x.order===(i+1)*1024&&x!==t)return null;x.order=(i+1)*1024;return x}).filter(Boolean);
    if(!dirty.includes(t))dirty.push(t);
    for(const x of dirty)put('tasks',x);
    if(k==='done'&&was!=='done')toast(`“${t.title||'Task'}” is done`)}
   else if(heldRender){heldRender=false;renderView()}
  }else{d.el.classList.remove('src');if(heldRender){heldRender=false;renderView()}}
 };
 if(reduce){done();return}
 g.style.transition='transform .28s cubic-bezier(.32,.72,0,1),rotate .28s,scale .28s,box-shadow .28s';
 g.style.transform=`translate(${target.left}px,${target.top}px)`;g.style.rotate='0deg';g.style.scale='1';g.style.boxShadow='var(--sh1)';
 let fired=false;const end=()=>{if(fired)return;fired=true;done()};
 g.addEventListener('transitionend',e=>{if(e.propertyName==='transform')end()});setTimeout(end,340);
}

/* ---------- task drawer ---------- */
$('#t-status').innerHTML='<i class="pill"></i>'+ST.map(([k,n,c])=>`<button type="button" data-s="${k}"><span class="dot" style="background:${c}"></span>${n}</button>`).join('');
[...$('.dbody').children].forEach((c,i)=>c.style.setProperty('--i',Math.min(i,12)));
function statPill(){const b=$('#t-status button.on'),p=$('#t-status .pill');if(!b)return;p.style.width=b.offsetWidth+'px';p.style.height=b.offsetHeight+'px';p.style.transform=`translate(${b.offsetLeft}px,${b.offsetTop}px)`}
function newTask(status){
 const c=cur!=='all'&&camp(cur)?cur:'';
 const t={id:uid(),title:'',desc:'',status:status||'todo',priority:'med',due:'',assignee:'',tags:[],campaign:c,checklist:[],media:[],notes:[],created:Date.now(),order:Date.now()};
 S.tasks[t.id]=t;openTask(t.id);setTimeout(()=>$('#t-title').focus({preventScroll:true}),300);
}
const sig={ck:'',m:'',n:''};
function openTask(id){
 const t=S.tasks[id];if(!t)return;openId=id;sig.ck=sig.m=sig.n='';
 $('#t-campaign').innerHTML='<option value="">No campaign</option>'+campList().map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
 $('#t-campaign').value=t.campaign&&camp(t.campaign)?t.campaign:'';
 $('#t-title').value=t.title||'';$('#t-desc').value=t.desc||'';$('#t-priority').value=t.priority||'med';
 $('#t-due').value=t.due||'';$('#t-assignee').value=t.assignee||'';$('#t-tags').value=(t.tags||[]).join(', ');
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
 if(t&&!t.title.trim()&&!t.desc.trim()&&!(t.media||[]).length&&!(t.checklist||[]).length&&!(t.notes||[]).length){clearTimeout(dt);dt=null;delete S.tasks[id];if(db)db.doc('tasks/'+id).delete().catch(()=>{});else persist()}
 else if(had)saveOpen(true);
 hideDrawer();render();
}
function refreshDrawer(){
 const t=S.tasks[openId];if(!t){hideDrawer();return}
 $('#t-status').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.s===(t.status||'todo')));statPill();
 const ck=t.checklist||[],cd=ck.filter(x=>x.done).length;
 $('#ck-n').textContent=ck.length?`${cd} of ${ck.length}`:'';
 $('#ck-bar').style.display=ck.length?'':'none';$('#ck-bar b').style.width=(ck.length?cd/ck.length*100:0)+'%';
 const ae=document.activeElement,typing=ae&&ae.closest&&ae.closest('#ck')&&ae.classList.contains('tx'),s1=JSON.stringify(ck);
 if(!typing&&s1!==sig.ck){sig.ck=s1;$('#ck').innerHTML=ck.map((x,i)=>`<div class="ck ${x.done?'dn':''}"><input type="checkbox" data-i="${i}" ${x.done?'checked':''} aria-label="Done"><input class="tx" data-ci="${i}" value="${esc(x.t)}" aria-label="Step"><button type="button" class="icon sm" data-cx="${i}" aria-label="Remove step">${I.x}</button></div>`).join('')}
 const md=t.media||[],s2=JSON.stringify(md.map(m=>m.url))+uploading.size;$('#m-n').textContent=md.length||'';
 if(s2!==sig.m){sig.m=s2;$('#media').innerHTML=md.map((m,i)=>okUrl(m.url)?`<div class="mi">${m.type==='video'?`<video src="${esc(m.url)}#t=0.1" muted preload="metadata" playsinline></video><span class="vt">Video</span>`:`<img src="${esc(m.url)}" alt="${esc(m.name||'')}" loading="lazy">`}<button class="op" data-mo="${i}" aria-label="Open ${esc(m.name||'file')}"></button><button class="x" type="button" data-mx="${i}" aria-label="Remove file">${I.x}</button></div>`:'').join('')+[...uploading].map(()=>'<div class="mi up"><div class="spin"></div></div>').join('')}
 const ns=(t.notes||[]).slice().sort((a,b)=>b.at-a.at),s3=JSON.stringify(ns);$('#n-n').textContent=ns.length||'';
 if(s3!==sig.n){sig.n=s3;$('#notes').innerHTML=ns.map(n=>`<div class="note"><small><span>${esc(ftime(n.at))}</span><button type="button" class="icon sm" data-nx="${esc(n.id)}" aria-label="Delete note">${I.x}</button></small><p>${esc(n.t)}</p></div>`).join('')}
 $('#t-meta').textContent=t.created?`Created ${ftime(t.created)}`+(t.updated&&t.updated-t.created>60000?` · Updated ${ftime(t.updated)}`:''):'';
 const canUp=mode==='local'||!!assets;$('#drop').classList.toggle('off',!canUp);$('#file').disabled=!canUp;
 $('#drop-t').innerHTML=canUp?'Drop files here or <u>browse</u>':'Uploads need editor access';
 $('#drop-s').textContent=mode==='local'?'Images and videos, up to 4 MB each in this browser':'Images and videos, up to 32 MB each';
}
const fit=()=>{const e=$('#t-title');e.style.height='auto';e.style.height=e.scrollHeight+'px'};

/* ---------- media ---------- */
const uploading=new Set();
const readURL=f=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(f)});
async function addFiles(files){
 const id=openId;if(!id)return;
 for(const f of files){
  if(!/^(image|video)\//.test(f.type)){toast(`${f.name} isn’t an image or video`);continue}
  const type=f.type.startsWith('video')?'video':'image',tok={};uploading.add(tok);refreshDrawer();
  try{let m;
   if(mode!=='local'&&assets){const r=await assets.upload(f);m={id:r.id,url:r.url||('/_blob/'+r.id),type,name:f.name}}
   else if(mode==='local'){if(f.size>4e6)throw new Error(`${f.name} is over 4 MB`);m={id:uid(),url:await readURL(f),type,name:f.name}}
   else throw new Error('Uploads need editor access');
   uploading.delete(tok);
   const t=S.tasks[id];if(t){t.media=[...(t.media||[]),m];put('tasks',t);if(openId===id)pop($('#media .mi:last-of-type'))}
  }catch(e){uploading.delete(tok);toast(e?.message||'Upload failed')}
  if(openId)refreshDrawer();
 }
}
let lbList=[],lbI=0;
function showLb(i){lbI=(i+lbList.length)%lbList.length;const m=lbList[lbI];if(!m||!okUrl(m.url))return;
 $('#lb-st').innerHTML=m.type==='video'?`<video src="${esc(m.url)}" controls autoplay playsinline></video>`:`<img src="${esc(m.url)}" alt="${esc(m.name||'')}">`;
 $('#lb-cap').textContent=(m.name||'')+(lbList.length>1?`  ·  ${lbI+1} of ${lbList.length}`:'');
 $('#lb-p').style.display=$('#lb-n').style.display=lbList.length>1?'':'none';$('#lb').classList.add('on');$('#lb').setAttribute('aria-hidden','false')}
function hideLb(){$('#lb').classList.remove('on');$('#lb').setAttribute('aria-hidden','true');const v=$('#lb video');if(v)v.pause();setTimeout(()=>{if(!$('#lb').classList.contains('on'))$('#lb-st').innerHTML=''},260)}

/* ---------- campaigns ---------- */
function openCamp(id){
 editC=id||null;const c=id?camp(id):null;
 $('#cf-h').textContent=c?'Edit campaign':'New campaign';$('#c-save').textContent=c?'Save changes':'Create campaign';
 $('#c-name').value=c?.name||'';$('#c-desc').value=c?.desc||'';$('#c-goal').value=c?.goal||'';$('#c-start').value=c?.start||'';$('#c-end').value=c?.end||'';
 pickCol=c?okCol(c.color):COLS[campList().length%COLS.length];drawSw();
 $('#c-del').style.display=c?'':'none';$('#cm').classList.add('on');$('#cm').setAttribute('aria-hidden','false');setTimeout(()=>$('#c-name').focus(),60);
}
function drawSw(){$('#c-sw').innerHTML=COLS.map(c=>`<button type="button" data-sw="${c}" class="${c===pickCol?'on':''}" style="background:${c}" aria-label="Colour ${c}"></button>`).join('')}
function closeCamp(){$('#cm').classList.remove('on');$('#cm').setAttribute('aria-hidden','true')}
$('#cf').addEventListener('submit',e=>{e.preventDefault();
 const name=$('#c-name').value.trim();if(!name)return;
 const c=editC&&camp(editC)?{...camp(editC)}:{id:uid(),created:Date.now()};
 Object.assign(c,{name,desc:$('#c-desc').value.trim(),goal:$('#c-goal').value.trim(),start:$('#c-start').value,end:$('#c-end').value,color:pickCol});
 closeCamp();if(!editC){cur=c.id;saveUi()}put('campaigns',c);if(!editC)toast('Campaign created');
});
$('#c-del').onclick=()=>{const c=camp(editC);if(!c)return;closeCamp();
 const ts=Object.values(S.tasks).filter(t=>t.campaign===c.id).map(t=>({...t}));
 for(const t of ts)del('tasks',t.id);del('campaigns',c.id);cur='all';saveUi();render();
 toast(`Deleted “${c.name}”${ts.length?` and ${ts.length} task${ts.length>1?'s':''}`:''}`,()=>{put('campaigns',c);for(const t of ts)put('tasks',t);cur=c.id;saveUi();render()})};
$('#c-cancel').onclick=closeCamp;

function loadExample(){
 const c={id:uid(),created:Date.now(),name:'Spring product launch',desc:'Launch the new collection across social, email and the website.',goal:'2,000 pre-orders in the first week',start:addDays(-10),end:addDays(24),color:'#2f5bff'};
 let n=0;
 const mk=(title,status,priority,due,assignee,tags,desc,checklist=[])=>({id:uid(),title,status,priority,due:due===null?'':addDays(due),assignee,tags,desc,campaign:c.id,checklist:checklist.map(([t,d])=>({t,done:!!d})),media:[],notes:[],created:Date.now(),order:Date.now()+(n++)});
 const ts=[
  mk('Write the launch brief','done','high',-6,'Sara Kim',['strategy'],'One page: audience, message, channels and the offer.',[['Audience and message',1],['Channel plan',1],['Sign-off from leads',1]]),
  mk('Shoot product photos','review','high',-1,'Leo Grant',['content','photo'],'Studio shoot for all six products, plus three lifestyle shots.',[['Book studio',1],['Shot list',1],['Retouch selects',0]]),
  mk('Teaser video for Reels and TikTok','doing','urgent',3,'Maya Ortiz',['video','social'],'15-second vertical teaser. Product reveal in the last 3 seconds.',[['Storyboard',1],['Edit first cut',0],['Captions and music',0]]),
  mk('Landing page copy','doing','med',5,'Sara Kim',['web'],'Hero line, three benefits, FAQ and the pre-order button.'),
  mk('Paid ads budget plan','todo','high',2,'Omar Haddad',['ads'],'Split between Meta and Google, with daily caps for launch week.'),
  mk('Email sequence: 3 sends','todo','med',8,'Omar Haddad',['email'],'Teaser, launch day and last-chance reminder.',[['Teaser',0],['Launch day',0],['Last chance',0]]),
  mk('Influencer outreach list','todo','low',12,'',['social'],'Twenty creators in home and lifestyle with under 100k followers.')
 ];
 ts[2].notes=[{id:uid(),t:'First cut is ready for review tomorrow morning.',at:Date.now()-3600e3}];
 cur=c.id;saveUi();put('campaigns',c);for(const t of ts)put('tasks',t);toast('Example campaign added');
}

/* ---------- events ---------- */
document.addEventListener('click',e=>{
 if(suppress){e.preventDefault();e.stopPropagation();return}
 const b=e.target.closest('button,[data-t]');if(!b)return;
 if(b.dataset.c!==undefined){if(cur!==b.dataset.c){cur=b.dataset.c;saveUi();render();V.scrollTop=0}return}
 if(b.id==='new-c'||b.id==='e-new')return openCamp();
 if(b.id==='edit-c')return openCamp(cur);
 if(b.id==='e-ex')return loadExample();
 if(b.id==='new-t'||b.id==='new-t2')return newTask();
 if(b.dataset.add)return newTask(b.dataset.add);
 if(b.dataset.v){if(view!==b.dataset.v){view=b.dataset.v;saveUi();render()}return}
 if(b.dataset.sw){pickCol=b.dataset.sw;$('#c-sw').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));return}
 const t=S.tasks[openId];
 if(b.dataset.s&&t){if(t.status!==b.dataset.s){t.status=b.dataset.s;put('tasks',t)}return}
 if(b.dataset.cx!==undefined&&t){t.checklist.splice(+b.dataset.cx,1);put('tasks',t);return}
 if(b.dataset.mo!==undefined&&t){lbList=t.media.filter(m=>okUrl(m.url));showLb(lbList.indexOf(t.media[+b.dataset.mo]));return}
 if(b.dataset.mx!==undefined&&t){const i=+b.dataset.mx,m=t.media[i],tid=t.id;t.media.splice(i,1);put('tasks',t);
  let undone=false;toast('File removed',()=>{undone=true;const x=S.tasks[tid];if(x){x.media.splice(Math.min(i,x.media.length),0,m);put('tasks',x)}});
  setTimeout(()=>{if(!undone&&db&&assets&&m.id&&!Object.values(S.tasks).some(x=>(x.media||[]).some(y=>y.id===m.id)))assets.delete(m.id).catch(()=>{})},8000);return}
 if(b.dataset.nx&&t){t.notes=t.notes.filter(n=>n.id!==b.dataset.nx);put('tasks',t);return}
 if(b.dataset.t&&!e.target.closest('select'))return openTask(b.dataset.t);
},true);
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){if($('#lb').classList.contains('on'))return hideLb();if($('#cm').classList.contains('on'))return closeCamp();if(openId)return closeTask()}
 if($('#lb').classList.contains('on')){if(e.key==='ArrowLeft')showLb(lbI-1);if(e.key==='ArrowRight')showLb(lbI+1);return}
 if(e.key==='Enter'&&e.target.classList?.contains('card')){openTask(e.target.dataset.t);return}
 const typing=/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
 if(!typing&&!openId&&mode!=='loading'&&(e.key==='n'||e.key==='N')&&!e.metaKey&&!e.ctrlKey&&!e.altKey){e.preventDefault();newTask()}
});
$('#t-close').onclick=closeTask;$('#scrim').onclick=closeTask;
$('#t-del').onclick=()=>{const t=S.tasks[openId];if(!t)return;const copy={...t};clearTimeout(dt);dt=null;hideDrawer();del('tasks',t.id);
 toast(`Deleted “${copy.title||'Untitled task'}”`,()=>put('tasks',copy))};
$('#lb-x').onclick=hideLb;$('#lb-p').onclick=()=>showLb(lbI-1);$('#lb-n').onclick=()=>showLb(lbI+1);
$('#lb').addEventListener('click',e=>{if(e.target.id==='lb')hideLb()});
$('#cm').addEventListener('click',e=>{if(e.target.id==='cm')closeCamp()});
$('#q').addEventListener('input',e=>{q=e.target.value;renderView()});
$('#pf').addEventListener('change',e=>{pf=e.target.value;renderView()});
addEventListener('resize',()=>{segPill();statPill()});
document.fonts?.ready.then(()=>{segPill();statPill()});

/* drawer fields */
$('#drawer').addEventListener('input',e=>{const f=e.target.dataset.f,t=S.tasks[openId];if(!t)return;
 if(f==='title'){t.title=e.target.value.replace(/\n/g,' ');fit();saveOpen()}
 else if(f==='desc'||f==='assignee'){t[f]=e.target.value;saveOpen()}
 else if(f==='tags'){t.tags=e.target.value.split(',').map(s=>s.trim()).filter(Boolean).slice(0,8);saveOpen()}
 else if(e.target.dataset.ci!==undefined){const x=t.checklist[+e.target.dataset.ci];if(x){x.t=e.target.value;sig.ck=JSON.stringify(t.checklist);saveOpen()}}
});
$('#drawer').addEventListener('change',e=>{const f=e.target.dataset.f,t=S.tasks[openId];if(!t)return;
 if(f==='priority'||f==='due'||f==='campaign'){t[f]=e.target.value;put('tasks',t)}
 else if(e.target.type==='checkbox'&&e.target.dataset.i!==undefined){const x=t.checklist[+e.target.dataset.i];if(x){x.done=e.target.checked;e.target.closest('.ck').classList.toggle('dn',x.done);sig.ck=JSON.stringify(t.checklist);put('tasks',t)}}
 else if(e.target.id==='file'){addFiles([...e.target.files]);e.target.value=''}
});
$('#drawer').addEventListener('focusout',e=>{if(e.target.dataset.ci!==undefined)setTimeout(()=>openId&&refreshDrawer(),0);if(dt&&(e.target.dataset.f||e.target.dataset.ci!==undefined))saveOpen(true)});
$('#t-title').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('#t-desc').focus()}});
$('#ck-add').addEventListener('submit',e=>{e.preventDefault();const v=$('#ck-in').value.trim(),t=S.tasks[openId];if(!v||!t)return;t.checklist=[...(t.checklist||[]),{t:v,done:false}];$('#ck-in').value='';put('tasks',t);pop($('#ck .ck:last-child'))});
$('#note-add').addEventListener('submit',e=>{e.preventDefault();const v=$('#note-in').value.trim(),t=S.tasks[openId];if(!v||!t)return;t.notes=[...(t.notes||[]),{id:uid(),t:v,at:Date.now()}];$('#note-in').value='';put('tasks',t);pop($('#notes .note'))});
const drop=$('#drop');
['dragenter','dragover'].forEach(ev=>drop.addEventListener(ev,e=>{if(!e.dataTransfer.types.includes('Files'))return;e.preventDefault();drop.classList.add('over')}));
['dragleave','drop'].forEach(ev=>drop.addEventListener(ev,()=>drop.classList.remove('over')));
drop.addEventListener('drop',e=>{if(!e.dataTransfer.files.length)return;e.preventDefault();if(!$('#file').disabled)addFiles([...e.dataTransfer.files])});
V.addEventListener('change',e=>{const id=e.target.dataset.st,t=S.tasks[id];if(!t)return;t.status=e.target.value;put('tasks',t)});

/* ---------- start ---------- */
function startLocal(msg){
 if(mode!=='loading')return;mode='local';
 try{const d=JSON.parse(localStorage.getItem('ctb-data')||'null');if(d){S.campaigns=d.campaigns||{};S.tasks=d.tasks||{}}}catch(e){}
 render();if(msg)toast(msg);
}
if(!window.claude?.use){startLocal()}
else{
 const tm=setTimeout(()=>startLocal('Cloud sync didn’t answer, so changes are saved in this browser'),10000);
 const got={};
 claude.use('db').then(d=>{
  if(!d){clearTimeout(tm);startLocal();return}
  if(mode!=='loading')return;db=d;
  for(const k of ['campaigns','tasks'])db.collection(k).onSnapshot(snap=>{
   const o={};for(const s of snap.docs){const v=s.data()||{},id=s.id||v.id;if(id)o[id]={...v,id}}
   if(k==='tasks'&&openId&&S.tasks[openId]&&!o[openId]&&!S.tasks[openId].updated)o[openId]=S.tasks[openId];
   if(k==='tasks'&&openId&&dt&&o[openId])o[openId]=S.tasks[openId];
   S[k]=o;got[k]=1;
   if(got.campaigns&&got.tasks&&mode==='loading'){clearTimeout(tm);mode='db'}
   if(mode==='db')render();
  },()=>{clearTimeout(tm);db=null;startLocal('Could not reach cloud storage, so changes are saved in this browser')});
 }).catch(()=>{clearTimeout(tm);startLocal()});
 claude.use('assets').then(a=>{assets=a;if(openId)refreshDrawer()}).catch(()=>{});
}
}

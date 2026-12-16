const app=document.querySelector('#app'),err=document.querySelector('#err');
const safe=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let seat=JSON.parse(sessionStorage.getItem('paiyan')||'null'),state=null,revision=-1,busy=false,joining=false,offset=0,errorTimer;
function error(s){err.textContent=s;clearTimeout(errorTimer);errorTimer=setTimeout(()=>err.textContent='',4500)}
function entry(){
 app.innerHTML='<section class="cover"><p>2–8 人好友拍卖桌</p><h1>拍盐 · 第六季 · 6.1</h1><p>每人 20 元。竞拍五件藏品，或用五次机会猜中谜底。</p></section><section class="grid"><div class="card light"><h2>入座</h2><div class="row"><button id="c">创建房间</button><button id="j">加入房间</button></div><form id="entry"><label for="nick">你的昵称</label><input id="nick" maxlength="14" placeholder="朋友怎么称呼你" required><div id="joinFields"><label for="room">六位组队码</label><input id="room" maxlength="6" inputmode="numeric" placeholder="输入房主的组队码"></div><button class="hot buttons" id="enter"></button></form></div><div class="card"><h2>本桌玩法</h2><div class="list"><h3>♫　拍歌</h3><p class="muted">竞拍五首歌，看你的专辑能否兼顾艺术表达与大众传唱。</p></div><div class="list"><h3>◉　拍 NBA 球员</h3><p class="muted">从 300 名现役或 200 名 2010 赛季球员中组建五人阵容。</p></div><div class="list"><h3>？　拍线索</h3><p class="muted">猜金曲或 NBA 球员。私密线索可以自留或赠送，每人五次猜测。</p></div></div></section>';
 const el=id=>document.getElementById(id);
 function tab(j){joining=j;el('joinFields').hidden=!j;el('room').required=j;el('enter').textContent=j?'加入拍卖桌':'创建拍卖桌';el('c').className=j?'':'hot';el('j').className=j?'hot':''}
 el('c').onclick=()=>tab(false);el('j').onclick=()=>tab(true);tab(joining);
 el('entry').onsubmit=e=>{e.preventDefault();send(joining?'join':'create',{name:el('nick').value,code:el('room').value.trim()})}
}
let pollController,pollTimer,failures=0;
function schedulePoll(delay=0){
 clearTimeout(pollTimer);
 if(seat&&!document.hidden&&!pollController)pollTimer=setTimeout(()=>send('state'),delay);
}
function clearSeat(){
 sessionStorage.removeItem('paiyan');seat=null;state=null;revision=-1;
 clearTimeout(pollTimer);pollController?.abort();entry();
}
function paintBid(previous){
 const price=document.querySelector('#livePrice'),leader=document.querySelector('#liveLeader');
 if(!price||!leader){render();return}
 price.textContent='¥ '+state.price;leader.textContent=state.players[state.lead].name;
 const form=document.querySelector('#bidForm');
 if(!form)return;
 const input=form.querySelector('input');
 if(state.price>=state.players[state.you].money){
   const message=document.createElement('p');message.textContent='本轮无法继续加价。';form.replaceWith(message);return;
 }
 input.min=state.price+1;
 if(input!==document.activeElement&&Number(input.value)===previous+1)input.value=state.price+1;
}
async function send(action,data={}){
 const sync=action==='state',identity=seat;
 if(sync&&(!identity||document.hidden||pollController)||!sync&&busy)return;
 const controller=new AbortController();
 if(sync)pollController=controller;else busy=true;
 const timer=setTimeout(()=>controller.abort(),sync?29000:12000);
 try{
   const res=await fetch('/api',{method:'POST',signal:controller.signal,headers:{'Content-Type':'application/json',Authorization:identity?.token||''},body:JSON.stringify({action,code:identity?.code,serial:state?.serial,since:revision>=0?revision:undefined,wait:sync,...data})});
   const r=await res.json();
   if(identity!==seat)return;
   if(!res.ok){
     if(sync&&['组队码无效','请重新加入房间'].includes(r.error))clearSeat();
     throw Error(r.error||'暂时无法连接');
   }
   if(r.left){clearSeat();return}
   if(r.token){seat={code:r.code,token:r.token};sessionStorage.setItem('paiyan',JSON.stringify(seat))}
   if(sync)failures=0;
   if(r.rev<revision)return;
   offset=r.now-Date.now();
   if(r.offer){
     if(state?.phase==='sealed'&&state.serial===r.offer.serial){
       state.myOffer=r.offer.amount;
       const saved=document.getElementById('savedOffer');
       if(saved)saved.textContent=offerLabel(state.myOffer);
     }
     return;
   }
   if(r.unchanged||r.rev===revision){clock();return}
   if(r.formation){
     if(state?.phase!=='formation'||state.serial!==r.formation.serial){revision=-1;return}
     const wasLocked=state.formation.confirmed[state.you];
     state.formation=r.formation;
     if(wasLocked!==r.formation.confirmed[state.you])render();
     else paintConfirmed();
   }else if(r.bid){
     if(!state||state.phase!=='auction'||state.serial!==r.bid.serial){revision=-1;return}
     const old=state.price;Object.assign(state,r.bid);paintBid(old);
   }else{state=r.state;render()}
   revision=r.rev;clock();
 }catch(e){
   if(sync){if(!document.hidden&&identity===seat){failures++;if(failures===2)error('正在重新连接房间…')}}
   else error(e.name==='AbortError'?'操作响应超时，请核对桌面状态后再操作':e.message==='Failed to fetch'?'连接暂时中断，正在重连':e.message);
 }finally{
   clearTimeout(timer);
   if(sync)pollController=null;else busy=false;
   schedulePoll(failures?Math.min(5000,400*2**Math.min(failures,4)):0);
 }
}
const labels={song:'拍歌',nba:'拍 NBA 现役球员',nbaUnknown:'拍未知 NBA 球员',nbaBlind:'NBA 现役球员盲拍',nba2010:'拍 NBA 球员之 2010',songClue:'拍歌曲线索',nbaClue:'拍 NBA 线索'};
const desc={song:'用五首歌编一张专辑，兼顾艺术表达与市场潜力。',nbaUnknown:'开局预告焦点球员。看球探资料出价，决定自留或赠送，入队后揭名。',nbaBlind:'每轮暗投 15 秒，并列最高者加赛，唯一赢家决定归属。',nba:'2026–27 赛季 · 300 人。按健康状态组队，兼顾五个位置。',nba2010:'2009–10 赛季 · 200 人。与科比、韦德、邓肯同场组队。',songClue:'竞拍私密提示，用五次机会猜一首华语金曲。',nbaClue:'从选秀、荣誉、身材与打法锁定球员。'};
const button=(text,action,data={})=>'<button data-action="'+action+'" data-args="'+safe(JSON.stringify(data))+'">'+safe(text)+'</button>';
const positionNames=['控球后卫 PG','得分后卫 SG','小前锋 SF','大前锋 PF','中锋 C'];
const positionCodes=['PG','SG','SF','PF','C'];
function formationKey(){return seat.code+'/'+seat.token+'/'+state.serial}
function draftOrder(){
 const f=state.formation;
 if(!f.confirmed[state.you]){
   const saved=JSON.parse(sessionStorage.getItem('paiyanLineup')||'null');
   if(saved?.key===formationKey()&&Array.isArray(saved.order)&&saved.order.length===5&&new Set(saved.order).size===5&&saved.order.every(n=>Number.isInteger(n)&&n>=0&&n<5))return saved.order;
 }
 return [...f.order];
}
function paintConfirmed(){
 const node=document.getElementById('confirmedCount');
 if(node)node.textContent=state.formation.confirmed.filter(Boolean).length+' / '+state.players.length+' 人已确认';
}
function formationEditor(me){
 const order=draftOrder(),locked=state.formation.confirmed[state.you];
 const fields=order.map((idx,slot)=>{
   const options=me.items.map((c,i)=>'<option value="'+i+'" '+(i===idx?'selected':'')+'>'+safe(c.name)+' · '+safe(c.pos.join('/'))+'</option>').join('');
   return '<label class="positionRow"><span>'+positionNames[slot]+'</span><select data-slot="'+slot+'" '+(locked?'disabled':'')+'>'+options+'</select><small data-fit="'+slot+'"></small></label>';
 }).join('');
 return '<div class="row spread"><strong id="timer" class="badge"></strong><b id="confirmedCount"></b></div><p>'+(locked?'首发已锁定，等待其他玩家。':'选一名球员会与他当前的位置互换。到时还没确认，将采用系统推荐阵容。')+'</p>'+fields+(locked?'':'<button class="hot" id="lockLineup">确认这套首发</button>');
}
function bindFormation(){
 const order=draftOrder(),me=state.players[state.you];
 const selects=[...app.querySelectorAll('[data-slot]')];
 function paint(){
   selects.forEach((el,i)=>{
     el.value=order[i];const fit=app.querySelector('[data-fit="'+i+'"]');
     fit.textContent=me.items[order[i]].pos.includes(positionCodes[i])?'可打位置':'客串';
   });
 }
 for(const [i,el] of selects.entries())el.onchange=()=>{
   const other=order.indexOf(Number(el.value));
   [order[i],order[other]]=[order[other],order[i]];
   sessionStorage.setItem('paiyanLineup',JSON.stringify({key:formationKey(),order}));
   paint();
 };
 const lock=document.getElementById('lockLineup');
 if(lock)lock.onclick=()=>send('confirmLineup',{order:[...order]});
 paint();paintConfirmed();
}
function offerLabel(amount){return amount?'你的有效报价：'+amount+' 元':'你尚未出价'}
function scoutingCard(item){
 const fields=[['可打位置',item.position],['打法',item.style],['身高',item.heightCm+' 厘米'],['体重',item.weightKg+' 公斤']];
 return '<dl class="scouting">'+fields.map(([key,value])=>'<div><dt>'+key+'</dt><dd>'+safe(value)+'</dd></div>').join('')+'</dl>';
}
function sealedPanel(r,me){
 const tie=r.runoff,qualified=!tie||tie.seats.includes(r.you);
 const canBid=qualified&&me.items.length<5&&me.money>0,min=!tie&&r.you===r.open?1:0;
 const rule=tie?'<strong>第 '+tie.round+' 轮加赛</strong> · '+tie.seats.map(i=>safe(r.players[i].name)).join('、')+' 竞拍。请重新暗投 '+tie.minimum+' 元或更高；未提交视为放弃本轮。全员放弃则原组重拍。':'首轮 · 起拍人 '+safe(r.players[r.open].name)+' 默认出 1 元。最高价并列时，仅并列者进入下一轮。';
 return '<strong id="timer" class="badge"></strong><p>'+rule+'</p>'+(canBid?
   '<strong id="savedOffer">'+offerLabel(r.myOffer)+'</strong><form id="offerForm"><label for="offerAmount">暗价（余额 '+me.money+' 元）</label><div class="row"><input type="number" inputmode="numeric" required id="offerAmount" min="'+min+'" max="'+me.money+'" value="'+(r.myOffer||tie?.minimum||1)+'"><button class="hot">提交暗价</button></div><small>截止前可修改，以最后成功提交的金额为准。'+(min===0?'填 0 可撤回。':'')+'</small></form>':
   '<p>'+(me.items.length>=5?'你已集满五人':!qualified?'你正在旁观本次加赛':'你的余额已用完')+'，可以观看本轮揭标。</p>');
}
function bidBoard(r){
 const b=r.lastBoard;
 return '<p><strong>'+safe(b.name)+'</strong> · 第 '+(b.round||1)+' 轮'+(b.winner===null?' · 进入加赛':'')+'</p>'+b.rows.map((x)=>'<div class="list row spread"><span>'+(x.amount?(1+b.rows.findIndex(y=>y.amount===x.amount))+'. ':'')+safe(r.players[x.i].name)+(x.i===b.winner?' · 竞得':b.winner===null&&x.amount>0&&x.amount===b.rows[0].amount?' · 并列晋级':'')+'</span><b>'+(x.amount?x.amount+' 元':safe(x.status))+'</b></div>').join('');
}
function render(){
 const r=state,me=r.players[r.you],who=i=>safe(r.players[i].name);
 const clue=r.mode==='songClue'||r.mode==='nbaClue',done=r.phase==='done',waiting=done&&me.ready;
 const box=(heading,content)=>'<article class="card"><h2>'+heading+'</h2>'+content+'</article>';
 let title,subtitle,panel='',bottom='';
 const activeInput=document.activeElement?.id,draft=document.querySelector('#answer')?.value||'';
 if(r.phase==='lobby'||waiting){
  title='好友房间';subtitle='组队码　'+seat.code;
  panel=box('选择玩法',waiting?'<p>已准备。其余玩家可以继续看结算；所有人返回或离开后再开局。</p>':'<p>'+(r.players.length<2?'至少两人入座即可开始。':r.you===0?'人到齐后，由你选玩法开局。':'等待房主开局。')+'</p><div class="modes">'+Object.keys(labels).map(m=>'<button '+(r.you||r.players.length<2?'disabled':'')+' data-action="start" data-args="'+safe(JSON.stringify({mode:m}))+'"><b>'+labels[m]+'</b><small>'+desc[m]+'</small></button>').join('')+'</div>');
  panel+=button('离开房间','leave');
 }else if(r.phase==='formation'){
  title='排出你的首发';subtitle=labels[r.mode];panel=box('首发五人',formationEditor(me));
 }else if(done){
  sessionStorage.removeItem('paiyanLineup');
  title=clue?'谜底揭晓':'拍卖落槌';subtitle=labels[r.mode];
  if(clue)panel=box(safe(r.solution),'<p>'+(r.winner==null?'全桌用完五次机会，无人猜中。':who(r.winner)+' 首先猜中！')+'</p>');
  else{
   panel=box('本桌排名',(r.results||[]).map(x=>'<div class="list placing '+(x.rank===1?'first':'')+'"><div class="row spread"><h3>'+(x.tied?'并列第 ':'第 ')+x.rank+' 名　'+who(x.i)+'</h3><b class="tag">'+(x.wins!==undefined?x.wins+' 胜 '+x.losses+' 负':x.score.toFixed(1)+' 分')+'</b></div><p>'+(x.assignments?(x.manual===undefined?'':x.manual?'自选首发 · ':'自动排阵 · ')+x.assignments.map(a=>'<b>'+safe(a.position)+'</b> '+safe(a.name)+(a.out?'（客串）':'')).join(' / '):r.players[x.i].items.map(c=>safe(c.name)).join(' / '))+'</p><div class="metrics">'+Object.entries(x.dims).map(([k,v])=>'<div><small>'+safe(k)+'　'+v+'</small><div class="meter"><i style="width:'+v+'%"></i></div></div>').join('')+'</div><p>'+safe(x.review)+'</p></div>').join(''));
   if(r.series?.length)panel+=box('七局四胜 · 对阵预测',r.series.map(s=>'<div class="list"><strong>'+who(s.i)+'　'+s.left+' : '+s.right+'　'+who(s.j)+'</strong><p>'+safe(s.reason)+'</p></div>').join(''));
  }
  panel+='<div class="row">'+button('回到房间并准备','return')+button('离开房间','leave')+'</div>';
 }else if(r.phase==='preview'){
  title=r.headliner;subtitle=labels[r.mode]+' · 本桌焦点';panel=box('这名球员将在本局登场',(r.mode==='nbaUnknown'?'<p>记住这位球员，接下来凭球探资料辨认。</p>':'<p><strong>'+[r.headlinerTeam,r.headlinerPositions].filter(Boolean).map(safe).join(' · ')+'</strong></p>')+'<p>所有人从 <strong>20 元</strong> 开始。为他留多少预算，由你决定。</p><strong class="badge" id="timer"></strong> 后开拍');
 }else{
  title=r.phase==='guess'?'最后推理':r.item.name;subtitle=labels[r.mode]+(r.mode==='nbaUnknown'&&r.phase==='gift'?' · 入队后揭晓':'')+'　'+Math.min(r.index+1,r.total)+' / '+r.total;
  if(r.phase==='guess')panel=box('线索已全部分配','<p>还有机会的人可以继续猜，直到有人答对或全桌用完次数。</p>');
  else if(r.phase==='sealed')panel=box(r.item.tags.map(safe).join(' · ')+' · '+safe(r.item.team),sealedPanel(r,me));
  else if(r.phase==='gift')panel=box(r.mode==='nbaUnknown'?'决定归属，入队揭名':'决定拍品归属',(r.mode==='nbaUnknown'?scoutingCard(r.item):r.item.pos?'<p><strong>'+[r.item.team,r.item.tags.at(-1)].filter(Boolean).map(safe).join(' · ')+'</strong></p>':'')+'<span class="badge" id="timer"></span><p>'+who(r.lead)+' 已付 <strong>'+r.price+' 元</strong>，15 秒未选将自留。</p>'+(r.lead===r.you?'<div class="row">'+r.players.flatMap((p,i)=>p.items.length>=5?[]:[button(i===r.you?'自己留下':'送给 '+p.name,'give',{target:i})]).join('')+'</div>':''));
  else panel=box(r.mode==='nbaUnknown'?'球探资料':[r.item.team,...r.item.tags].filter(Boolean).map(safe).join(' · '),(r.mode==='nbaUnknown'?scoutingCard(r.item):'')+'<span class="badge" id="timer"></span><p>起拍人　'+who(r.open)+'</p><div class="price" id="livePrice">¥ '+r.price+'</div><p>'+'<strong id="liveLeader">'+who(r.lead)+'</strong> 领拍</p>'+(me.money>r.price&&me.items.length<5?'<form id="bidForm"><label for="amount">出价（余额 '+me.money+' 元）</label><div class="row"><input style="width:100px" id="amount" type="number" required min="'+(r.price+1)+'" max="'+me.money+'" value="'+(r.price+1)+'"><button class="hot">确认加价</button></div></form>':'<p>本轮无法继续加价。</p>'));
  if(clue)bottom=box('我的线索',me.items.map(c=>'<div class="list"><b>'+safe(c.name)+(c.topic?' · '+safe(c.topic):'')+'</b><p>'+safe(c.secret)+'</p></div>').join('')||'<p>竞得后选择自留，或接受他人赠送，即可查看正文。</p>')+box('提交答案 · 剩余 '+me.tries+' 次',me.tries?'<form id="guessForm"><input id="answer" autocomplete="off" maxlength="100" required placeholder="'+(r.mode==='songClue'?'输入歌名':'输入中文名、英文全名或唯一姓氏')+'"><button class="hot buttons">猜一次</button></form><small>已猜：'+(me.guessed.map(safe).join('、')||'无')+'</small>':'<p>机会已用完，可以继续竞拍或旁观。</p>');
 }
 if(r.lastBoard&&!waiting){
   const board=bidBoard(r);
   panel+=r.phase==='gift'||r.runoff?box(r.runoff?'上一轮揭标':'本轮出价榜',board):'<details class="card"><summary>上轮出价榜 · '+safe(r.lastBoard.name)+'</summary>'+board+'</details>';
 }
 const announcement=r.mode==='nbaUnknown'&&r.signings?.entries.length&&!waiting?
   '<section class="signings" aria-live="polite"><strong>入队揭晓</strong><div>'+r.signings.entries.map(e=>'<p><b>'+safe(e.name)+'</b> 加入 '+who(e.recipient)+' 的阵容</p>').join('')+'</div></section>':'';
 const roster=r.players.map((p,i)=>'<div class="list"><div class="row spread"><b>'+who(i)+(i===r.you?' · 你':'')+'</b><span>'+(done?(p.left?'已离开':p.ready?'已准备':'看结算'):p.money+' 元　'+p.items.length+'/5')+'</span></div><small>'+p.items.map(c=>safe(c.name)+(c.pos?'（'+[c.team,c.pos.join('/')].filter(Boolean).map(safe).join(' · ')+'）':'')).join('、')+'</small></div>').join('');
 app.innerHTML='<section class="cover"><p>'+safe(subtitle)+'</p><h1>'+safe(title)+'</h1></section>'+announcement+'<section class="grid"><div>'+panel+'</div><aside>'+box('同桌玩家',roster+'<small>组队码　'+seat.code+'</small>')+'</aside></section>'+bottom+(r.log.length&&!waiting?'<details class="card"><summary>成交记录</summary>'+r.log.slice().reverse().map(x=>'<div class="list small">'+safe(x)+'</div>').join('')+'</details>':'');
 if(r.phase==='formation')bindFormation();
 const offer=document.querySelector('#offerForm');
 if(offer)offer.onsubmit=e=>{e.preventDefault();send('offer',{amount:document.getElementById('offerAmount').valueAsNumber})};
 const bid=document.querySelector('#bidForm');if(bid)bid.onsubmit=e=>{e.preventDefault();send('bid',{amount:Number(document.querySelector('#amount').value)})};
 const guess=document.querySelector('#guessForm');if(guess){const input=guess.querySelector('input');input.value=draft;if(activeInput==='answer')input.focus();guess.onsubmit=e=>{e.preventDefault();send('guess',{answer:input.value.trim()})}};
 app.querySelectorAll('[data-action]').forEach(b=>b.onclick=()=>send(b.dataset.action,JSON.parse(b.dataset.args)));
}

function clock(){const t=document.getElementById('timer');if(t)t.textContent=Math.max(0,Math.ceil((state.deadline-Date.now()-offset)/1000))+' 秒'}
if(seat){app.textContent='正在回到拍卖桌…';send('state')}else entry();
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearTimeout(pollTimer);pollController?.abort()}else schedulePoll()});
window.addEventListener('online',()=>schedulePoll());
setInterval(clock,250);

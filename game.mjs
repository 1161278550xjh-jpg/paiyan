import {measurements} from './measurements.mjs';
import {isTeam,teamCard,recommend,lineup} from './basketball.mjs';
import {prepare,correct,modeLabels,isMystery,album,playoffs,standings,reveal,headliner} from './modes.mjs';
import {catalogs,evaluate} from './catalog.mjs';
export function check(ok,message){if(!ok)throw Error(message)}
export function member(name){
  check(typeof name==='string'&&name.trim().length>0&&name.trim().length<=14,'昵称请填 1 至 14 个字');
  return {name:name.trim(),token:crypto.randomUUID(),money:20,items:[]};
}
export function lobby(p){return {phase:'lobby',players:[p],log:[],serial:0}}
export function join(r,p){
  check(r.phase==='lobby','对局已经开始');check(r.players.length<8,'房间已满');
  check(!r.players.some(x=>x.name===p.name),'这个昵称已被使用');r.players.push(p);
}
function note(r,msg){r.log.push(msg)}
function active(r){return r.players.map((p,i)=>p.items.length<5?i:-1).filter(i=>i>=0)}
function award(r,i,cost,reason){
  const item=r.deck[r.index++];reveal(r,item,r.players[i]);r.players[i].items.push(item);
  if(r.mode==='nbaUnknown'){
    if(r.signings?.serial!==r.serial)r.signings={serial:r.serial,entries:[]};
    r.signings.entries.push({recipient:i,name:item.name});
  }
  note(r,r.players[i].name+' 收下「'+item.name+'」 · '+reason+' · '+cost+' 元');
}
function finishTeams(r){
 const reports=r.players.map((p,i)=>lineup(p.items,r.formations[i].order));
 r.series=playoffs(r.players,reports);
 r.results=standings(r.players,r.series,reports).map(row=>({...row,manual:r.formations[row.i].locked}));
 delete r.formations;delete r.formationBase;
 r.phase='done';
}
function revealBids(r,now){
 const current=r.runoff,round=current?.round??1;
 const seats=current?.seats??r.players.map((_,i)=>i);
 const rows=seats.map(i=>{
   const p=r.players[i],amount=r.offers[i]||0;
   const status=p.items.length>=5?'已满员':!p.money?'余额为零':amount?'已报价':'未出价';
   return {i,amount,status};
 }).sort((a,b)=>b.amount-a.amount);
 const high=rows[0].amount;
 const leaders=rows.filter(x=>x.amount===high).map(x=>x.i);
 const winner=high>0&&leaders.length===1?leaders[0]:null;
 r.lastBoard={name:r.deck[r.index].name,round,rows,winner};
 // Empty runoffs can repeat while players are offline; keep the latest board without growing the log.
 if(high>0)note(r,'「'+r.lastBoard.name+'」第 '+round+' 轮揭标 · '+rows.map(x=>r.players[x.i].name+' '+(x.amount?x.amount+' 元':x.status)).join(' / '));
 if(winner===null){
   r.runoff={round:round+1,seats:leaders,minimum:high||current.minimum};
   r.offers={};r.deadline=now+15000;r.serial++;
   return false;
 }
 r.lead=winner;r.price=high;
 delete r.offers;delete r.runoff;
 return true;
}
function next(r,now){
  const ids=active(r);
  if(ids.length<=1){
    while(r.index<r.deck.length)award(r,ids[0],0,'末位分配');
    if(isMystery(r.mode)){r.phase='guess';return}
    if(isTeam(r.mode)){
      r.formations=r.players.map(p=>({order:recommend(p.items),locked:false}));
      r.phase='formation';r.deadline=now+30000;r.serial++;return;
    }
    r.phase='done';r.results=r.players.map((p,i)=>({i,...(r.mode==='song'?album(p.items):evaluate(p.items,r.mode))})).sort((a,b)=>b.score-a.score);
    let rank=1;r.results.forEach((row,i,a)=>{if(i&&row.score!==a[i-1].score)rank=i+1;row.rank=rank});return;
  }
  const able=ids.filter(i=>r.players[i].money>=1);
  const pool=able.length?able:ids;
  r.open=pool.find(i=>i>r.open)??pool[0];
  if(!able.length){award(r,r.open,0,'全员零余额轮分');return next(r,now)}
  r.gift=true;
  r.lead=r.open;r.price=1;r.deadline=now+15000;r.serial++;
  if(r.mode==='nbaBlind'){r.offers={ [r.open]:1 };r.phase='sealed'}else r.phase='auction';
}
export function tick(r,now){
  if(r.phase==='formation'&&now>=r.deadline){finishTeams(r);return true}
  if(r.phase==='preview'&&now>=r.deadline){
    if(r.mode==='nbaUnknown'){delete r.headliner;delete r.headlinerPositions}
    next(r,now);return true;
  }
  if(!['auction','sealed','gift'].includes(r.phase)||now<r.deadline)return false;
  if(r.phase==='auction'||r.phase==='sealed'){
    if(r.phase==='sealed'&&!revealBids(r,now))return true;
    r.players[r.lead].money-=r.price;
    r.phase='gift';r.deadline=now+15000;return true
  }
  award(r,r.lead,r.price,'成交');next(r,now);return true;
}
export function act(r,i,b,now){
  const p=r.players[i];
  if(b.action==='start'){
    check(i===0&&r.phase==='lobby'&&r.players.length>=2,'需房主与至少两名玩家');
    check(Object.hasOwn(modeLabels,b.mode),'请选择玩法');
    for(const player of r.players){player.tries=5;player.guessed=[];player.ready=false;player.left=false}
    delete r.solution;delete r.winner;delete r.results;delete r.series;
    const deck=prepare(r,b.mode,5*r.players.length);
    Object.assign(r,{mode:b.mode,deck:deck.slice(0,5*r.players.length),index:0,open:-1});
    delete r.headliner;delete r.headlinerPositions;
    if(isTeam(b.mode)){r.headliner=headliner(deck);if(b.mode!=='nbaUnknown')r.headlinerPositions=deck.find(c=>c.name===r.headliner).tags[1];r.phase='preview';r.deadline=now+10000;r.serial++;return}
    next(r,now);return;
  }
  if(b.action==='return'||b.action==='leave'){
    check(r.phase==='done'||(r.phase==='lobby'&&b.action==='leave'),'对局进行中');
    if(b.action==='return')p.ready=true;else p.left=true;
    if(r.phase==='lobby'||r.players.every(x=>x.ready||x.left)){
      const players=r.players.filter(x=>!x.left).map(x=>({...x,ready:false,money:20,items:[],tries:5,guessed:[]}));
      const serial=r.serial;for(const k of Object.keys(r))delete r[k];Object.assign(r,{phase:'lobby',players,log:[],serial});
    }return;
  }
  if(b.action==='guess'){
    check(isMystery(r.mode)&&['gift','auction','guess'].includes(r.phase),'当前不能猜题');
    check(p.tries>0,'五次机会已用完');const answer=String(b.answer||'').trim();check(answer.length>0&&answer.length<=100,'请输入有效答案');
    check(!p.guessed.includes(answer),'这个答案已经猜过');p.guessed.push(answer);p.tries--;
    if(correct(r,answer)){r.winner=i;r.phase='done'}else if(r.players.every(x=>x.tries===0)){r.winner=null;r.phase='done'}return;
  }
  check(b.serial===r.serial,'竞拍轮次已切换，请重新确认');
  if(b.action==='offer'){
    check(r.phase==='sealed'&&now<r.deadline,'本轮已截止');
    check(p.items.length<5&&p.money>0,'当前不能参与报价');
    check(!r.runoff||r.runoff.seats.includes(i),'仅上一轮并列最高价者可参与加赛');
    check(Number.isInteger(b.amount)&&b.amount>=0&&b.amount<=p.money,'报价须为整数且不能超过余额');
    if(r.runoff)check(b.amount===0||b.amount>=r.runoff.minimum,'加赛报价不能低于上一轮最高价，可填 0 撤回');
    else check(i!==r.open||b.amount>=1,'起拍人至少出 1 元');
    r.offers[i]=b.amount;return;
  }
  if(b.action==='confirmLineup'){
    check(r.phase==='formation'&&now<r.deadline,'排阵已结束');
    const f=r.formations[i];
    check(!f.locked,'你的首发已确认');
    check(Array.isArray(b.order)&&b.order.length===5&&new Set(b.order).size===5&&b.order.every(n=>Number.isInteger(n)&&n>=0&&n<5),'每个位置需要一名不同的本队球员');
    f.order=b.order.slice();f.locked=true;
    if(r.formations.every(x=>x.locked))finishTeams(r);
    return;
  }
  if(b.action==='give'){
    check(r.phase==='gift'&&r.lead===i,'当前不能分配拍品');
    check(active(r).includes(b.target),'对方已集满');
    award(r,b.target,r.price,b.target===i?'自留':p.name+' 付款赠送');next(r,now);return;
  }
  check(b.action==='bid'&&r.phase==='auction'&&p.items.length<5,'当前不能加价');
  check(Number.isInteger(b.amount)&&b.amount>r.price&&b.amount<=p.money,'出价须高于现价且不超过余额');
  r.lead=i;r.price=b.amount;r.deadline=now+15000;
}
export function view(r,i){
 const {deck,solution,clueBank,offers,publicRev,bidBase,formations,formationBase,players,...rest}=r,clues=isMystery(r.mode);
 const card=c=>{if(!c)return;const item=isTeam(r.mode)?teamCard(c,r.mode):c;return {name:item.name,tags:item.tags,...(item.pos?{pos:item.pos,team:item.team}:{})}};
 const seats=players.map(({token,guessed,...p},j)=>({...p,items:p.items.map(c=>clues&&i===j?{...card(c),secret:c.secret,topic:c.topic}:card(c)),...(i===j?{guessed:guessed||[]}: {})}));
 const current=deck?.[r.index];
 let item=r.phase==='preview'?undefined:card(current);
 if(current&&r.mode==='nbaUnknown'&&(r.phase==='auction'||r.phase==='gift')){
   const [heightCm,weightKg]=measurements[current.name];
   item={name:'未知球员',position:current.tags[1],style:current.style,heightCm,weightKg};
 }
 const featured=r.phase==='preview'&&r.mode!=='nbaUnknown'?deck.find(c=>c.name===r.headliner):undefined;
 return {...rest,...(offers?{myOffer:offers[i]||0}:{}),...(formations?{formation:{confirmed:formations.map(f=>f.locked),order:formations[i].order}}:{}),...(featured?{headlinerTeam:teamCard(featured,r.mode).team}:{}),you:i,total:deck?.length,item,players:seats,...(r.phase==='done'&&clues?{solution}: {})};
}

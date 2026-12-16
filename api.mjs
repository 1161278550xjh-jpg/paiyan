import {check,member,lobby,join,act,tick,view} from './game.mjs';
export async function api(db,b,token){
  const now=Date.now();
  if(b.action==='create'){
    const p=member(b.name),r=lobby(p);
    for(let n=0;n<12;n++){
      const code=String(100000+crypto.getRandomValues(new Uint32Array(1))[0]%900000);
      if(await db.insert(code,r))return {code,token:p.token,rev:0,state:view(r,0)};
    }
    throw Error('房间创建繁忙，请重试');
  }
  check(/^\d{6}$/.test(b.code),'请输入六位组队码');
  for(let attempt=0;attempt<12;attempt++){
    const record=await db.get(b.code);check(record,'组队码无效');
    const r=JSON.parse(record.body),i=r.players.findIndex(p=>p.token===token);
    const entering=b.action==='join';check(entering||(i>=0&&!r.players[i].left),'请重新加入房间');
    const publicRev=r.publicRev??record.rev;
    const expired=tick(r,now);let newToken;
    if(entering){const p=member(b.name);join(r,p);newToken=p.token}
    else if(b.action!=='state'&&(!expired||b.action==='guess'))act(r,i,b,now);
    const reading=b.action==='state'&&!expired;
    const privateOffer=b.action==='offer'&&!expired;
    if(!reading){
      r.publicRev=publicRev+(privateOffer?0:1);
      if(r.phase==='formation')r.formationBase??=publicRev+1;
      if(b.action==='bid'&&!expired)r.bidBase??=publicRev;
      else delete r.bidBase;
    }
    if(reading||await db.update(b.code,r,record.rev,privateOffer)){
      if(expired&&b.action!=='state'&&b.action!=='guess')throw Error(b.action==='confirmLineup'?'排阵时间已到，正在显示结算':'回合已更新，请确认当前拍品');
      if(b.action==='leave')return {left:true};
      const rev=reading?publicRev:r.publicRev;
      if(privateOffer)return {rev,offer:{serial:r.serial,amount:r.offers[i]}};
      if(reading&&b.since===rev){
        const timed=['auction','sealed','gift','preview','formation'].includes(r.phase);
        return {rev,storageRev:record.rev,unchanged:true,wakeAt:timed?r.deadline:undefined};
      }
      if(r.phase==='formation'&&Number.isInteger(b.since)&&b.since>=r.formationBase&&b.since<rev){
        return {rev,formation:{serial:r.serial,confirmed:r.formations.map(f=>f.locked),order:r.formations[i].order}};
      }
      if(Number.isInteger(b.since)&&b.since>=r.bidBase&&b.since<rev&&r.phase==='auction'&&!entering){
        return {rev,bid:{serial:r.serial,price:r.price,lead:r.lead,deadline:r.deadline}};
      }
      return {code:b.code,token:newToken,rev,state:view(r,entering?r.players.length-1:r.players.findIndex(p=>p.token===token))};
    }
  }
  throw Error('刚刚有人出价，请再试一次');
}
export const tableSQL='CREATE TABLE IF NOT EXISTS rooms(code TEXT PRIMARY KEY, rev INTEGER NOT NULL DEFAULT 0, body TEXT NOT NULL)';
export const insertSQL='INSERT OR IGNORE INTO rooms(code,body) VALUES(?,?)';
export const updateSQL='UPDATE rooms SET body=?,rev=rev+1 WHERE code=? AND rev=?';
export const getSQL='SELECT body,rev FROM rooms WHERE code=?';

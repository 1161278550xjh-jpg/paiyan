import {modern,classic,legacyTeams} from './seasons.mjs';

const spots=['PG','SG','SF','PF','C'];
const labels={PG:'控卫',SG:'分卫',SF:'小前锋',PF:'大前锋',C:'中锋'};
function withTags(c){return {...c,tags:[c.style,c.pos.map(p=>p+' '+labels[p]).join(' / ')]}}
const activeRoster=modern.map(withTags);
export const rosters={nba:activeRoster,nbaUnknown:activeRoster,nbaBlind:activeRoster,nba2010:classic.map(withTags)};
export const isTeam=mode=>Object.hasOwn(rosters,mode);
const latest=new Map(rosters.nba.map(c=>[c.name,c]));
const historicalTeams=new Map([...Object.entries(legacyTeams),...classic.map(c=>[c.name,c.team])]);
export function teamCard(card,mode){
 if(!card?.pos)return latest.get(card?.name)||card;
 if(card.team)return card;
 const team=mode==='nba2010'?historicalTeams.get(card.name):latest.get(card.name)?.team;
 return {...card,team};
}

function assignPositions(cards){
 let best;
 function visit(order,used,penalty){
  if(best&&penalty>=best.penalty)return;
  if(order.length===5){best={order,penalty};return}
  const role=spots[order.length];
  for(let i=0;i<5;i++){
   if(used.has(i))continue;
   const options=cards[i].pos,index=options.indexOf(role);
   const distance=Math.min(...options.map(p=>Math.abs(spots.indexOf(p)-order.length)));
   const cost=index>=0?index*.15:1+distance*.65;
   used.add(i);visit([...order,cards[i]],used,penalty+cost);used.delete(i);
  }
 }
 visit([],new Set(),0);
 return best;
}
export function recommend(items){
 const cards=items.map(teamCard);return assignPositions(cards).order.map(c=>cards.indexOf(c));
}
export function lineup(items,selection=recommend(items)){
 const cards=items.map(teamCard),order=selection.map(i=>cards[i]);
 const counts=i=>cards.map(c=>c.stats[i]).sort((a,b)=>b-a);
 const [primary,secondary]=counts(1),[stopper,helper]=counts(2),[rim,helpRim]=counts(3),[board,helpBoard]=counts(4);
 const shooting=counts(0),finish=cards.map(c=>c.scoring).sort((a,b)=>b-a);
 const gaps=spots.filter((p,i)=>!order[i].pos.includes(p));
 const fit=100-gaps.length*17;
 // Grade the creator together with the four players available to finish his passes.
 const handler=cards.reduce((best,c)=>c.stats[1]>best.stats[1]?c:best);
 const outlets=cards.filter(c=>c!==handler);
 const outletThreat=outlets.map(c=>Math.max(c.stats[0],c.pos.some(p=>p==='C'||p==='PF')?c.scoring*.92:c.scoring*.74)).sort((a,b)=>b-a);
 const connection=Math.round(Math.sqrt(handler.stats[1]*(outletThreat[0]*.4+outletThreat[1]*.35+outletThreat[2]*.25))*10);
 const dims={
  进攻配合:connection,
  位置覆盖:fit,
  进攻空间:Math.round(shooting[0]*1.5+shooting[1]*2.5+shooting[2]*3.5+shooting[3]*2.5),
  持球创造:Math.round(primary*3.4+secondary*2+order[0].stats[1]*1.6+finish[0]*2+finish[1]),
  终结得分:Math.round(finish[0]*4+finish[1]*3+finish[2]*2+finish[3]),
  外线换防:Math.round(stopper*4+helper*3+counts(2)[2]*3),
  护筐篮板:Math.round(rim*2.9+order[4].stats[3]*1.5+helpRim*1.1+board*2+order[3].stats[4]+helpBoard*1.5)
 };
 const roleFit=Math.min(dims.进攻空间,dims.持球创造,dims.护筐篮板);
 const score=+(fit*.21+connection*.10+dims.进攻空间*.11+dims.持球创造*.13+dims.终结得分*.12+dims.外线换防*.12+dims.护筐篮板*.13+roleFit*.08).toFixed(1);
 const assignments=order.map((c,i)=>({position:spots[i],name:c.name,out:!c.pos.includes(spots[i])}));
 const conclusion=gaps.length?'需要客串'+gaps.map(p=>labels[p]).join('、')+'，对手可以围绕错位布置攻防。':'五个位置均有合适人选，可以按各自熟悉的职责落位。';
 const weakest=Object.entries(dims).filter(([k])=>k!=='位置覆盖').sort((a,b)=>a[1]-b[1])[0][0];
 return {score,dims,assignments,review:conclusion+' 相对薄弱的环节是'+weakest+'。'};
}


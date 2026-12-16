import songs from './song-facts.mjs';
import existingFacts from './player-facts.mjs';
import extraFacts from './extra-player-facts.mjs';
const players={...existingFacts,...extraFacts};
import stories from './stories.mjs';
import {classics,wildcards} from './music.mjs';
import {isTeam,lineup,rosters} from './basketball.mjs';
import {extraBios} from './seasons.mjs';
import {bios as previousBios} from './bios.mjs';
const bios={...previousBios,...extraBios};
export const modeLabels={song:'拍歌',nba:'拍 NBA 现役球员',nbaUnknown:'拍未知 NBA 球员',nbaBlind:'NBA 现役球员盲拍',nba2010:'拍 NBA 球员之 2010',songClue:'拍歌曲线索',nbaClue:'拍 NBA 线索'};
export const isMystery=m=>m==='songClue'||m==='nbaClue';
export function shuffle(array){const a=[...array];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
const normalize=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu,'');
const teamNames={atl:'老鹰',bos:'凯尔特人',bkn:'篮网',cha:'黄蜂',chi:'公牛',cle:'骑士',dal:'独行侠',den:'掘金',det:'活塞',gs:'勇士',hou:'火箭',ind:'步行者',lac:'快船',lal:'湖人',mem:'灰熊',mia:'热火',mil:'雄鹿',min:'森林狼',no:'鹈鹕',ny:'尼克斯',okc:'雷霆',orl:'魔术',phi:'76人',phx:'太阳',por:'开拓者',sac:'国王',sa:'马刺',tor:'猛龙',utah:'爵士',wsh:'奇才'};
const aliases={'斯蒂芬·库里':['库里','萌神'],'扬尼斯·阿德托昆博':['字母哥'],'凯文·杜兰特':['KD'],'维克托·文班亚马':['文班','文班亚马'],'尼古拉·约基奇':['约老师'],'谢伊·吉尔杰斯-亚历山大':['SGA','亚历山大'],'勒布朗·詹姆斯':['老詹','詹姆斯'],'卡尔-安东尼·唐斯':['唐斯'],'安东尼·戴维斯':['浓眉','浓眉哥'],'克里斯·保罗':['CP3'],'克莱·汤普森':['克莱'],'SHE':['S.H.E']};
const spelling={'SuperStar':'Super Star','LastDance':'Last Dance','KissGoodbye':'Kiss Goodbye','今天妳要嫁给我':'今天你要嫁给我'};
export function correct(r,input){
 const s=normalize(input),n=r.solution;if(!s)return false;
 const accepted=[n,spelling[n],...(aliases[n]||[])];
 if(r.mode==='nbaClue'){accepted.push(bios[n]?.en);const last=n.split('·').at(-1);if(rosters.nba.filter(c=>c.name.split('·').at(-1)===last).length===1)accepted.push(last)}
 return accepted.filter(Boolean).some(a=>normalize(a)===s);
}
const awardNames={'MVP':'常规赛 MVP','Finals MVP':'总决赛 MVP','All-Star MVP':'全明星赛 MVP','Rookie of the Year':'最佳新秀','Most Improved Player':'最快进步球员','Defensive Player of the Year':'最佳防守球员','Sixth Man of the Year':'最佳第六人','Clutch Player of the Year':'最佳关键球员'};
function awardLabel(name){
 const team=name.match(/^All-(NBA|Defensive|Rookie) ([123])/);
 return team?({NBA:'最佳阵容',Defensive:'最佳防守阵容',Rookie:'最佳新秀阵容'}[team[1]]+['','一阵','二阵','三阵'][team[2]]):awardNames[name]||name;
}
const scoringNights={'卢卡·东契奇':[2024,73],'乔尔·恩比德':[2024,70],'德文·布克':[2017,70],'多诺万·米切尔':[2023,71],'卡尔-安东尼·唐斯':[2024,62],'扬尼斯·阿德托昆博':[2023,64],'克莱·汤普森':[2016,60],'詹姆斯·哈登':[2019,60]};
function clueDeck(r,card,mode,count){
 const song=mode==='songClue',bank=[],pool=song?classics:rosters.nba;
 const add=(grade,topic,text)=>bank.push({grade,topic,text});
 const letters=[...normalize(card.name)];
 if(song){
  const [artist,lang,style]=card.tags,release=songs[card.name];
  if(release){
   const [album,year,seconds]=release;
   add('B','年代','资料库收录的录音版本发行于 '+year+' 年。');
   add('C','年代','这个版本发行于 '+Math.floor(year/10)*10+' 年代。');
   if(normalize(album).includes(normalize(card.name))){add('B','唱片','收录唱片的标题中也出现了这首歌的名字。')}
   else add('A','唱片','资料库收录的版本出自《'+album+'》。');
   const companion=shuffle(Object.entries(songs).filter(([n,d])=>n!==card.name&&normalize(d[0])===normalize(album)&&d[1]===year&&!n.includes(card.name)&&classics.some(c=>c.name===n&&c.tags[0]===artist)))[0];
   const benchmarks=shuffle(Object.entries(songs).filter(([n,d])=>n!==card.name&&Math.abs(d[1]-year)>=2&&Math.abs(d[1]-year)<=9&&!n.includes(card.name)));
   if(benchmarks.length){const [other,d]=benchmarks[0];add('C','年代','把收录版本放上时间线，它比《'+other+'》的 '+d[1]+' 年版本更'+(year<d[1]?'早。':'晚。'));}
   if(companion)add('A','同碟曲目','同一张唱片还收有《'+companion[0]+'》。');
   if(seconds>0)add('C','时长','这版录音时长在 '+Math.floor(seconds/30)*30+' 到 '+(Math.floor(seconds/30)*30+30)+' 秒之间。');
  }
  if(stories[card.name])add('A','故事',stories[card.name]);
  if(['青花瓷','山丘','给自己的歌','稻香'].includes(card.name))add('B','荣誉','曾获金曲奖年度歌曲。');
  add('B','编曲','曲库给这首歌的风格标签是「'+style+'」。');
  add('C','语言','这张卡的语言分类是'+lang+'。');
  const peers=shuffle(pool.filter(c=>c.tags[0]===artist&&c.name!==card.name));
  if(peers.length)add('A','演唱','演唱者也录过《'+peers[0].name+'》。');
  const motifs=[['雨雪风云雷霜','天气'],['花树草林叶','植物'],['爱恋情心','感情'],['海江河湖水','水'],['年月夜天日时','时间或天象'],['红黑白蓝绿黄','颜色']];
  for(const [chars,idea] of motifs)if(letters.some(c=>chars.includes(c)))add('B','意象','标题中出现了与'+idea+'有关的字。');
 }else{
  const b=bios[card.name],f=players[card.name]||{};
  const peers=shuffle(Object.keys(players).filter(n=>n!==card.name&&f.year&&players[n].year===f.year));
  if(peers.length)add('B','选秀','与'+peers[0]+'同届参加 NBA 选秀。');
  if(f.year)add('B','选秀','参加的是 '+f.year+' 年 NBA 选秀。');
  if(f.pick)add('C','顺位',f.pick<=14?'他是乐透秀（前 14 顺位）。':f.pick<=30?'他在首轮后半段被选中。':'选秀时他等到了第二轮。');
  if(f.pick)add('A','顺位','选秀时在第 '+f.pick+' 顺位被选中。');
  for(const [award,y] of f.awards||[])add('A','荣誉',y+' 年曾获「'+awardLabel(award)+'」。');
  const night=scoringNights[card.name];if(night)add('A','单场表现',night[0]+' 年的一场 NBA 常规赛，他独得 '+night[1]+' 分。');
  if(f.place)add('C','出生地','球员资料登记的出生地在 '+(f.place==='USA'?'美国':f.place)+'。');
  add('B','年代','出生于 '+b.born+' 年。');add('B','身材','登记身高约 '+b.height+' 厘米。');
  add('C','位置','名单位置为 '+b.pos+'（G 后卫、F 前锋、C 中锋）。');
  add('B','打法','比赛中值得留意他的「'+card.tags[0]+'」。');
  add('A','球队','名单上的球队是'+teamNames[b.team]+'。');
  if(b.jersey)add('B','球衣','名单上的球衣号码是 '+b.jersey+'。');
  const best=card.stats.indexOf(Math.max(...card.stats));
  add('C','技术','在本游戏的球探卡中，'+['投射','组织','换防','护筐','篮板'][best]+'是他的最高项之一。');
 }
 add('C','字数',(song?'曲名':'中文译名')+'共 '+letters.length+' 个字或字母，忽略标点。');
 if(letters.length>=3)add('B','文字',(song?'曲名':'中文译名')+'的倒数第二个字是「'+letters.at(-2)+'」。');
 // Shortlists supplement sparse records. Shared alternatives keep intersections ambiguous.
 const rivals=shuffle(pool.filter(c=>c!==card)),shared=rivals.slice(0,10);
 for(const [grade,size] of [['A',14],['B',20],['C',28]])for(let j=0;j<5;j++){
  const choices=shuffle([card,...shared,...shuffle(rivals.slice(10)).slice(0,size-11)]);
  add(grade,'范围','以下候选中包含答案：'+choices.map(x=>x.name).join(' / '));
 }
 r.clueBank=shuffle(bank);
 return shuffle(Array.from({length:count},(_,i)=>({name:['A','B','B','C','C'][i%5]+' 级线索',tags:['收件人私密查看']})));
}
export function reveal(r,item,recipient){
 if(!r.clueBank||item.secret)return;
 const used=recipient.items,all=r.players.flatMap(p=>p.items);
 const candidates=r.clueBank.filter(x=>x.grade===item.name[0] && !(x.topic==='演唱'&&all.some(t=>t.topic==='演唱')));
 const cost=x=>(used.some(t=>t.secret===x.text)?1000:0)+(used.some(t=>t.topic===x.topic)?100:0)+(x.topic==='范围'?45:0)+all.filter(t=>t.secret===x.text).length*3;
 const chosen=candidates.reduce((a,b)=>cost(a)<=cost(b)?a:b);
 item.secret=chosen.text;item.topic=chosen.topic;
}

export function prepare(r,mode,count){
 if(isMystery(mode)){const pool=mode==='songClue'?classics:rosters.nba,card=pool[Math.floor(Math.random()*pool.length)];r.solution=card.name;return clueDeck(r,card,mode,count)}
 if(isTeam(mode))return shuffle(rosters[mode]).slice(0,count);
 const risks=Math.round(count*.34);return shuffle([...shuffle(classics).slice(0,count-risks),...shuffle(wildcards).slice(0,risks)]);
}
const craftPicks=new Set('青花瓷 以父之名 富士山下 山丘 给自己的歌 黑色柳丁 乱世巨星 红豆 稻香 半岛铁盒 单车 光辉岁月 夜曲 安静 天黑黑 爱很简单 海阔天空 玫瑰少年 罗刹海市 山河图 芒种 普通Disco 野狼disco 达拉崩吧 九局下半 差不多先生 消愁 平凡之路 生如夏花 故乡 南山南'.split(' '));
const hookFirst=new Set('学猫叫 一给我里giao 老鼠爱大米 小苹果 爱如火 伤不起 最炫民族风 狂浪 海草舞 我们不一样 隔壁泰山 你笑起来真好看 早安隆回 卡路里 咖喱咖喱 爱情买卖 两只蝴蝶 小鸡小鸡 一人饮酒醉 带你去旅行 沙漠骆驼 踩踩踩'.split(' '));
// Editorial game ratings: composition, artistic identity, familiarity and market appeal.
const singles={
 '最炫民族风':[88,86,99,97],'野狼disco':[89,94,94,91],'小苹果':[78,72,99,96],
 '芒种':[85,87,93,92],'爱如火':[52,55,97,90],'学猫叫':[57,49,96,90],
 '一给我里giao':[36,43,82,73],'一人饮酒醉':[54,55,86,79],'爱情买卖':[71,68,95,87],
 '达拉崩吧':[91,97,86,83],'差不多先生':[94,97,84,82],'罗刹海市':[92,96,93,89],
 '平凡之路':[95,92,98,94],'忐忑':[89,98,91,78],'沙漠骆驼':[77,73,95,91],
 '青花瓷':[98,99,99,97],'七里香':[97,94,99,97],'卡路里':[70,63,98,96]
};
function trackProfile(c){
 if(singles[c.name]){const [melody,art,reach,market]=singles[c.name];return {melody,art,reach,market};}
 const style=c.tags[2]||'',signature=craftPicks.has(c.name),hook=hookFirst.has(c.name);
 const lyrical=/民谣|抒情|情歌|说唱|古风|创作/.test(style),texture=/摇滚|蓝调|节奏|舞曲|实验|说唱|国风/.test(style);
 const melody=signature?97:hook?50:lyrical?85:80;
 const art=signature?96:hook?46:texture?88:lyrical?84:75;
 const reach=hook?98:signature?95:/舞曲|节奏|流行|情歌/.test(style)?89:83;
 return {melody,art,reach,market:hook?94:Math.min(98,Math.round(reach*.7+(texture?91:lyrical?86:81)*.3))};
}
export function album(cards){
 const tracks=cards.map(trackProfile),avg=k=>Math.round(tracks.reduce((s,x)=>s+x[k],0)/tracks.length);
 const styles=new Set(cards.map(c=>c.tags[2])).size,voices=new Set(cards.map(c=>c.tags[0])).size;
 const dims={旋律与写作:avg('melody'),艺术表达:avg('art'),大众传唱:avg('reach'),商业潜力:avg('market'),专辑编排:Math.min(98,68+3*voices+3*Math.min(styles,4)+(styles===2||styles===3?5:0))};
 const score=Number((dims.旋律与写作*.31+dims.艺术表达*.34+dims.大众传唱*.12+dims.商业潜力*.12+dims.专辑编排*.11).toFixed(1));
 const strongest=k=>cards[tracks.findIndex(x=>x[k]===Math.max(...tracks.map(t=>t[k])))].name;
 return {score,dims,review:'《'+strongest('market')+'》适合做先行单曲，《'+strongest('art')+'》撑起艺术表达。'+(styles<=2?'曲风较统一，连续听感集中。':'曲风横跨 '+styles+' 类，曲目之间的过渡决定整张专辑的听感。')};
}
export function standings(players,series,reports=players.map(p=>lineup(p.items))){
 const rows=players.map((p,i)=>({i,...reports[i],wins:0,losses:0}));
 const winner=s=>s.left>s.right?s.i:s.j;
 for(const s of series){rows[winner(s)].wins++;rows[winner(s)===s.i?s.j:s.i].losses++}
 const groups=Map.groupBy(rows,r=>r.wins),ranked=[];
 for(const wins of [...groups.keys()].sort((a,b)=>b-a)){
  const group=groups.get(wins),first=ranked.length+1;
  if(group.length===2){
   const match=series.find(s=>group.some(r=>r.i===s.i)&&group.some(r=>r.i===s.j));
   if(group[0].i!==winner(match))group.reverse();
  }
  group.forEach((row,i)=>ranked.push({...row,rank:group.length===2?first+i:first,tied:group.length>2}));
 }
 return ranked;
}
export function headliner(deck){
 const best=Math.max(...deck.map(c=>c.star));return shuffle(deck.filter(c=>c.star===best))[0].name;
}

export function playoffs(players,reports=players.map(p=>lineup(p.items))){
 const series=[];
 for(let i=0;i<players.length;i++)for(let j=i+1;j<players.length;j++){
  const measure=(a,b)=>{const x=reports[a].dims,y=reports[b].dims;return [x.进攻空间-y.护筐篮板,x.持球创造-y.外线换防,x.护筐篮板-y.护筐篮板]};
  const v=measure(i,j),w=measure(j,i),edge=v.map((n,k)=>n-w[k]),diff=edge[0]*.10+edge[1]*.12+edge[2]*.06+(reports[i].score-reports[j].score)*.72;
  const winner=diff===0?(players[i].items.map(c=>c.name).sort().join('')<players[j].items.map(c=>c.name).sort().join('')?i:j):diff>0?i:j;
  const gap=Math.abs(diff),loss=gap<6?3:gap<13?2:gap<23?1:0;
  const advantages=edge.map(n=>winner===i?n:-n),k=advantages.indexOf(Math.max(...advantages));
  series.push({i,j,left:winner===i?4:loss,right:winner===j?4:loss,reason:Math.abs(reports[i].dims.位置覆盖-reports[j].dims.位置覆盖)>=17 && reports[winner].dims.位置覆盖>reports[winner===i?j:i].dims.位置覆盖?players[winner].name+'的五人位置搭配更完整，可以利用对方客串位置制造错位。':gap<2?'纸面接近，预测打满七场，抢七只有微弱倾向。':players[winner].name+'更有机会依靠'+['外围投射拉开对方护筐手','持球点破解对方换防','护筐和篮板压低对方二次进攻'][k]+'拿下系列赛。'});
 }return series;
}

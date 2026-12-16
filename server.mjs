import {gzip} from 'node:zlib';
import http from 'node:http';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {api,tableSQL,insertSQL,getSQL,updateSQL} from './api.mjs';
const db=new DatabaseSync(process.env.PAIYAN_DB||new URL('rooms.sqlite',import.meta.url).pathname.replace(/^\/(?=[A-Za-z]:)/,'').split('/').map(decodeURIComponent).join('/'));
db.exec(tableSQL);
const waiting=new Map();
const storageRev=db.prepare('SELECT rev FROM rooms WHERE code=?');
const selectRev=db.prepare("SELECT coalesce(json_extract(body,'$.publicRev'),rev) AS rev FROM rooms WHERE code=?");
function waitForChange(code,rev,knownStorageRev,wakeAt,res){
 if(res.destroyed||(storageRev.get(code)?.rev!==knownStorageRev&&selectRev.get(code)?.rev!==rev))return;
 const wait=Math.max(1,Math.min(20000,(wakeAt??Infinity)-Date.now()));
 return new Promise(resolve=>{
   const group=waiting.get(code)??new Set();
   waiting.set(code,group);
   const finish=()=>{
     clearTimeout(timer);res.off('close',finish);group.delete(finish);
     if(!group.size)waiting.delete(code);
     resolve();
   };
   const timer=setTimeout(finish,wait);
   group.add(finish);res.once('close',finish);
 });
}
const insert=db.prepare(insertSQL),get=db.prepare(getSQL),update=db.prepare(updateSQL);
const store={insert:(c,r)=>insert.run(c,JSON.stringify(r)).changes,get:c=>get.get(c),update:(c,r,v,privateOffer)=>{const changed=update.run(JSON.stringify(r),c,v).changes;if(changed&&!privateOffer)waiting.get(c)?.forEach(wake=>wake());return changed}};
const server=http.createServer(async(req,res)=>{
 const reply=(status,type,data)=>{
   const headers={'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','Vary':'Accept-Encoding'};
   const finish=(bytes,compressed)=>{if(res.destroyed)return;if(compressed)headers['Content-Encoding']='gzip';res.writeHead(status,headers);res.end(bytes)};
   const acceptsGzip=(req.headers['accept-encoding']||'').split(',').some(value=>/^gzip$/i.test(value.trim()));
   if(acceptsGzip&&Buffer.byteLength(data)>=1536)gzip(data,{level:1},(err,bytes)=>finish(err?data:bytes,!err));
   else finish(data,false);
 };
 try{
 if(req.method==='GET'&&req.url==='/healthz'){
   try{db.prepare('SELECT code FROM rooms LIMIT 1').get();return reply(200,'text/plain','ok')}
   catch{return reply(503,'text/plain','database unavailable')}
 }
 if(req.method==='GET'&&['/','/app.js'].includes(req.url)){const html=req.url==='/';return reply(200,html?'text/html':'text/javascript',fs.readFileSync(new URL(html?'index.html':'app.js',import.meta.url)))}
 if(req.method!=='POST'||req.url!=='/api')return reply(404,'text/plain','');
 if(req.headers.origin&&new URL(req.headers.origin).host!==req.headers.host)return reply(403,'text/plain','');
 let body='';for await(const chunk of req){body+=chunk;if(body.length>4000)throw Error('请求过长')}
 const command=JSON.parse(body),token=req.headers.authorization;
 let result=await api(store,command,token);
 if(command.action==='state'&&command.wait===true&&result.unchanged){
   await waitForChange(command.code,result.rev,result.storageRev,result.wakeAt,res);
   if(res.destroyed)return;
   result=await api(store,command,token);
 }
 delete result.wakeAt;delete result.storageRev;
 reply(200,'application/json',JSON.stringify({...result,now:Date.now()}));
 }catch(e){reply(400,'application/json',JSON.stringify({error:e.message}))}
});
const port=Number(process.env.PORT||8635);
server.on('error',e=>{console.error(e.message);process.exitCode=1});
server.listen(port,'0.0.0.0',()=>{
 console.log('拍盐服务已启动，监听端口 '+server.address().port);
});

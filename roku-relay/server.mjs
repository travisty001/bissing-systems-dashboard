import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const publicDir=fileURLToPath(new URL('./public/',import.meta.url));
const config = JSON.parse(await readFile(process.env.ROKU_CONFIG || new URL('./config.json', import.meta.url), 'utf8'));
const { guestAddress, authorizedTailnetPeer, tailnetAddress } = config;
const subnet = guestAddress.split('.').slice(0,3).join('.');
const rooms = new Map(config.rooms.map(({token, ...room}) => [token,room]));
const allowedKeys=new Set('Back Home Up Left Right Down Select InstantReplay Info Rev Play Fwd VolumeDown VolumeMute VolumeUp PowerOn PowerOff'.split(' '));
const limits=new Map(), cache=new Map();
function send(res,status,data,type='application/json'){
 res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'"});res.end(type==='application/json'?JSON.stringify(data):data);
}
const error=(res,code,message)=>send(res,code,{error:message});
// Recover changed leases only on the guest subnet, using immutable Roku device IDs.
// No periodic scanner, no private-network probes, and never retry a sent keypress.
const guestIP=ip=>typeof ip==='string'&&ip.startsWith(subnet+'.')&&/^[0-9]{1,3}$/.test(ip.split('.')[3])&&Number(ip.split('.')[3])>=2&&Number(ip.split('.')[3])<=254&&ip!==guestAddress;
const roomById=new Map([...rooms.values()].map(r=>[r.deviceId,r]));
function readIdentity(ip,timeout=1100){
 return new Promise((resolve,reject)=>{
  if(!guestIP(ip))return reject(new Error('Not a guest Roku address'));
  const req=http.get({host:ip,port:8060,path:'/query/device-info',localAddress:guestAddress,agent:false},res=>{
   if(res.statusCode!==200){res.resume();return reject(new Error('Roku unavailable'));}
   let xml='';res.setEncoding('utf8');res.on('data',c=>{xml+=c;if(xml.length>65536)req.destroy(new Error('Oversize identity'));});
   res.on('end',()=>{const id=/<device-id>\s*([^<]+)\s*<\/device-id>/.exec(xml)?.[1]?.trim();if(!id)return reject(new Error('No identity'));resolve({id,xml});});res.on('error',reject);
  }); const timer=setTimeout(()=>req.destroy(new Error('Identity timeout')),timeout);req.on('close',()=>clearTimeout(timer));req.on('error',reject);
 });
}
let discovery=null,lastDiscovery=0;
function rediscover(){
 if(discovery)return discovery;
 if(Date.now()-lastDiscovery<15000)return Promise.resolve();
 lastDiscovery=Date.now();
 discovery=(async()=>{
  const found=new Set(); const candidates=[...new Set([...rooms.values()].map(r=>r.ip).concat(Array.from({length:253},(_,i)=>subnet+'.'+(i+2))))].filter(guestIP);let next=0;
  await Promise.all(Array.from({length:48},async()=>{while(next<candidates.length&&found.size<roomById.size){const ip=candidates[next++];try{const {id}=await readIdentity(ip);const room=roomById.get(id);if(room){found.add(id);if(room.ip!==ip){console.log('Rediscovered '+room.name+' at '+ip);room.ip=ip;cache.delete(id);}}}catch{}}}));
 })().finally(()=>{discovery=null;}); return discovery;
}
async function roku(room,path,method='GET'){
 let ip=room.ip, identity;
 try{identity=await readIdentity(ip,1800);if(identity.id!==room.deviceId)throw new Error('Identity mismatch');}
 catch(e){
  if(method!=='GET'){void rediscover();throw new Error('Roku address changed; retry after status refresh');}
  await rediscover();ip=room.ip;identity=await readIdentity(ip,1800);if(identity.id!==room.deviceId)throw new Error('Identity mismatch');
 }
 if(path==='query/device-info'&&method==='GET')return new Response(identity.xml,{headers:{'content-type':'application/xml'}});
 // Pin the verified address for this request, even if another discovery updates the map.
 const r=await fetch('http://'+ip+':8060/'+path,{method,signal:AbortSignal.timeout(3200),redirect:'error'});
 if(!r.ok)throw new Error('Roku responded '+r.status);return r;
}
async function status(room){
 const old=cache.get(room.deviceId);if(old&&Date.now()-old.at<4000)return old.value;
 let value={name:room.name,connected:false,volume:false,power:false};
 try{
  const xml=await (await roku(room,'query/device-info')).text();
  const tv=/<is-tv>true<\/is-tv>/.test(xml), volume=tv||/<supports-audio-guide>true<\/supports-audio-guide>/.test(xml)&&/<supports-tv-power-control>true<\/supports-tv-power-control>/.test(xml);
  value={name:room.name,connected:true,volume,power:tv};
 }catch{}
 cache.set(room.deviceId,{at:Date.now(),value});return value;
}
const server=http.createServer(async(req,res)=>{
 try{
  const peer=req.socket.remoteAddress?.replace(/^::ffff:/,'');
  if(peer!=='127.0.0.1'&&peer!=='::1'&&peer!==authorizedTailnetPeer&&peer!==guestAddress&&!guestIP(peer))return error(res,403,'Connect to AirBandB Wi-Fi.');
  const host=req.headers.host;
  if(![guestAddress+':8787','127.0.0.1:8787','localhost:8787',tailnetAddress+':8787'].includes(host))return error(res,403,'Invalid host');
  const path=new URL(req.url,'http://localhost').pathname;
  if(path==='/health'&&req.method==='GET')return send(res,200,{ok:true});
  const m=/^\/r\/([A-Za-z0-9_-]+)(?:\/(.*))?$/.exec(path);
  const room=m&&rooms.get(m[1]);if(!room)return error(res,404,'Not found');
  if(m[2]===undefined&&req.method==='GET'){res.writeHead(302,{Location:path+'/'});return res.end();}
  const tail=m[2];
  if(req.method==='GET'&&['','style.css','app.js','arcade.js'].includes(tail)){
   const filename=tail||'index.html', type=filename.endsWith('.css')?'text/css; charset=utf-8':filename.endsWith('.js')?'text/javascript; charset=utf-8':'text/html; charset=utf-8';
   return send(res,200,await readFile(publicDir+filename),type);
  }
  if(req.method==='GET'){
   if(tail==='api/status')return send(res,200,await status(room));
   if(tail==='api/apps')return send(res,200,await (await roku(room,'query/apps')).text(),'application/xml');
   const icon=/^api\/icon\/(\d{1,12})$/.exec(tail);
   if(icon){const r=await roku(room,'query/icon/'+icon[1]);const t=r.headers.get('content-type')||'image/png';return send(res,200,Buffer.from(await r.arrayBuffer()),/^image\/(png|jpeg|gif|webp)/i.test(t)?t:'application/octet-stream');}
   return error(res,404,'Not found');
  }
  if(req.method!=='POST'||!['api/key','api/launch'].includes(tail))return error(res,405,'Method not allowed');
  if(req.headers['x-remote-control']!=='1'||!String(req.headers['content-type']).startsWith('application/json')||(req.headers.origin&&req.headers.origin!=='http://'+host)||req.headers['sec-fetch-site']==='cross-site')return error(res,403,'Invalid request');
  const limitKey=peer+':'+room.deviceId,now=Date.now(),times=(limits.get(limitKey)||[]).filter(t=>now-t<1000);
  if(times.length>=6)return error(res,429,'Please wait a moment.');
  times.push(now);limits.set(limitKey,times);
  let body='';for await(const chunk of req){body+=chunk;if(body.length>1024)return error(res,413,'Request too large');}
  let data;try{data=JSON.parse(body)}catch{return error(res,400,'Invalid request');}
  if(tail==='api/key'){
   if(!allowedKeys.has(data.key))return error(res,400,'Unsupported key');
   if(/^(Volume|Power)/.test(data.key)){const st=await status(room);if(!(data.key.startsWith('Volume')?st.volume:st.power))return error(res,400,'Unsupported key');}
   await roku(room,'keypress/'+data.key,'POST');
  }else{
   if(typeof data.appId!=='string'||!/^\d{1,12}$/.test(data.appId))return error(res,400,'Invalid app');
   await roku(room,'launch/'+data.appId,'POST');
  }
  return send(res,200,{ok:true});
 }catch(e){if(!res.headersSent)error(res,503,'Roku unavailable. Please try again.');else res.end();}
});
server.requestTimeout=20000;server.headersTimeout=6000;
server.listen(8787,'0.0.0.0',()=>console.log('Bissing House unified Roku relay listening on port 8787'));


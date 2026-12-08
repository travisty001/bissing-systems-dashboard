
(()=>{'use strict';
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)], theater=$('#theater'), canvas=$('#game-canvas'), ctx=canvas.getContext('2d'), W=480,H=360;
const keys=new Map(), held=k=>[...keys.values()].includes(k), names={sky:'Sky Patrol 1942',galaga:'Galaga-style',snake:'Snake',breakout:'Breakout',asteroids:'Asteroids'}, help={sky:'Fly in any direction · hold A to fire · collect gold P upgrades.',galaga:'Left / right to move · A to fire (hold both).',snake:'Use all four directions · collect the food.',breakout:'Left / right to move · A to launch.',asteroids:'Left / right to rotate · up to thrust · A to fire.'};
let mode='sky',active=false,running=false,paused=false,over=false,score=0,best=0,last=0,raf=0,state={},star=Array.from({length:80},()=>[Math.random()*W,Math.random()*H,Math.random()*1.5+.4]);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), rand=(a,b)=>a+Math.random()*(b-a), wrap=(x,n)=>(x+n)%n, dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function storage(){try{return Number(localStorage.getItem('arcade-best:'+mode))||0}catch{return 0}}
function hud(){$('#game-score').textContent='SCORE '+score;$('#game-best').textContent='BEST '+best}
function add(n){score+=n;if(score>best){best=score;try{localStorage.setItem('arcade-best:'+mode,best)}catch{}}hud()}
function msg(title,detail,button){$('#game-message-title').textContent=title;$('#game-message-detail').textContent=detail;$('#game-start').textContent=button;$('#game-message').hidden=false}
const stick=$('#game-stick'), knob=$('#stick-knob');
let stickPointer=null, stickX=0, stickY=0, stickDirection=null;
function centerStick(){stickPointer=null;stickX=stickY=0;stickDirection=null;knob.style.transform='translate(-50%,-50%)';stick.classList.remove('engaged')}
function axisX(){return clamp(stickX+Number(held('right'))-Number(held('left')),-1,1)}
function axisY(){return clamp(stickY+Number(held('down'))-Number(held('up')),-1,1)}
function thrust(){return Math.max(0,-stickY,Number(held('up')))}
function clearKeys(){keys.clear();centerStick();all('[data-control]').forEach(b=>b.classList.remove('held'))}
function wave(level){return Array.from({length:24},(_,i)=>({x:72+(i%8)*44,y:44+Math.floor(i/8)*26,alive:true}))}
function rocks(n){return Array.from({length:n},(_,i)=>{let a=rand(0,Math.PI*2),r=rand(15,25);return{x:i%2?rand(0,W):rand(0,80),y:i%2?rand(0,80):rand(0,H),vx:Math.cos(a)*rand(25,48),vy:Math.sin(a)*rand(25,48),r}})}
function food(){let f;do{f={x:Math.floor(Math.random()*24),y:Math.floor(Math.random()*18)}}while(state.body.some(p=>p.x===f.x&&p.y===f.y));return f}
function reset(preserveInput=false){score=0;best=storage();paused=false;over=false;if(!preserveInput)clearKeys();hud();if(newGames[mode])state=newGames[mode].reset();if(mode==='sky')state=skyReset();if(mode==='galaga')state={x:240,bullets:[],enemy:[],formation:wave(1),offset:0,dir:1,t:0,shot:0,enemyShot:1,level:1,lives:3,inv:0};if(mode==='snake'){state={body:[{x:12,y:9},{x:11,y:9},{x:10,y:9}],dir:'right',next:'right',tick:0};state.food=food()}if(mode==='breakout')state={x:240,b:{x:240,y:310,vx:135,vy:-180},launched:false,lives:3,level:1,bricks:Array.from({length:40},(_,i)=>({x:21+i%8*55,y:40+Math.floor(i/8)*22,alive:true}))};if(mode==='asteroids')state={ship:{x:240,y:180,a:-Math.PI/2,vx:0,vy:0},rocks:rocks(5),bullets:[],shot:0,lives:3,inv:2,level:1};$('#game-pause').querySelector('small').textContent='PAUSE'}
function select(m){mode=m;all('[data-game]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.game===m)));$('#game-label').textContent=names[m];$('#game-help').textContent=help[m];
 const fire=$('#game-fire'), action=newGames[m]?.action ?? (m==='lantern'?'START':m==='breakout'?'LAUNCH':'FIRE');
 fire.querySelector('small').textContent=action;
 fire.setAttribute('aria-label',action.charAt(0)+action.slice(1).toLowerCase());
 running=false;reset();msg(names[m],help[m],'Start game');draw()}
function start(preserveInput=false){setFocus(true);if(paused&&!over){paused=false;running=true;$('#game-message').hidden=true;$('#game-pause').querySelector('small').textContent='PAUSE';return}reset(preserveInput);running=true;if(mode==='snake'&&stickDirection)direction(stickDirection);$('#game-message').hidden=true}
function finish(title='Game over'){running=false;over=true;clearKeys();msg(title,'Score '+score+' · Best '+best,'Play again')}
function pause(){if(!active||over||(!running&&!paused))return;if(paused){start();return}running=false;paused=true;clearKeys();$('#game-pause').querySelector('small').textContent='RESUME';msg('Paused','Your game is saved for this session.','Resume')}
function open(chosen){if(typeof chosen==='string'&&names[chosen])mode=chosen;active=true;document.body.classList.add('theater-mode');theater.hidden=false;window.scrollTo(0,0);select(mode);setFocus(typeof chosen==='string');enterFullscreen();last=performance.now();cancelAnimationFrame(raf);raf=requestAnimationFrame(loop)}
function exit(){setFocus(false);active=false;running=false;clearKeys();cancelAnimationFrame(raf);theater.hidden=true;document.body.classList.remove('theater-mode');leaveFullscreen();$('#arcade-open').focus()}
$('#arcade-open').onclick=()=>open();all('[data-launch-game]').forEach(b=>b.onclick=()=>open(b.dataset.launchGame));$('#arcade-exit').onclick=exit;$('#game-start').onclick=()=>start();$('#game-pause').onclick=pause;$('#game-restart').onclick=()=>{paused=false;start()};function setFocus(on){theater.classList.toggle('game-focus',on);$('#arcade-games').setAttribute('aria-expanded',String(!on));}
function syncFullscreen(){const on=!!document.fullscreenElement;const b=$('#arcade-full');b.setAttribute('aria-pressed',String(on));b.setAttribute('aria-label',on?'Exit fullscreen':'Enter fullscreen');b.textContent=on?'⊡':'⛶';}
async function enterFullscreen(){try{if(!document.fullscreenElement&&theater.requestFullscreen)await theater.requestFullscreen();if(document.fullscreenElement){try{await screen.orientation?.lock?.('landscape')}catch{}}}catch{}syncFullscreen();}
function leaveFullscreen(){try{screen.orientation?.unlock?.()}catch{}if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{});}
document.addEventListener('fullscreenchange',syncFullscreen);
$('#arcade-full').onclick=()=>{if(document.fullscreenElement)leaveFullscreen();else enterFullscreen()};
$('#arcade-games').onclick=()=>{const show=theater.classList.contains('game-focus');if(show&&running)pause();setFocus(!show)};
all('[data-game]').forEach(b=>b.onclick=()=>{select(b.dataset.game);setFocus(true)});
all('[data-control]').forEach(b=>{const release=e=>{keys.delete(e.pointerId);b.classList.toggle('held',held(b.dataset.control))};b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.set(e.pointerId,b.dataset.control);b.classList.add('held');if(mode==='snake')direction(b.dataset.control);if(paused)return;if(!running&&!over&&b.dataset.control==='fire'){start(true);keys.set(e.pointerId,'fire');b.classList.add('held')}if(running&&b.dataset.control==='fire')newGames[mode]?.press?.()});for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,release)});
function moveStick(e){
 const r=stick.getBoundingClientRect(),radius=Math.max(1,Math.min(r.width,r.height)*.31),dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2,d=Math.hypot(dx,dy),scale=d>radius?radius/d:1;
 knob.style.transform='translate(-50%,-50%) translate('+dx*scale+'px,'+dy*scale+'px)';
 const strength=clamp((d/radius-.14)/.86,0,1);
 stickX=d?dx/d*strength:0;stickY=d?dy/d*strength:0;
 const next=strength===0?null:Math.abs(dx)>=Math.abs(dy)?(dx<0?'left':'right'):(dy<0?'up':'down');
 if(mode==='snake'&&next&&next!==stickDirection&&running&&!paused)direction(next);
 stickDirection=next;
}
stick.addEventListener('pointerdown',e=>{if(!active||paused||stickPointer!==null)return;e.preventDefault();stickPointer=e.pointerId;stick.setPointerCapture(e.pointerId);stick.classList.add('engaged');moveStick(e)});
stick.addEventListener('pointermove',e=>{if(e.pointerId===stickPointer){e.preventDefault();moveStick(e)}});
for(const type of ['pointerup','pointercancel','lostpointercapture'])stick.addEventListener(type,e=>{if(e.pointerId===stickPointer)centerStick()});
const map={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',a:'left',d:'right',w:'up',s:'down',' ':'fire',Enter:'fire'};
window.addEventListener('keydown',e=>{if(!active)return;const k=map[e.key];if(k){e.preventDefault();e.stopImmediatePropagation();keys.set('key:'+e.code,k);if(mode==='snake')direction(k);if(k==='fire'&&!running&&!over&&!paused){start(true);keys.set('key:'+e.code,k)}if(running&&k==='fire'&&!e.repeat)newGames[mode]?.press?.()}else if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();exit()}else if(e.key.toLowerCase()==='p'){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)pause()}},true);
window.addEventListener('keyup',e=>{if(active&&map[e.key]){e.preventDefault();e.stopImmediatePropagation();keys.delete('key:'+e.code)}},true);
window.addEventListener('blur',()=>{clearKeys();if(active&&running)pause()});document.addEventListener('visibilitychange',()=>{if(document.hidden&&active&&running)pause()});
function direction(k){const opp={left:'right',right:'left',up:'down',down:'up'};if(opp[k]&&opp[k]!==state.dir)state.next=k}
function tickGalaga(dt){const s=state;s.t+=dt;s.inv=Math.max(0,s.inv-dt);s.x=clamp(s.x+axisX()*245*dt,16,W-16);s.shot-=dt;if(held('fire')&&s.shot<=0){s.bullets.push({x:s.x,y:315});s.shot=.16}s.offset+=s.dir*dt*(34+s.level*8);if(Math.abs(s.offset)>49){s.offset=clamp(s.offset,-49,49);s.dir*=-1}for(const b of s.bullets)b.y-=355*dt;s.bullets=s.bullets.filter(b=>b.y>0);for(const b of s.bullets){for(const e of s.formation)if(e.alive&&Math.abs(b.x-e.x-s.offset)<15&&Math.abs(b.y-e.y-Math.sin(s.t*2+e.x)*4)<11){e.alive=false;b.y=-100;add(100);break}}s.enemyShot-=dt;if(s.enemyShot<=0){const a=s.formation.filter(e=>e.alive);if(a.length){const e=a[Math.floor(Math.random()*a.length)];s.enemy.push({x:e.x+s.offset,y:e.y,vx:clamp((s.x-e.x)*.35,-65,65)})}s.enemyShot=Math.max(.22,1.0-s.level*.09)}for(const b of s.enemy){b.y+=155*dt;b.x+=b.vx*dt;if(s.inv===0&&Math.abs(b.x-s.x)<15&&Math.abs(b.y-328)<13){s.lives--;s.inv=1.5;b.y=H+1;if(!s.lives)finish()}}s.enemy=s.enemy.filter(b=>b.y<H);if(s.formation.every(e=>!e.alive)){s.level++;s.formation=wave(s.level);s.enemy=[];add(500)}}
function tickSnake(dt){const s=state;s.tick+=dt;if(s.tick<Math.max(.065,.16-score*.00045))return;s.tick=0;s.dir=s.next;const d={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]}[s.dir],p={x:s.body[0].x+d[0],y:s.body[0].y+d[1]},eat=p.x===s.food.x&&p.y===s.food.y;if(p.x<0||p.x>=24||p.y<0||p.y>=18||s.body.slice(0,eat?undefined:-1).some(b=>p.x===b.x&&p.y===b.y)){finish();return}s.body.unshift(p);if(eat){add(10);if(s.body.length===432){finish();return}s.food=food()}else s.body.pop()}
function tickBreak(dt){const s=state,b=s.b;s.x=clamp(s.x+axisX()*300*dt,40,W-40);if(!s.launched){b.x=s.x;b.y=315;if(held('fire'))s.launched=true;return}b.x+=b.vx*dt;b.y+=b.vy*dt;if(b.x<6||b.x>W-6){b.x=clamp(b.x,6,W-6);b.vx*=-1}if(b.y<6){b.y=6;b.vy=Math.abs(b.vy)}if(b.vy>0&&b.y>=319&&b.y<=335&&Math.abs(b.x-s.x)<44){b.y=318;b.vy=-Math.abs(b.vy);b.vx=(b.x-s.x)*5.7}for(const r of s.bricks)if(r.alive&&b.x>=r.x-5&&b.x<=r.x+53&&b.y>=r.y-5&&b.y<=r.y+19){r.alive=false;b.vy*=-1;add(25);break}if(b.y>H){s.lives--;if(!s.lives){finish();return}s.launched=false;b.vx=135;b.vy=-180}if(s.bricks.every(r=>!r.alive)){s.level++;s.bricks.forEach(r=>r.alive=true);s.launched=false;b.vy=-180-s.level*15;add(300)}}
function tickAst(dt){const s=state,p=s.ship;p.a+=axisX()*3.8*dt;if(thrust()>0){p.vx+=Math.cos(p.a)*165*dt*thrust();p.vy+=Math.sin(p.a)*165*dt*thrust()}const v=Math.hypot(p.vx,p.vy);if(v>230){p.vx*=230/v;p.vy*=230/v}p.vx*=Math.pow(.985,dt*60);p.vy*=Math.pow(.985,dt*60);p.x=wrap(p.x+p.vx*dt,W);p.y=wrap(p.y+p.vy*dt,H);s.inv=Math.max(0,s.inv-dt);s.shot-=dt;if(held('fire')&&s.shot<=0){s.shot=.2;s.bullets.push({x:p.x,y:p.y,vx:Math.cos(p.a)*300+p.vx,vy:Math.sin(p.a)*300+p.vy,life:1.2})}for(const r of s.rocks){r.x=wrap(r.x+r.vx*dt,W);r.y=wrap(r.y+r.vy*dt,H)}for(const b of s.bullets){b.x=wrap(b.x+b.vx*dt,W);b.y=wrap(b.y+b.vy*dt,H);b.life-=dt;const r=s.rocks.find(r=>dist(r,b)<r.r);if(r&&b.life>0){s.rocks.splice(s.rocks.indexOf(r),1);b.life=0;add(100);if(r.r>13)for(let i=0;i<2;i++){const a=rand(0,6.28);s.rocks.push({x:r.x,y:r.y,r:r.r*.56,vx:Math.cos(a)*65,vy:Math.sin(a)*65})}}}s.bullets=s.bullets.filter(b=>b.life>0);if(s.inv===0&&s.rocks.some(r=>dist(r,p)<r.r+9)){s.lives--;s.inv=2;p.x=240;p.y=180;p.vx=p.vy=0;if(!s.lives)finish()}if(!s.rocks.length){s.level++;s.rocks=rocks(Math.min(11,4+s.level));add(400)}}

// Original 1942-inspired vertical shooter. All graphics are generated in canvas.
function skyReset(){return {x:240,y:300,scroll:0,t:0,stage:1,stageTime:0,spawn:.5,shot:0,inv:2,lives:3,power:1,bullets:[],enemies:[],hostile:[],drops:[],sparks:[],bossSpawned:false,banner:3,serial:0}}
function skyBurst(s,x,y,color,count=12){for(let i=0;i<count;i++){const a=rand(0,Math.PI*2),v=rand(22,110);s.sparks.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:rand(.2,.6),color})}}
function skyEnemy(s,x,type='fighter',phase=0){return {x,y:-28,origin:x,type,phase,age:0,hp:type==='bomber'?6:2,r:type==='bomber'?20:12,shot:rand(1.1,2.4),speed:type==='bomber'?35:rand(52,84)}}
function skyHurt(s){if(s.inv>0)return;s.lives--;s.power=Math.max(1,s.power-1);s.inv=2.1;skyBurst(s,s.x,s.y,'#ffb366',24);if(!s.lives)finish()}
function tickSky(dt){
 const s=state;s.t+=dt;s.stageTime+=dt;s.scroll+=dt*(50+s.stage*4);s.inv=Math.max(0,s.inv-dt);s.banner=Math.max(0,s.banner-dt);
 let ax=axisX(),ay=axisY(),mag=Math.hypot(ax,ay);if(mag>1){ax/=mag;ay/=mag}
 s.x=clamp(s.x+ax*220*dt,19,W-19);s.y=clamp(s.y+ay*220*dt,29,H-19);
 s.shot-=dt;if(held('fire')&&s.shot<=0){s.shot=.135;const spread=s.power===1?[0]:s.power===2?[-7,7]:[-11,0,11];for(const off of spread)s.bullets.push({x:s.x+off,y:s.y-17,vx:off*2.1})}
 if(!s.bossSpawned){s.spawn-=dt;if(s.spawn<=0&&s.stageTime<26){const group=s.serial++%4,base=rand(70,W-70);if(group===3)s.enemies.push(skyEnemy(s,base,'bomber'));else for(let i=0;i<3;i++)s.enemies.push(skyEnemy(s,clamp(base+(i-1)*39,28,W-28),'fighter',i*.7));s.spawn=Math.max(.8,1.9-s.stage*.09)}
 if(s.stageTime>=29){s.bossSpawned=true;s.enemies.push({x:W/2,y:-55,type:'boss',age:0,hp:34+s.stage*12,maxHp:34+s.stage*12,r:42,shot:1.3});s.banner=2.5}}
 for(const e of s.enemies){e.age+=dt;if(e.type==='boss'){e.y=Math.min(62,e.y+dt*42);e.x=W/2+Math.sin(e.age*.7)*130}else{e.y+=e.speed*dt;e.x=clamp(e.origin+Math.sin(e.age*1.9+e.phase)* (e.type==='bomber'?20:48),e.r,W-e.r)}
 e.shot-=dt;if(e.y>10&&e.y<H-60&&e.shot<=0){const a=Math.atan2(s.y-e.y,s.x-e.x),speed=100+s.stage*8;if(e.type==='boss'){for(const off of [-.43,-.22,0,.22,.43])s.hostile.push({x:e.x,y:e.y+16,vx:Math.cos(a+off)*speed,vy:Math.sin(a+off)*speed})}else s.hostile.push({x:e.x,y:e.y+8,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed});e.shot=e.type==='boss'?.72:rand(1.6,3.1)}
 if(Math.hypot(s.x-e.x,s.y-e.y)<e.r+7){skyHurt(s);if(e.type!=='boss')e.hp=0}}
 for(const b of s.bullets){b.y-=dt*420;b.x+=b.vx*dt;for(const e of s.enemies){if(e.hp>0&&Math.hypot(b.x-e.x,b.y-e.y)<e.r){e.hp--;b.y=-100;if(!e.hp){add(e.type==='boss'?2500:e.type==='bomber'?400:100);skyBurst(s,e.x,e.y,'#ffd17b',e.type==='boss'?45:14);if(e.type==='bomber'||(e.type==='fighter'&&Math.random()<.12))s.drops.push({x:e.x,y:e.y});if(e.type==='boss'){s.stage++;s.stageTime=0;s.bossSpawned=false;s.spawn=2;s.banner=3;s.hostile.length=0}}break}}}
 s.bullets=s.bullets.filter(b=>b.y>-30&&b.x>-20&&b.x<W+20);
 s.enemies=s.enemies.filter(e=>e.hp>0&&e.y<H+55);
 for(const b of s.hostile){b.x+=b.vx*dt;b.y+=b.vy*dt;if(Math.hypot(b.x-s.x,b.y-s.y)<10){skyHurt(s);b.y=H+100}}
 s.hostile=s.hostile.filter(b=>b.x>-20&&b.x<W+20&&b.y>-30&&b.y<H+30);
 for(const d of s.drops){d.y+=48*dt;if(Math.hypot(s.x-d.x,s.y-d.y)<20){s.power=Math.min(3,s.power+1);add(150);d.y=H+40}}
 s.drops=s.drops.filter(d=>d.y<H+20);
 for(const p of s.sparks){p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt}s.sparks=s.sparks.filter(p=>p.life>0)
}
function skyPoly(points,color){ctx.fillStyle=color;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill()}
function skyPlane(x,y,kind,bank=0){ctx.save();ctx.translate(x,y);if(kind!=='player')ctx.rotate(Math.PI);else ctx.rotate(bank*.22);const big=kind==='boss'?2.5:kind==='bomber'?1.45:1;ctx.scale(big,big);const c=kind==='player'?'#ddd9b6':kind==='boss'?'#956743':'#798d63',edge=kind==='player'?'#657985':'#384e46';ctx.fillStyle='#041c3066';ctx.fillRect(-18,4,38,6);
 skyPoly([[-19,6],[-18,-2],[-5,-6],[-4,-17],[0,-21],[4,-17],[5,-6],[18,-2],[19,6],[5,4],[4,13],[9,16],[9,19],[-9,19],[-9,16],[-4,13],[-5,4]],c);
 rect(-3,-13,6,24,edge);rect(-2,-11,4,8,'#a8d7e5');rect(-17,-1,8,3,edge);rect(9,-1,8,3,edge);rect(-9,-19,18,2,'#d9f1dccc');
 if(kind==='player'){rect(-15,1,4,4,'#28456a');rect(11,1,4,4,'#28456a')}else{rect(-15,1,4,4,'#f3b563');rect(11,1,4,4,'#f3b563')}ctx.restore()}
function skyIsland(x,y,rx,ry){ctx.fillStyle='#376d70';ctx.beginPath();ctx.ellipse(x,y,rx+9,ry+9,-.35,0,Math.PI*2);ctx.fill();ctx.fillStyle='#d3bb81';ctx.beginPath();ctx.ellipse(x,y,rx,ry,-.35,0,Math.PI*2);ctx.fill();ctx.fillStyle='#537953';ctx.beginPath();ctx.ellipse(x-2,y-2,rx*.82,ry*.86,-.35,0,Math.PI*2);ctx.fill();ctx.fillStyle='#335c48';for(let j=0;j<7;j++){const a=j*2.4;ctx.beginPath();ctx.ellipse(x+Math.cos(a)*rx*.52,y+Math.sin(a)*ry*.58,rx*.21,ry*.17,a,0,Math.PI*2);ctx.fill()}}
function drawSky(){const s=state;if(!s.enemies)return;rect(0,0,W,H,'#255d79');
 for(let i=0;i<72;i++){const x=(i*137+19)%W,y=((i*73+s.scroll*.65)%(H+24))-12;rect(x,y,11+(i%4)*5,2,i%3?'#4c8294':'#73a7ae')}
 const shift=s.scroll%960;for(let i=0;i<5;i++){const y=(i*211+shift)%960-260;if(y>-150&&y<H+130)skyIsland([47,390,120,436,245][i],y,[50,65,38,54,47][i],[81,96,48,70,57][i])}
 for(const d of s.drops){rect(d.x-9,d.y-9,18,18,'#f5d477');rect(d.x-7,d.y-7,14,14,'#8a652a');ctx.fillStyle='#fff5c9';ctx.font='bold 12px monospace';ctx.fillText('P',d.x-4,d.y+4)}
 for(const b of s.bullets)rect(b.x-1,b.y,3,13,'#fff1a0');for(const e of s.enemies){skyPlane(e.x,e.y,e.type);if(e.type==='boss'){rect(110,25,260,5,'#14232c');rect(110,25,260*e.hp/e.maxHp,5,'#ffc16b')}}
 for(const b of s.hostile){ctx.fillStyle='#ffb05f';ctx.beginPath();ctx.arc(b.x,b.y,4,0,Math.PI*2);ctx.fill();rect(b.x-1,b.y-1,2,2,'#fff5d5')}
 if(!s.inv||Math.floor(s.inv*10)%2)skyPlane(s.x,s.y,'player',axisX());
 for(const p of s.sparks){ctx.globalAlpha=clamp(p.life*3,0,1);rect(p.x,p.y,4,4,p.color)}ctx.globalAlpha=1;
 rect(0,0,W,21,'#082132c9');ctx.fillStyle='#fff4d5';ctx.font='bold 12px monospace';ctx.fillText('LIVES '+s.lives+'   STAGE '+s.stage+'   POWER '+s.power,10,15);
 if(s.banner>0){ctx.font='bold 20px monospace';ctx.textAlign='center';ctx.fillStyle='#fff2c7';ctx.fillText(s.bossSpawned?'BOMBER INCOMING':'STAGE '+s.stage+' · PACIFIC PATROL',W/2,104);ctx.textAlign='left'}
}

function rect(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
function text(t,x,y){ctx.fillStyle='#aebfe9';ctx.font='12px monospace';ctx.fillText(t,x,y)}
function ship(x,y,a,color){ctx.save();ctx.translate(x,y);ctx.rotate(a+Math.PI/2);ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(0,-13);ctx.lineTo(12,11);ctx.lineTo(0,6);ctx.lineTo(-12,11);ctx.closePath();ctx.fill();ctx.restore()}
function draw(){if(newGames[mode]){newGames[mode].draw();return}if(mode==='sky'){drawSky();return}rect(0,0,W,H,'#040710');for(const [x,y,r] of star)rect(x,y,r,r,'#465374');const s=state;if(mode==='galaga'&&s.formation){for(const e of s.formation)if(e.alive){let x=e.x+s.offset,y=e.y+Math.sin(s.t*2+e.x)*4;rect(x-10,y-6,20,12,'#c5a5ff');rect(x-15,y+1,5,8,'#92bfff');rect(x+10,y+1,5,8,'#92bfff');rect(x-5,y-3,3,3,'#050710');rect(x+2,y-3,3,3,'#050710')}for(const b of s.bullets)rect(b.x-1,b.y,3,11,'#b6e9ff');for(const b of s.enemy)rect(b.x-2,b.y,4,9,'#ffb46b');if(!s.inv||Math.floor(s.inv*9)%2)ship(s.x,328,-Math.PI/2,'#ecf3ff');text('LIVES '+s.lives+'   WAVE '+s.level,12,18)}if(mode==='snake'&&s.body){rect(s.food.x*20+3,s.food.y*20+3,14,14,'#ffbd78');s.body.forEach((p,i)=>rect(p.x*20+1,p.y*20+1,18,18,i?'#70b9d7':'#e2f4ff'))}if(mode==='breakout'&&s.bricks){const colors=['#c8b4ff','#a6baff','#85cce9','#ffcf95','#e2e8fc'];for(const r of s.bricks)if(r.alive)rect(r.x,r.y,49,16,colors[Math.floor((r.y-40)/22)]);rect(s.x-40,325,80,9,'#e2edff');ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(s.b.x,s.b.y,5,0,6.28);ctx.fill();text('LIVES '+s.lives+'   LEVEL '+s.level,12,18)}if(mode==='asteroids'&&s.rocks){ctx.strokeStyle='#b6c7eb';ctx.lineWidth=1.5;for(const r of s.rocks){ctx.beginPath();for(let i=0;i<9;i++){const a=i*6.28/8,rr=r.r*(i%2?.79:1),x=r.x+Math.cos(a)*rr,y=r.y+Math.sin(a)*rr;i?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.stroke()}for(const b of s.bullets)rect(b.x,b.y,3,3,'#fff');if(!s.inv||Math.floor(s.inv*9)%2)ship(s.ship.x,s.ship.y,s.ship.a,'#ecf3ff');text('LIVES '+s.lives+'   LEVEL '+s.level,12,18)}}
function loop(t){if(!active)return;const dt=Math.min(.035,(t-last)/1000);last=t;if(running){const tick=newGames[mode]?.tick ?? ({sky:tickSky,galaga:tickGalaga,snake:tickSnake,breakout:tickBreak,asteroids:tickAst})[mode];tick(dt);draw()}raf=requestAnimationFrame(loop)}
const newGames = {
  rally: {
    name: 'Courtyard Rally',
    help: 'Move up and down · tap A to serve · first to seven wins.',
    action: 'SERVE', reset: resetRally, tick: tickRally, draw: drawRally, press: serveRally
  },
  lantern: {
    name: 'Lantern Run',
    help: 'Use all four directions · cross the traffic and reach the lit arch.',
    reset: resetLantern, tick: tickLantern, draw: drawLantern
  },
  foundry: {
    name: 'Tile Foundry',
    help: 'Move left or right · hold down to drop faster · tap A to rotate.',
    action: 'ROTATE', reset: resetFoundry, tick: tickFoundry, draw: drawFoundry, press: rotateFoundry
  }
};

function repeatDirection(input, direction, dt, move, interval) {
  if (input.direction !== direction) {
    input.direction = direction;
    input.delay = 0;
  }
  if (!direction) return;
  input.delay -= dt;
  if (input.delay > 0) return;
  move(direction);
  input.delay = interval;
}

function gameText(label, x, y, size = 12, color = '#f2e7cb', align = 'left') {
  ctx.save();
  ctx.font = `600 ${size}px system-ui`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(label, x, y);
  ctx.restore();
}

function disc(x, y, radius, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 2 * Math.PI);
  ctx.fill();
}

const rallyCourt = { left: 54, right: 426, top: 58, bottom: 330, paddle: 28, radius: 7 };
function resetRally() {
  return { player: 194, rival: 194, x: 240, y: 194, vx: 0, vy: 0, direction: 1, wins: 0, losses: 0, clock: 0 };
}

function serveRally() {
  if (state.vx) return;
  state.vx = state.direction * 194;
  state.vy = (state.wins + state.losses) % 2 ? -66 : 66;
}

function tickRally(dt) {
  const s = state;
  const { left, right, top, bottom, paddle, radius } = rallyCourt;
  s.player = clamp(s.player + axisY() * 260 * dt, top + paddle, bottom - paddle);
  s.clock += dt;
  const target = s.vx > 0 ? s.y + Math.sin(s.clock * 2.3) * 22 : (top + bottom) / 2;
  const pace = (132 + s.wins * 7) * dt;
  s.rival = clamp(s.rival + clamp(target - s.rival, -pace, pace), top + paddle, bottom - paddle);
  if (!s.vx) return;

  const previousX = s.x;
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  if (s.y < top + radius || s.y > bottom - radius) {
    s.y = clamp(s.y, top + radius, bottom - radius);
    s.vy = -s.vy;
  }

  const movingLeft = s.vx < 0;
  const edge = movingLeft ? left + radius : right - radius;
  const center = movingLeft ? s.player : s.rival;
  const crossed = movingLeft ? previousX >= edge && s.x < edge : previousX <= edge && s.x > edge;
  if (crossed && Math.abs(s.y - center) <= paddle + radius) {
    s.x = edge;
    s.vx = Math.sign(-s.vx) * Math.min(385, Math.abs(s.vx) + 24);
    s.vy = clamp((s.y - center) / paddle, -1, 1) * 224;
  }

  if (s.x >= 30 && s.x <= W - 30) return;
  if (s.x > W / 2) {
    s.wins++;
    s.direction = -1;
    add(100);
  } else {
    s.losses++;
    s.direction = 1;
  }
  if (s.wins === 7 || s.losses === 7) {
    finish(s.wins === 7 ? 'Match won' : 'Match lost');
    return;
  }
  Object.assign(s, { x: 240, y: 194, vx: 0, vy: 0 });
}

function drawRally() {
  const s = state;
  const { left, right, top, bottom, paddle, radius } = rallyCourt;
  rect(0, 0, W, H, '#141e30');
  rect(31, top, W - 62, bottom - top, '#223849');
  rect(31, top, W - 62, 2, '#b4bfac');
  rect(31, bottom, W - 62, 2, '#b4bfac');
  for (let y = top + 9; y < bottom; y += 15) rect(W / 2 - 1, y, 2, 6, '#667e87');
  rect(left - 9, s.player - paddle, 9, paddle * 2, '#f9dfa9');
  rect(right, s.rival - paddle, 9, paddle * 2, '#99d5e2');
  disc(s.x, s.y, radius, '#fff6ed');
  gameText(`YOU ${s.wins}     ·     ${s.losses} GUEST`, W / 2, 35, 17, '#f2e7cb', 'center');
  if (!s.vx) gameText('A TO SERVE', W / 2, 224, 10, '#d7e7e8', 'center');
}

const lanternField = { x: 32, y: 46, size: 26, cols: 16, rows: 11 };
const lanternLanes = [
  { row: 1, speed: -74, width: 50, gap: 125 },
  { row: 2, speed: 53, width: 73, gap: 161 },
  { row: 3, speed: -86, width: 40, gap: 142 },
  { row: 4, speed: 65, width: 56, gap: 139 },
  { row: 6, speed: 68, width: 48, gap: 120 },
  { row: 7, speed: -55, width: 67, gap: 161 },
  { row: 8, speed: 91, width: 34, gap: 127 },
  { row: 9, speed: -57, width: 56, gap: 154 }
];

function resetLantern() {
  return {
    col: 7, row: 10, goal: 8, lives: 3, round: 1, phase: 0, guard: 0,
    movement: { direction: 0, delay: 0 }
  };
}

function lanternVehicles(lane, state) {
  const track = lane.gap * Math.ceil((lanternField.cols * lanternField.size + lane.width) / lane.gap);
  const origin = lane.row * 83 + state.phase * lane.speed;
  const vehicles = [];
  for (let offset = 0; offset < track; offset += lane.gap) {
    const x = ((origin + offset) % track + track) % track - lane.width;
    vehicles.push(x);
  }
  return vehicles;
}

function tickLantern(dt) {
  const s = state;
  s.phase += dt * Math.min(2, 1 + (s.round - 1) * 0.13);
  s.guard = Math.max(0, s.guard - dt);
  const dx = axisX();
  const dy = axisY();
  const input = Math.max(Math.abs(dx), Math.abs(dy)) < 0.36 ? 0
    : (Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : 2 * Math.sign(dy));
  repeatDirection(s.movement, input, dt, direction => {
    if (Math.abs(direction) === 1) s.col = clamp(s.col + direction, 0, lanternField.cols - 1);
    else s.row = clamp(s.row + direction / 2, 0, lanternField.rows - 1);
  }, 0.16);

  if (s.row === 0 && s.col === s.goal) {
    add(250);
    s.round++;
    s.goal = (s.goal + 5) % lanternField.cols;
    Object.assign(s, { col: 7, row: 10, guard: 0.55 });
    return;
  }

  const lane = lanternLanes.find(({ row }) => row === s.row);
  if (!lane || s.guard) return;
  const center = (s.col + 0.5) * lanternField.size;
  if (!lanternVehicles(lane, s).some(x => center + 6 > x && center - 6 < x + lane.width)) return;
  s.lives--;
  if (!s.lives) {
    finish();
    return;
  }
  Object.assign(s, { col: 7, row: 10, guard: 0.65 });
}

function drawLantern() {
  const s = state;
  const { x, y, size, cols, rows } = lanternField;
  rect(0, 0, W, H, '#171e2b');
  gameText(`LANTERNS ${s.lives}`, x, 28);
  gameText(`CROSSING ${s.round}`, W - x, 28, 12, '#f2e7cb', 'right');
  for (let row = 0; row < rows; row++) {
    const safe = row === 0 || row === 5 || row === rows - 1;
    rect(x, y + row * size, cols * size, size - 1, safe ? '#344a59' : '#242e3e');
    if (safe) continue;
    for (let col = 0; col < cols; col++) rect(x + col * size + 8, y + (row + 1) * size - 2, 10, 1, '#687082');
  }
  rect(x + s.goal * size + 2, y + 1, size - 4, size - 3, '#e4b86f');
  rect(x + s.goal * size + 7, y + 7, size - 14, size - 9, '#33263b');
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, cols * size, rows * size);
  ctx.clip();
  for (const lane of lanternLanes) {
    for (const position of lanternVehicles(lane, s)) {
      const carX = x + position;
      const carY = y + lane.row * size + 5;
      const nose = lane.speed > 0 ? carX + lane.width - 7 : carX + 2;
      rect(carX, carY, lane.width, 15, lane.row % 2 ? '#ab8cae' : '#749fb6');
      rect(carX + lane.width * 0.27, carY + 3, lane.width * 0.38, 9, '#202a3e');
      rect(nose, carY + 3, 5, 3, '#fff0b9');
      rect(nose, carY + 10, 5, 3, '#fff0b9');
    }
  }
  ctx.restore();
  const px = x + (s.col + 0.5) * size;
  const py = y + (s.row + 0.5) * size;
  disc(px, py, 11, '#101625');
  disc(px, py, 7, '#fff4ca');
  rect(px - 2, py + 6, 4, 5, '#f3bb5d');
}

const foundryBoard = { cols: 10, rows: 15, size: 20, x: 95, y: 37 };
const foundryShapes = [
  { cells: [[0, 0], [-1, 0], [1, 0]], color: '#f6d097' },
  { cells: [[0, 0], [0, -1], [1, 0]], color: '#a4d4e9' },
  { cells: [[0, 0], [1, 0], [0, -1], [1, -1]], color: '#d2b0df', square: true },
  { cells: [[0, 0], [-1, 0], [1, 0], [0, -1]], color: '#b3d4ac' },
  { cells: [[0, 0], [0, -1], [0, 1], [1, 1]], color: '#edab98' },
  { cells: [[0, 0], [-1, -1], [-1, 0], [1, 0], [1, 1]], color: '#b0aff1' },
  { cells: [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]], color: '#bedcdb' }
];

function nextFoundryShape(s) {
  if (!s.bag.length) s.bag = [...foundryShapes];
  return s.bag.splice(Math.floor(Math.random() * s.bag.length), 1)[0];
}

function resetFoundry() {
  const s = {
    board: Array.from({ length: foundryBoard.rows }, () => Array(foundryBoard.cols).fill(null)),
    bag: [], movement: { direction: 0, delay: 0 }, elapsed: 0, lines: 0
  };
  s.next = nextFoundryShape(s);
  spawnFoundry(s);
  return s;
}

function spawnFoundry(s) {
  s.piece = { ...s.next, x: 4, y: 1 };
  s.next = nextFoundryShape(s);
}

function foundryFits(board, { cells, x, y }) {
  return cells.every(([dx, dy]) => {
    const col = x + dx;
    const row = y + dy;
    return col >= 0 && col < foundryBoard.cols && row >= 0 && row < foundryBoard.rows && !board[row][col];
  });
}

function rotateFoundry() {
  const s = state;
  if (s.piece.square) return;
  const cells = s.piece.cells.map(([x, y]) => [-y, x]);
  for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [0, -1]]) {
    const rotated = { ...s.piece, cells, x: s.piece.x + dx, y: s.piece.y + dy };
    if (foundryFits(s.board, rotated)) {
      s.piece = rotated;
      return;
    }
  }
}

function tickFoundry(dt) {
  const s = state;
  const horizontal = axisX();
  repeatDirection(s.movement, Math.abs(horizontal) < 0.34 ? 0 : Math.sign(horizontal), dt, direction => {
    const shifted = { ...s.piece, x: s.piece.x + direction };
    if (foundryFits(s.board, shifted)) s.piece = shifted;
  }, 0.12);

  const tier = Math.floor(s.lines / 5);
  const interval = axisY() > 0.42 ? 0.065 : Math.max(0.14, 0.63 - tier * 0.075);
  s.elapsed += dt;
  if (s.elapsed < interval) return;
  s.elapsed = 0;
  const dropped = { ...s.piece, y: s.piece.y + 1 };
  if (foundryFits(s.board, dropped)) {
    s.piece = dropped;
    return;
  }
  for (const [x, y] of s.piece.cells) s.board[s.piece.y + y][s.piece.x + x] = s.piece.color;
  s.board = s.board.filter(row => row.some(cell => !cell));
  const cleared = foundryBoard.rows - s.board.length;
  s.lines += cleared;
  for (let i = 0; i < cleared; i++) s.board.unshift(Array(foundryBoard.cols).fill(null));
  add(10 + cleared ** 2 * 100);
  spawnFoundry(s);
  if (!foundryFits(s.board, s.piece)) finish();
}

function foundryTile(x, y, size, color) {
  rect(x + 1, y + 1, size - 2, size - 2, color);
  rect(x + 3, y + 3, size - 6, 2, '#ffffff66');
}

function drawFoundry() {
  const s = state;
  const { x, y, cols, rows, size } = foundryBoard;
  rect(0, 0, W, H, '#1c2030');
  rect(x - 2, y - 2, cols * size + 4, rows * size + 4, '#8390a7');
  s.board.forEach((row, ri) => row.forEach((cell, ci) => {
    const bx = x + ci * size;
    const by = y + ri * size;
    rect(bx, by, size, size, (ri + ci) % 2 ? '#292f43' : '#30364c');
    if (cell) foundryTile(bx, by, size, cell);
  }));
  if (foundryFits(s.board, s.piece)) {
    for (const [dx, dy] of s.piece.cells) {
      foundryTile(x + (s.piece.x + dx) * size, y + (s.piece.y + dy) * size, size, s.piece.color);
    }
  }
  gameText('NEXT', 380, 66, 12, '#f2e7cb', 'center');
  rect(332, 79, 98, 74, '#2f374d');
  for (const [dx, dy] of s.next.cells) foundryTile(374 + dx * 15, 110 + dy * 15, 15, s.next.color);
  gameText(`ROWS  ${s.lines}`, 332, 183);
}

for (const [id, game] of Object.entries(newGames)) {
  names[id] = game.name;
  help[id] = game.help;
}
})();

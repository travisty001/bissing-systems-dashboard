const parts=location.pathname.split('/').filter(Boolean),base=`/r/${parts[1]}/`;
const connection=document.querySelector('#connection'),feedback=document.querySelector('#feedback'),retry=document.querySelector('#retry');
const buttons=[...document.querySelectorAll('[data-key]')];let connected=false,queue=Promise.resolve(),queued=0;
function enable(value){connected=value;buttons.forEach(b=>b.disabled=!value);document.querySelectorAll('[data-app]').forEach(b=>b.disabled=!value);}
enable(false);
async function check(){
 if(document.body.classList.contains('theater-mode'))return;
 try{const r=await fetch(base+'api/status',{signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error();const s=await r.json();
  document.querySelector('#room').textContent=s.name;document.title=`${s.name} · Bissing House Remote`;
  enable(s.connected);connection.textContent=s.connected?'Connected to your Roku':'Your Roku is unavailable right now';connection.classList.toggle('ready',s.connected);retry.hidden=s.connected;
  document.querySelector('#volume').hidden=!s.volume;document.querySelector('#power').hidden=!s.power;
  document.querySelector('#tv-help').hidden=s.volume&&s.power;
 }catch{enable(false);connection.textContent='Connect to AirBandB Wi-Fi, then try again';retry.hidden=false;}
}
function press(key){
 if(!connected||queued>=4)return;queued++;
 queue=queue.then(async()=>{
  if(!connected)return;try{const r=await fetch(base+'api/key',{method:'POST',headers:{'Content-Type':'application/json','X-Remote-Control':'1'},body:JSON.stringify({key}),signal:AbortSignal.timeout(5000)});const s=await r.json();if(!r.ok)throw Error(s.error||'Please try again.');feedback.textContent='';}
  catch(e){feedback.textContent=e.name==='TimeoutError'?'No response. Please try again.':e.message;if(e.message!=='Please wait a moment.'){enable(false);connection.textContent='Please check your TV connection';retry.hidden=false;}}
 }).finally(()=>queued--);
}
function gentleHaptic(){try{navigator.vibrate?.(25);}catch{}}
buttons.forEach(b=>b.addEventListener('click',()=>{if(connected&&queued<4){gentleHaptic();press(b.dataset.key);}}));
document.addEventListener('keydown',e=>{if(e.target.closest('button,input,select,textarea'))return;const key={ArrowUp:'Up',ArrowDown:'Down',ArrowLeft:'Left',ArrowRight:'Right',Enter:'Select',Escape:'Back',' ':'Play'}[e.key];if(key){e.preventDefault();press(key);}});
retry.addEventListener('click',()=>{feedback.textContent='';connection.textContent='Connecting to your Roku…';check();});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)check();});
check();setInterval(()=>{if(!document.hidden)check();},15000);

const shortcutBox=document.querySelector('#app-shortcuts'),picker=document.querySelector('#app-picker'),choices=document.querySelector('#app-choices'),appsMessage=document.querySelector('#apps-message'),manageApps=document.querySelector('#manage-apps');
const storageKey='roku-shortcuts:'+parts[1];let installedApps=[],favorites=null;
try{const saved=JSON.parse(localStorage.getItem(storageKey));if(Array.isArray(saved))favorites=saved.filter(id=>typeof id==='string');}catch{}
function appIcon(app){
 const image=document.createElement('img');image.src=base+'api/icon/'+app.id;image.alt='';image.className='app-icon';image.loading='lazy';image.decoding='async';image.addEventListener('error',()=>{image.hidden=true;});return image;
}
function renderApps(){
 choices.replaceChildren();
 for(const app of installedApps){
  const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.checked=favorites.includes(app.id);
  input.addEventListener('change',()=>{favorites=input.checked?[...favorites,app.id]:favorites.filter(id=>id!==app.id);try{localStorage.setItem(storageKey,JSON.stringify(favorites));}catch{appsMessage.textContent='Shortcuts work, but this browser cannot save them.';}renderShortcuts();});
  label.append(input,appIcon(app),document.createTextNode(app.name));choices.append(label);
 }
}
function renderShortcuts(){
 shortcutBox.replaceChildren();
 for(const id of favorites){
  const app=installedApps.find(a=>a.id===id);if(!app)continue;
  const b=document.createElement('button'),name=document.createElement('span');name.textContent=app.name;
  const icon=appIcon(app);icon.addEventListener('error',()=>{b.append(name);});b.append(icon);b.dataset.app=id;b.disabled=!connected;b.setAttribute('aria-label','Open '+app.name);b.addEventListener('click',()=>launchApp(app,b));shortcutBox.append(b);
 }
}
async function loadApps(){
 try{const r=await fetch(base+'api/apps',{signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error();const xml=new DOMParser().parseFromString(await r.text(),'application/xml');if(xml.querySelector('parsererror'))throw Error();installedApps=[...xml.querySelectorAll('app')].map(a=>({id:a.getAttribute('id'),name:a.textContent})).filter(a=>/^\d+$/.test(a.id));
 if(favorites===null){const preferred=['12','837','13','291097','2285'];favorites=preferred.filter(id=>installedApps.some(a=>a.id===id));for(const a of installedApps)if(favorites.length<5&&!favorites.includes(a.id))favorites.push(a.id);}
 favorites=favorites.filter(id=>installedApps.some(a=>a.id===id));renderApps();renderShortcuts();appsMessage.textContent='';
 }catch{appsMessage.textContent='Could not load apps. Tap Add apps to retry.';}
}
async function launchApp(app,button){
 if(!connected||queued>=4)return;gentleHaptic();queued++;button.disabled=true;appsMessage.textContent='Opening '+app.name+'…';
 queue=queue.then(async()=>{try{const r=await fetch(base+'api/launch',{method:'POST',headers:{'Content-Type':'application/json','X-Remote-Control':'1'},body:JSON.stringify({appId:app.id}),signal:AbortSignal.timeout(8000)});const s=await r.json();if(!r.ok)throw Error(s.error||'Please try again.');appsMessage.textContent=app.name+' launch sent to your TV.';}catch(e){appsMessage.textContent=e.name==='TimeoutError'?'No response. Try again.':e.message;}}).finally(()=>{queued--;button.disabled=!connected;});
}
manageApps.addEventListener('click',async()=>{if(!installedApps.length)await loadApps();picker.hidden=!picker.hidden;manageApps.setAttribute('aria-expanded',String(!picker.hidden));manageApps.textContent=picker.hidden?'+ Add apps':'Close';});
document.querySelector('#apps-done').addEventListener('click',()=>{picker.hidden=true;manageApps.setAttribute('aria-expanded','false');manageApps.textContent='+ Add apps';manageApps.focus();});
loadApps();

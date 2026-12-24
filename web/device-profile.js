// No profile field ever enters the study state or its JSON export.
// Desktop and Android use their native account-bound vaults. Browser-only
// sessions use a non-exportable CryptoKey under this origin.
async function browserProfile(value) {
  if (!window.crypto?.subtle) throw new Error('当前环境无法加密');
  const db=await new Promise((resolve,reject)=>{
    const req=indexedDB.open('dingdeck-device-profile',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('settings');
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
  });
  try {
    if (value===undefined) {
      const record=await new Promise((resolve,reject)=>{
        const r=db.transaction('settings').objectStore('settings').get('ai');
        r.onsuccess=()=>resolve(r.result);
        r.onerror=()=>reject(r.error);
      });
      if(!record)return '';
      const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:record.iv},record.key,record.data);
      return new TextDecoder().decode(bytes);
    }
    let record;
    if(value) {
      const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
      const iv=crypto.getRandomValues(new Uint8Array(12));
      const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(value));
      record={key,iv,data};
    }
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction('settings','readwrite'), store=tx.objectStore('settings');
      if(record)store.put(record,'ai');else store.delete('ai');
      tx.oncomplete=()=>resolve(true);tx.onabort=()=>reject(tx.error);
    });
  } finally {db.close();}
}

async function deviceProfile(data) {
  const read=data===undefined;
  if (window.AndroidBridge?.loadAIProfile) return read ? window.AndroidBridge.loadAIProfile() : window.AndroidBridge.saveAIProfile(data);
  if (typeof SERVER_MODE!=='undefined' && SERVER_MODE && !window.pywebview?.api?.load_profile) {
    await new Promise(resolve=>{
      const ready=()=>{clearTimeout(timer);window.removeEventListener('pywebviewready',ready);resolve();};
      const timer=setTimeout(ready,1200);
      window.addEventListener('pywebviewready',ready);
    });
  }
  const api=window.pywebview?.api;
  if (api?.load_profile) return read ? api.load_profile() : api.save_profile(data);
  return browserProfile(data);
}

let profileWrites=Promise.resolve();
let aiProfileVersion=0;
function rememberAI(config) {
  aiProfileVersion++;
  const json=config?JSON.stringify({id:config.id,model:config.model,token:config.token,
    address:config.url.href,verified:config.verified,inkSkip:!!config.inkSkip}):'';
  profileWrites=profileWrites.then(()=>deviceProfile(json)).catch(()=>false);
  return profileWrites;
}

async function restoreAI() {
  const ver=aiProfileVersion;
  try {
    const json=await deviceProfile();
    if(ver!==aiProfileVersion || !json || activeModel || setupRequest || matEl('aiModal').classList.contains('open'))return;
    const saved=JSON.parse(json);
    const preset=aiProviders[saved.id];
    if(!preset || !saved.model || typeof saved.token!=='string')return;
    const url=new URL(saved.address);
    if(saved.id==='custom') {
      if(url.username || url.password || (url.protocol!=='https:' && !(url.protocol==='http:' && ['localhost','127.0.0.1','[::1]'].includes(url.hostname))))return;
    } else if(url.href!==preset.base+(preset.protocol==='messages'?'/messages':'/chat/completions')) return;
    activeModel={...preset,id:saved.id,token:saved.token,model:saved.model,url,
      name:saved.id==='custom'?url.origin:preset.name,verified:!!saved.verified,
      deepseek:saved.id==='deepseek',inkSkip:!!saved.inkSkip};
    updateAIEntries();
  } catch { /* Storage may be unavailable. Never copy a key into localStorage. */ }
}

function updateInkReminder() {
  matEl('inkAsk').checked=!activeModel?.inkSkip;
  matEl('inkAsk').disabled=!activeModel;
}

async function setInkReminder(ask) {
  if(!activeModel)return;
  activeModel.inkSkip=!ask;
  if(!await rememberAI(activeModel))showKeyToast('识别提醒偏好仅在本次运行有效','');
  updateInkReminder();
}


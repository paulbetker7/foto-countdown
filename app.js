const DB_NAME="foto-countdown-db", DB_VERSION=1, STORE="state", ROTATION=30*60*1000, MAX_PHOTOS=20;
const $=id=>document.getElementById(id);
let state={events:[],photos:[],rotationAnchor:Date.now()};
let db;
const cfg=window.FOTO_COUNTDOWN_CONFIG||{};
const cloudReady=!!(window.supabase?.createClient && cfg.supabaseUrl?.startsWith("https://") && cfg.supabaseAnonKey && !cfg.supabaseUrl.includes("HIER_"));
const cloud=cloudReady?window.supabase.createClient(cfg.supabaseUrl,cfg.supabaseAnonKey):null;
let lastRemoteUpdated=null;
let syncing=false;
let heroObjectUrl=null;
let thumbObjectUrls=[];
function openDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open(DB_NAME,DB_VERSION);req.onupgradeneeded=()=>req.result.createObjectStore(STORE);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
function readState(){return new Promise((resolve,reject)=>{const req=db.transaction(STORE).objectStore(STORE).get("main");req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error);});}
async function save(){
  await new Promise((resolve,reject)=>{const tx=db.transaction(STORE,"readwrite");tx.objectStore(STORE).put(state,"main");tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});
  if(!cloud){toast("Lokal gespeichert. Cloud-Verbindung ist noch nicht eingerichtet.");return;}
  try{
    const payload={...state,photos:state.photos.map(({blob,...photo})=>photo)};
    const {data,error}=await cloud.from("shared_state").upsert({id:"main",payload,updated_at:new Date().toISOString()}).select("updated_at").single();
    if(error)throw error;
    lastRemoteUpdated=data.updated_at;
  }catch(err){console.error("Cloud-Speicherung fehlgeschlagen",err);toast("Lokal gespeichert, Cloud-Synchronisierung fehlgeschlagen: "+(err.message||"Verbindung prüfen"));}
}
async function loadCloud(){
  if(!cloud)return false;
  const {data,error}=await cloud.from("shared_state").select("payload,updated_at").eq("id","main").maybeSingle();
  if(error)throw error;
  if(data?.payload){state=data.payload;lastRemoteUpdated=data.updated_at;return true;}
  // Erste Einrichtung: bisherigen lokalen Stand einmalig in den gemeinsamen Cloud-Speicher übernehmen.
  if(state.photos.some(photo=>photo.blob&&!photo.url)){
    for(const photo of state.photos){if(photo.blob&&!photo.url){const path=`shared/${photo.id}.jpg`;const {error:uploadError}=await cloud.storage.from("photos").upload(path,photo.blob,{contentType:"image/jpeg",upsert:true});if(uploadError)throw uploadError;photo.url=cloud.storage.from("photos").getPublicUrl(path).data.publicUrl;}}
  }
  const payload={...state,photos:state.photos.map(({blob,...photo})=>photo)};
  const {data:created,error:insertError}=await cloud.from("shared_state").upsert({id:"main",payload,updated_at:new Date().toISOString()}).select("updated_at").single();
  if(insertError)throw insertError;
  lastRemoteUpdated=created.updated_at;
  return true;
}
async function pollCloud(){
  if(!cloud||syncing)return;
  syncing=true;
  try{const {data,error}=await cloud.from("shared_state").select("payload,updated_at").eq("id","main").maybeSingle();if(error)throw error;if(data?.payload&&data.updated_at!==lastRemoteUpdated){state=data.payload;lastRemoteUpdated=data.updated_at;await new Promise((resolve,reject)=>{const tx=db.transaction(STORE,"readwrite");tx.objectStore(STORE).put(state,"main");tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});render();}}
  catch(err){console.warn("Cloud-Aktualisierung fehlgeschlagen",err);}
  finally{syncing=false;}
}
function photoSource(photo){if(photo.blob){return URL.createObjectURL(photo.blob);}return photo.url||"";}
const uid=()=>crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random();
function validEvents(){return state.events.filter(e=>new Date(e.end)>new Date(e.start)).sort((a,b)=>new Date(a.start)-new Date(b.start));}
function phase(now=new Date()){const ev=validEvents();const active=ev.find(e=>new Date(e.start)<=now&&now<new Date(e.end));if(active)return {type:"active",event:active};const next=ev.find(e=>new Date(e.start)>now);return next?{type:"waiting",event:next}:{type:"empty"};}
function pad(n){return String(n).padStart(2,"0")}
function formatCountdown(ms){let sec=Math.max(0,Math.floor(ms/1000));const days=Math.floor(sec/86400);sec%=86400;const hours=Math.floor(sec/3600);sec%=3600;const mins=Math.floor(sec/60);sec%=60;return days?`${days}T ${pad(hours)}:${pad(mins)}:${pad(sec)}`:`${pad(hours)}:${pad(mins)}:${pad(sec)}`;}
function dateText(value){return new Date(value).toLocaleString("de-DE",{dateStyle:"medium",timeStyle:"short"});}
function currentPhoto(){if(!state.photos.length)return null;const slot=Math.floor(Math.max(0,Date.now()-state.rotationAnchor)/ROTATION);return state.photos[slot%state.photos.length];}
function render(){const p=phase(),photo=currentPhoto();$("phaseLabel").textContent=p.type==="active"?"EREIGNIS LÄUFT":p.type==="waiting"?"NÄCHSTES EREIGNIS":"FOTO-COUNTDOWN";$("eventTitle").textContent=p.event?.title||"Kein weiterer Termin";$("countdown").textContent=p.type==="waiting"?formatCountdown(new Date(p.event.start)-Date.now()):p.type==="active"?"00:00:00":"--:--:--";$("eventSubtitle").textContent=p.type==="waiting"?`Beginn: ${dateText(p.event.start)}`:p.type==="active"?`Läuft bis ${dateText(p.event.end)}`:"Lege ein Ereignis an, um den Countdown zu starten.";const hero=$("heroPhoto");if(heroObjectUrl)URL.revokeObjectURL(heroObjectUrl);heroObjectUrl=photo?photoSource(photo):null;hero.style.backgroundImage=heroObjectUrl?`url("${heroObjectUrl}")`:"";$("photoPlaceholder").hidden=!!photo;$("photoStatus").textContent=`${state.photos.length} ${state.photos.length===1?"Foto gespeichert":"Fotos gespeichert"}`;renderPhotos();renderEvents();}
function renderPhotos(){thumbObjectUrls.forEach(url=>URL.revokeObjectURL(url));thumbObjectUrls=[];$("photoGrid").replaceChildren();state.photos.forEach((photo,i)=>{const wrap=document.createElement("div");wrap.className="thumb";const img=document.createElement("img");const url=photoSource(photo);if(url.startsWith("blob:"))thumbObjectUrls.push(url);img.src=url;img.alt=photo.name||"Ausgewähltes Foto";img.onerror=()=>{img.alt="Foto kann nicht dargestellt werden – bitte erneut als JPEG auswählen.";};const del=document.createElement("button");del.textContent="×";del.setAttribute("aria-label","Foto löschen");del.onclick=async()=>{state.photos.splice(i,1);state.rotationAnchor=Date.now();await save();render();};wrap.append(img,del);$("photoGrid").append(wrap);});}
async function normalizeImage(file){let bitmap;try{if("createImageBitmap" in window)bitmap=await createImageBitmap(file,{imageOrientation:"from-image"});}catch(_){}if(!bitmap){const url=URL.createObjectURL(file);try{bitmap=await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(new Error("Dieses Bildformat kann dein Browser nicht lesen. Bitte wähle das Foto als JPEG aus."));img.src=url;});}finally{URL.revokeObjectURL(url);}}const w=bitmap.width,h=bitmap.height;if(!w||!h)throw new Error("Das ausgewählte Bild ist ungültig.");const scale=Math.min(1,1600/Math.max(w,h));const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));const ctx=canvas.getContext("2d");ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);if(bitmap.close)bitmap.close();const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/jpeg",0.88));if(!blob)throw new Error("Das Foto konnte nicht umgewandelt werden.");return blob;}
function renderEvents(){$("eventList").replaceChildren();const events=validEvents();if(!events.length){const e=document.createElement("div");e.className="empty";e.textContent="Noch keine Ereignisse vorhanden. Lege über „＋ Termin“ deinen ersten Termin an."; $("eventList").append(e);return;}events.forEach(ev=>{const card=document.createElement("article");card.className="event";const info=document.createElement("div");const title=document.createElement("h3");title.textContent=ev.title;const dates=document.createElement("p");dates.textContent=`Beginn: ${dateText(ev.start)}\\nEnde: ${dateText(ev.end)}`;dates.style.whiteSpace="pre-line";info.append(title,dates);const del=document.createElement("button");del.className="delete";del.textContent="Löschen";del.onclick=async()=>{state.events=state.events.filter(x=>x.id!==ev.id);await save();render();};card.append(info,del);$("eventList").append(card);});}
function toast(msg){const t=$("toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2600);}
function localInputDate(d){const x=new Date(d.getTime()-d.getTimezoneOffset()*60000);return x.toISOString().slice(0,16);}
$("addEventBtn").onclick=()=>{$("eventForm").reset();const now=new Date();$("startInput").value=localInputDate(new Date(now.getTime()+3600000));$("endInput").value=localInputDate(new Date(now.getTime()+7200000));$("formError").textContent="";$("eventDialog").showModal();};
$("closeDialog").onclick=()=>$("eventDialog").close();
$("eventForm").onsubmit=async e=>{e.preventDefault();const title=$("titleInput").value.trim(),start=new Date($("startInput").value),end=new Date($("endInput").value);if(!title||!Number.isFinite(+start)||!Number.isFinite(+end)||end<=start){$("formError").textContent="Bitte Titel und einen gültigen Zeitraum eingeben. Das Ende muss nach dem Beginn liegen.";return;}state.events.push({id:uid(),title,start:start.toISOString(),end:end.toISOString()});state.events.sort((a,b)=>new Date(a.start)-new Date(b.start));await save();$("eventDialog").close();render();toast("Ereignis gespeichert.");};
$("photoInput").onchange=async e=>{const files=[...e.target.files].filter(f=>f.type.startsWith("image/")).slice(0,MAX_PHOTOS);if(!files.length)return;try{const converted=[];for(const file of files){const blob=await normalizeImage(file);const id=uid();if(cloud){const path=`shared/${id}.jpg`;const {error}=await cloud.storage.from("photos").upload(path,blob,{contentType:"image/jpeg",upsert:true});if(error)throw error;const {data}=cloud.storage.from("photos").getPublicUrl(path);converted.push({id,name:file.name.replace(/\.[^.]+$/,"")+".jpg",url:data.publicUrl,blob});}else{converted.push({id,name:file.name.replace(/\.[^.]+$/,"")+".jpg",blob});}}state.photos=converted;state.rotationAnchor=Date.now();await save();render();toast(`${converted.length} Fotos importiert und optimiert.`);}catch(err){console.error(err);toast(err.message||"Mindestens ein Foto konnte nicht verarbeitet werden.");}finally{e.target.value="";}};
$("testBtn").onclick=async()=>{const n=Date.now();state.events.push({id:uid(),title:"Test: erster Termin",start:new Date(n+3*60000).toISOString(),end:new Date(n+6*60000).toISOString()},{id:uid(),title:"Test: zweiter Termin",start:new Date(n+10*60000).toISOString(),end:new Date(n+13*60000).toISOString()});await save();render();toast("Zwei Testtermine hinzugefügt.");};
$("exportBtn").onclick=async()=>{const photos=[];for(const p of state.photos){const blob=p.blob||await (await fetch(p.url)).blob();photos.push({id:p.id,name:p.name,blob:await blobToDataURL(blob)});}const payload={format:"foto-countdown-backup-v1",exportedAt:new Date().toISOString(),events:state.events,photos,rotationAnchor:state.rotationAnchor};const blob=new Blob([JSON.stringify(payload)],{type:"application/json"});download(blob,`foto-countdown-backup-${new Date().toISOString().slice(0,10)}.json`);};
$("importInput").onchange=async e=>{const file=e.target.files[0];if(!file)return;try{const data=JSON.parse(await file.text());if(data.format!=="foto-countdown-backup-v1"||!Array.isArray(data.events)||!Array.isArray(data.photos))throw Error("Ungültiges Backup-Format");state.events=data.events;state.photos=[];for(const p of data.photos){const blob=await dataURLToBlob(p.blob);const item={...p,blob};if(cloud){const path=`shared/${p.id||uid()}.jpg`;const {error}=await cloud.storage.from("photos").upload(path,blob,{contentType:"image/jpeg",upsert:true});if(error)throw error;item.url=cloud.storage.from("photos").getPublicUrl(path).data.publicUrl;}state.photos.push(item);}state.rotationAnchor=data.rotationAnchor||Date.now();await save();render();toast("Backup erfolgreich importiert.");}catch(err){toast("Import fehlgeschlagen: "+err.message);}e.target.value="";};
function blobToDataURL(blob){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(blob);});}
function dataURLToBlob(url){const [head,body]=url.split(",");const mime=head.match(/:(.*?);/)[1];const bin=atob(body);const arr=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)arr[i]=bin.charCodeAt(i);return new Blob([arr],{type:mime});}
function download(blob,name){const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
$("settingsBtn").onclick=()=>$("settingsDialog").showModal();$("closeSettings").onclick=()=>$("settingsDialog").close();$("installHelp").onclick=()=>alert("Öffne diese Seite in Safari. Tippe auf Teilen und anschließend auf „Zum Home-Bildschirm“. Bestätige mit „Hinzufügen“.");
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(console.error));
(async()=>{try{db=await openDB();const saved=await readState();if(saved)state=saved;if(cloud){try{await loadCloud();}catch(err){console.error("Cloud-Start fehlgeschlagen",err);toast("Cloud nicht erreichbar. Bitte Supabase-Einrichtung prüfen.");}}else{toast("Cloud noch nicht eingerichtet: config.js benötigt Supabase-Projektwerte.");}render();setInterval(()=>{const photo=currentPhoto(),p=phase();const key=(photo?.id||"")+"|"+p.type+"|"+(p.event?.id||"");if(key!==lastPhoto){lastPhoto=key;render();}else{$("countdown").textContent=p.type==="waiting"?formatCountdown(new Date(p.event.start)-Date.now()):p.type==="active"?"00:00:00":"--:--:--";if(p.type==="active")$("eventSubtitle").textContent=`Läuft bis ${dateText(p.event.end)}`;}},1000);if(cloud)setInterval(pollCloud,8000);}catch(err){toast("Lokaler Speicher konnte nicht geöffnet werden.");console.error(err);}})();
let lastPhoto=null;
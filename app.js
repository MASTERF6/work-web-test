const KEY="nova-improvement-preview-v1";
const phases=["Define","Measure","Analyze","Improve","Control","Completed"];
const phasePct={Define:10,Measure:25,Analyze:45,Improve:65,Control:85,Completed:100};
const kinds={highlight:{label:"Highlight",icon:"★",desc:"Wins, progress, and improvements worth sharing."},lowlight:{label:"Lowlight",icon:"⌁",desc:"Issues, delays, and improvement opportunities that need attention."},help:{label:"Need Help",icon:"ⓘ",desc:"Escalate blockers and request support from the right people."}};
let state=loadState(),page="overview",timelineMode="timeline",selectedPhase="Define";
const $=id=>document.getElementById(id);
const ATTACHMENT_DB="nova-one-pagers-v1";let activeAttachmentUrl=null;
function openAttachmentDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open(ATTACHMENT_DB,1);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains("files"))req.result.createObjectStore("files",{keyPath:"id"})};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
async function saveAttachment(id,file){const db=await openAttachmentDB();return new Promise((resolve,reject)=>{const tx=db.transaction("files","readwrite");tx.objectStore("files").put({id,file,name:file.name,type:file.type,size:file.size,updatedAt:new Date().toISOString()});tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>{db.close();reject(tx.error)}})}
async function getAttachment(id){if(!id)return null;const db=await openAttachmentDB();return new Promise((resolve,reject)=>{const req=db.transaction("files","readonly").objectStore("files").get(id);req.onsuccess=()=>{db.close();resolve(req.result||null)};req.onerror=()=>{db.close();reject(req.error)}})}
async function deleteAttachment(id){if(!id)return;try{const db=await openAttachmentDB();await new Promise((resolve,reject)=>{const tx=db.transaction("files","readwrite");tx.objectStore("files").delete(id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)});db.close()}catch(err){console.warn(err)}}
async function clearAttachments(){try{const db=await openAttachmentDB();await new Promise((resolve,reject)=>{const tx=db.transaction("files","readwrite");tx.objectStore("files").clear();tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)});db.close()}catch(err){console.warn(err)}}
function releaseAttachmentUrl(){if(activeAttachmentUrl){URL.revokeObjectURL(activeAttachmentUrl);activeAttachmentUrl=null}}
async function previewAttachment(id,name="One Pager"){try{const record=await getAttachment(id);if(!record?.file){toast("Attachment is not stored in this browser. Upload it again to attach a local copy.");return}releaseAttachmentUrl();activeAttachmentUrl=URL.createObjectURL(record.file);$("attachment-preview-title").textContent=record.name||name;$("attachment-preview-download").href=activeAttachmentUrl;$("attachment-preview-download").download=record.name||"one-pager";const type=record.type||record.file.type||"";if(type==="application/pdf"||/\.pdf$/i.test(record.name))$("attachment-preview-content").innerHTML='<iframe title="One Pager PDF preview" src="'+activeAttachmentUrl+'"></iframe>';else if(type.startsWith("image/")||/\.(png|jpe?g)$/i.test(record.name))$("attachment-preview-content").innerHTML='<img alt="One Pager preview" src="'+activeAttachmentUrl+'">';else $("attachment-preview-content").innerHTML='<div class="attachment-unavailable"><strong>File ready to open</strong><p>This file type cannot be displayed directly in the browser preview. Use the button below to open or download it.</p></div>';$("attachment-preview-dialog").showModal()}catch(err){console.error(err);toast("Could not open the saved attachment.")}}
function exportPreviewBackup(){const payload={format:"nova-preview-backup",version:2,exportedAt:new Date().toISOString(),projects:state.projects,entries:state.entries,team:state.team||[],activity:state.activity||[],readNotifications:state.readNotifications||[]};const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="nova-workspace-backup-"+new Date().toISOString().slice(0,10)+".json";a.click();URL.revokeObjectURL(url);toast("Data backup exported. Attachments are not included.")}
function validatePreviewBackup(data){
if(!data||data.format!=="nova-preview-backup"||!Array.isArray(data.projects)||!Array.isArray(data.entries))throw new Error("Invalid backup structure");
if(data.projects.length>5000||data.entries.length>30000)throw new Error("Backup exceeds safe record limits");
const projectIds=new Set(),projectCodes=new Set();
for(const p of data.projects){
if(!p||typeof p!=="object"||typeof p.id!=="string"||!/^[A-Za-z0-9_-]{1,80}$/.test(p.id)||typeof p.code!=="string"||!p.code.trim()||typeof p.title!=="string"||!p.title.trim())throw new Error("A project is missing its ID, code, or title");
if(projectIds.has(p.id)||projectCodes.has(p.code.trim().toLowerCase()))throw new Error("Duplicate project ID or code");
projectIds.add(p.id);projectCodes.add(p.code.trim().toLowerCase());
if(!Number.isFinite(Number(p.progress??0))||Number(p.progress??0)<0||Number(p.progress??0)>100)throw new Error("Invalid project progress");
}
const entryIds=new Set();
for(const e of data.entries){
if(!e||typeof e!=="object"||typeof e.id!=="string"||!/^[A-Za-z0-9_-]{1,80}$/.test(e.id)||typeof e.projectId!=="string"||!/^[A-Za-z0-9_-]{1,80}$/.test(e.projectId)||!projectIds.has(e.projectId)||typeof e.summary!=="string"||!e.summary.trim()||!["highlight","lowlight","help"].includes(e.type))throw new Error("An update item has invalid or missing fields");
if(entryIds.has(e.id))throw new Error("Duplicate update item ID");
entryIds.add(e.id);
if(e.status==="Closed"&&!String(e.resolutionNote||"").trim())throw new Error("A closed item is missing its resolution note");
}
return true;
}
async function importPreviewBackup(file){
try{
const data=JSON.parse(await file.text());validatePreviewBackup(data);
if(!confirm("Import "+data.projects.length+" projects and "+data.entries.length+" update items? Current preview data will be replaced."))return;
const previous=state;state={...previous,projects:data.projects,entries:data.entries,team:Array.isArray(data.team)?data.team:[],activity:Array.isArray(data.activity)?data.activity:[],readNotifications:Array.isArray(data.readNotifications)?data.readNotifications:[]};
if(!saveState()){state=previous;return}
await clearAttachments();renderAll();toast("Data restored. Reattach files if needed.");
}catch(err){console.error(err);toast("Backup rejected: "+(err.message||"file cannot be read."))}
}
function exportActionCSV(){
const rows=state.entries.filter(e=>(e.type==="lowlight"||e.type==="help")&&(e.status||"Open")!=="Closed").sort((a,b)=>String(a.neededFrom||"9999").localeCompare(String(b.neededFrom||"9999")));
const cols=["Project Code","Project Title","Category","Update","Priority","Owner / PIC","Needed By","Next Step","Status","Report Date","Week"];
const q=v=>'"'+String(v??"").replace(/"/g,'""')+'"';
const lines=[cols,...rows.map(e=>{const p=state.projects.find(x=>x.id===e.projectId);return[p?.code,p?.title,e.type==="help"?"Need Help":"Lowlight",e.summary,e.priority||"Medium",e.assignee,e.neededFrom,e.nextStep,e.status||"Open",e.reportDate,e.week]})].map(r=>r.map(q).join(",")).join("\r\n");
const blob=new Blob(["\uFEFF"+lines],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");
a.href=url;a.download="nova-open-actions-"+new Date().toISOString().slice(0,10)+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast(rows.length+" open actions exported.")
}
function loadState(){try{return{projects:[],entries:[],team:[],readNotifications:[],...(JSON.parse(localStorage.getItem(KEY))||{})}}catch{return{projects:[],entries:[],team:[],readNotifications:[]}}}

let supabaseClient=null,novaUserId=null,novaCloudReady=false;
function setConnection(message,connected=false){
 const label=$("connection-label"),banner=$("preview-banner");
 if(label)label.textContent=connected?"Cloud connected":"Connection issue";
 if(banner){banner.classList.remove("hidden");banner.innerHTML=connected
  ?'<b>NOVA shared workspace</b><span>Live cloud data · Public access · Anonymous identity · You can edit and delete only records you created.</span>'
  :'<b>Local preview mode</b><span>'+esc(message||"Supabase is unavailable. Changes are saved only in this browser until the connection is restored.")+'</span>';}
}
function ownProject(p){return !!(p&&(!novaCloudReady||(novaUserId&&p.ownerId===novaUserId)))}
function ownEntry(e){return !!(e&&(!novaCloudReady||(novaUserId&&e.ownerId===novaUserId)))}
function ownReport(g){return !!(g&&g.items.length&&g.items.every(ownEntry))}
async function connectNOVA(){
 try{
  if(!window.supabase?.createClient)throw new Error("Supabase client library did not load.");
  const cfg=window.SUPABASE_CONFIG;if(!cfg?.url||!cfg?.anonKey)throw new Error("Supabase configuration is missing.");
  supabaseClient=window.supabase.createClient(cfg.url,cfg.anonKey);
  let sr=await supabaseClient.auth.getSession();if(sr.error)throw sr.error;
  if(!sr.data.session){const signed=await supabaseClient.auth.signInAnonymously();if(signed.error)throw signed.error;}
  const auth=await supabaseClient.auth.getUser();if(auth.error||!auth.data.user)throw auth.error||new Error("Anonymous identity could not be created.");
  novaUserId=auth.data.user.id;novaCloudReady=true;await refreshCloudState(true);setConnection("",true);
 }catch(err){console.error("NOVA cloud connection:",err);novaCloudReady=false;setConnection(err.message||"Could not connect to Supabase.");}
}
async function refreshCloudState(allowImport=false){
 if(!supabaseClient||!novaUserId)return;
 const [pr,up]=await Promise.all([
  supabaseClient.from("projects").select("id,owner_id,data,created_at,updated_at").order("created_at",{ascending:false}),
  supabaseClient.from("project_updates").select("id,project_id,owner_id,data,created_at").order("created_at",{ascending:false})
 ]);
 if(pr.error)throw pr.error;if(up.error)throw up.error;
 const mapP=rows=>(rows||[]).map(r=>({...((r.data&&typeof r.data==="object")?r.data:{}),id:r.id,ownerId:r.owner_id,createdAt:r.data?.createdAt||r.created_at}));
 const mapE=rows=>(rows||[]).map(r=>({...((r.data&&typeof r.data==="object")?r.data:{}),id:r.id,projectId:r.project_id,ownerId:r.owner_id,createdAt:r.data?.createdAt||r.created_at}));
 let cp=mapP(pr.data),ce=mapE(up.data);
 const paths=[...new Set(ce.map(e=>e.attachmentPath).filter(Boolean))];
 if(paths.length){
  const signed=await Promise.all(paths.map(async path=>{const r=await supabaseClient.storage.from("one-pagers").createSignedUrl(path,3600);return [path,r.error?null:r.data?.signedUrl||null]}));
  const urls=new Map(signed);ce=ce.map(e=>({...e,attachmentUrl:e.attachmentPath?urls.get(e.attachmentPath)||"":""}));
 }
 const mp=(state.projects||[]).filter(p=>(!p.ownerId||p.ownerId===novaUserId)&&!cp.some(x=>x.id===p.id)),me=(state.entries||[]).filter(e=>(!e.ownerId||e.ownerId===novaUserId)&&!ce.some(x=>x.id===e.id));
 const shouldImport=allowImport&&(mp.length||me.length)&&confirm("This browser has "+mp.length+" local projects and "+me.length+" update items not in the shared workspace. Import them as your own records? Existing shared records will not be replaced. Local file attachments must be uploaded again.");
 if(allowImport&&(mp.length||me.length)&&!shouldImport&&confirm("Download a backup of the local preview data before switching to the shared workspace?"))exportPreviewBackup();
 if(shouldImport){
  const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const vp=mp.filter(p=>uuid.test(p.id));if(vp.length!==mp.length)toast("Some older local projects with invalid IDs were skipped.");
  if(vp.length){const x=await supabaseClient.from("projects").insert(vp.map(p=>({id:p.id,title:p.title,owner_id:novaUserId,data:p})));if(x.error)throw x.error;}
  const pids=new Set([...cp,...vp].map(p=>p.id)),ve=me.filter(e=>pids.has(e.projectId)&&uuid.test(e.id));
  if(ve.length){const x=await supabaseClient.from("project_updates").insert(ve.map(e=>({id:e.id,project_id:e.projectId,project_title:e.projectTitle||cp.find(p=>p.id===e.projectId)?.title||vp.find(p=>p.id===e.projectId)?.title||"Untitled project",owner_id:novaUserId,type:e.type||"highlight",title:e.title||e.projectTitle||"Weekly report",data:{...e,ownerId:novaUserId}})));if(x.error)throw x.error;}
  const [p2,u2]=await Promise.all([
   supabaseClient.from("projects").select("id,owner_id,data,created_at,updated_at").order("created_at",{ascending:false}),
   supabaseClient.from("project_updates").select("id,project_id,owner_id,data,created_at").order("created_at",{ascending:false})
  ]);if(p2.error)throw p2.error;if(u2.error)throw u2.error;cp=mapP(p2.data);ce=mapE(u2.data);
 }
 const paths2=[...new Set(ce.map(e=>e.attachmentPath).filter(Boolean))];
 if(paths2.length){
  const signed2=await Promise.all(paths2.map(async path=>{const r=await supabaseClient.storage.from("one-pagers").createSignedUrl(path,3600);return [path,r.error?null:r.data?.signedUrl||null]}));
  const urls2=new Map(signed2);ce=ce.map(e=>({...e,attachmentUrl:e.attachmentPath?urls2.get(e.attachmentPath)||"":""}));
 }
 state={...state,projects:cp,entries:ce};saveState();renderAll();
}
async function cloudSaveProject(row,isNew){
 if(!novaCloudReady)throw new Error("Cloud is not connected.");
 if(isNew){const {error}=await supabaseClient.from("projects").insert({id:row.id,title:row.title,owner_id:novaUserId,data:row});if(error)throw error;}
 else{if(!ownProject(state.projects.find(p=>p.id===row.id)))throw new Error("You can edit only projects you created.");
  const {data,error}=await supabaseClient.from("projects").update({title:row.title,data:row,updated_at:new Date().toISOString()}).eq("id",row.id).eq("owner_id",novaUserId).select("id");
  if(error)throw error;if(!data?.length)throw new Error("Project not found or you are not its owner.");}
}
async function cloudDeleteFiles(items){
 const paths=[...new Set(items.map(e=>e.attachmentPath).filter(Boolean))];
 if(paths.length){const {error}=await supabaseClient.storage.from("one-pagers").remove(paths);if(error)console.warn("File cleanup:",error.message);}
}
async function cloudDeleteProject(projectId){
 const foreign=await supabaseClient.from("project_updates").select("id").eq("project_id",projectId).neq("owner_id",novaUserId).limit(1);
 if(foreign.error)throw foreign.error;if(foreign.data?.length)throw new Error("This project contains One Pager updates created by other people. It cannot be deleted.");
 const mine=state.entries.filter(e=>e.projectId===projectId&&ownEntry(e));await cloudDeleteFiles(mine);
 const du=await supabaseClient.from("project_updates").delete().eq("project_id",projectId).eq("owner_id",novaUserId);if(du.error)throw du.error;
 const dp=await supabaseClient.from("projects").delete().eq("id",projectId).eq("owner_id",novaUserId);if(dp.error)throw dp.error;
}
async function cloudSaveReport(records,previous,file){
 if(!novaCloudReady)throw new Error("Cloud is not connected.");
 let path=previous?.latest?.attachmentPath||"",url=previous?.latest?.attachmentUrl||"";
 if(file){const safe=file.name.replace(/[^a-zA-Z0-9._-]/g,"_").slice(-120)||"one-pager";path=novaUserId+"/"+records[0].reportId+"/"+safe;
  const {error}=await supabaseClient.storage.from("one-pagers").upload(path,file,{upsert:true,contentType:file.type||"application/octet-stream"});if(error)throw error;
  const signed=await supabaseClient.storage.from("one-pagers").createSignedUrl(path,3600);if(signed.error)throw signed.error;url=signed.data.signedUrl;}
 const saved=records.map(e=>({...e,ownerId:novaUserId,attachmentPath:path,attachmentUrl:url}));
 const ins=await supabaseClient.from("project_updates").insert(saved.map(e=>({id:e.id,project_id:e.projectId,project_title:e.projectTitle||state.projects.find(p=>p.id===e.projectId)?.title||"Untitled project",owner_id:novaUserId,type:e.type,title:e.title||e.projectTitle||"Weekly report",data:e})));if(ins.error)throw ins.error;
 if(previous){const ids=previous.items.filter(ownEntry).map(e=>e.id);if(ids.length){const del=await supabaseClient.from("project_updates").delete().eq("owner_id",novaUserId).in("id",ids);if(del.error)throw del.error;}}
 return saved;
}
async function cloudDeleteReport(group){
 if(!ownReport(group))throw new Error("You can delete only One Pager reports you created.");
 await cloudDeleteFiles(group.items);
 const {error}=await supabaseClient.from("project_updates").delete().eq("owner_id",novaUserId).in("id",group.items.map(e=>e.id));if(error)throw error;
}

function saveState(){
try{localStorage.setItem(KEY,JSON.stringify(state));$("last-update").textContent=new Date().toLocaleString("en-GB",{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"});return true}
catch(err){console.error(err);toast("Browser storage is full or unavailable. Export a backup and remove unused data.");return false}
}
function esc(v=""){return String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function money(v){return "$"+Number(v||0).toLocaleString("en-US",{maximumFractionDigits:0})}
function date(v){return v?new Date(v+"T00:00:00").toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric"}):"—"}
function toast(s){const t=$("toast");t.textContent=s;t.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.classList.remove("show"),2600)}
function statusClass(s){return String(s||"").toLowerCase().trim().replace(/\s+/g,"-").replace(/[^a-z0-9_-]/g,"")}
function updateTypeClass(v){return ["highlight","lowlight","help"].includes(v)?v:"highlight"}
function priorityClass(v){const p=String(v||"Medium").toLowerCase();return ["low","medium","high","critical"].includes(p)?p:"medium"}
function dashboardProjects(){const dept=$("department-filter")?.value||"all",period=$("period-filter")?.value||"all";return state.projects.filter(p=>!p.archived&&(dept==="all"||p.department===dept)&&(period==="all"||!p.startDate||p.startDate.slice(0,4)===period))}
function average(){const list=dashboardProjects();return list.length?Math.round(list.reduce((a,p)=>a+Number(p.progress||0),0)/list.length):0}
function stats(){const p=dashboardProjects(),total=p.length,track=p.filter(x=>["On Track","Completed"].includes(x.status)).length,delayed=p.filter(x=>x.status==="Delayed").length,newp=p.filter(x=>x.status==="Not Started").length,target=p.reduce((a,x)=>a+Number(x.savingTarget||0),0),actual=p.reduce((a,x)=>a+Number(x.savingActual||0),0),pct=target?Math.min(100,Math.round(actual/target*100)):0;return{total,track,delayed,newp,target,actual,pct}}
let calDate=new Date(new Date().getFullYear(),new Date().getMonth(),1);
function go(next){page=next;document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.page===next));["overview-page","projects-page","entries-page","action-tracker-page","settings-page","analytics-page","calendar-page","team-page","approvals-page","notifications-page"].forEach(id=>$(id).classList.add("hidden"));if(next==="overview")$("overview-page").classList.remove("hidden");else if(next==="projects")$("projects-page").classList.remove("hidden");else if(next==="settings")$("settings-page").classList.remove("hidden");else if(next==="action-tracker")$("action-tracker-page").classList.remove("hidden");else if(["analytics","calendar","team","approvals","notifications"].includes(next))$(next+"-page").classList.remove("hidden");else{$("entries-page").classList.remove("hidden");$("entry-page-title").textContent=({highlight:"Highlights",lowlight:"Lowlights",help:"Need Help"})[next];$("entry-page-desc").textContent=kinds[next].desc;renderEntries()}$("page-title").textContent=({overview:"Dashboard Overview",projects:"Project Improvement",highlight:"Highlights",lowlight:"Lowlights",help:"Need Help","action-tracker":"Action Tracker",settings:"Settings",analytics:"Advanced Analytics",calendar:"Project Calendar",team:"Team & PIC Management",approvals:"One Pager Approvals",notifications:"Notification Center"})[next];renderAll()}
function renderAll(){renderMetrics();renderDeadlineAlerts();renderTrend();renderSavings();renderTimeline();renderPhases();renderRecent();renderProjectTable();renderEntries();renderActionTracker();renderNewPages();$("nav-highlight").textContent=state.entries.filter(e=>e.type==="highlight").length;$("nav-lowlight").textContent=state.entries.filter(e=>e.type==="lowlight").length;$("nav-help").textContent=state.entries.filter(e=>e.type==="help").length;$("nav-actions").textContent=state.entries.filter(e=>(e.type==="lowlight"||e.type==="help")&&(e.status||"Open")!=="Closed").length}
function renderMetrics(){const s=stats(),pct=s.total?Math.round(s.track/s.total*100):0;$("stat-total").textContent=s.total;$("stat-breakdown").textContent=dashboardProjects().filter(p=>p.status!=="Completed").length+" active projects";$("stat-categories").textContent=s.total?dashboardProjects().filter(p=>p.category==="Cost Saving").length+" Cost Saving": "No projects yet";$("stat-track").textContent=s.track;$("stat-track-note").textContent=pct+"% of total";$("stat-delayed").textContent=s.delayed;$("stat-delay-note").textContent=(s.total?Math.round(s.delayed/s.total*100):0)+"% of total";$("stat-saving").textContent=money(s.actual);$("stat-saving-note").textContent=money(Math.max(0,s.target-s.actual))+" target remaining";$("saving-meter").style.width=s.pct+"%";$("overall-progress").textContent=average()+"%";$("progress-donut").style.background="conic-gradient(#18a66b "+average()+"%,#e8edf3 0)";$("legend-track").textContent=s.track;$("legend-delayed").textContent=s.delayed;$("legend-new").textContent=s.newp;$("target-current").textContent=average()+"%";$("target-message").textContent=average()>=80?"On track to achieve target!":s.total?"Keep projects moving toward target":"Start adding projects";$("saving-achieved").textContent=money(s.actual);$("saving-target").textContent=money(s.target);$("saving-percent").textContent=s.pct+"% of target achieved";$("saving-to-go").textContent=money(Math.max(0,s.target-s.actual))+" to target";$("saving-progress").style.width=s.pct+"%"}
function renderTrend(){const projects=dashboardProjects(),actual=average(),target=80;const y=v=>236-(Math.max(0,Math.min(100,v))*2.24);const actualY=y(actual),targetY=y(target);$("trend-line").setAttribute("d","M0 "+actualY.toFixed(1)+" L620 "+actualY.toFixed(1));$("trend-fill").setAttribute("d","M0 "+actualY.toFixed(1)+" L620 "+actualY.toFixed(1)+" L620 236 L0 236 Z");$("target-line").setAttribute("d","M0 "+targetY.toFixed(1)+" L620 "+targetY.toFixed(1));$("trend-points").innerHTML=projects.length?'<circle class="chart-point" cx="310" cy="'+actualY.toFixed(1)+'" r="5"/><text class="chart-value" x="310" y="'+Math.max(13,actualY-12).toFixed(1)+'" text-anchor="middle">'+actual+'%</text>':'<text class="chart-value" x="310" y="220" text-anchor="middle">Add projects to see progress</text>';}
function renderSavings(){const rows=dashboardProjects().filter(p=>p.category==="Cost Saving"||Number(p.savingTarget)>0).sort((a,b)=>Number(b.savingActual)-Number(a.savingActual));$("saving-projects").innerHTML=rows.length?rows.slice(0,7).map(p=>{const pct=p.savingTarget?Math.min(100,Math.round(p.savingActual/p.savingTarget*100)):0;return'<div class="saving-row"><span title="'+esc(p.title)+'">'+esc(p.title)+'</span><strong>'+money(p.savingActual)+' / '+money(p.savingTarget)+'</strong><div class="mini-progress"><i style="width:'+pct+'%"></i></div></div>'}).join(""):'<div class="empty-small">No cost-saving project yet.</div>'}
function renderTimeline(){
const list=dashboardProjects().slice(0,8),year=new Date().getFullYear(),now=new Date(),months=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const monthStart=m=>new Date(year,m,1),monthEnd=m=>new Date(year,m+1,0,23,59,59,999);
if(!list.length){$("timeline-table").innerHTML='<div class="empty-small">Your registered projects will appear on the timeline.</div>';return}
let html='<div class="timeline-head"><span>Project · '+year+'</span>'+months.map((m,i)=>'<span class="'+(i===now.getMonth()?'current-month':'')+'">'+m+'</span>').join("")+'</div>';
list.forEach(p=>{
if(timelineMode==="pic"){html+='<div class="timeline-row"><span class="timeline-name">'+esc(p.title)+'</span><span class="timeline-note" style="grid-column:span 12">'+esc(p.pic||"PIC not assigned")+'</span></div>';return}
if(timelineMode==="saving"){html+='<div class="timeline-row"><span class="timeline-name">'+esc(p.title)+'</span><span class="timeline-note" style="grid-column:span 12">'+money(p.savingActual)+' actual / '+money(p.savingTarget)+' target</span></div>';return}
const start=p.startDate?new Date(p.startDate+"T00:00:00"):null,end=p.endDate?new Date(p.endDate+"T23:59:59"):null;
let cells="";
for(let m=0;m<12;m++){
const ms=monthStart(m),me=monthEnd(m),intersects=start&&end&&start<=me&&end>=ms;
let inner="";
if(intersects){
const a=new Date(Math.max(start.getTime(),ms.getTime())),b=new Date(Math.min(end.getTime(),me.getTime()));
const total=me.getDate(),left=((a.getDate()-1)/total)*100,width=Math.max(2,((b.getDate()-a.getDate()+1)/total)*100);
const elapsedEnd=Math.min(b.getTime(),now.getTime()),elapsedDays=Math.max(0,(elapsedEnd-a.getTime())/86400000+1),spanDays=Math.max(1,(b.getTime()-a.getTime())/86400000+1),elapsedWidth=Math.min(width,width*(elapsedDays/spanDays));
const cls=p.status==="Delayed"?"delayed":"";
inner='<i class="timeline-bar '+cls+'" style="left:'+left.toFixed(1)+'%;width:'+width.toFixed(1)+'%"><b style="width:'+((elapsedDays>0?elapsedWidth/width*100:0).toFixed(1))+'%"></b></i>';
}
cells+='<span class="timeline-cell '+(m===now.getMonth()?'today':'')+'">'+inner+'</span>';
}
const noDates=!start||!end||end<start;
html+='<div class="timeline-row"><span class="timeline-name" title="'+esc(p.title)+'">'+esc(p.title)+'</span>'+(noDates?'<span class="timeline-note">Set start and target dates</span>':cells)+'</div>';
});
$("timeline-table").innerHTML=html;
}
function renderPhases(){
const projects=dashboardProjects(),total=projects.length;
const counts=phases.map(ph=>({phase:ph,count:projects.filter(p=>p.phase===ph).length}));
const active=counts.filter(x=>x.count>0).length;
const leading=counts.slice().sort((a,b)=>b.count-a.count)[0];
$("phase-list").innerHTML='<div class="phase-overview"><span><strong>'+total+'</strong><small>Total projects</small></span><span><strong>'+active+'/6</strong><small>Phases in use</small></span><span><strong>'+(leading&&leading.count?esc(leading.phase):"—")+'</strong><small>Most populated</small></span></div>'+counts.map((item,i)=>{
const pct=total?Math.round(item.count/total*100):0;
return '<button type="button" class="phase-row '+(item.count?"has-projects":"is-empty")+'" data-phase-jump="'+item.phase+'" aria-label="View '+item.count+' projects in '+item.phase+' phase"><span class="phase-letter">'+(i===5?"✓":item.phase[0])+'</span><span class="phase-name">'+item.phase+'</span><span class="phase-track"><i style="width:'+pct+'%"></i></span><strong class="phase-count">'+item.count+'</strong><span class="phase-percent">'+pct+'%</span></button>';
}).join("")+'<div class="phase-footnote">Select a phase to view its projects.</div>';
}
function recentCard(p){return'<article class="recent-card"><div class="recent-meta"><span>'+esc(p.code)+'</span><span class="status-pill '+statusClass(p.status)+'">'+esc(p.status)+'</span></div><h3>'+esc(p.title)+'</h3><p>'+esc(p.description||p.category||"Improvement project")+'</p><div class="recent-meta"><span>'+esc(p.pic||"PIC not assigned")+'</span><b>'+Number(p.progress||0)+'%</b></div><div class="table-progress"><i style="width:'+Number(p.progress||0)+'%"></i></div></article>'}
function renderRecent(){const projects=dashboardProjects();$("recent-projects").innerHTML=projects.length?projects.slice(0,3).map(recentCard).join(""):'<div class="empty-state"><strong>No projects registered yet</strong>Select Add New Project to register your first improvement.</div>'}
function renderProjectTable(){
const q=($("project-search").value||"").toLowerCase(),phase=$("phase-filter").value,status=$("status-filter").value;
const rows=state.projects.filter(p=>(p.title+" "+p.code+" "+p.pic+" "+p.department).toLowerCase().includes(q)&&(phase==="all"||p.phase===phase)&&(status==="all"||p.status===status));
$("project-table-body").innerHTML=rows.length?rows.map(p=>'<tr><td><strong>'+esc(p.code)+'</strong></td><td><strong>'+esc(p.title)+'</strong><br><span class="project-category">'+esc(p.category)+'</span></td><td>'+esc(p.department)+'</td><td>'+esc(p.pic||"—")+'</td><td><span class="phase-pill">'+esc(p.phase)+'</span></td><td class="progress-cell"><strong>'+Number(p.progress||0)+'%</strong><div class="table-progress"><i style="width:'+Math.max(0,Math.min(100,Number(p.progress)||0))+'%"></i></div></td><td><span class="status-pill '+statusClass(p.status)+'">'+esc(p.status)+'</span></td><td>'+date(p.endDate)+'</td><td><div class="row-actions"><button data-view="'+p.id+'">View</button>'+(ownProject(p)?'<button data-edit="'+p.id+'">Edit</button><button class="delete" data-delete="'+p.id+'">Delete</button>':'<span class="project-category">View only</span>')+'</div></td></tr>').join(""):'<tr><td colspan="9"><div class="empty-state"><strong>No projects found</strong>Change the filters or add a new project.</div></td></tr>';
$("project-result-count").textContent=rows.length+" of "+state.projects.length+" projects";
}
function openProjectDetails(p){
if(!p)return;
$("detail-project-code").textContent=p.code||"—";
$("detail-project-title").textContent=p.title||"Untitled project";
$("detail-project-status").innerHTML='<span class="status-pill '+statusClass(p.status)+'">'+esc(p.status||"Not set")+'</span>';
$("detail-project-description").textContent=p.description||"No description provided.";
$("detail-project-phase").textContent=p.phase||"—";
$("detail-project-progress").textContent=Number(p.progress||0)+"%";
$("detail-project-progress-bar").style.width=Math.max(0,Math.min(100,Number(p.progress)||0))+"%";
$("detail-project-department").textContent=p.department||"—";
$("detail-project-pic").textContent=p.pic||"Not assigned";
$("detail-project-priority").textContent=p.priority||"—";
$("detail-project-dates").textContent=(date(p.startDate)+" — "+date(p.endDate));
$("detail-project-saving").textContent=money(p.savingActual)+" / "+money(p.savingTarget);
const records=state.entries.filter(e=>e.projectId===p.id).sort((a,b)=>String(b.reportDate||b.createdAt||"").localeCompare(String(a.reportDate||a.createdAt||"")));
const open=records.filter(e=>(e.type==="lowlight"||e.type==="help")&&(e.status||"Open")!=="Closed");
$("detail-entry-count").textContent=records.length+" update items · "+open.length+" open actions";
$("detail-entry-list").innerHTML=records.length?records.slice(0,12).map(e=>'<article class="project-update-card '+updateTypeClass(e.type)+'"><div><span class="action-type '+updateTypeClass(e.type)+'">'+(e.type==="help"?"Need Help":e.type==="lowlight"?"Lowlight":"Highlight")+'</span><small>'+date(e.reportDate)+' · '+esc(e.week||"Weekly report")+'</small></div><p>'+esc(e.summary||"—")+'</p><div class="project-update-meta"><span>Owner: '+esc(e.assignee||"Unassigned")+'</span><span>'+(e.type==="highlight"?"Shared update":esc(e.status||"Open"))+'</span></div>'+(e.nextStep?'<small>Next step: '+esc(e.nextStep)+'</small>':"")+(e.resolutionNote?'<small>Resolution: '+esc(e.resolutionNote)+'</small>':"")+'<button type="button" class="action-edit-button" data-report-view="'+esc(reportKey(e))+'">View weekly report</button></article>').join(""):'<div class="empty-small">No One Pager updates have been recorded for this project yet.</div>';
$("detail-edit").dataset.edit=p.id;$("detail-edit").hidden=!ownProject(p);
$("detail-print").onclick=()=>printProjectDetails();
$("project-detail-dialog").showModal();
}
function printProjectDetails(){document.body.classList.add("print-project");const done=()=>document.body.classList.remove("print-project");window.addEventListener("afterprint",done,{once:true});window.print();setTimeout(done,1200)}
function printDashboard(){document.body.classList.add("print-dashboard");const done=()=>document.body.classList.remove("print-dashboard");window.addEventListener("afterprint",done,{once:true});window.print();setTimeout(done,1200)}
function renderDeadlineAlerts(){
const today=new Date();today.setHours(0,0,0,0);const soon=new Date(today);soon.setDate(soon.getDate()+7);
const open=state.entries.filter(e=>(e.type==="lowlight"||e.type==="help")&&(e.status||"Open")!=="Closed");
const lateActions=open.filter(e=>e.neededFrom&&new Date(e.neededFrom+"T00:00:00")<today);
const dueActions=open.filter(e=>e.neededFrom&&new Date(e.neededFrom+"T00:00:00")>=today&&new Date(e.neededFrom+"T00:00:00")<=soon);
const activeProjects=state.projects.filter(p=>p.status!=="Completed"&&p.endDate);
const lateProjects=activeProjects.filter(p=>new Date(p.endDate+"T00:00:00")<today);
const dueProjects=activeProjects.filter(p=>new Date(p.endDate+"T00:00:00")>=today&&new Date(p.endDate+"T00:00:00")<=soon);
const items=[...lateActions.slice(0,3).map(e=>({kind:"action",record:e,late:true})),...lateProjects.slice(0,3).map(p=>({kind:"project",record:p,late:true})),...dueActions.slice(0,3).map(e=>({kind:"action",record:e,late:false})),...dueProjects.slice(0,3).map(p=>({kind:"project",record:p,late:false}))];
const lateTotal=lateActions.length+lateProjects.length,dueTotal=dueActions.length+dueProjects.length;
$("deadline-alert-count").textContent=lateTotal+" overdue · "+dueTotal+" due in 7 days";
$("deadline-alert-list").innerHTML=items.length?items.map(item=>{
const r=item.record,p=item.kind==="project"?r:state.projects.find(x=>x.id===r.projectId),label=item.kind==="project"?"PROJECT":"ACTION",summary=item.kind==="project"?(r.title||"Project target"):r.summary||"Open action",due=item.kind==="project"?r.endDate:r.neededFrom;
const target=item.kind==="project"?' data-deadline-project="'+esc(r.id)+'"':' data-deadline-action="'+esc(reportKey(r))+'"';return '<button type="button" class="deadline-alert-item"'+target+' aria-label="Open '+label.toLowerCase()+': '+esc(summary)+'"><span class="'+(item.late?"late":"soon")+'">'+(item.late?"OVERDUE":"DUE SOON")+'</span><strong>'+esc(p?.code||"Project")+'</strong><span><b class="deadline-kind">'+label+'</b> · '+esc(summary)+'</span><small>'+date(due)+'</small><span class="deadline-open-hint">Open →</span></button>'
}).join(""):'<div class="deadline-clear">No overdue actions or project targets within the next 7 days.</div>';
$("deadline-alert").classList.toggle("has-alerts",items.length>0);
}
function reportKey(e){return e.reportId||[e.projectId,e.createdAt,e.reportDate,e.week,e.fileName].join("|")}
function getReportGroups(){
const map=new Map();
state.entries.forEach(e=>{const key=reportKey(e);if(!map.has(key))map.set(key,{key,items:[],project:state.projects.find(p=>p.id===e.projectId)});map.get(key).items.push(e)});
return [...map.values()].map(g=>{g.items.sort((a,b)=>String(a.createdAt||"").localeCompare(String(b.createdAt||"")));g.latest=g.items[g.items.length-1];g.counts={highlight:g.items.filter(e=>e.type==="highlight").length,lowlight:g.items.filter(e=>e.type==="lowlight").length,help:g.items.filter(e=>e.type==="help").length};return g}).sort((a,b)=>String(b.latest.reportDate||b.latest.createdAt||"").localeCompare(String(a.latest.reportDate||a.latest.createdAt||"")));
}
function openReportDetails(key){
const g=getReportGroups().find(x=>x.key===key);if(!g)return;
const e=g.latest,p=g.project;
$("report-detail-title").textContent=p?.title||e.projectTitle||"One Pager report";
$("report-detail-meta").textContent=[p?.code||"",date(e.reportDate),e.week||"Week not specified"].filter(Boolean).join(" · ");
$("report-detail-file").innerHTML='<strong>Attached file</strong><span>'+esc(e.fileName||"No filename")+' · '+(e.fileSize?((e.fileSize/1024/1024).toFixed(2)+" MB"):"Size unavailable")+'</span>'+(e.attachmentUrl?'<a class="secondary-button" href="'+esc(e.attachmentUrl)+'" target="_blank" rel="noopener">Open shared One Pager</a>':'<small>Stored locally in this browser only.</small><button type="button" class="secondary-button" data-preview-report="'+esc(e.attachmentId||e.reportId||"")+'" data-preview-name="'+esc(e.fileName||"One Pager")+'">Preview / open local attachment</button>');
const labels={highlight:"Highlight",lowlight:"Lowlight","help":"Need Help"},icons={highlight:"★",lowlight:"⌁",help:"ⓘ"};
$("report-detail-items").innerHTML=g.items.map(item=>'<article class="report-detail-item '+updateTypeClass(item.type)+'"><div class="report-item-heading"><span>'+icons[item.type]+' '+labels[item.type]+'</span><span class="report-item-status">'+esc(item.status||"Open")+'</span></div><p>'+esc(item.summary)+'</p>'+(item.nextStep?'<div><small>Next step</small><strong>'+esc(item.nextStep)+'</strong></div>':"")+(item.neededFrom?'<div><small>Needed by</small><strong>'+date(item.neededFrom)+'</strong></div>':"")+(item.assignee?'<div><small>Owner / PIC</small><strong>'+esc(item.assignee)+'</strong></div>':"")+(item.resolutionNote?'<div><small>Resolution / closure note</small><strong>'+esc(item.resolutionNote)+'</strong></div>':"")+'</article>').join("");
$("report-detail-dialog").dataset.reportKey=key;
$("report-detail-dialog").showModal();
}
function openReportEditor(key){
const g=getReportGroups().find(x=>x.key===key);if(!g)return;if(!ownReport(g)){toast("You can edit only reports you created.");return}
const first=g.latest,p=g.project;if(!p){toast("Project for this report could not be found.");return}
$("entry-form").reset();$("entry-form").dataset.editReportKey=key;$("entry-dialog-title").textContent="Edit Weekly One Pager";
$("entry-project").innerHTML=state.projects.map(x=>'<option value="'+x.id+'">'+esc(x.title)+'</option>').join("");
$("entry-project").value=p.id;$("entry-title").value=p.title;$("entry-date").value=first.reportDate||"";$("entry-week").value=first.week||"";
$("entry-file").required=false;$("entry-file").value="";$("upload-preview").innerHTML='▧ <span>Current file: '+esc(first.fileName||"No filename")+' (replacement unavailable in preview mode)</span>';
$("update-items").innerHTML="";g.items.forEach(item=>{addUpdateItem();const row=$("update-items").lastElementChild;row.querySelector(".update-kind").value=item.type;row.querySelector(".update-summary").value=item.summary||"";row.querySelector(".update-next-step").value=item.nextStep||"";row.querySelector(".update-needed").value=item.neededFrom||"";if(row.querySelector(".update-priority"))row.querySelector(".update-priority").value=item.priority||"Medium";row.querySelector(".update-status").value=item.status||"Open";row.querySelector(".update-assignee").value=item.assignee||"";row.querySelector(".update-resolution").value=item.resolutionNote||"";row.dataset.itemId=item.id});
$("entry-dialog").showModal();
}
function renderEntries(){
if(!["highlight","lowlight","help"].includes(page))return;
const q=($("entry-search").value||"").toLowerCase(),selected=$("entry-project-filter").value||"all";
const options=['<option value="all">All Projects</option>',...state.projects.map(p=>'<option value="'+p.id+'">'+esc(p.title)+'</option>')].join("");
$("entry-project-filter").innerHTML=options;
$("entry-project-filter").value=state.projects.some(p=>p.id===selected)?selected:"all";
const categoryItems=state.entries.filter(e=>e.type===page&&(selected==="all"||e.projectId===selected));
const visible=categoryItems.filter(e=>{
const p=state.projects.find(x=>x.id===e.projectId);
return [p?.title,p?.code,e.week,e.fileName,e.summary,e.nextStep,e.status].join(" ").toLowerCase().includes(q);
}).sort((a,b)=>String(b.reportDate||b.createdAt||"").localeCompare(String(a.reportDate||a.createdAt||"")));
$("summary-projects").textContent=new Set(categoryItems.map(e=>e.projectId)).size;
$("summary-highlights").textContent=state.entries.filter(e=>e.type==="highlight").length;
$("summary-lowlights").textContent=state.entries.filter(e=>e.type==="lowlight"&&e.status!=="Closed").length;
$("summary-help").textContent=state.entries.filter(e=>e.type==="help"&&e.status!=="Closed").length;
const table=$("entries-table-body").closest("table");
table.querySelector("thead tr").innerHTML='<th scope="col">PROJECT</th><th scope="col">'+kinds[page].label.toUpperCase()+' / UPDATE</th><th scope="col">OWNER / PIC</th><th scope="col">NEXT STEP</th><th scope="col">STATUS</th><th scope="col">REPORT DATE</th><th scope="col">WEEK</th>';
$("entries-table-body").innerHTML=visible.length?visible.map(e=>{
const p=state.projects.find(x=>x.id===e.projectId);
return '<tr><td><strong>'+esc(p?.code||"—")+'</strong><br>'+esc(p?.title||e.projectTitle||"Project unavailable")+'</td><td>'+esc(e.summary||"—")+(e.resolutionNote?'<br><small class="resolution-preview">'+esc(e.resolutionNote)+'</small>':"")+'</td><td>'+esc(e.assignee||"—")+'</td><td>'+esc(e.nextStep||"—")+'</td><td><span class="status-pill '+statusClass(e.status||"Open")+'">'+esc(e.status||"Open")+'</span></td><td>'+date(e.reportDate||"")+'</td><td>'+esc(e.week||"—")+'</td></tr>';
}).join(""):'<tr><td colspan="7"><div class="empty-state"><strong>No '+esc(kinds[page].label)+' updates found</strong>Try another project or search term, or upload a new One Pager.</div></td></tr>';
const reports=getReportGroups().filter(g=>(selected==="all"||g.latest.projectId===selected)&&g.items.some(e=>e.type===page)&&(!q||[g.project?.title,g.project?.code,g.latest.week,g.latest.fileName,...g.items.filter(e=>e.type===page).map(e=>e.summary+" "+(e.nextStep||""))].join(" ").toLowerCase().includes(q)));
$("report-result-count").textContent=reports.length+" weekly reports";
$("report-history-body").innerHTML=reports.length?reports.map(g=>{const e=g.latest;return '<tr><td><strong>'+date(e.reportDate)+'</strong><br><small>'+esc(e.week||"Week not specified")+'</small></td><td><strong>'+esc(g.project?.code||"—")+'</strong><br>'+esc(g.project?.title||e.projectTitle||"Project unavailable")+'</td><td><span class="report-count highlight-count">★ '+g.counts.highlight+'</span><span class="report-count lowlight-count">⌁ '+g.counts.lowlight+'</span><span class="report-count help-count">ⓘ '+g.counts.help+'</span></td><td>'+esc(e.fileName||"—")+'</td><td><div class="row-actions"><button data-report-view="'+esc(g.key)+'">View</button>'+(ownReport(g)?'<button data-report-edit="'+esc(g.key)+'">Edit</button><button class="delete" data-report-delete="'+esc(g.key)+'">Delete</button>':'<span class="project-category">View only</span>')+'</div></div></td></tr>'}).join(""):'<tr><td colspan="5"><div class="empty-state"><strong>No weekly reports found</strong>No report contains this category for the selected filters.</div></td></tr>';
}
function renderActionTracker(){
if(page!=="action-tracker")return;
const q=($("action-search").value||"").trim().toLowerCase(),projectFilter=$("action-project-filter").value||"all",typeFilter=$("action-type-filter").value||"all",priorityFilter=$("action-priority-filter")?.value||"all",ownerFilter=$("action-owner-filter").value||"all";
const open=state.entries.filter(e=>(e.type==="lowlight"||e.type==="help")&&(e.status||"Open")!=="Closed");
const today=new Date();today.setHours(0,0,0,0);
$("action-open-count").textContent=open.length;
$("action-overdue-count").textContent=open.filter(e=>e.neededFrom&&new Date(e.neededFrom+"T00:00:00")<today).length;
$("action-help-count").textContent=open.filter(e=>e.type==="help").length;
const owners=[...new Set(open.map(e=>(e.assignee||"").trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
const keepOwner=owners.includes(ownerFilter)?ownerFilter:"all";
$("action-owner-filter").innerHTML='<option value="all">All Owners / PICs</option>'+owners.map(x=>'<option value="'+esc(x)+'">'+esc(x)+'</option>').join("");
$("action-owner-filter").value=keepOwner;
const rows=open.filter(e=>{const p=state.projects.find(x=>x.id===e.projectId),hay=[p?.code,p?.title,e.summary,e.assignee,e.nextStep,e.week].join(" ").toLowerCase();return(projectFilter==="all"||e.projectId===projectFilter)&&(typeFilter==="all"||e.type===typeFilter)&&(priorityFilter==="all"||(e.priority||"Medium")===priorityFilter)&&(keepOwner==="all"||(e.assignee||"").trim()===keepOwner)&&hay.includes(q)}).sort((a,b)=>{const da=a.neededFrom?new Date(a.neededFrom+"T00:00:00").getTime():Infinity,db=b.neededFrom?new Date(b.neededFrom+"T00:00:00").getTime():Infinity;return da-db||String(b.reportDate||b.createdAt||"").localeCompare(String(a.reportDate||a.createdAt||""))});
$("action-project-filter").innerHTML='<option value="all">All Projects</option>'+state.projects.map(p=>'<option value="'+p.id+'">'+esc(p.code)+" · "+esc(p.title)+'</option>').join("");
$("action-project-filter").value=state.projects.some(p=>p.id===projectFilter)?projectFilter:"all";
$("action-result-count").textContent=rows.length+" open actions";
$("action-table-body").innerHTML=rows.length?rows.map(e=>{const p=state.projects.find(x=>x.id===e.projectId),due=e.neededFrom?new Date(e.neededFrom+"T00:00:00"):null,isLate=due&&due<today;return '<tr><td><strong>'+esc(p?.code||"—")+'</strong><br>'+esc(p?.title||e.projectTitle||"Project unavailable")+'</td><td><span class="action-type '+updateTypeClass(e.type)+'">'+(e.type==="help"?"ⓘ Need Help":"⌁ Lowlight")+'</span><p class="action-summary">'+esc(e.summary||"—")+'</p></td><td>'+esc(e.assignee||"Unassigned")+'</td><td><span class="priority-pill priority-'+priorityClass(e.priority)+'">'+esc(e.priority||"Medium")+'</span></td><td><span class="'+(isLate?"action-overdue":"")+'">'+date(e.neededFrom||"")+(isLate?' <small>OVERDUE</small>':"")+'</span></td><td>'+esc(e.nextStep||"—")+'</td><td><span class="status-pill '+statusClass(e.status||"Open")+'">'+esc(e.status||"Open")+'</span></td><td>'+date(e.reportDate||"")+'<br><small>'+esc(e.week||"—")+'</small></td><td>'+(ownEntry(e)?'<button class="action-edit-button" data-action-edit="'+esc(reportKey(e))+'">Edit report</button>':'<span class="project-category">View only</span>')+'</td></tr>'}).join(""):'<tr><td colspan="9"><div class="empty-state"><strong>No open actions found</strong>All Lowlight and Need Help items are closed, or no records match these filters.</div></td></tr>';
}

function renderNewPages(){
const ps=state.projects,entries=state.entries,open=entries.filter(e=>["lowlight","help"].includes(e.type)&&(e.status||"Open")!=="Closed");
if($("an-progress")){
$("an-progress").textContent=(ps.length?Math.round(ps.reduce((s,p)=>s+Number(p.progress||0),0)/ps.length):0)+"%";
$("an-saving").textContent=money(ps.reduce((s,p)=>s+Number(p.savingActual||0),0));
$("an-ontime").textContent=(ps.length?Math.round(ps.filter(p=>["On Track","Completed"].includes(p.status)).length/ps.length*100):0)+"%";
$("an-actions").textContent=open.length;
const months=Array.from({length:6},(_,i)=>{const d=new Date();d.setMonth(d.getMonth()-5+i);const k=d.toISOString().slice(0,7);return{m:d.toLocaleDateString("en",{month:"short"}),n:entries.filter(e=>String(e.reportDate||e.createdAt||"").slice(0,7)===k).length}});
$("an-months").innerHTML=months.map(x=>'<div class="analytics-row"><span>'+x.m+'</span><b>'+x.n+'</b></div>').join("");
const depts=[...new Set(ps.map(p=>p.department||"Other"))];
$("an-depts").innerHTML=depts.map(d=>'<div class="analytics-row"><span>'+esc(d)+'</span><b>'+money(ps.filter(p=>(p.department||"Other")===d).reduce((s,p)=>s+Number(p.savingActual||0),0))+'</b></div>').join("")||"No data";
$("an-top").innerHTML=ps.slice().sort((x,y)=>y.progress-x.progress).slice(0,5).map(p=>'<div class="analytics-row"><span>'+esc(p.title)+'</span><b>'+p.progress+'%</b></div>').join("")||"No projects";
const names=[...new Set(ps.map(p=>p.pic).filter(Boolean))];
$("an-pic").innerHTML=names.map(n=>'<div class="analytics-row"><span>'+esc(n)+'</span><b>'+ps.filter(p=>p.pic===n).length+' projects</b></div>').join("")||"No PIC assigned";
}
if($("tm-list")){
const names=[...new Set([...state.team.map(x=>x.name),...ps.map(p=>p.pic).filter(Boolean),...entries.map(e=>e.assignee).filter(Boolean)])];
$("tm-count").textContent=names.length;$("tm-projects").textContent=ps.filter(p=>p.pic).length;$("tm-unassigned").textContent=ps.filter(p=>!p.pic).length;$("tm-actions").textContent=open.length;
$("tm-list").innerHTML=names.map(n=>'<article class="panel team-card"><div class="team-avatar">'+esc(n[0].toUpperCase())+'</div><div><h3>'+esc(n)+'</h3><small>Team member</small></div><b>'+ps.filter(p=>p.pic===n).length+' projects</b></article>').join("")||'<div class="empty-state">No members yet. Add a member or assign a PIC.</div>';
}
if($("approval-list")){
const f=$("approval-filter").value||"all",groups=getReportGroups().filter(g=>f==="all"||(g.latest.approvalStatus||"Pending")===f);
$("approval-list").innerHTML=groups.map(g=>{const e=g.latest,s=e.approvalStatus||"Pending";return'<article class="panel approval-card"><div><small>'+esc(g.project?.code||"")+' · '+date(e.reportDate)+'</small><h3>'+esc(g.project?.title||"Weekly report")+'</h3><p>'+g.items.length+' update items · '+s+'</p></div><div class="approval-actions"><button class="secondary-button" data-approval-view="'+esc(g.key)+'">Review</button><span class="project-category">Approval requires a managed workspace role and is disabled for public anonymous access.</span></div></article>'}).join("")||'<div class="empty-state">No reports in this view.</div>';
}
if($("notify-list")){
const notes=[];ps.filter(p=>p.status==="Delayed").forEach(p=>notes.push({title:"Delayed project",body:p.title}));open.forEach(e=>notes.push({title:e.type==="help"?"Need Help":"Open Lowlight",body:e.summary}));
$("notify-list").innerHTML=notes.map(n=>'<div class="notification-card"><b>'+esc(n.title)+'</b><span>'+esc(n.body)+'</span></div>').join("")||'<div class="empty-state">No notifications. All caught up.</div>';
}
if($("cal-grid")){
const y=calDate.getFullYear(),m=calDate.getMonth(),first=new Date(y,m,1),off=(first.getDay()+6)%7,days=new Date(y,m+1,0).getDate();
$("cal-month").textContent=first.toLocaleDateString("en",{month:"long",year:"numeric"});
const projectEvents=ps.filter(p=>p.endDate&&!p.archived&&p.status!=="Completed").map(p=>({date:p.endDate,type:"project",title:p.title||p.code||"Project target",project:p.title||p.code||"Project"}));
const actionEvents=entries.filter(e=>e.neededFrom&&(e.status||"Open")!=="Closed").map(e=>{const p=ps.find(x=>x.id===e.projectId);return{date:e.neededFrom,type:"action",title:e.summary||"Action deadline",project:p?.title||"Project"};});
const events=[...projectEvents,...actionEvents];
let out=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(x=>'<div class="calendar-weekday">'+x+'</div>').join("");
for(let i=0;i<off;i++)out+='<div class="calendar-day muted"></div>';
for(let d=1;d<=days;d++){
 const key=y+"-"+String(m+1).padStart(2,"0")+"-"+String(d).padStart(2,"0"),items=events.filter(e=>e.date===key);
 out+='<div class="calendar-day"><b>'+d+'</b>'+items.map(e=>'<span class="calendar-event '+e.type+'" title="'+esc(e.project+' · '+e.title)+'">'+(e.type==="action"?"Action: ":"Project: ")+esc(e.title)+'</span>').join("")+'</div>';
}
$("cal-grid").innerHTML=out;
$("cal-agenda").textContent=events.filter(e=>e.date).sort((x,y)=>x.date.localeCompare(y.date)).slice(0,8).map(e=>date(e.date)+" · "+(e.type==="action"?"Action: ":"Project: ")+e.title+" ("+e.project+")").join("\n")||"No upcoming deadlines.";
}
}
function selectPhase(p){selectedPhase=p;document.querySelectorAll("[data-phase]").forEach(b=>b.classList.toggle("chosen",b.dataset.phase===p));$("project-progress").value=phasePct[p]}
function openProject(p){$("project-form").reset();$("project-form").dataset.mode=p?"edit":"create";$("project-form").dataset.id=p?.id||"";$("project-dialog-title").textContent=p?"Edit Project":"Add New Project";$("project-code").value=p?.code||"";$("project-title").value=p?.title||"";$("project-description").value=p?.description||"";$("project-department").value=p?.department||"Operations";$("project-category").value=p?.category||"Cost Saving";$("project-owner").value=p?.pic||"";$("project-priority").value=p?.priority||"Medium";$("project-start").value=p?.startDate||"";$("project-end").value=p?.endDate||"";$("project-progress").value=p?.progress??10;$("project-status").value=p?.status||"Not Started";$("project-saving-target").value=p?.savingTarget||0;$("project-saving-actual").value=p?.savingActual||0;selectPhase(p?.phase||"Define");$("project-dialog").showModal()}
function addUpdateItem(){const row=document.createElement("div");row.className="update-item";row.innerHTML='<div class="update-item-top"><select class="update-kind"><option value="highlight">Highlight</option><option value="lowlight">Lowlight</option><option value="help">Need Help</option></select><button type="button" class="remove-update" title="Remove item">×</button></div><label>Update / finding<textarea class="update-summary" rows="2" placeholder="Describe the update from the One Pager…" required></textarea></label><label>Next step<input class="update-next-step" placeholder="Optional next action"></label><div class="update-item-bottom"><label>Needed by<input type="date" class="update-needed"></label><label>Priority<select class="update-priority"><option>Low</option><option selected>Medium</option><option>High</option><option>Critical</option></select></label><label>Status<select class="update-status"><option>Open</option><option>Closed</option></select></label></div><label>Owner / PIC<input class="update-assignee" placeholder="Person responsible"></label><label>Resolution / closure note<textarea class="update-resolution" rows="2" placeholder="Describe how this item was resolved or closed"></textarea></label>';row.querySelector(".remove-update").onclick=()=>row.remove();$("update-items").appendChild(row)}
function openEntry(){if(!state.projects.length){toast("Register a project first.");go("projects");return}$("entry-form").reset();delete $("entry-form").dataset.editReportKey;$("entry-file").required=true;$("entry-dialog-title").textContent="Upload One Pager";$("entry-project").innerHTML=state.projects.map(p=>'<option value="'+p.id+'">'+esc(p.title)+'</option>').join("");$("entry-date").value=new Date().toISOString().slice(0,10);$("entry-title").value=state.projects[0].title;$("update-items").innerHTML="";addUpdateItem();$("upload-preview").innerHTML='▧ <span>No file selected</span>';$("entry-dialog").showModal()}
function updateEntryMatch(){const p=state.projects.find(x=>x.id===$("entry-project").value);$("entry-title").value=p?.title||""}
function newId(){return crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random().toString(16).slice(2)}
function bind(){document.querySelectorAll(".nav-item").forEach(b=>b.onclick=()=>go(b.dataset.page));document.querySelectorAll("[data-goto]").forEach(b=>b.onclick=()=>go(b.dataset.goto));document.querySelectorAll("[data-phase-jump]").forEach(b=>b.onclick=()=>{go("projects");$("phase-filter").value=b.dataset.phaseJump;renderProjectTable()});$("overview-add").onclick=$("add-project").onclick=()=>openProject();$("add-entry").onclick=openEntry;document.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>b.closest("dialog").close());document.querySelectorAll("[data-phase]").forEach(b=>b.onclick=()=>selectPhase(b.dataset.phase));$("entry-project").onchange=updateEntryMatch;$("add-update-item").onclick=addUpdateItem;$("entry-project-filter").onchange=renderEntries;$("entry-file").onchange=()=>{$("upload-preview").innerHTML="▧ <span>"+esc($("entry-file").files[0]?.name||"No file selected")+"</span>"};$("project-search").oninput=renderProjectTable;$("phase-filter").onchange=renderProjectTable;$("status-filter").onchange=renderProjectTable;$("entry-search").oninput=renderEntries;$("action-search").oninput=renderActionTracker;$("action-project-filter").onchange=renderActionTracker;$("action-type-filter").onchange=renderActionTracker;$("action-priority-filter").onchange=renderActionTracker;$("action-owner-filter").onchange=renderActionTracker;$("action-export-csv").onclick=exportActionCSV;$("print-dashboard").onclick=printDashboard;$("backup-export").onclick=exportPreviewBackup;$("backup-import").onchange=()=>{const file=$("backup-import").files[0];if(file)importPreviewBackup(file);$("backup-import").value=""};$("refresh-view").onclick=async()=>{if(novaCloudReady){try{await refreshCloudState(false);toast("Shared workspace refreshed")}catch(err){toast("Refresh failed: "+err.message)}}else{renderAll();toast("Local preview refreshed")}};$("cal-prev").onclick=()=>{calDate.setMonth(calDate.getMonth()-1);renderNewPages()};$("cal-next").onclick=()=>{calDate.setMonth(calDate.getMonth()+1);renderNewPages()};$("team-add").onclick=()=>{const name=prompt("Team member name");if(name&&name.trim()){state.team.push({id:newId(),name:name.trim()});saveState();renderNewPages()}};$("approval-filter").onchange=renderNewPages;$("notify-read").onclick=()=>toast("Notifications refreshed");$("analytics-export").onclick=()=>{const rows=[["Code","Project","PIC","Progress","Saving Actual","Saving Target"],...state.projects.map(p=>[p.code,p.title,p.pic,p.progress,p.savingActual,p.savingTarget])];const blob=new Blob([rows.map(r=>r.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\r\n")],{type:"text/csv"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="nova-analytics.csv";a.click();URL.revokeObjectURL(url)};$("department-filter").onchange=renderAll;$("period-filter").onchange=renderAll;document.querySelectorAll("[data-timeline]").forEach(b=>b.onclick=()=>{timelineMode=b.dataset.timeline;document.querySelectorAll("[data-timeline]").forEach(x=>x.classList.toggle("selected",x===b));renderTimeline()});$("project-form").onsubmit=async ev=>{ev.preventDefault();const form=ev.currentTarget,mode=form.dataset.mode||"create",id=form.dataset.id,old=mode==="edit"?state.projects.find(p=>p.id===id):null,row={id:id||newId(),code:$("project-code").value.trim(),title:$("project-title").value.trim(),description:$("project-description").value.trim(),phase:selectedPhase,department:$("project-department").value,category:$("project-category").value,pic:$("project-owner").value.trim(),priority:$("project-priority").value,startDate:$("project-start").value,endDate:$("project-end").value,progress:Number($("project-progress").value),status:$("project-status").value,savingTarget:Number($("project-saving-target").value||0),savingActual:Number($("project-saving-actual").value||0),createdAt:old?.createdAt||new Date().toISOString(),ownerId:old?.ownerId||novaUserId};if(mode==="edit"&&!old){toast("This project is no longer available. Refresh and try again.");return}if(mode==="edit"&&!ownProject(old)){toast("You can edit only projects you created.");return}if(!row.code||!row.title){toast("Project code and name are required.");return}if(row.code.length>40||row.title.length>120){toast("Project code max 40 characters and title max 120 characters.");return}if(!Number.isInteger(row.progress)||row.progress<0||row.progress>100){toast("Progress must be a whole number from 0 to 100.");return}if(!Number.isFinite(row.savingTarget)||!Number.isFinite(row.savingActual)||row.savingTarget<0||row.savingActual<0){toast("Cost saving values must be valid non-negative numbers.");return}if(row.startDate&&row.endDate&&row.endDate<row.startDate){toast("Target completion cannot be earlier than the start date.");return}if(state.projects.some(x=>x.code.toLowerCase()===row.code.toLowerCase()&&x.id!==row.id)){toast("Project code already exists. Use a unique code.");return}if(novaCloudReady){try{await cloudSaveProject(row,mode!=="edit")}catch(err){console.error(err);toast("Could not save project: "+(err.message||"cloud error"));return}}if(old)state.projects=state.projects.map(x=>x.id===id?row:x);else state.projects.unshift(row);saveState();if(typeof novaLogActivity==="function")novaLogActivity(old?"Updated project":"Created project","project",row.id,row.code+" · "+row.title);$("project-dialog").close();renderAll();toast(old?"Project updated":"Project registered successfully")};$("entry-form").onsubmit=async ev=>{
ev.preventDefault();const form=ev.currentTarget,editKey=form.dataset.editReportKey,p=state.projects.find(x=>x.id===$("entry-project").value),file=$("entry-file").files[0];
if(!p)return;if(!editKey&&!file){toast("Choose a One Pager file.");return}
if(file&&file.size>15*1024*1024){toast("File size must not exceed 15 MB.");return}
if(file&&!/\.(pdf|ppt|pptx|doc|docx|png|jpe?g)$/i.test(file.name)){toast("Unsupported One Pager file type.");return}
const rows=[...$("update-items").querySelectorAll(".update-item")];if(!rows.length){toast("Add at least one One Pager update item.");return}
const reportDate=$("entry-date").value,week=$("entry-week").value.trim();if(!reportDate){toast("Report date is required.");return}
const previous=editKey?getReportGroups().find(g=>g.key===editKey):null;if(editKey&&!previous){toast("This report could not be found. Refresh and try again.");return}
const fileName=file?.name||previous?.latest.fileName||"",fileSize=file?.size??previous?.latest.fileSize??0,reportId=editKey?(previous.latest.reportId||newId()):newId(),createdAt=new Date().toISOString();
const attachmentId=reportId,records=rows.map(row=>({id:newId(),reportId,attachmentId,projectId:p.id,ownerId:novaUserId,projectTitle:p.title,title:p.title,type:row.querySelector(".update-kind").value,summary:row.querySelector(".update-summary").value.trim(),nextStep:row.querySelector(".update-next-step").value.trim(),neededFrom:row.querySelector(".update-needed").value,priority:row.querySelector(".update-priority")?.value||"Medium",status:row.querySelector(".update-status").value,assignee:row.querySelector(".update-assignee").value.trim(),resolutionNote:row.querySelector(".update-resolution").value.trim(),resolvedAt:row.querySelector(".update-status").value==="Closed"?(previous?.items.find(x=>x.id===row.dataset.itemId)?.resolvedAt||createdAt):"",fileName,fileSize,reportDate,week,createdAt}));
if(records.some(e=>!e.summary)){toast("Complete the description for every update item.");return}if(records.some(e=>e.status==="Closed"&&!e.resolutionNote)){toast("Add a resolution note before closing an item.");return}
if(novaCloudReady){try{const saved=await cloudSaveReport(records,previous,file);records.splice(0,records.length,...saved)}catch(err){console.error(err);toast("Could not save One Pager: "+(err.message||"cloud error"));return}}
if(file){try{await saveAttachment(attachmentId,file)}catch(err){console.error(err);toast("Cloud copy saved, but local preview copy could not be saved.");}}
if(editKey)state.entries=state.entries.filter(e=>reportKey(e)!==editKey);
state.entries.unshift(...records);saveState();if(typeof novaLogActivity==="function")novaLogActivity(editKey?"Updated One Pager":"Uploaded One Pager","report",records[0].id,p.title+" · "+records.length+" update item(s)");delete form.dataset.editReportKey;$("entry-file").required=true;$("entry-dialog").close();renderAll();toast(editKey?"Weekly report updated":"One Pager updates added to preview");
};document.addEventListener("click",async ev=>{const view=ev.target.closest("[data-view]");if(view){const p=state.projects.find(x=>x.id===view.dataset.view);if(p)openProjectDetails(p)}const edit=ev.target.closest("[data-edit]");if(edit){const p=state.projects.find(x=>x.id===edit.dataset.edit);if(p){$("project-detail-dialog")?.close();openProject(p)}}const del=ev.target.closest("[data-delete]");if(del&&confirm("Delete this project and its One Pager records?")){const id=del.dataset.delete,p=state.projects.find(x=>x.id===id);if(!ownProject(p)){toast("You can delete only projects you created.");return}if(novaCloudReady){try{await cloudDeleteProject(id)}catch(err){console.error(err);toast("Could not delete project: "+(err.message||"cloud error"));return}}state.entries.filter(e=>e.projectId===id&&ownEntry(e)).forEach(e=>void deleteAttachment(e.attachmentId||e.reportId));state.projects=state.projects.filter(p=>p.id!==id);state.entries=state.entries.filter(e=>e.projectId!==id);saveState();if(typeof novaLogActivity==="function")novaLogActivity("Deleted project","project",id,p?.code+" · "+p?.title);renderAll();toast("Project deleted")}const reportEdit=ev.target.closest("[data-report-edit]");if(reportEdit)openReportEditor(reportEdit.dataset.reportEdit);const actionEdit=ev.target.closest("[data-action-edit]");if(actionEdit)openReportEditor(actionEdit.dataset.actionEdit);const reportView=ev.target.closest("[data-report-view]");if(reportView)openReportDetails(reportView.dataset.reportView);const attachmentView=ev.target.closest("[data-preview-report]");if(attachmentView)previewAttachment(attachmentView.dataset.previewReport,attachmentView.dataset.previewName);const reportDel=ev.target.closest("[data-report-delete]");if(reportDel&&confirm("Delete this weekly report and all of its update items?")){const key=reportDel.dataset.reportDelete,group=getReportGroups().find(g=>g.key===key);if(!group||!ownReport(group)){toast("You can delete only reports you created.");return}if(novaCloudReady){try{await cloudDeleteReport(group)}catch(err){console.error(err);toast("Could not delete report: "+(err.message||"cloud error"));return}}if(group)void deleteAttachment(group.latest.attachmentId||group.latest.reportId);state.entries=state.entries.filter(e=>reportKey(e)!==key);saveState();if(typeof novaLogActivity==="function")novaLogActivity("Deleted One Pager","report",group?.latest?.id,group?.project?.title||"Weekly report");renderAll();toast("Weekly report deleted");}const approvalView=ev.target.closest("[data-approval-view]");if(approvalView)openReportDetails(approvalView.dataset.approvalView);const deadlineAction=ev.target.closest("[data-deadline-action]");if(deadlineAction)openReportEditor(deadlineAction.dataset.deadlineAction);const deadlineProject=ev.target.closest("[data-deadline-project]");if(deadlineProject){const p=state.projects.find(x=>x.id===deadlineProject.dataset.deadlineProject);if(p)openProjectDetails(p)}const entryDel=ev.target.closest("[data-entry-delete]");if(entryDel&&confirm("Delete this One Pager record?")){state.entries=state.entries.filter(e=>e.id!==entryDel.dataset.entryDelete);saveState();renderAll();toast("One Pager record deleted")}});$("attachment-preview-dialog").addEventListener("close",releaseAttachmentUrl);$("reset-demo").onclick=()=>{if(confirm("Clear all preview projects and One Pager records from this browser?")){state={projects:[],entries:[]};void clearAttachments();saveState();renderAll();toast("Preview data cleared")}}}
$("last-update").textContent=new Date().toLocaleString("en-GB",{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"});bind();go("overview");connectNOVA();
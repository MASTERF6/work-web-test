/* NOVA workspace enhancements — additive layer */
(function(){
"use strict";
state.activity=Array.isArray(state.activity)?state.activity:[];
state.readNotifications=Array.isArray(state.readNotifications)?state.readNotifications:[];
const selectedProjects=new Set();
let activitySchemaAvailable=true;
const $n=id=>document.getElementById(id);
const escN=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const healthOf=p=>{
 if(p.archived)return {label:"Archived",tone:"muted",score:0};
 if(p.status==="Completed"||Number(p.progress)>=100)return {label:"Healthy",tone:"good",score:3};
 if(p.status==="Delayed")return {label:"At risk",tone:"bad",score:1};
 const today=new Date();today.setHours(0,0,0,0);
 if(p.endDate){
  const end=new Date(p.endDate+"T00:00:00");
  if(end<today)return {label:"Overdue",tone:"bad",score:0};
  if(p.startDate){
   const start=new Date(p.startDate+"T00:00:00"),span=Math.max(1,end-start),elapsed=Math.max(0,Math.min(1,(today-start)/span));
   const expected=elapsed*100,actual=Number(p.progress||0);
   if(expected-actual>20)return {label:"At risk",tone:"warn",score:1};
  }
  const days=Math.ceil((end-today)/86400000);
  if(days<=7&&Number(p.progress||0)<80)return {label:"Due soon",tone:"warn",score:2};
 }
 if(p.status==="Not Started"&&p.startDate&&new Date(p.startDate+"T00:00:00")<today)return {label:"Check start",tone:"warn",score:1};
 return {label:"Healthy",tone:"good",score:3};
};
window.novaLogActivity=function(action,entityType,entityId,summary){
 const row={id:newId(),ownerId:novaUserId||"local",action:String(action||"Updated workspace"),entityType:entityType||"workspace",entityId:entityId||null,summary:String(summary||""),createdAt:new Date().toISOString()};
 state.activity.unshift(row);state.activity=state.activity.slice(0,300);saveState();
 if(novaCloudReady&&supabaseClient&&novaUserId&&activitySchemaAvailable){
  supabaseClient.from("activity_logs").insert({id:row.id,owner_id:novaUserId,action:row.action,entity_type:row.entityType,entity_id:row.entityId,summary:row.summary,created_at:row.createdAt})
   .then(({error})=>{if(error)console.warn("NOVA activity log cloud write failed. Check supabase/nova-enhancements.sql and retry after refresh.",error.message);});
 }
 return row;
};
async function loadCloudActivity(){
 if(!novaCloudReady||!supabaseClient||!activitySchemaAvailable)return;
 const {data,error}=await supabaseClient.from("activity_logs").select("id,owner_id,action,entity_type,entity_id,summary,created_at").order("created_at",{ascending:false}).limit(300);
 if(error){console.warn("Activity log cloud read failed. Local activity log remains available; you can retry with Refresh log.",error.message);return;}
 state.activity=(data||[]).map(r=>({id:r.id,ownerId:r.owner_id,action:r.action,entityType:r.entity_type,entityId:r.entity_id,summary:r.summary,createdAt:r.created_at}));
 saveState();
}
const originalRefresh=refreshCloudState;
window.refreshCloudState=async function(allowImport){await originalRefresh(allowImport);await loadCloudActivity();renderEnhancementPages();};
const originalRenderAll=renderAll;
window.renderAll=function(){originalRenderAll();renderEnhancementPages();};
const originalGo=go;
window.go=function(next){
 if(next==="activity"||next==="exports"){
  page=next;
  document.querySelectorAll(".page").forEach(x=>x.classList.add("hidden"));
  document.querySelectorAll(".nav-item").forEach(x=>x.classList.toggle("active",x.dataset.page===next));
  const target=$n(next+"-page");if(target)target.classList.remove("hidden");
  $n("page-title").textContent=next==="activity"?"Activity Log":"Export Center";
  renderAll();return;
 }
 const activityPage=$n("activity-page"),exportsPage=$n("exports-page");
 if(activityPage)activityPage.classList.add("hidden");if(exportsPage)exportsPage.classList.add("hidden");
 originalGo(next);
};
function ensurePages(){
 const nav=$n("nav");
 if(nav&&!nav.querySelector('[data-page="activity"]')){
  const a=document.createElement("button");a.className="nav-item";a.dataset.page="activity";a.innerHTML='<span class="nav-icon">◷</span><span>Activity Log</span>';nav.appendChild(a);
  const b=document.createElement("button");b.className="nav-item";b.dataset.page="exports";b.innerHTML='<span class="nav-icon">⇩</span><span>Export Center</span>';nav.appendChild(b);
 }
 const content=document.querySelector(".content");
 if(content&&!$n("activity-page")){
  content.insertAdjacentHTML("beforeend",'<section class="page hidden" id="activity-page"><div class="section-row"><div><div class="eyebrow">WORKSPACE AUDIT TRAIL</div><h2>Activity Log</h2><p>Recent project and One Pager changes across the shared workspace.</p></div><button class="secondary-button" id="activity-refresh">Refresh log</button></div><div class="activity-toolbar"><input id="activity-search" placeholder="Search activity, project or action…"><select id="activity-filter"><option value="all">All activity</option><option value="project">Projects</option><option value="report">One Pagers</option></select></div><div id="activity-list" class="activity-list"></div></section><section class="page hidden" id="exports-page"><div class="section-row"><div><div class="eyebrow">DATA & REPORTING</div><h2>Export Center</h2><p>Download workspace information for reviews and offline reporting.</p></div></div><div class="export-grid"><article class="panel export-card"><div class="export-icon">▤</div><h3>Project Portfolio</h3><p>Project details, progress, PIC, DMAIC phase, status, and saving figures.</p><button class="primary-button" id="nova-export-projects">Export Projects CSV</button></article><article class="panel export-card"><div class="export-icon">▧</div><h3>One Pager Updates</h3><p>All Highlight, Lowlight, and Need Help update items.</p><button class="primary-button" id="nova-export-updates">Export Updates CSV</button></article><article class="panel export-card"><div class="export-icon">☷</div><h3>Open Action Tracker</h3><p>Open actions with owners, next steps, and due dates.</p><button class="primary-button" id="nova-export-actions">Export Actions CSV</button></article><article class="panel export-card"><div class="export-icon">▣</div><h3>Weekly Report Register</h3><p>One Pager report register with category item counts.</p><button class="primary-button" id="nova-export-reports">Export Reports CSV</button></article><article class="panel export-card"><div class="export-icon">▦</div><h3>Project Calendar</h3><p>Export project targets and action deadlines to your calendar app.</p><button class="primary-button" id="nova-export-calendar">Download Calendar (.ics)</button></article><article class="panel export-card"><div class="export-icon">▣</div><h3>Dashboard Snapshot</h3><p>Print the dashboard or save a PDF using your browser.</p><button class="primary-button" id="nova-export-pdf">Print / Save PDF</button></article></div><div class="panel export-note"><strong>Backup reminder</strong><p>For a complete data backup, use Settings → Export data backup. CSV exports are for analysis and do not include One Pager file attachments.</p><button class="secondary-button" id="nova-go-settings">Open Settings</button></div></section>');
 }
 const top=$n("page-title")?.closest(".topbar")?.querySelector(".top-actions");
 if(top&&!$n("nova-global-search")){
  const wrap=document.createElement("div");wrap.className="nova-search-wrap";wrap.innerHTML='<span>⌕</span><input id="nova-global-search" type="search" placeholder="Search NOVA…" autocomplete="off"><div id="nova-search-results" class="nova-search-results hidden"></div>';top.insertBefore(wrap,top.firstChild);
 }
 if(top&&!$n("nova-theme-toggle")){
  const t=document.createElement("button");t.id="nova-theme-toggle";t.className="icon-button";t.type="button";t.title="Toggle light / dark theme";t.textContent="◐";top.insertBefore(t,$n("refresh-view"));
 }
 const toolbar=$n("project-search")?.closest(".table-tools");
 if(toolbar&&!$n("archive-filter"))toolbar.insertAdjacentHTML("beforeend",'<select id="archive-filter" aria-label="Project archive filter"><option value="active">Active projects</option><option value="archived">Archived projects</option><option value="all">All projects</option></select><button class="secondary-button" id="nova-compare" disabled>Compare selected (0)</button>');
 const analytics=document.querySelector("#analytics-page .analytics-grid");
 if(analytics&&!$n("nova-health-analytics"))analytics.insertAdjacentHTML("beforeend",'<article class="panel" id="nova-health-analytics"><h2>Project Health</h2><div id="nova-health-breakdown"></div></article><article class="panel" id="nova-category-analytics"><h2>Portfolio by Category</h2><div id="nova-category-breakdown"></div></article>');
 if($n("cal-prev")&&!$n("nova-calendar-export"))$n("cal-next").insertAdjacentHTML("afterend",'<button class="secondary-button" id="nova-calendar-export">Export .ics</button>');
 if($n("notify-list")&&!$n("nova-notification-note"))$n("notify-list").insertAdjacentHTML("beforebegin",'<div id="nova-notification-note" class="notification-note">Notifications include upcoming deadlines, overdue work, delayed projects, and recent activity.</div>');
}
function renderActivity(){
 const list=$n("activity-list");if(!list)return;
 const q=($n("activity-search")?.value||"").toLowerCase(),f=$n("activity-filter")?.value||"all";
 const rows=(state.activity||[]).filter(x=>(f==="all"||x.entityType===f)&&[x.action,x.summary,x.entityType].join(" ").toLowerCase().includes(q));
 list.innerHTML=rows.length?rows.slice(0,200).map(x=>'<article class="activity-row"><div class="activity-mark">'+(x.entityType==="project"?"▥":x.entityType==="report"?"▧":"◷")+'</div><div class="activity-main"><strong>'+escN(x.action)+'</strong><p>'+escN(x.summary)+'</p><small>'+new Date(x.createdAt).toLocaleString("en-GB")+' · '+escN(x.ownerId===novaUserId?"You":"Workspace member")+'</small></div><span class="activity-kind">'+escN(x.entityType)+'</span></article>').join(""):'<div class="empty-state"><strong>No activity yet</strong>Project and One Pager changes will appear here.</div>';
}
function notificationRows(){
 const rows=[],today=new Date();today.setHours(0,0,0,0);const soon=new Date(today);soon.setDate(soon.getDate()+7);
 state.projects.filter(p=>!p.archived&&p.status==="Delayed").forEach(p=>rows.push({id:"delay-"+p.id,title:"Delayed project",body:p.code+" · "+p.title,kind:"project",entityId:p.id,createdAt:p.updatedAt||p.createdAt||new Date().toISOString(),tone:"bad"}));
 state.projects.filter(p=>!p.archived&&p.endDate&&p.status!=="Completed").forEach(p=>{const d=new Date(p.endDate+"T00:00:00");if(d<today)rows.push({id:"project-late-"+p.id,title:"Project target overdue",body:p.title+" · target "+date(p.endDate),kind:"project",entityId:p.id,createdAt:p.updatedAt||p.createdAt||new Date().toISOString(),tone:"bad"});else if(d<=soon)rows.push({id:"project-due-"+p.id,title:"Project target due soon",body:p.title+" · target "+date(p.endDate),kind:"project",entityId:p.id,createdAt:p.updatedAt||p.createdAt||new Date().toISOString(),tone:"warn"});});
 state.entries.filter(e=>["lowlight","help"].includes(e.type)&&(e.status||"Open")!=="Closed").forEach(e=>{if(e.neededFrom){const d=new Date(e.neededFrom+"T00:00:00");if(d<today||d<=soon)rows.push({id:"action-"+e.id,title:d<today?"Action overdue":"Action due soon",body:e.summary+" · "+(e.assignee||"Unassigned")+" · "+date(e.neededFrom),kind:"report",entityId:reportKey(e),createdAt:e.createdAt||new Date().toISOString(),tone:d<today?"bad":"warn"});}});
 state.entries.filter(e=>["High","Critical"].includes(e.priority||"Medium")&&(e.status||"Open")!=="Closed").forEach(e=>{const p=state.projects.find(x=>x.id===e.projectId);rows.push({id:"priority-"+e.id,title:(e.priority||"High")+" priority action",body:(p?.code||"")+" · "+e.summary+" · "+(e.assignee||"Unassigned"),kind:"report",entityId:reportKey(e),createdAt:e.createdAt||new Date().toISOString(),tone:e.priority==="Critical"?"bad":"warn"});});
 (state.activity||[]).slice(0,25).forEach(x=>rows.push({id:"activity-"+x.id,title:x.action,body:x.summary,kind:"activity",entityId:x.id,createdAt:x.createdAt,tone:"normal"}));
 return rows.sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt))).slice(0,100);
}
function renderNotifications(){
 const box=$n("notify-list");if(!box)return;
 const rows=notificationRows(),unread=rows.filter(x=>!state.readNotifications.includes(x.id)).length;
 const button=$n("notify-read");if(button)button.textContent=unread?"Mark all read ("+unread+")":"All read";
 box.innerHTML=rows.length?rows.map(x=>'<article class="notification-card '+x.tone+(state.readNotifications.includes(x.id)?" is-read":"")+'"><div><b>'+escN(x.title)+'</b><span>'+escN(x.body)+'</span><small>'+new Date(x.createdAt).toLocaleString("en-GB")+'</small></div>'+(x.kind==="project"?'<button class="secondary-button" data-nova-open-project="'+escN(x.entityId)+'">Open</button>':x.kind==="report"?'<button class="secondary-button" data-nova-open-report="'+escN(x.entityId)+'">Open</button>':'')+'</article>').join(""):'<div class="empty-state">No notifications. All caught up.</div>';
}
function renderHealthAnalytics(){
 const box=$n("nova-health-breakdown"),cat=$n("nova-category-breakdown");if(!box||!cat)return;
 const active=state.projects.filter(p=>!p.archived),health=active.map(healthOf),groups=[["Healthy",health.filter(x=>x.label==="Healthy").length],["At risk / Due soon",health.filter(x=>["At risk","Due soon","Check start"].includes(x.label)).length],["Overdue",health.filter(x=>x.label==="Overdue").length]];
 box.innerHTML=groups.map(x=>'<div class="analytics-row"><span>'+x[0]+'</span><b>'+x[1]+'</b></div>').join("")||"No projects";
 const cats=[...new Set(active.map(p=>p.category||"Other"))];
 cat.innerHTML=cats.map(c=>'<div class="analytics-row"><span>'+escN(c)+'</span><b>'+active.filter(p=>(p.category||"Other")===c).length+' projects</b></div>').join("")||"No projects";
}
function renderActivityAndBadges(){
 const badge=$n("nav-notification-count");if(badge){const unread=notificationRows().filter(x=>!state.readNotifications.includes(x.id)).length;badge.textContent=unread;}
 renderActivity();renderNotifications();renderHealthAnalytics();
}
function renderEnhancementPages(){if(!$n("activity-page"))return;renderActivityAndBadges();if(page==="activity")renderActivity();}
function csvDownload(filename,headers,rows){
 const q=v=>'"'+String(v??"").replace(/"/g,'""')+'"';
 const body=[headers,...rows].map(r=>r.map(q).join(",")).join("\r\n");
 const blob=new Blob(["\uFEFF"+body],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function exportProjects(){csvDownload("nova-projects.csv",["Code","Project","Department","PIC","Category","Phase","Progress","Status","Health","Start","Target","Saving Actual","Saving Target","Archived"],state.projects.map(p=>[p.code,p.title,p.department,p.pic,p.category,p.phase,p.progress,p.status,healthOf(p).label,p.startDate,p.endDate,p.savingActual,p.savingTarget,!!p.archived]));}
function exportUpdates(){csvDownload("nova-one-pager-updates.csv",["Project Code","Project","Category","Update","Priority","Next Step","Owner","Needed By","Status","Report Date","Week"],state.entries.map(e=>{const p=state.projects.find(x=>x.id===e.projectId);return[p?.code,p?.title,e.type,e.summary,e.priority||"Medium",e.nextStep,e.assignee,e.neededFrom,e.status,e.reportDate,e.week];}));}
function exportReports(){csvDownload("nova-weekly-report-register.csv",["Report Date","Week","Project Code","Project","Highlights","Lowlights","Need Help","File Name"],getReportGroups().map(g=>[g.latest.reportDate,g.latest.week,g.project?.code,g.project?.title,g.counts.highlight,g.counts.lowlight,g.counts.help,g.latest.fileName]));}
function exportICS(){
 const events=[];
 state.projects.filter(p=>p.endDate&&!p.archived&&p.status!=="Completed").forEach(p=>events.push({uid:"project-"+p.id,title:"NOVA Project Target: "+p.title,date:p.endDate,desc:"Project "+p.code+" · PIC "+(p.pic||"Unassigned")}));
 state.entries.filter(e=>e.neededFrom&&(e.status||"Open")!=="Closed").forEach(e=>{const p=state.projects.find(x=>x.id===e.projectId);events.push({uid:"action-"+e.id,title:"NOVA Action Due: "+e.summary,date:e.neededFrom,desc:(p?.title||"Project")+" · "+(e.assignee||"Unassigned")+" · "+(e.nextStep||"")});});
 const fmt=d=>String(d||"").replaceAll("-","");
 const nextDay=d=>{const [y,m,day]=String(d).split("-").map(Number),n=new Date(Date.UTC(y,m-1,day+1));return n.toISOString().slice(0,10).replaceAll("-","");};
 const escICS=s=>String(s||"").replace(/\\/g,"\\\\").replace(/;/g,"\\;").replace(/,/g,"\\,").replace(/\n/g,"\\n");
 const lines=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//NOVA//Improvement Workspace//EN","CALSCALE:GREGORIAN"];
 events.forEach(e=>lines.push("BEGIN:VEVENT","UID:"+e.uid+"@nova-workspace","DTSTAMP:"+new Date().toISOString().replace(/[-:]/g,"").replace(/\.\d{3}/,""),"DTSTART;VALUE=DATE:"+fmt(e.date),"DTEND;VALUE=DATE:"+nextDay(e.date),"SUMMARY:"+escICS(e.title),"DESCRIPTION:"+escICS(e.desc),"END:VEVENT"));
 lines.push("END:VCALENDAR");
 const blob=new Blob([lines.join("\r\n")],{type:"text/calendar;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="nova-project-calendar.ics";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function compareSelected(){
 const items=state.projects.filter(p=>selectedProjects.has(p.id));
 if(items.length<2){toast("Select at least two projects to compare.");return;}
 if(items.length>4){toast("Compare up to four projects at a time.");return;}
 let dialog=$n("nova-compare-dialog");
 if(!dialog){document.body.insertAdjacentHTML("beforeend",'<dialog id="nova-compare-dialog" class="detail-dialog"><div class="dialog-form"><div class="dialog-head"><div><div class="eyebrow">PORTFOLIO REVIEW</div><h2>Project Comparison</h2></div><button type="button" class="close-button" data-close>×</button></div><div class="table-wrap"><table class="project-table" id="nova-compare-table"></table></div><div class="dialog-actions"><button type="button" class="secondary-button" data-close>Close</button></div></div></dialog>');dialog=$n("nova-compare-dialog");dialog.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>dialog.close());}
 const fields=[["Project","title"],["Department","department"],["PIC","pic"],["Category","category"],["DMAIC Phase","phase"],["Progress","progress"],["Status","status"],["Health",null],["Target Date","endDate"],["Saving Actual","savingActual"],["Saving Target","savingTarget"]];
 $n("nova-compare-table").innerHTML="<thead><tr><th>METRIC</th>"+items.map(p=>"<th>"+escN(p.code)+"<br>"+escN(p.title)+"</th>").join("")+"</tr></thead><tbody>"+fields.map(f=>"<tr><th>"+f[0]+"</th>"+items.map(p=>"<td>"+escN(f[1]?((f[1]==="progress"?Number(p.progress||0)+"%":f[1].includes("saving")?money(p[f[1]]):p[f[1]])||"—"):healthOf(p).label)+"</td>").join("")+"</tr>").join("")+"</tbody>";
 dialog.showModal();
}
function renderProjectEnhancements(){
 const body=$n("project-table-body"),filter=$n("archive-filter");if(!body||!filter)return;
 const mode=filter.value||"active";
 const head=body.closest("table")?.querySelector("thead tr");
 if(head&&!head.querySelector(".nova-select-head"))head.insertAdjacentHTML("afterbegin",'<th class="nova-select-head">COMPARE</th>');
 if(head&&!head.querySelector(".nova-health-head"))head.insertAdjacentHTML("beforeend",'<th class="nova-health-head">HEALTH</th>');
 [...body.querySelectorAll("tr")].forEach(tr=>{
  const code=tr.querySelector("td")?.textContent.trim(),p=state.projects.find(x=>x.code===code);
  if(!p)return;
  tr.dataset.projectId=p.id;
  tr.hidden=(mode==="active"&&!!p.archived)||(mode==="archived"&&!p.archived);
  if(!tr.querySelector(".nova-select-cell")){const td=document.createElement("td");td.className="nova-select-cell";td.innerHTML='<input type="checkbox" class="nova-compare-check" aria-label="Select project for comparison">';td.querySelector("input").checked=selectedProjects.has(p.id);td.querySelector("input").addEventListener("change",ev=>{if(ev.target.checked)selectedProjects.add(p.id);else selectedProjects.delete(p.id);updateCompareButton();});tr.insertBefore(td,tr.firstChild);}
  const health=healthOf(p);let h=tr.querySelector(".nova-health-cell");if(!h){h=document.createElement("td");h.className="nova-health-cell";tr.appendChild(h);}h.innerHTML='<span class="health-pill '+health.tone+'">'+escN(health.label)+'</span>';
  const actions=tr.querySelector(".row-actions");if(actions&&ownProject(p)){let b=actions.querySelector("[data-nova-archive]");if(!b){b=document.createElement("button");b.type="button";b.dataset.novaArchive=p.id;actions.appendChild(b);}b.textContent=p.archived?"Restore":"Archive";}
 });
 updateCompareButton();
}
function updateCompareButton(){const b=$n("nova-compare");if(b){b.disabled=selectedProjects.size<2;b.textContent="Compare selected ("+selectedProjects.size+")";}}
async function toggleArchive(id){
 const p=state.projects.find(x=>x.id===id);if(!p||!ownProject(p)){toast("Only the project owner can archive or restore this project.");return;}
 const next={...p,archived:!p.archived,updatedAt:new Date().toISOString()};
 if(novaCloudReady){try{await cloudSaveProject(next,false);}catch(err){toast("Archive update failed: "+err.message);return;}}
 state.projects=state.projects.map(x=>x.id===id?next:x);saveState();novaLogActivity(next.archived?"Archived project":"Restored project","project",id,next.code+" · "+next.title);renderAll();toast(next.archived?"Project archived":"Project restored");
}
function searchResults(q){
 const terms=q.toLowerCase().split(/\s+/).filter(Boolean);if(!terms.length)return [];
 const rows=[];
 state.projects.forEach(p=>{const hay=[p.code,p.title,p.department,p.pic,p.phase,p.status].join(" ").toLowerCase();if(terms.every(t=>hay.includes(t)))rows.push({kind:"Project",title:p.title,meta:p.code+" · "+p.department,id:p.id,action:"project"});});
 getReportGroups().forEach(g=>{const hay=[g.project?.code,g.project?.title,g.latest.week,g.latest.fileName,...g.items.map(e=>e.summary+" "+e.nextStep)].join(" ").toLowerCase();if(terms.every(t=>hay.includes(t)))rows.push({kind:"One Pager",title:g.project?.title||"Weekly report",meta:date(g.latest.reportDate)+" · "+g.items.length+" update item(s)",id:g.key,action:"report"});});
 return rows.slice(0,12);
}
function renderSearch(){
 const input=$n("nova-global-search"),box=$n("nova-search-results");if(!input||!box)return;
 const q=input.value.trim();if(!q){box.classList.add("hidden");box.innerHTML="";return;}
 const rows=searchResults(q);box.classList.remove("hidden");
 box.innerHTML='<div class="nova-search-results-head"><span>Search results</span><span>'+rows.length+' found</span></div>'+(rows.length?rows.map((r,i)=>'<button type="button" class="nova-search-result" data-search-action="'+r.action+'" data-search-id="'+escN(r.id)+'"><small>'+r.kind+'</small><strong>'+escN(r.title)+'</strong><span>'+escN(r.meta)+'</span></button>').join(""):'<div class="nova-search-empty"><strong>No matching results</strong><span>Try a project name, code, department, or One Pager update.</span></div>');
}
function exportCenterBindings(){
 const bind=(id,fn)=>{const el=$n(id);if(el&&!el.dataset.novaBound){el.dataset.novaBound="1";el.addEventListener("click",fn);}};
 bind("nova-export-projects",exportProjects);bind("nova-export-updates",exportUpdates);bind("nova-export-actions",exportActionCSV);bind("nova-export-reports",exportReports);bind("nova-export-calendar",exportICS);bind("nova-export-pdf",printDashboard);bind("nova-calendar-export",exportICS);bind("nova-go-settings",()=>go("settings"));bind("activity-refresh",async()=>{await loadCloudActivity();renderActivity();toast("Activity log refreshed");});
 bind("nova-compare",compareSelected);
}

function ensureInsightModal(){
 if($n("nova-insight-modal"))return;
 document.body.insertAdjacentHTML("beforeend",'<div class="nova-insight-backdrop hidden" id="nova-insight-modal" role="dialog" aria-modal="true" aria-labelledby="nova-insight-title"><section class="nova-insight-dialog"><header class="nova-insight-header"><div><div class="eyebrow">NOVA · PERFORMANCE INTELLIGENCE</div><h2 id="nova-insight-title">Performance details</h2><p id="nova-insight-subtitle">Explore the latest workspace statistics.</p></div><button type="button" class="nova-insight-close" id="nova-insight-close" aria-label="Close details">×</button></header><div class="nova-insight-body" id="nova-insight-body"></div><footer class="nova-insight-footer"><span>Based on the currently selected dashboard filters.</span><button type="button" class="secondary-button" id="nova-insight-done">Close</button></footer></section></div>');
}
function insightProjects(){return typeof dashboardProjects==="function"?dashboardProjects():state.projects.filter(p=>!p.archived)}
function insightBarRows(title,rows,formatter){
 const max=Math.max(1,...rows.map(x=>Number(x.value)||0));
 return '<section class="nova-insight-section"><div class="nova-insight-section-title"><h3>'+title+'</h3><span>'+rows.length+' categories</span></div><div class="nova-insight-bars">'+(rows.length?rows.map(x=>'<div class="nova-insight-bar-row"><div class="nova-insight-bar-label"><span>'+escN(x.label)+'</span><strong>'+escN(formatter?formatter(x.value):String(x.value))+'</strong></div><div class="nova-insight-track"><i style="width:'+Math.max(x.value>0?2:0,Number(x.value)/max*100)+'%"></i></div></div>').join(""):'<div class="nova-insight-empty">No data available yet.</div>')+'</div></section>';
}
function insightProjectRows(projects){
 return '<section class="nova-insight-section"><div class="nova-insight-section-title"><h3>Project breakdown</h3><span>'+projects.length+' projects</span></div>'+(projects.length?'<div class="nova-insight-table-wrap"><table class="nova-insight-table"><thead><tr><th>Project</th><th>Department</th><th>Progress</th><th>Status</th></tr></thead><tbody>'+projects.slice().sort((a,b)=>Number(b.progress||0)-Number(a.progress||0)).slice(0,12).map(p=>'<tr><td><button type="button" class="nova-insight-project-link" data-nova-insight-project="'+escN(p.id)+'">'+escN(p.title||p.code)+'</button><small>'+escN(p.code||"")+'</small></td><td>'+escN(p.department||"—")+'</td><td><strong>'+Math.round(Number(p.progress)||0)+'%</strong></td><td><span class="nova-insight-status">'+escN(p.status||"—")+'</span></td></tr>').join("")+'</tbody></table></div>':'<div class="nova-insight-empty">Add a project to start building your portfolio analytics.</div>')+'</section>';
}
function openInsight(key){
 const ps=insightProjects(),total=ps.length,avg=total?Math.round(ps.reduce((a,p)=>a+Number(p.progress||0),0)/total):0;
 const count=(fn)=>ps.filter(fn).length;
 const track=count(p=>["On Track","Completed"].includes(p.status));
 const delayed=count(p=>p.status==="Delayed");
 const newp=count(p=>p.status==="Not Started");
 const actual=ps.reduce((a,p)=>a+Number(p.savingActual||0),0);
 const target=ps.reduce((a,p)=>a+Number(p.savingTarget||0),0);
 const fmt=v=>"$"+Number(v||0).toLocaleString("en-US",{maximumFractionDigits:0});
 const statuses=["Not Started","In Progress","On Track","Delayed","Completed"].map(label=>({label,value:count(p=>p.status===label)})).filter(x=>x.value);
 const phases=["Define","Measure","Analyze","Improve","Control","Completed"].map(label=>({label,value:count(p=>p.phase===label)}));
 const depts=[...new Set(ps.map(p=>p.department||"Other"))].map(label=>({label,value:count(p=>(p.department||"Other")===label)})).sort((a,b)=>b.value-a.value);
 const progress=[{label:"0–24%",value:count(p=>Number(p.progress||0)<25)},{label:"25–49%",value:count(p=>Number(p.progress||0)>=25&&Number(p.progress||0)<50)},{label:"50–74%",value:count(p=>Number(p.progress||0)>=50&&Number(p.progress||0)<75)},{label:"75–99%",value:count(p=>Number(p.progress||0)>=75&&Number(p.progress||0)<100)},{label:"100%",value:count(p=>Number(p.progress||0)>=100)}];
 const savings=ps.filter(p=>Number(p.savingActual||0)>0||Number(p.savingTarget||0)>0).slice().sort((a,b)=>Number(b.savingActual||0)-Number(a.savingActual||0)).slice(0,8).map(p=>({label:p.title||p.code,value:Number(p.savingActual||0)}));
 let title="Portfolio overview",subtitle="A detailed view of project health and performance.",kpis=[["Total projects",total],["Average progress",avg+"%"],["On track",track],["Delayed",delayed]];
 let charts=insightBarRows("Project status",statuses)+insightBarRows("Projects by DMAIC phase",phases)+insightBarRows("Projects by department",depts);
 if(key==="track"){title="On-track projects";subtitle="Projects currently marked On Track or Completed.";kpis=[["On track / completed",track],["Share of portfolio",total?Math.round(track/total*100)+"%":"0%"],["Average progress",avg+"%"],["Total projects",total]];charts=insightBarRows("Status distribution",statuses)+insightBarRows("Department distribution",depts);}
 if(key==="delayed"){title="Delayed projects";subtitle="Projects requiring schedule attention.";kpis=[["Delayed projects",delayed],["Share of portfolio",total?Math.round(delayed/total*100)+"%":"0%"],["Not started",newp],["Total projects",total]];charts=insightBarRows("Project status",statuses)+insightBarRows("Delayed by department",depts.map(d=>({label:d.label,value:count(p=>p.status==="Delayed"&&(p.department||"Other")===d.label)})).filter(x=>x.value));}
 if(key==="saving"){title="Cost-saving performance";subtitle="Actual savings compared with the registered targets.";kpis=[["Actual savings",fmt(actual)],["Saving target",fmt(target)],["Achievement",target?Math.round(actual/target*100)+"%":"0%"],["Remaining",fmt(Math.max(0,target-actual))]];charts=insightBarRows("Actual savings by project",savings,fmt);}
 if(key==="progress"||key==="trend"){title="Progress analytics";subtitle="Portfolio progress distribution and performance against the 80% target.";kpis=[["Average progress",avg+"%"],["Target", "80%"],["On track / completed",track],["Delayed",delayed]];charts=insightBarRows("Progress distribution",progress)+insightBarRows("Project status",statuses)+insightBarRows("Progress by DMAIC phase",phases);}
 if(key==="phases"){title="DMAIC phase analytics";subtitle="How projects are distributed across improvement phases.";kpis=[["Projects",total],["Phases in use",phases.filter(x=>x.value>0).length+"/6"],["Leading phase",phases.slice().sort((a,b)=>b.value-a.value)[0]?.label||"—"],["Average progress",avg+"%"]];charts=insightBarRows("Projects by DMAIC phase",phases);}
 if(key==="timeline"){title="Project timeline overview";subtitle="Schedule coverage and project status across the portfolio.";const dated=count(p=>p.startDate&&p.endDate);kpis=[["Projects",total],["With schedule dates",dated],["Missing dates",total-dated],["Delayed",delayed]];charts=insightBarRows("Project status",statuses)+insightBarRows("Projects by department",depts);}
 const modal=$n("nova-insight-modal");if(!modal)return;
 $n("nova-insight-title").textContent=title;$n("nova-insight-subtitle").textContent=subtitle;
 $n("nova-insight-body").innerHTML='<div class="nova-insight-kpis">'+kpis.map(x=>'<article><small>'+escN(x[0])+'</small><strong>'+escN(x[1])+'</strong></article>').join("")+'</div>'+charts+insightProjectRows(ps);
 modal.classList.remove("hidden");document.body.classList.add("nova-insight-open");$n("nova-insight-close").focus();
}
function closeInsight(){const modal=$n("nova-insight-modal");if(modal)modal.classList.add("hidden");document.body.classList.remove("nova-insight-open")}
function bindInsightClicks(){
 document.querySelectorAll(".metric").forEach((el,i)=>{const keys=["projects","track","delayed","saving"];el.dataset.novaInsight=keys[i]||"projects";el.classList.add("nova-clickable");el.setAttribute("role","button");el.setAttribute("tabindex","0");el.setAttribute("aria-label","Open "+(el.querySelector(".metric-copy>span")?.textContent||"")+" details");});
 [[".progress-panel","progress"],[".trend-panel","trend"],[".saving-panel","saving"],[".timeline-panel","timeline"],[".phase-panel","phases"]].forEach(([selector,key])=>{const el=document.querySelector(selector);if(el){el.dataset.novaInsight=key;el.classList.add("nova-clickable-panel");}});
}

function setup(){
 ensurePages();
 ensureInsightModal();
 bindInsightClicks();
 const theme=localStorage.getItem("nova-theme")||"dark";document.body.classList.toggle("nova-light",theme==="light");
 $n("nova-theme-toggle")?.addEventListener("click",()=>{const light=!document.body.classList.contains("nova-light");document.body.classList.toggle("nova-light",light);localStorage.setItem("nova-theme",light?"light":"dark");});
 $n("nova-global-search")?.addEventListener("input",renderSearch);
 $n("nova-global-search")?.addEventListener("focus",renderSearch);
 $n("nova-global-search")?.addEventListener("keydown",ev=>{if(ev.key==="Escape"){$n("nova-search-results").classList.add("hidden");ev.target.blur();}if(ev.key==="Enter"){const first=$n("nova-search-results")?.querySelector("button");if(first)first.click();}});
 document.addEventListener("click",ev=>{
  const insight=ev.target.closest("[data-nova-insight]");if(insight){if(ev.target.closest("button,a,input,select"))return;openInsight(insight.dataset.novaInsight);return;}
  if(ev.target.closest("#nova-insight-close,#nova-insight-done")){closeInsight();return;}
  if(ev.target.id==="nova-insight-modal"){closeInsight();return;}
  const insightProject=ev.target.closest("[data-nova-insight-project]");if(insightProject){const p=state.projects.find(x=>x.id===insightProject.dataset.novaInsightProject);if(p){closeInsight();openProjectDetails(p);}return;}
  const nav=ev.target.closest('.nav-item[data-page="activity"], .nav-item[data-page="exports"]');if(nav){ev.preventDefault();go(nav.dataset.page);return;}
  if(!ev.target.closest(".nova-search-wrap"))$n("nova-search-results")?.classList.add("hidden");
  const archive=ev.target.closest("[data-nova-archive]");if(archive){ev.preventDefault();ev.stopPropagation();toggleArchive(archive.dataset.novaArchive);}
  const search=ev.target.closest("[data-search-action]");if(search){const kind=search.dataset.searchAction,id=search.dataset.searchId;$n("nova-search-results")?.classList.add("hidden");$n("nova-global-search").value="";if(kind==="project"){const p=state.projects.find(x=>x.id===id);if(p)openProjectDetails(p);}else openReportDetails(id);}
  const np=ev.target.closest("[data-nova-open-project]");if(np){const p=state.projects.find(x=>x.id===np.dataset.novaOpenProject);if(p)openProjectDetails(p);}
  const nr=ev.target.closest("[data-nova-open-report]");if(nr)openReportDetails(nr.dataset.novaOpenReport);
 });
 document.addEventListener("keydown",ev=>{if(ev.key==="Escape")closeInsight();if((ev.key==="Enter"||ev.key===" ")&&ev.target.matches("[data-nova-insight]")){ev.preventDefault();openInsight(ev.target.dataset.novaInsight);}});
 $n("activity-search")?.addEventListener("input",renderActivity);$n("activity-filter")?.addEventListener("change",renderActivity);
 if($n("notify-read"))$n("notify-read").onclick=null;
 $n("notify-read")?.addEventListener("click",()=>{state.readNotifications=notificationRows().map(x=>x.id);saveState();renderActivityAndBadges();toast("Notifications marked as read");});
 $n("archive-filter")?.addEventListener("change",()=>renderProjectTable());
 $n("project-search")?.addEventListener("input",()=>{selectedProjects.clear();});
 $n("cal-next")?.addEventListener("click",()=>{}); // Existing calendar navigation remains in the main app.
 exportCenterBindings();
 const originalTable=renderProjectTable;
 window.renderProjectTable=function(){originalTable();renderProjectEnhancements();};
 const originalNewPages=renderNewPages;
 window.renderNewPages=function(){originalNewPages();renderActivityAndBadges();};
 const originalActionTracker=renderActionTracker;
 window.renderActionTracker=function(){originalActionTracker();};
 if(novaCloudReady)loadCloudActivity();
 renderAll();
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",setup,{once:true});else setup();
})();
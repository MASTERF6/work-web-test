const KEY="nova-improvement-preview-v1";
const phases=["Define","Measure","Analyze","Improve","Control","Completed"];
const phasePct={Define:10,Measure:25,Analyze:45,Improve:65,Control:85,Completed:100};
const kinds={highlight:{label:"Highlight",icon:"★",desc:"Wins, progress, and improvements worth sharing."},lowlight:{label:"Lowlight",icon:"⌁",desc:"Issues, delays, and improvement opportunities that need attention."},help:{label:"Need Help",icon:"ⓘ",desc:"Escalate blockers and request support from the right people."}};
let state=loadState(),page="overview",timelineMode="timeline",selectedPhase="Define";
const $=id=>document.getElementById(id);
function loadState(){try{return JSON.parse(localStorage.getItem(KEY))||{projects:[],entries:[]}}catch{return{projects:[],entries:[]}}}
function saveState(){localStorage.setItem(KEY,JSON.stringify(state));$("last-update").textContent=new Date().toLocaleString("en-GB",{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"});}
function esc(v=""){return String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function money(v){return "$"+Number(v||0).toLocaleString("en-US",{maximumFractionDigits:0})}
function date(v){return v?new Date(v+"T00:00:00").toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric"}):"—"}
function toast(s){const t=$("toast");t.textContent=s;t.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.classList.remove("show"),2600)}
function statusClass(s){return String(s||"").toLowerCase().replaceAll(" ","-")}
function dashboardProjects(){const dept=$("department-filter")?.value||"all",period=$("period-filter")?.value||"all";return state.projects.filter(p=>(dept==="all"||p.department===dept)&&(period==="all"||!p.startDate||p.startDate.slice(0,4)===period))}
function average(){const list=dashboardProjects();return list.length?Math.round(list.reduce((a,p)=>a+Number(p.progress||0),0)/list.length):0}
function stats(){const p=dashboardProjects(),total=p.length,track=p.filter(x=>["On Track","Completed"].includes(x.status)).length,delayed=p.filter(x=>x.status==="Delayed").length,newp=p.filter(x=>x.status==="Not Started").length,target=p.reduce((a,x)=>a+Number(x.savingTarget||0),0),actual=p.reduce((a,x)=>a+Number(x.savingActual||0),0),pct=target?Math.min(100,Math.round(actual/target*100)):0;return{total,track,delayed,newp,target,actual,pct}}
function go(next){page=next;document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.page===next));["overview-page","projects-page","entries-page","settings-page"].forEach(id=>$(id).classList.add("hidden"));if(next==="overview")$("overview-page").classList.remove("hidden");else if(next==="projects")$("projects-page").classList.remove("hidden");else if(next==="settings")$("settings-page").classList.remove("hidden");else{$("entries-page").classList.remove("hidden");$("entry-page-title").textContent=({highlight:"Highlights",lowlight:"Lowlights",help:"Need Help"})[next];$("entry-page-desc").textContent=kinds[next].desc;renderEntries()}$("page-title").textContent=({overview:"Dashboard Overview",projects:"Project Improvement",highlight:"Highlights",lowlight:"Lowlights",help:"Need Help",settings:"Settings"})[next];renderAll()}
function renderAll(){renderMetrics();renderTrend();renderSavings();renderTimeline();renderPhases();renderRecent();renderProjectTable();renderEntries();$("nav-highlight").textContent=state.entries.filter(e=>e.type==="highlight").length;$("nav-lowlight").textContent=state.entries.filter(e=>e.type==="lowlight").length;$("nav-help").textContent=state.entries.filter(e=>e.type==="help").length}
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
$("project-table-body").innerHTML=rows.length?rows.map(p=>'<tr><td><strong>'+esc(p.code)+'</strong></td><td><strong>'+esc(p.title)+'</strong><br><span class="project-category">'+esc(p.category)+'</span></td><td>'+esc(p.department)+'</td><td>'+esc(p.pic||"—")+'</td><td><span class="phase-pill">'+esc(p.phase)+'</span></td><td class="progress-cell"><strong>'+Number(p.progress||0)+'%</strong><div class="table-progress"><i style="width:'+Math.max(0,Math.min(100,Number(p.progress)||0))+'%"></i></div></td><td><span class="status-pill '+statusClass(p.status)+'">'+esc(p.status)+'</span></td><td>'+date(p.endDate)+'</td><td><div class="row-actions"><button data-view="'+p.id+'">View</button><button data-edit="'+p.id+'">Edit</button><button class="delete" data-delete="'+p.id+'">Delete</button></div></td></tr>').join(""):'<tr><td colspan="9"><div class="empty-state"><strong>No projects found</strong>Change the filters or add a new project.</div></td></tr>';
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
$("detail-edit").dataset.edit=p.id;
$("project-detail-dialog").showModal();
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
$("report-detail-file").innerHTML='<strong>Attached file</strong><span>'+esc(e.fileName||"No filename")+' · '+(e.fileSize?((e.fileSize/1024/1024).toFixed(2)+" MB"):"Size unavailable")+'</span><small>Preview mode stores file details only; the actual file is not uploaded to cloud storage yet.</small>';
const labels={highlight:"Highlight",lowlight:"Lowlight","help":"Need Help"},icons={highlight:"★",lowlight:"⌁",help:"ⓘ"};
$("report-detail-items").innerHTML=g.items.map(item=>'<article class="report-detail-item '+item.type+'"><div class="report-item-heading"><span>'+icons[item.type]+' '+labels[item.type]+'</span><span class="report-item-status">'+esc(item.status||"Open")+'</span></div><p>'+esc(item.summary)+'</p>'+(item.nextStep?'<div><small>Next step</small><strong>'+esc(item.nextStep)+'</strong></div>':"")+(item.neededFrom?'<div><small>Needed by</small><strong>'+date(item.neededFrom)+'</strong></div>':"")+(item.assignee?'<div><small>Owner / PIC</small><strong>'+esc(item.assignee)+'</strong></div>':"")+(item.resolutionNote?'<div><small>Resolution / closure note</small><strong>'+esc(item.resolutionNote)+'</strong></div>':"")+'</article>').join("");
$("report-detail-dialog").dataset.reportKey=key;
$("report-detail-dialog").showModal();
}
function openReportEditor(key){
const g=getReportGroups().find(x=>x.key===key);if(!g)return;
const first=g.latest,p=g.project;if(!p){toast("Project for this report could not be found.");return}
$("entry-form").reset();$("entry-form").dataset.editReportKey=key;$("entry-dialog-title").textContent="Edit Weekly One Pager";
$("entry-project").innerHTML=state.projects.map(x=>'<option value="'+x.id+'">'+esc(x.title)+'</option>').join("");
$("entry-project").value=p.id;$("entry-title").value=p.title;$("entry-date").value=first.reportDate||"";$("entry-week").value=first.week||"";
$("entry-file").required=false;$("entry-file").value="";$("upload-preview").innerHTML='▧ <span>Current file: '+esc(first.fileName||"No filename")+' (replacement unavailable in preview mode)</span>';
$("update-items").innerHTML="";g.items.forEach(item=>{addUpdateItem();const row=$("update-items").lastElementChild;row.querySelector(".update-kind").value=item.type;row.querySelector(".update-summary").value=item.summary||"";row.querySelector(".update-next-step").value=item.nextStep||"";row.querySelector(".update-needed").value=item.neededFrom||"";row.querySelector(".update-status").value=item.status||"Open";row.querySelector(".update-assignee").value=item.assignee||"";row.querySelector(".update-resolution").value=item.resolutionNote||"";row.dataset.itemId=item.id});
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
table.querySelector("thead tr").innerHTML="<th>PROJECT</th><th>"+kinds[page].label.toUpperCase()+" / UPDATE</th><th>NEXT STEP</th><th>STATUS</th><th>REPORT DATE</th><th>WEEK</th>";
$("entries-table-body").innerHTML=visible.length?visible.map(e=>{
const p=state.projects.find(x=>x.id===e.projectId);
return '<tr><td><strong>'+esc(p?.code||"—")+'</strong><br>'+esc(p?.title||e.projectTitle||"Project unavailable")+'</td><td>'+esc(e.summary||"—")+'</td><td>'+esc(e.nextStep||"—")+'</td><td><span class="status-pill '+statusClass(e.status||"Open")+'">'+esc(e.status||"Open")+'</span></td><td>'+date(e.reportDate||"")+'</td><td>'+esc(e.week||"—")+'</td></tr>';
}).join(""):'<tr><td colspan="6"><div class="empty-state"><strong>No '+esc(kinds[page].label)+' updates found</strong>Try another project or search term, or upload a new One Pager.</div></td></tr>';
const reports=getReportGroups().filter(g=>(selected==="all"||g.latest.projectId===selected)&&g.items.some(e=>e.type===page)&&(!q||[g.project?.title,g.project?.code,g.latest.week,g.latest.fileName,...g.items.filter(e=>e.type===page).map(e=>e.summary+" "+(e.nextStep||""))].join(" ").toLowerCase().includes(q)));
$("report-result-count").textContent=reports.length+" weekly reports";
$("report-history-body").innerHTML=reports.length?reports.map(g=>{const e=g.latest;return '<tr><td><strong>'+date(e.reportDate)+'</strong><br><small>'+esc(e.week||"Week not specified")+'</small></td><td><strong>'+esc(g.project?.code||"—")+'</strong><br>'+esc(g.project?.title||e.projectTitle||"Project unavailable")+'</td><td><span class="report-count highlight-count">★ '+g.counts.highlight+'</span><span class="report-count lowlight-count">⌁ '+g.counts.lowlight+'</span><span class="report-count help-count">ⓘ '+g.counts.help+'</span></td><td>'+esc(e.fileName||"—")+'</td><td><div class="row-actions"><button data-report-view="'+esc(g.key)+'">View</button><button data-report-edit="'+esc(g.key)+'">Edit</button><button class="delete" data-report-delete="'+esc(g.key)+'">Delete</button></div></td></tr>'}).join(""):'<tr><td colspan="5"><div class="empty-state"><strong>No weekly reports found</strong>No report contains this category for the selected filters.</div></td></tr>';
}
function selectPhase(p){selectedPhase=p;document.querySelectorAll("[data-phase]").forEach(b=>b.classList.toggle("chosen",b.dataset.phase===p));$("project-progress").value=phasePct[p]}
function openProject(p){$("project-form").reset();$("project-form").dataset.id=p?.id||"";$("project-dialog-title").textContent=p?"Edit Project":"Add New Project";$("project-code").value=p?.code||"";$("project-title").value=p?.title||"";$("project-description").value=p?.description||"";$("project-department").value=p?.department||"Operations";$("project-category").value=p?.category||"Cost Saving";$("project-owner").value=p?.pic||"";$("project-priority").value=p?.priority||"Medium";$("project-start").value=p?.startDate||"";$("project-end").value=p?.endDate||"";$("project-progress").value=p?.progress??10;$("project-status").value=p?.status||"Not Started";$("project-saving-target").value=p?.savingTarget||0;$("project-saving-actual").value=p?.savingActual||0;selectPhase(p?.phase||"Define");$("project-dialog").showModal()}
function addUpdateItem(){const row=document.createElement("div");row.className="update-item";row.innerHTML='<div class="update-item-top"><select class="update-kind"><option value="highlight">Highlight</option><option value="lowlight">Lowlight</option><option value="help">Need Help</option></select><button type="button" class="remove-update" title="Remove item">×</button></div><label>Update / finding<textarea class="update-summary" rows="2" placeholder="Describe the update from the One Pager…" required></textarea></label><label>Next step<input class="update-next-step" placeholder="Optional next action"></label><div class="update-item-bottom"><label>Needed by<input type="date" class="update-needed"></label><label>Status<select class="update-status"><option>Open</option><option>Closed</option></select></label></div><label>Owner / PIC<input class="update-assignee" placeholder="Person responsible"></label><label>Resolution / closure note<textarea class="update-resolution" rows="2" placeholder="Describe how this item was resolved or closed"></textarea></label>';row.querySelector(".remove-update").onclick=()=>row.remove();$("update-items").appendChild(row)}
function openEntry(){if(!state.projects.length){toast("Register a project first.");go("projects");return}$("entry-form").reset();delete $("entry-form").dataset.editReportKey;$("entry-file").required=true;$("entry-dialog-title").textContent="Upload One Pager";$("entry-project").innerHTML=state.projects.map(p=>'<option value="'+p.id+'">'+esc(p.title)+'</option>').join("");$("entry-date").value=new Date().toISOString().slice(0,10);$("entry-title").value=state.projects[0].title;$("update-items").innerHTML="";addUpdateItem();$("upload-preview").innerHTML='▧ <span>No file selected</span>';$("entry-dialog").showModal()}
function updateEntryMatch(){const p=state.projects.find(x=>x.id===$("entry-project").value);$("entry-title").value=p?.title||""}
function newId(){return crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random().toString(16).slice(2)}
function bind(){document.querySelectorAll(".nav-item").forEach(b=>b.onclick=()=>go(b.dataset.page));document.querySelectorAll("[data-goto]").forEach(b=>b.onclick=()=>go(b.dataset.goto));document.querySelectorAll("[data-phase-jump]").forEach(b=>b.onclick=()=>{go("projects");$("phase-filter").value=b.dataset.phaseJump;renderProjectTable()});$("overview-add").onclick=$("add-project").onclick=()=>openProject();$("add-entry").onclick=openEntry;document.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>b.closest("dialog").close());document.querySelectorAll("[data-phase]").forEach(b=>b.onclick=()=>selectPhase(b.dataset.phase));$("entry-project").onchange=updateEntryMatch;$("add-update-item").onclick=addUpdateItem;$("entry-project-filter").onchange=renderEntries;$("entry-file").onchange=()=>{$("upload-preview").innerHTML="▧ <span>"+esc($("entry-file").files[0]?.name||"No file selected")+"</span>"};$("project-search").oninput=renderProjectTable;$("phase-filter").onchange=renderProjectTable;$("status-filter").onchange=renderProjectTable;$("entry-search").oninput=renderEntries;$("refresh-view").onclick=()=>{renderAll();toast("Dashboard refreshed")};$("department-filter").onchange=renderAll;$("period-filter").onchange=renderAll;document.querySelectorAll("[data-timeline]").forEach(b=>b.onclick=()=>{timelineMode=b.dataset.timeline;document.querySelectorAll("[data-timeline]").forEach(x=>x.classList.toggle("selected",x===b));renderTimeline()});$("project-form").onsubmit=ev=>{ev.preventDefault();const id=ev.currentTarget.dataset.id,old=state.projects.find(p=>p.id===id),row={id:id||newId(),code:$("project-code").value.trim(),title:$("project-title").value.trim(),description:$("project-description").value.trim(),phase:selectedPhase,department:$("project-department").value,category:$("project-category").value,pic:$("project-owner").value.trim(),priority:$("project-priority").value,startDate:$("project-start").value,endDate:$("project-end").value,progress:Number($("project-progress").value),status:$("project-status").value,savingTarget:Number($("project-saving-target").value||0),savingActual:Number($("project-saving-actual").value||0),createdAt:old?.createdAt||new Date().toISOString()};if(!row.code||!row.title){toast("Project code and name are required.");return}if(row.code.length>40||row.title.length>120){toast("Project code max 40 characters and title max 120 characters.");return}if(!Number.isInteger(row.progress)||row.progress<0||row.progress>100){toast("Progress must be a whole number from 0 to 100.");return}if(!Number.isFinite(row.savingTarget)||!Number.isFinite(row.savingActual)||row.savingTarget<0||row.savingActual<0){toast("Cost saving values must be valid non-negative numbers.");return}if(row.startDate&&row.endDate&&row.endDate<row.startDate){toast("Target completion cannot be earlier than the start date.");return}if(state.projects.some(x=>x.code.toLowerCase()===row.code.toLowerCase()&&x.id!==row.id)){toast("Project code already exists. Use a unique code.");return}if(old)state.projects=state.projects.map(x=>x.id===id?row:x);else state.projects.unshift(row);saveState();$("project-dialog").close();renderAll();toast(old?"Project updated":"Project registered successfully")};$("entry-form").onsubmit=ev=>{
ev.preventDefault();const form=ev.currentTarget,editKey=form.dataset.editReportKey,p=state.projects.find(x=>x.id===$("entry-project").value),file=$("entry-file").files[0];
if(!p)return;if(!editKey&&!file){toast("Choose a One Pager file.");return}
if(file&&file.size>15*1024*1024){toast("File size must not exceed 15 MB.");return}
if(file&&!/\.(pdf|ppt|pptx|doc|docx|png|jpe?g)$/i.test(file.name)){toast("Unsupported One Pager file type.");return}
const rows=[...$("update-items").querySelectorAll(".update-item")];if(!rows.length){toast("Add at least one One Pager update item.");return}
const reportDate=$("entry-date").value,week=$("entry-week").value.trim();if(!reportDate){toast("Report date is required.");return}
const previous=editKey?getReportGroups().find(g=>g.key===editKey):null;if(editKey&&!previous){toast("This report could not be found. Refresh and try again.");return}
const fileName=file?.name||previous?.latest.fileName||"",fileSize=file?.size??previous?.latest.fileSize??0,reportId=editKey?(previous.latest.reportId||newId()):newId(),createdAt=new Date().toISOString();
const records=rows.map(row=>({id:newId(),reportId,projectId:p.id,projectTitle:p.title,title:p.title,type:row.querySelector(".update-kind").value,summary:row.querySelector(".update-summary").value.trim(),nextStep:row.querySelector(".update-next-step").value.trim(),neededFrom:row.querySelector(".update-needed").value,status:row.querySelector(".update-status").value,assignee:row.querySelector(".update-assignee").value.trim(),resolutionNote:row.querySelector(".update-resolution").value.trim(),resolvedAt:row.querySelector(".update-status").value==="Closed"?(previous?.items.find(x=>x.id===row.dataset.itemId)?.resolvedAt||createdAt):"",fileName,fileSize,reportDate,week,createdAt}));
if(records.some(e=>!e.summary)){toast("Complete the description for every update item.");return}
if(editKey)state.entries=state.entries.filter(e=>reportKey(e)!==editKey);
state.entries.unshift(...records);saveState();delete form.dataset.editReportKey;$("entry-file").required=true;$("entry-dialog").close();renderAll();toast(editKey?"Weekly report updated":"One Pager updates added to preview");
};document.addEventListener("click",ev=>{const view=ev.target.closest("[data-view]");if(view){const p=state.projects.find(x=>x.id===view.dataset.view);if(p)openProjectDetails(p)}const edit=ev.target.closest("[data-edit]");if(edit){const p=state.projects.find(x=>x.id===edit.dataset.edit);if(p){$("project-detail-dialog")?.close();openProject(p)}}const del=ev.target.closest("[data-delete]");if(del&&confirm("Delete this project and its One Pager records?")){const id=del.dataset.delete;state.projects=state.projects.filter(p=>p.id!==id);state.entries=state.entries.filter(e=>e.projectId!==id);saveState();renderAll();toast("Project deleted")}const reportEdit=ev.target.closest("[data-report-edit]");if(reportEdit)openReportEditor(reportEdit.dataset.reportEdit);const reportView=ev.target.closest("[data-report-view]");if(reportView)openReportDetails(reportView.dataset.reportView);const reportDel=ev.target.closest("[data-report-delete]");if(reportDel&&confirm("Delete this weekly report and all of its update items?")){const key=reportDel.dataset.reportDelete;state.entries=state.entries.filter(e=>reportKey(e)!==key);saveState();renderAll();toast("Weekly report deleted");}const entryDel=ev.target.closest("[data-entry-delete]");if(entryDel&&confirm("Delete this One Pager record?")){state.entries=state.entries.filter(e=>e.id!==entryDel.dataset.entryDelete);saveState();renderAll();toast("One Pager record deleted")}});$("reset-demo").onclick=()=>{if(confirm("Clear all preview projects and One Pager records from this browser?")){state={projects:[],entries:[]};saveState();renderAll();toast("Preview data cleared")}}}
$("last-update").textContent=new Date().toLocaleString("en-GB",{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"});bind();go("overview");
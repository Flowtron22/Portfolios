// Planning references the same append-only task IDs as Daily Scrum and the studio.
let scrumView='Daily Scrum',board=false
function scrumTabs(){
 return `<div class="switcher">${['Daily Scrum','Sprints','Retrospectives'].map(v=>`<button aria-pressed="${scrumView===v}" onclick="scrumView='${v}';render()">${v}</button>`).join('')}</div>`
}
function sprintAt(p,d){
 return p.sprints?.find(s=>s.start<=d&&d<=s.end&&(!s.closed||d<studioDay(s.closed)))
}
function sprintStats(p,s){
 const tasks=s.ids.map(i=>p.tasks[i])
 return {percent:completion(tasks),done:tasks.filter(t=>t.value===100).length,blocked:tasks.filter(t=>isBlocked(p,t)).length,
  hours:weighted(tasks)?tasks.reduce((n,t)=>n+t.hours,0):null,
  tasks:tasks.map(t=>({name:t.name,value:t.value,owner:people[t.owner][0],due:dueOf(p,t)}))}
}
const reservedUntil=s=>s.closed?[studioDay(s.closed),s.end].sort()[0]:s.end
function sprintIssue(p,next,index){
 if(next.start>next.end||(p.start&&next.start<p.start)||next.end>p.due)return 'Keep the sprint within the project dates, with start on or before end.'
 if(daysBetween(next.start,next.end)>=28)return 'Plan up to four weeks per sprint.'
 if(!next.ids.length)return 'Select at least one task.'
 for(const [i,s] of (p.sprints||[]).entries()){
  if(i===index)continue
  const last=reservedUntil(s)
  if(next.start<=last&&next.end>=s.start)return 'Dates overlap '+s.name+'. Choose separate days.'
  if(!s.closed&&next.ids.some(id=>s.ids.includes(id)))return 'A selected task is already in '+s.name+'.'
 }
}
function planning(p){
 const list=p.sprints||[],retro=scrumView==='Retrospectives'
 const entries=list.map((s,i)=>({s,i})).filter(({s})=>!retro||s.closed)
 entries.sort((a,b)=>Number(!!a.s.closed)-Number(!!b.s.closed)||(a.s.closed?b.s.closed.localeCompare(a.s.closed):a.s.start.localeCompare(b.s.start)))
 $('main').innerHTML=`<div class="row title"><h1>Scrum Master</h1>${projectSelect(p.id).replace('<select','<select onchange="scrumId=+this.value;render()"')}</div>
 ${scrumTabs()}
 <div class="row title"><h2>${esc(p.name)}</h2>${retro?'':`<button class="primary" onclick="planSprint()">+ Plan sprint</button>`}</div>
 <div class="cycles">${entries.map(({s,i})=>retro?retroCard(p,s,i):sprintCard(p,s,i)).join('')||`<article class="cycle blank"><small>${retro?'RETROSPECTIVE LOG':'SPRINT PLANNING'}</small>
 <h2>${retro?'What should change next time?':'Choose a goal and a set of tasks'}</h2>
 <p>${retro?'Close a sprint to capture its results, then record lessons and assign a follow-up.':'Plan up to four weeks. The goal appears in Daily Scrum on the start date.'}</p>
 <button class="link" onclick="continueSprint()">${retro?'View sprints':'Plan first sprint'} →</button></article>`}</div>
 ${retro?'':backlog(p)}`
}
function continueSprint(){
 if(scrumView==='Retrospectives'){scrumView='Sprints';render()}
 else planSprint()
}
function backlog(p){
 const ids=p.tasks.map((_,i)=>i).filter(i=>p.tasks[i].value<100&&!p.sprints?.some(s=>!s.closed&&s.ids.includes(i)))
 return `<div class="row title"><h2>Backlog · ${ids.length}</h2><button class="link" onclick="task(${p.id})">+ New task</button></div>
 <div class="grid">${ids.map(i=>{
  const t=p.tasks[i]
  return `<article class="panel body"><div class="row"><button onclick="task(${p.id},${i})"><strong>${esc(t.name)}</strong></button>${t.value}%</div>${bar(t.value)}${taskMeta(p,t)}${member(t.owner)}</article>`
 }).join('')||'<small>No unplanned work.</small>'}</div>`
}
function sprintCard(p,s,i){
 const stats=s.results||sprintStats(p,s),future=s.start>today()
 const label=s.closed?'Closed':future?'Planned':today()>s.end?'Awaiting close':'Active'
 return `<article class="cycle"><div class="row"><div><small>${label} · ${s.closed?'Planned ':''}${formatDate(s.start)} – ${formatDate(s.end)}</small>
 <h2>${esc(s.name)}</h2></div><span class="dial" style="--progress:${stats.percent}%"><strong>${stats.percent}%</strong></span></div>
 <p>${esc(s.goal)}</p>
 <div class="pulse"><span>${stats.done} of ${s.ids.length} done</span><span>${stats.blocked} blocked</span><span>${stats.hours?stats.hours+' h':'Equal weights'}</span></div>
 ${stats.tasks.map((t,j)=>`<button class="scope" ${s.closed?'disabled':`onclick="task(${p.id},${s.ids[j]})"`}><span>${esc(t.name)}<small>${esc(t.owner)} · Due ${formatDate(t.due)}${t.due>s.end&&t.value<100?' · After sprint':''}</small></span>${t.value}%</button>`).join('')}
 <div class="row">${s.closed?`<small>Closed ${stamp(s.closed)}</small><button class="link" onclick="scrumView='Retrospectives';render()">Retrospectives →</button>`:
 `<button class="link" onclick="openBoard(${p.id},${i})">Kanban →</button><button class="link" onclick="planSprint(${i})">Edit sprint</button>${future?`<button class="mode" onclick="cancelPlan(${i})">Cancel plan</button>`:`<button class="mode" onclick="closeSprint(${i})">Close sprint</button>`}`}</div></article>`
}
function planSprint(index){
 const p=projects[scrumId],list=p.sprints||[],old=list[index]
 if(p.state===4)return alert('Reopen the project before planning a sprint.')
 const last=list.reduce((d,s)=>[d,shiftDate(reservedUntil(s),1)].sort().pop(),today())
 const start=old?.start||[last,p.start||''].sort().pop()
 const end=old?.end||[shiftDate(start,13),p.due].sort()[0]
 const options=p.tasks.map((t,i)=>{
  const selected=old?.ids.includes(i)
  if(!selected&&(t.value===100||list.some(s=>!s.closed&&s.ids.includes(i))))return ''
  return `<label><input type="checkbox" name="item${i}" ${selected?'checked':''}><span>${esc(t.name)}<small>${esc(people[t.owner][0])} · ${t.value}% · Due ${formatDate(dueOf(p,t))}</small></span></label>`
 }).join('')
 popup(old?'Edit sprint':'Plan sprint',field('Sprint name','name',old?.name||'Sprint '+(list.length+1))+note('Sprint goal','goal',old?.goal,true)+
 `<div class="pairs dates">${field('Start','start',start,'date',old&&start<=today()?'readonly':'')}${field('End','end',end,'date')}</div>
 <small>Up to 28 days · Project due ${date(p)}. Task deadlines stay unchanged.</small>
 <div class="depList">${options||'No available work. Add a backlog task first.'}</div>`,f=>{
  if(!f.goal.trim())return alert('Enter a sprint goal.')
  if((!old||old.start>today())&&f.start<today())return alert('Choose today or a later start.')
  if(f.end<today()&&f.end!==old?.end)return alert('Choose today or a later end.')
  const next={name:f.name,start:f.start,end:f.end,goal:f.goal.trim(),ids:p.tasks.flatMap((_,i)=>f['item'+i]?[i]:[])}
  const error=sprintIssue(p,next,index)
  if(error)return alert(error)
  p.sprints=list
  list[index??list.length]=next
  record(p,old?'Sprint revised':'Sprint planned',null,[next.name,next.goal,formatDate(next.start),formatDate(next.end),...next.ids.map(i=>p.tasks[i].name)].join(' · '))
  done()
 },'Save sprint')
}
function cancelPlan(i){
 const p=projects[scrumId],s=p.sprints[i]
 if(s.start>today()&&confirm('Cancel '+s.name+' and return its tasks to the backlog?')){
  p.sprints.splice(i,1);record(p,'Sprint cancelled',null,s.name);render()
 }
}
function closeSprint(i){
 const p=projects[scrumId],s=p.sprints[i],stats=sprintStats(p,s)
 popup('Close '+s.name,`<div class="scheduleBox"><strong>${stats.done} of ${s.ids.length} complete · ${stats.percent}%</strong>${bar(stats.percent)}
 <small>Results will be frozen. Unfinished tasks return to the backlog with their current progress. This cannot be undone.</small></div>`+note('Sprint review · What was delivered?','review','',true),f=>{
  if(!f.review.trim())return alert('Summarize what was delivered.')
  s.closed=nowISO();s.results=sprintStats(p,s);s.review=f.review
  record(p,'Sprint closed',null,s.name+' · '+s.results.percent+'% · '+s.review)
  scrumView='Retrospectives';done()
 },'Confirm close')
}
function retroCard(p,s,i){
 const r=s.retro,t=p.tasks[r?.task]
 return `<article class="cycle"><small>Closed ${stamp(s.closed)} · ${s.results.percent}% at close</small><h2>${esc(s.name)}</h2>
 <small>Goal · ${esc(s.goal)}</small><p>${esc(s.review)}</p>${r?`<div class="lesson"><strong>Keep doing</strong><p>${esc(r.keep)}</p></div>
 <div class="lesson change"><strong>Change next time</strong><p>${esc(r.change)}</p></div><small>Recorded ${stamp(r.at)}</small>
 ${t?`<button class="scope" onclick="task(${p.id},${r.task})"><span>Follow-up · ${esc(t.name)}<small>${esc(people[t.owner][0])} · ${status(p,t)} · Due ${formatDate(dueOf(p,t))}</small></span>${t.value}%</button>${bar(t.value)}`:''}`:
 `<button class="primary" onclick="logRetro(${i})">Log retrospective</button>`}</article>`
}
function logRetro(i){
 const p=projects[scrumId],s=p.sprints[i]
 popup('Retrospective · '+s.name,note('What worked well?','keep','',true)+note('What should change?','change','',true)+
 `<div class="scheduleBox"><small>Optional follow-up creates a real project task and affects project progress. Leave blank for notes only.</small>
 ${field('Follow-up task','action').replace('required','').replace('pattern=".*\\S.*"','')}
 ${select('Owner','owner',p.team.map(j=>[j,people[j][0]]),p.team[0])}
 ${field('Due','due',p.due,'date').replace('required','')}
 ${field('Estimated hours','hours','','number','step="0.25"').replace('required','').replace('min="0"','min="0.25"')}</div>`,f=>{
  if(!f.keep.trim()||!f.change.trim())return alert('Complete both reflections.')
  const retro={at:nowISO(),keep:f.keep,change:f.change}
  if(f.action.trim()){
   if(!p.team.length)return alert('Assign a team member first.')
   if(!f.hours)return alert('Estimate the follow-up task in hours.')
   retro.task=p.tasks.length
   if(!commitTask(p,null,{name:f.action.trim(),owner:+f.owner,kind:'Task',value:0,due:f.due,hours:+f.hours},'Retrospective action',s.name))return
  }
  s.retro=retro
  record(p,'Retrospective logged',null,s.name+' · '+f.change)
  done()
 },'Save retrospective')
}

const columns=['To do','In progress','Blocked','Done']
function kanban(matches){
 $('#tasks').innerHTML=columns.map((name,j)=>{
  const items=matches.filter(({p,t})=>status(p,t)===name)
  return `<section class="lane" style="--accent:${['#91bfff','#bd9dff','#ff966d','#65dcb5'][j]}" ondragover="event.preventDefault()" ondrop="dropTask(event,${j})">
  <h3>${name} <small>${items.length}</small></h3>
  ${items.map(({p,t,i})=>{
   const sprint=p.sprints?.find(s=>!s.closed&&s.ids.includes(i))
   return `<article draggable="true" ondragstart="event.dataTransfer.setData('application/x-orbit','${p.id},${i}')">
   <small>${esc(p.name)}${sprint?' · '+esc(sprint.name):''}</small>
   <button class="cardName" onclick="task(${p.id},${i})">${esc(t.name)}</button>
   ${isBlocked(p,t)?`<p class="reason">${esc(reasons(p,t))}</p>`:''}
   <div class="row">${member(t.owner)}<strong>${t.value}%</strong></div>${bar(t.value)}
   <small>${jobLabel(t)}</small><div class="row"><small class="${late(p,t)?'red':''}">Due ${formatDate(dueOf(p,t))}</small>
   <button class="link" onclick="moveTask(${p.id},${i})">Move →</button></div></article>`
  }).join('')||'<small>Drop a task here</small>'}</section>`
 }).join('')
}
function dropTask(event,j){
 event.preventDefault()
 const data=event.dataTransfer.getData('application/x-orbit')
 if(!/^\d+,\d+$/.test(data))return
 const [id,i]=data.split(',').map(Number)
 if(projects[id]?.tasks[i]&&status(projects[id],projects[id].tasks[i])!==columns[j])moveTask(id,i,j)
}
function moveTask(id,i,j){
 const p=projects[id],t=p.tasks[i]
 popup(t.name,select('Move to','lane',columns.map((c,k)=>[k,c]),j??columns.indexOf(status(p,t))).replace('<select','<select onchange="moveFields('+id+','+i+',+this.value)"')+'<div id="moveFields"></div>',f=>{
  const lane=+f.lane
  const value=lane===0?0:lane===3?100:+f.value
  const blocker=lane===2?f.blocker.trim():''
  if(lane===2&&!blocker&&!waiting(p,t).length)return alert('Describe the blocker.')
  const changes={value,blocker}
  if(status(p,{...t,...changes},i)!==columns[lane])return alert('Finish the prerequisites before moving out of Blocked.')
  if(commitTask(p,i,changes,'Kanban · '+columns[lane]))done()
 },'Save move')
 moveFields(id,i,+dialog.querySelector('[name=lane]').value)
}
function moveFields(id,i,j){
 const t=projects[id].tasks[i]
 $('#moveFields').innerHTML=j===2?progressInput(t.value===100?'':t.value).replace('max="100"','max="99"')+note('Blocker','blocker',t.blocker):
 j===1?progressInput(t.value>0&&t.value<100?t.value:'').replace('min="0"','min="1"').replace('max="100"','max="99"')+'<small>Enter progress from 1 to 99%. Clears any manual blocker.</small>':
 `<p>Set progress to ${j===3?100:0}% and clear any manual blocker.</p>`
}

let scopeFilter='all'
function openBoard(id,index){
 projectFilter=id;scopeFilter=String(index);taskFilter='All';board=true
 go('Task List')
}
function scopeControls(){
 const p=projects[projectFilter]
 if(!p)return ''
 const scopes=[['all','All work'],['backlog','Backlog']]
 p.sprints?.forEach((s,i)=>{if(!s.closed)scopes.push([i,s.name])})
 if(!scopes.some(([id])=>String(id)===scopeFilter))scopeFilter='all'
 const active=p.tasks.filter(t=>status(p,t)==='In progress').length
 return `<div class="row scopeTools">
 ${select('Scope','scope',scopes,scopeFilter).replace('<select','<select onchange="scopeFilter=this.value;taskCards()"')}
 ${board?`<button class="mode ${active>p.limit?'red':''}" onclick="editLimit(${p.id})">${active} in progress · ${p.limit?(active>p.limit?'Over limit of ':'Limit ')+p.limit:'Set limit'}</button>`:''}
 </div>`
}
function inScope(p,i){
 if(projectFilter<0||scopeFilter==='all')return true
 if(scopeFilter==='backlog')return p.tasks[i].value<100&&!p.sprints?.some(s=>!s.closed&&s.ids.includes(i))
 return p.sprints?.[+scopeFilter]?.ids.includes(i)
}
function editLimit(id){
 const p=projects[id]
 popup('Work in progress',`<p>${esc(p.name)} · Counts the entire In progress column for this project, even when filtered. Exceeding the limit shows a warning. Leave blank to remove it.</p>`+field('Task limit','limit',p.limit||'','number').replace('required','').replace('min="0"','min="1"'),f=>{
  p.limit=+f.limit||undefined
  record(p,'Kanban limit changed',null,p.limit?p.limit+' tasks':'Limit removed')
  done()
 })
}

function projectSprints(p){
 const s=sprintAt(p,today())
 return `<div class="row"><small>${s?esc(s.name)+' · '+sprintStats(p,s).percent+'% · Ends '+formatDate(s.end):'Sprint planning and reviews'}</small>
 <button class="link" onclick="dialog.close();scrumId=${p.id};day=today();scrumView='Sprints';go('Scrum Master')">Sprints →</button></div>`
}

// Calendar dates belong to the studio. Actual events are ISO instants.
const zone='Asia/Kuala_Lumpur'
const calendar=new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'})
const studioDay=instant=>calendar.format(new Date(instant))
const today=()=>studioDay(Date.now())
const nowISO=()=>new Date().toISOString()
const shiftDate=(ymd,n)=>new Date(Date.parse(ymd)+n*86400000).toISOString().slice(0,10)
const daysBetween=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/86400000)
const formatDate=d=>d?new Date(d+'T12:00:00Z').toLocaleDateString('en-GB',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'}):'No date'
const stamp=d=>d?formatDate(studioDay(d))+' · '+new Date(d).toLocaleTimeString('en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit'})+' MYT':'Time unavailable'
const dueOf=(p,t)=>t.due||p.due
const weighted=tasks=>tasks.length>0&&tasks.every(t=>t.hours>0)
function completion(tasks){
 if(!tasks.length)return 0
 if(tasks.every(t=>t.value===100))return 100
 const byHours=weighted(tasks)
 let total=0,finished=0
 for(const t of tasks){
  const weight=byHours?t.hours:1
  total+=weight;finished+=t.value*weight
 }
 return Math.min(99,Math.round(finished/total))
}
const pct=p=>completion(p.tasks)
function timing(due,done,asOf=today()){
 const n=daysBetween(asOf,due)
 if(done)return {timing:'Done',color:'#58e4af'}
 return {timing:!Number.isFinite(n)?'No date':n<0?-n+'d late':n===0?'Due today':n+'d left',color:n<0?'#ff818d':n<=7?'#ffca59':'#b59aff'}
}
function employeeProgress(p,person,asOf=today()){
 const own=p.tasks.filter(t=>t.owner===person),team=!own.length
 const tasks=team?p.tasks:own,percent=completion(tasks)
 const earliest=tasks.filter(t=>t.value<100).map(t=>dueOf(p,t)).sort()[0]
 const due=earliest||tasks.map(t=>dueOf(p,t)).sort().pop()||p.due
 const summary=tasks.length?(team?'Team':'Assigned tasks')+' · '+percent+'%':'No tasks'
 return {percent,team,summary,hasTasks:!!tasks.length,due:(earliest?'Next due ':'Due ')+formatDate(due)+(earliest&&earliest>asOf?' · '+workdays(due,team?undefined:person,asOf)+' workdays left':''),...timing(due,percent===100,asOf)}
}
const waiting=(p,t,i=p.tasks.indexOf(t))=>prerequisiteIds(p,i,t).map(i=>p.tasks[i]).filter(dep=>dep&&dep.value<100)
const isBlocked=(p,t,i)=>t.value<100&&(!!t.blocker?.trim()||waiting(p,t,i).length>0)
const late=(p,t)=>t.value<100&&dueOf(p,t)<today()
const risk=p=>[1,2].includes(p.state)||p.spent>p.budget||model?.summary.get(p)?.slips||p.tasks.some(t=>model?.jobs.get(t)?.reason==='No capacity')||p.tasks.some(t=>isBlocked(p,t)||late(p,t))||(p.state!==4&&p.due<today())
const reasons=(p,t)=>[t.blocker,...waiting(p,t).map(dep=>'Waiting for '+dep.name)].filter(Boolean).join(' · ')
function validateTask(p,index,t){
 const due=dueOf(p,t)
 if(t.start&&t.start>due)return 'The task start must be on or before its deadline.'
 if(due>p.due||p.start&&(t.start||due)<p.start)return 'Keep the task within the project dates, or change the project schedule first.'
 const seen=new Set()
 function loops(id){
  if(id===index)return true
  if(seen.has(id))return false
  seen.add(id)
  return prerequisiteIds(p,id).some(loops)
 }
 if(prerequisiteIds(p,index,t).some(loops))return 'This dependency would create a cycle.'
 const old=p.tasks[index]
 if(waiting(p,t,index).length&&(t.value===100||t.value>(old?.value||0)))return 'Finish the prerequisite tasks before advancing this task.'
 if(old?.value===100&&t.value<100&&p.tasks.some((other,j)=>other.value===100&&prerequisiteIds(p,j).includes(index)))return 'Reopen the completed dependent task first.'
 if(p.state===4&&t.value<100)return 'Reopen the project before adding unfinished work.'
}
function validateProject(p){
 const issue=gateIssue(p)
 if(issue)return issue
 if(p.start&&p.start>p.due)return 'Project start must be on or before its deadline.'
 for(const s of p.sprints||[]){
  if(!s.closed&&(p.start&&p.start>s.start||p.due<s.end||p.state===4))return 'Close or adjust '+s.name+' before changing the project window or signing off.'
 }
 if(p.state===4&&pct(p)!==100)return 'Finish all tasks before marking the project complete.'
 for(const t of p.tasks){
  if(t.start&&t.start>dueOf(p,t)||dueOf(p,t)>p.due||p.start&&(t.start||dueOf(p,t))<p.start)return 'Adjust the dates for '+t.name+' before changing the project window.'
 }
}
// Task indices are stable because the task list is append-only.
function commitTask(p,i,fields,source,reason='',round=false){
 const index=i??p.tasks.length,old=p.tasks[index],t={...old,...fields}
 const error=validateTask(p,index,t)
 if(error){alert(error);return false}
 if(t.value===100)t.blocker=''
 const at=nowISO()
 if(!old)t.createdAt=at
 if(t.value>0&&!old?.value&&!t.actualStart)t.actualStart=at
 if(t.value<100)t.completedAt=null
 else if(old?.value!==100)t.completedAt=at
 if(t.value>0&&!p.actualStart&&!p.tasks.some(item=>item.value>0))p.actualStart=at
 t.updatedAt=at
 const before=pct(p)
 const evidence=trackTask(p,old,t,at,round)
 p.tasks[index]=t
 record(p,source,index,reason,before,evidence)
 return true
}
function record(p,source,task=null,reason='',before,evidence={}){
 const t=p.tasks[task],at=nowISO()
 p.updatedAt=at
 db.activity.push({...evidence,at,day:studioDay(at),project:p.id,source,task,reason,before,percent:pct(p),projectName:p.name,
  due:t?dueOf(p,t):p.due,start:(t||p).start,actualStart:(t||p).actualStart,completedAt:(t||p).completedAt,
  ...(t?{name:t.name,value:t.value,owner:people[t.owner][0],hours:t.hours,kind:t.kind,issue:t.issue,blocker:t.blocker,action:t.action,
    waits:(t.deps||[]).map(j=>p.tasks[j].name)}:{state:states[p.state],budget:p.budget,spent:p.spent,note:p.note,team:p.team.map(i=>people[i][0])})})
}
function projectSnapshot(p){
 return {name:p.name,start:p.start,due:p.due,state:states[p.state],budget:p.budget,spent:p.spent,percent:pct(p),team:p.team.map(id=>({id,name:people[id][0]})),
  tasks:p.tasks.map(t=>({name:t.name,owner:people[t.owner][0],value:t.value,due:dueOf(p,t),blocked:reasons(p,t),hours:t.hours,kind:t.kind,issue:t.issue,action:t.action,start:t.start}))}
}
function startHistory(){
 if(db.activity)return
 db.activity=[]
 for(const p of projects){
  if(p.state===4&&pct(p)!==100){p.previousState=p.state;p.state=1}
  db.activity.push({at:nowISO(),day:today(),project:p.id,source:'Initial snapshot',snapshot:projectSnapshot(p)})
 }
}
const taskLog=(p,i)=>db.activity.filter(e=>e.project===p.id&&e.task===i)
function eventCard(e){
 const task=e.task!=null
 const summary=task?[e.owner,e.value+'%',e.hours?e.hours+' h':'Unestimated',e.kind]:[e.state,e.percent+'%',e.budget!=null?money(e.budget)+' budget':'',e.spent!=null?money(e.spent)+' spent':'']
 return `<article class="moment"><small>${stamp(e.at)}</small><strong>${esc(e.source)} · ${esc(e.name||e.projectName)}</strong>
 <div>${esc(summary.filter(Boolean).join(' · '))}</div><small>${e.start?formatDate(e.start)+' → ': 'Due '}${formatDate(e.due)}</small>
 ${actualDates(e)}${e.revision?'<small>Revision round</small>':''}${e.extension?`<small>Extended from ${formatDate(e.previousDue)}</small>`:''}${[e.reason,e.issue?'Issue · '+e.issue:'',e.blocker?'Blocker · '+e.blocker:'',e.action?'PM action · '+e.action:'',e.note,e.waits?.length?'Requires '+e.waits.join(', '):'',e.team?.join(', ')].filter(Boolean).map(v=>`<p>${esc(v)}</p>`).join('')}
 ${task?`<small>Project progress ${e.before} → ${e.percent}%</small>`:''}</article>`
}
function snapshotCard(s){
 return `<div class="moment"><strong>${esc(s.name)} · ${s.percent}%</strong><small>Due ${formatDate(s.due)} · ${s.team.length} assigned${s.state?' · '+esc(s.state)+' · '+money(s.spent)+' of '+money(s.budget):''}</small>
 ${s.tasks.map(t=>`<p>${esc(t.name)} · ${esc(t.owner)} · ${t.value}% · ${formatDate(t.due)} ${esc([t.hours?t.hours+' h':'',t.kind,t.issue,t.blocked,t.action].filter(Boolean).join(' · '))}</p>`).join('')}</div>`
}
function historyPanel(p,i){
 const events=db.activity.filter(e=>e.project===p.id&&(i==null||e.task===i)).reverse()
 const initial=db.activity.find(e=>e.project===p.id&&e.snapshot)?.snapshot.tasks[i]
 return `<details class="fold"><summary>${i==null?'Production history':'Revision history'} · ${events.length}</summary><div class="timeline">
 ${events.map(e=>e.snapshot?snapshotCard(e.snapshot):eventCard(e)).join('')}
 ${initial?`<p>Initial record · ${esc(initial.name)} · ${initial.value}% · ${esc(initial.owner)} · ${formatDate(initial.due)} · ${esc([initial.hours?initial.hours+' h':'Unestimated',initial.kind,initial.issue,initial.blocked,initial.action].filter(Boolean).join(' · '))}</p>`:''}</div></details>`
}

function scheduleFields(p){
 return `<div class="pairs dates">${field('Planned start','start',p.start||'','date').replace('required','')}${field('Project deadline','due',p.due,'date')}</div>`
}
function projectPulse(p){
 const overdue=p.tasks.filter(t=>late(p,t)).length
 const {timing:when,color}=timing(p.due,p.state===4)
 const waitingCount=p.tasks.filter(t=>isBlocked(p,t)).length
 return `<div class="pulse"><span style="color:${color}">${when}</span>${overdue?`<span class="red">${overdue} overdue</span>`:''}${waitingCount?`<span class="amber">${waitingCount} blocked</span>`:''}</div>`
}
function projectSchedule(p){
 const hours=p.tasks.reduce((n,t)=>n+(t.hours||0),0)
 const missing=p.tasks.filter(t=>!t.hours).length
 return `<div class="scheduleBox">${projectPulse(p)}
 <strong>${p.start?formatDate(p.start)+' → ': 'Due '}${date(p)}</strong>${p.state!==4&&p.due>today()?`<small>${workdays(p.due)} studio workdays left</small>`:''}
 <small>${hours} h estimated · ${missing?missing+' unestimated · equal task weights':hours?'Weighted by hours':'No tasks'}</small>
 ${actualDates(p)}${p.previousState!=null?'<small>Previously marked complete with unfinished work. Review the status.</small>':''}</div>`
}
function actualDates(item){
 return [item.actualStart?'Started '+stamp(item.actualStart):'',item.completedAt?'Completed '+stamp(item.completedAt):''].filter(Boolean).map(s=>'<small>'+s+'</small>').join('')
}
function taskMeta(p,t){
 const due=dueOf(p,t),info=timing(due,t.value===100)
 return `<div class="pulse"><span style="color:${info.color}">${info.timing}</span>
 <span>${t.start?formatDate(t.start)+' → ':'Due '}${formatDate(due)}</span>
 ${t.value<100&&due>today()?`<span>${workdays(due,t.owner)} workdays left</span>`:''}
 <span>${t.hours?t.hours+' h':'Unestimated'}</span>${t.value<100?`<span>${jobLabel(t)}</span>`:''}${milestoneOf(p,p.tasks.indexOf(t))?`<span>◆ ${esc(milestoneOf(p,p.tasks.indexOf(t)).name)}</span>`:''}</div>`
}
function dependencies(p,i){
 const deps=p.tasks[i]?.deps||[]
 const options=p.tasks.map((dep,j)=>j===i?'':`<label><input name="dep${j}" type="checkbox" ${deps.includes(j)?'checked':''}><span>${esc(dep.name)}<small>${dep.value}% · ${formatDate(dueOf(p,dep))}</small></span></label>`).join('')
 return `<small>Project deadline · ${date(p)}. Leave the task deadline blank to follow it.</small><details class="fold" ${deps.length?'open':''}><summary>Prerequisites · ${deps.length}</summary><div class="depList">${options||'No other tasks yet.'}</div></details>`
}
function taskSchedule(p,t,i){
 return `<div class="scheduleBox"><div class="pairs dates">
 ${field('Planned start','start',t.start||'','date').replace('required','')}
 ${field('Task deadline','due',t.due||'','date').replace('required','')}</div>
 ${field('Estimated hours','hours',t.hours??'','number','step="0.25"').replace('required','').replace('min="0"','min="0.25"')}
 <div id="deps">${dependencies(p,i)}</div>${actualDates(t)}</div>${i!=null?note('Revision note (optional)','revision')+historyPanel(p,i):''}`
}
function daySelect(d){
 day=d&&(d<=today()||db.updates.some(u=>u.date===d))?d:today()
 render()
}
let currentDay=today()
function studioClock(){
 let el=$('#studioDate')
 if(!el){el=document.createElement('div');el.id='studioDate';el.className='wrap';$('main').before(el)}
 el.innerHTML=`<button class="link" onclick="calendarEditor()">${icon('date')} Studio calendar</button> Kuala Lumpur · ${formatDate(today())}`
}
function rollover(){
 const next=today()
 if(currentDay===next)return
 if(dialog.open){
  studioClock()
  if(!$('#dayNotice'))dialog.querySelector('form').insertAdjacentHTML('afterbegin','<small id="dayNotice">Studio day changed. Close this window to refresh dates.</small>')
  return
 }
 if(day===currentDay)day=next
 currentDay=next
 if(space&&tab==='Projects'){refreshForecast();studioClock();document.dispatchEvent(new Event('studio-day'))}
 else render()
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)rollover()})
document.querySelector('dialog').addEventListener('close',rollover)
setInterval(rollover,15000)

function taskHistory(id,i){
 const p=projects[id]
 popup(p.tasks[i].name,taskMeta(p,p.tasks[i])+actualDates(p.tasks[i])+historyPanel(p,i).replace('<details','<details open'))
}
function datePicker(){
 return `<input type="date" aria-label="Daily Scrum date" max="${today()}" value="${day}" onchange="daySelect(this.value)">
 <button class="mode" onclick="daySelect(today())">Today</button>`
}
function dayStrip(p){
 const counts=new Map()
 for(const u of db.updates)if(u.project===p.id)counts.set(u.date,(counts.get(u.date)||0)+1)
 const dates=[...new Set([today(),day,...db.activity.filter(e=>e.project===p.id&&!e.snapshot).map(e=>e.day),...counts.keys()])].sort().reverse()
 return `<div class="dayStrip" aria-label="Daily history">${dates.map(d=>{
  const count=counts.get(d)||0
  return `<button aria-pressed="${day===d}" onclick="daySelect('${d}')"><strong>${formatDate(d)}</strong><small>${d===today()?'Today · ':d>today()?'Legacy · ':''}${count} update${count===1?'':'s'}</small></button>`
 }).join('')}</div>`
}
function reportText(u){
 return `<small>${stamp(u.savedAt)}</small><p>${esc(u.progress)}</p><p><small>Next day</small>${esc(u.plan)}</p>
 ${u.task>=0?`<p>${esc(u.taskName||'Linked task')} · ${u.value}% reported ${u.deadline?'· Due '+formatDate(u.deadline):''}</p>`:''}
 ${u.blocker?`<p class="reason">Blocker · ${esc(u.blocker)}</p>`:''}
 ${u.action?`<p>PM action · ${esc(u.action)}</p>`:''}`
}
function updateVersions(u){
 return u.versions?.length?`<details class="fold"><summary>Earlier versions · ${u.versions.length}</summary>${u.versions.slice().reverse().map(v=>'<div class="moment">'+reportText(v)+'</div>').join('')}</details>`:''
}
function dailyArchive(p,updates){
 const snapshot=db.days?.[goalKey()]
 const events=db.activity.filter(e=>e.project===p.id&&e.day===day&&!e.snapshot)
 $('main').innerHTML=`<div class="row title"><h1>Daily history</h1><div class="row">
 ${projectSelect(scrumId).replace('<select','<select onchange="scrumId=+this.value;render()"')}${datePicker()}</div></div>
 ${scrumTabs()}${dayStrip(p)}
 <section class="panel body goal"><small>Read only · ${formatDate(day)} · MYT</small>
 <h2>${esc(snapshot?.name||p.name)}</h2>
 ${snapshot?`<p>At last check-in · ${stamp(snapshot.at)} · ${snapshot.percent}% complete</p>
 ${bar(snapshot.percent)}${snapshot.sprint?`<small>${esc(snapshot.sprint)}</small>`:''}<strong>${esc(snapshot.goal||'No goal recorded')}</strong>
 <details class="fold"><summary>${snapshot.team.length} assigned · ${snapshot.tasks.length} tasks</summary>
 <p>${esc(snapshot.team.map(m=>m.name).join(', '))}</p>${snapshotCard(snapshot)}</details>`:`<p>${esc(sprintGoal()||'No goal recorded')}</p><p>No team snapshot was captured on this date. Older entries may lack names or times.</p>`}</section>
 <h2 class="history">Daily updates · ${updates.length}</h2><div class="grid">
 ${updates.map(u=>`<article class="panel body ticket"><h3>${esc(u.personName||'Employee #'+(u.person+1))}</h3>${reportText(u)}${updateVersions(u)}</article>`).join('')||'<p>No updates recorded.</p>'}</div>
 ${events.length?`<details class="fold history"><summary>All changes that day · ${events.length}</summary>${events.map(eventCard).join('')}</details>`:''}`
}

// Count weekdays after today through the deadline, subtracting overlapping closures only once.
function weekdays(start,end){
 const n=daysBetween(start,end)+1
 if(n<=0)return 0
 let count=Math.floor(n/7)*5
 const first=new Date(start).getUTCDay()
 for(let i=0;i<n%7;i++)if((first+i)%7!==0&&(first+i)%7!==6)count++
 return count
}
function workdays(due,owner,asOf=today()){
 if(!due||due<=asOf)return 0
 let cursor=shiftDate(asOf,1),count=0
 for(const e of db.exceptions||[]){
  if(e.owner!==-1&&e.owner!==owner||e.end<cursor)continue
  if(e.start>due)break
  if(e.start>cursor)count+=weekdays(cursor,shiftDate(e.start,-1))
  if(e.end>=due)return count
  cursor=shiftDate(e.end,1)
 }
 return count+weekdays(cursor,due)
}
function calendarEditor(){
 const dates=db.exceptions||[]
 popup('Studio calendar',`<div class="scheduleBox"><strong>Kuala Lumpur · ${formatDate(today())}</strong>
 <small>Countdowns use calendar days. Workdays count Monday to Friday after today through the deadline. Add holidays and leave here. Leave only affects individual workdays.</small></div>
 ${dates.map((e,i)=>`<div class="moment"><div class="row"><strong>${esc(e.owner===-1?'Studio closed':people[e.owner][0]+' · '+attendanceNames[e.type||'Leave'])}</strong><button class="link" onclick="removeException(${i})">Remove</button></div><small>${formatDate(e.start)}${e.end===e.start?'':' → '+formatDate(e.end)}</small></div>`).join('')}
 ${select('Add time off','owner',[[-1,'Studio holiday or closure'],...people.map(([name],i)=>[i,name])],-1).replace('<select','<select onchange="this.form.querySelector(\'.leaveType\').hidden=this.value==-1"')}
 <div class="leaveType" hidden>${select('Leave type','leaveType',[['AL','Annual leave'],['MC','Medical leave']],'AL')}</div>
 <div class="pairs dates">${field('From','start',today(),'date')}${field('Through','end',today(),'date')}</div>`,f=>{
  if(f.start>f.end)return alert('End date must be on or after the start.')
  if(+f.owner!==-1){db.exceptions=changeAttendance(dates,+f.owner,f.leaveType,f.start,f.end);return done()}
  if(dates.some(e=>e.owner===+f.owner&&e.start===f.start&&e.end===f.end))return alert('Already on the calendar.')
  dates.push({owner:+f.owner,start:f.start,end:f.end})
  db.exceptions=dates.sort((a,b)=>a.start.localeCompare(b.start))
  done()
 },'Add to calendar')
}
function removeException(i){
 db.exceptions.splice(i,1)
 done()
}

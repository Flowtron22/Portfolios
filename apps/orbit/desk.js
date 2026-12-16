// Producer reviews are separate from production progress and employee activity.
const deskPaths={
 Daily:[
  ['08:30','Set priorities','Read the last handover, check who is available and choose the outcomes that matter most today.'],
  ['09:00','Run Daily Scrum','Open each active project. Check progress toward the goal, ask what is blocked and agree on the next action.'],
  ['10:00','Clear blockers','Start with overdue work and blocked tasks. Record a producer action or take a decision to management.'],
  ['14:00','Review delivery','Check today’s work and tomorrow’s handoffs. Confirm the owner and resolve forecast risks before changing dates.'],
  ['17:30','Close the day','Review completed work and unresolved actions. Leave a short handover with the first action for tomorrow.']
 ],
 Weekly:[
  ['Monday','Agree on outcomes','Pick the week’s priorities. Check the next seven days of deadlines and confirm sprint scope.'],
  ['Tuesday','Balance assignments','Review team capacity, unestimated work and leave. Reassign tasks before commitments slip.'],
  ['Wednesday','Check delivery risk','Review forecast changes, milestone gates and blockers. Escalate decisions that the team cannot make.'],
  ['Thursday','Prepare for management','Check spending, funding requests and upcoming deadlines. Prepare a recommendation for each decision.'],
  ['Friday','Review and reset','Review what shipped, close finished sprints and record lessons. Carry unfinished work into next week’s plan.']
 ]
}
let deskMode='Daily',deskSelection={},deskDate=''
const mondayOf=d=>shiftDate(d,-((new Date(d).getUTCDay()+6)%7))
const reviewKey=(mode,d)=>mode==='Weekly'?'week-'+mondayOf(d):d
function reviewState(mode,d){
 const key=reviewKey(mode,d)
 const record=db.desk?.reviews[key]||{checked:[]}
 const steps=deskPaths[mode],next=steps.findIndex((_,i)=>!record.checked.includes(i))
 return {key,record,steps,next,active:deskSelection[key]??(next<0?steps.length-1:next)}
}
function deskStore(){
 return db.desk??={reviews:{},meetings:[]}
}
function updateReview(key){
 return deskStore().reviews[key]??={checked:[]}
}
function switchDesk(mode,step){
 if(mode!=='Management')briefingStep=-1
 deskMode=mode
 if(step!=null)deskSelection[reviewKey(mode,today())]=step
 producerDesk()
 if(step!=null&&matchMedia('(max-width:800px)').matches)$('#reviewFocus').scrollIntoView({block:'start'})
 else if(step==null)window.scrollTo(0,0)
}
function checkReview(){
 const {key,active}=reviewState(deskMode,today())
 const r=updateReview(key),undo=r.checked.includes(active)
 r.checked=undo?r.checked.filter(i=>i!==active):[...r.checked,active]
 delete deskSelection[key]
 save();switchDesk(deskMode,undo?active:undefined)
 document.querySelector(matchMedia('(max-width:800px)').matches?'#reviewFocus':'.reviewPath')?.scrollIntoView({block:'start'})
}
function reviewNote(type){
 const {key,record}=reviewState(deskMode,today())
 const prompt=type==='focus'?'What are the top three outcomes?':'What changed, what remains open and what comes first next?'
 popup(type==='focus'?'Set priorities':'Handover',note(prompt,'text',record[type]||'',true),f=>{
  if(!f.text.trim())return alert('Enter a note first.')
  updateReview(key)[type]=f.text.trim()
  done()
 })
}
function previousHandover(key){
 const records=db.desk?.reviews||{}
 const last=Object.keys(records).filter(k=>k.startsWith('week-')===key.startsWith('week-')&&k<key&&records[k].handover).sort().pop()
 return last?{date:last.replace('week-',''),text:records[last].handover}:null
}
function scrumAttendance(p,d){
 const members=p.team.filter(i=>attendance(i,d)==='Work')
 const reports=db.updates.filter(u=>u.date===d&&u.project===p.id)
 return {p,total:members.length,missing:members.filter(i=>!reports.some(u=>u.person===i))}
}
function deskData(d){
 const active=projects.filter(p=>p.state<3)
 const tasks=active.flatMap(p=>p.tasks.flatMap((t,i)=>t.value<100?[{p,t,i,due:dueOf(p,t),blocked:isBlocked(p,t)}]:[])).sort((a,b)=>a.due.localeCompare(b.due))
 const scrum=active.map(p=>scrumAttendance(p,d))
 const meetings=(db.desk?.meetings||[]).map((entry,i)=>({...entry,i})).reverse()
 const open=meetings.filter(e=>!e.closed&&e.kind!=='Note').sort((a,b)=>a.due.localeCompare(b.due))
 const risks=projects.filter(risk).sort((a,b)=>a.due.localeCompare(b.due))
 const unavailable=people.flatMap(([name],i)=>attendance(i,d)!=='Work'?[name]:[])
 const requestsOpen=requests.filter(r=>r.status==='Pending')
 return {d,active,tasks,scrum,risks,unavailable,meetings,open,requestsOpen,
  urgent:tasks.filter(j=>j.blocked||j.due<d),due:tasks.filter(j=>j.due===d),
  decisions:open.filter(e=>e.kind==='Decision'),
  finished:projects.flatMap(p=>p.tasks.filter(t=>t.completedAt&&t.value===100).map(t=>({p,t,date:studioDay(t.completedAt)})))}
}
function producerDesk(){
 const d=today(),data=deskData(d)
 if(deskDate!==d){deskDate=d;deskSelection={}}
 $('main').innerHTML=`<div class="row title deskTop"><h1>Producer desk</h1>
 <div class="switcher">${['Daily','Weekly','Meetings','Management'].map(v=>`<button aria-pressed="${v===deskMode}" onclick="switchDesk('${v}')">${v}</button>`).join('')}</div></div>
 ${deskMode==='Meetings'?meetingView(data):deskMode==='Management'?briefing(data):reviewView(data)}`
}
function reviewView(data){
 const {d,urgent,due,open,decisions}=data
 const weekly=deskMode==='Weekly',start=mondayOf(d)
 const {key,record,steps,active,next}=reviewState(deskMode,d)
 const [when,title,guide]=steps[active]
 const signals=weekly?[
  ['Due in 7 days',data.tasks.filter(j=>j.due<=shiftDate(d,6)&&j.due>=d).length,0],
  ['Over capacity',model.loads.filter(l=>l.due>l.capacity).length,1],
  ['Needs attention',data.risks.length,2],['Funding requests',data.requestsOpen.length,3]
 ]:[['Blocked or overdue',urgent.length,2],['Due today',due.length,3],['Follow-ups',open.filter(e=>e.kind==='Action').length,'Meetings'],['Decisions needed',decisions.length,'Management']]
 const complete=next<0
 return `<div class="deskSignals">${signals.map(([label,count,to],i)=>`<button onclick="switchDesk(${typeof to==='number'?`'${deskMode}',${to}`:`'${to}'`})">${icon(['alert','date','Task List','folder'][i])}<span>${label}</span><strong>${count}</strong></button>`).join('')}</div>
 <div class="reviewPath">
 <aside><div class="row"><h3>${weekly?'Week of '+formatDate(start):'Today’s routine'}</h3><small>${record.checked.length} / ${steps.length}</small></div>
 ${bar(record.checked.length*100/steps.length)}
 ${steps.map(([time,label],i)=>`<button class="step" aria-pressed="${active===i}" onclick="switchDesk('${deskMode}',${i})"><span class="${record.checked.includes(i)?'checked':''}">${record.checked.includes(i)?'✓':i+1}</span><span><small>${time}${i===next?' · Up next':''}</small>${label}</span></button>`).join('')}
 <small>Suggested schedule · Kuala Lumpur</small><button class="link deskHistory" onclick="reviewHistory()">Review history →</button></aside>
 <section id="reviewFocus"><div class="reviewHero">
 <small>${complete?'All reviews complete':when+' · Step '+(active+1)+' of '+steps.length}</small>
 <h2>${title}</h2><p>${guide}</p>
 <div class="row">${reviewAction(data,weekly,active,record)}<button class="mode" onclick="checkReview()">${record.checked.includes(active)?'Reopen review':record.checked.length===4?'Finish reviews':'Reviewed · Next →'}</button>
 </div>
 </div>
 ${record.focus?`<div class="deskNote"><small>${weekly?'This week':'Today'}’s priorities</small>${esc(record.focus)}</div>`:''}
 <div class="deskQueue">${reviewContent(data,active,weekly,key,record)}</div></section></div>`
}
const deskEmpty=msg=>`<p class="deskEmpty">${msg}</p>`
function deskRow(title,subtitle,action,label='Open →',tone=''){
 return `<button class="deskRow" onclick="${action}"><span><strong>${esc(title)}</strong><small>${esc(subtitle)}</small></span><span class="${tone}">${esc(label)}</span></button>`
}
function taskQueue(items){
 return items.map(({p,t,i,due,blocked})=>deskRow(t.name,[p.name,people[t.owner][0],formatDate(due),blocked?reasons(p,t):jobLabel(t)].join(' · '),`task(${p.id},${i})`,blocked?'Blocked':timing(due,false).timing,blocked||due<today()?'amber':'')).join('')||deskEmpty('No tasks in this queue.')
}
function deskScrum(id,view='Daily Scrum'){
 scrumId=id;day=today();scrumView=view;go('Scrum Master')
}
function riskRows(items){
 return items.map(p=>deskRow(p.name,[states[p.state],p.note,outlook(p),p.spent>p.budget?'Over budget':''].filter(Boolean).join(' · '),`detail(${p.id})`,pct(p)+'%')).join('')||deskEmpty('No project alerts.')
}
function finishedRows(data,start){
 return data.finished.filter(x=>x.date>=start&&x.date<=data.d).map(({p,t,date})=>deskRow(t.name,p.name+' · '+formatDate(date),`detail(${p.id})`,'Done','mint')).join('')||deskEmpty('No dated completions yet.')
}

function reviewContent(data,index,weekly,key,record){
 const {d,active,open,scrum,urgent,tasks,risks,unavailable}=data
 const handover=previousHandover(key)
 const last=handover?`<div class="deskNote"><small>Last handover · ${formatDate(handover.date)}</small>${esc(handover.text)}</div>`:''
 const watch=`<h3>Needs attention</h3>${riskRows(risks)}<button class="link" onclick="meetingEditor('Decision')">+ Request a decision</button>`
 const sprints=view=>active.map(p=>deskRow(p.name,sprintAt(p,d)?.goal||'No active sprint',`deskScrum(${p.id},'${view}')`,view+' →')).join('')
 if(index===4)return `
 ${record.handover?`<div class="deskNote">${esc(record.handover)}</div>`:''}
 <h3>Completed ${weekly?'this week':'today'}</h3>${finishedRows(data,weekly?mondayOf(d):d)}
 <h3>Open commitments</h3>${commitments(open)}
 ${weekly?'<h3>Sprint reviews</h3>'+sprints('Sprints'):'<h3>Still blocked or overdue</h3>'+taskQueue(urgent)}`
 if(weekly){
  if(index===0)return last+'<h3>Due in the next 7 days</h3>'+taskQueue(tasks.filter(j=>j.due>=d&&j.due<=shiftDate(d,6)))+'<h3>Plan sprints</h3>'+sprints('Sprints')
  if(index===1)return `<button class="link" onclick="openDelivery(0,'Workload')">All workloads →</button><h3>Capacity and estimates · 14 days</h3>
  ${model.loads.map((l,i)=>l.due>l.capacity||l.missing?deskRow(people[i][0],loadLabel(i),`showLoad(${i})`):'').join('')||deskEmpty('No known overloads or missing estimates.')}
  <h3>Leave and closures · Next 7 days</h3>${(db.exceptions||[]).filter(e=>e.start<=shiftDate(d,6)&&e.end>=d).map(e=>deskRow(e.owner<0?'Studio closure':people[e.owner][0],formatDate(e.start)+' – '+formatDate(e.end),'calendarEditor()','Calendar →')).join('')||deskEmpty('No planned absences.')}`
  if(index===2)return watch+'<h3>Delivery plans</h3>'+active.map(p=>deskRow(p.name,outlook(p),`openDelivery(${p.id})`,'Timeline →')).join('')
  return funding(data)+'<h3>Decisions needed</h3>'+commitments(data.decisions)+`<button class="link" onclick="switchDesk('Management')">Open management briefing →</button>`
 }
 if(index===0)return `${last}
 ${db.desk?.reviews[reviewKey('Weekly',d)]?.focus?`<div class="deskNote"><small>This week’s priorities</small>${esc(db.desk.reviews[reviewKey('Weekly',d)].focus)}</div>`:''}
 ${deskRow((people.length-unavailable.length)+' of '+people.length+' on regular schedule',unavailable.length?'Away · '+unavailable.join(', '):'No personal leave recorded',`go('People')`,'People →')}
 <h3>First checks</h3>
 ${urgent.length?taskQueue(urgent.slice(0,3)):data.due.length?taskQueue(data.due.slice(0,3)):riskRows(risks.slice(0,3))}
 ${urgent.length>3?`<button class="link" onclick="switchDesk('Daily',2)">See all ${urgent.length} urgent tasks →</button>`:''}
 <h3>Follow-ups due now</h3>${commitments(open.filter(e=>e.due<=d))}
 <button class="link" onclick="chooseOffice(-1)">Visit the 3D studio →</button>`
 if(index===1)return `<h3>Check-ins by project</h3><small>Counts exclude people on leave and projects on hold. Open a team to record updates.</small>
 ${scrum.map(({p,total,missing})=>deskRow(p.name,missing.length?'Waiting for '+missing.map(i=>people[i][0]).join(', '):total?'Everyone checked in':'No one scheduled',`deskScrum(${p.id})`,(total-missing.length)+' / '+total+' →')).join('')}
 <button class="link" onclick="meetingEditor('Action')">+ Capture follow-up</button>`
 if(index===2)return '<h3>Blocked or overdue</h3>'+taskQueue(urgent)+watch
 return '<h3>Due today or tomorrow</h3>'+taskQueue(tasks.filter(j=>j.due>=d&&j.due<=shiftDate(d,1)))+'<h3>Upcoming project deadlines</h3>'+active.slice().sort((a,b)=>a.due.localeCompare(b.due)).map(p=>deskRow(p.name,date(p)+' · '+outlook(p),`openDelivery(${p.id})`,'Timeline →')).join('')
}
function funding(data){
 return `<h3>Funding requests · ${data.requestsOpen.length}</h3>${data.requestsOpen.map(r=>deskRow(projects[r.id].name,r.reason,"go('Budgets')",money(r.amount))).join('')||deskEmpty('No pending funding requests.')}<button class="link" onclick="go('Budgets')">Review budgets →</button>`
}
function meetingEditor(kind='Note',source){
 const previous=db.desk?.meetings[source]
 const id=previous?.project??-1
 popup(kind==='Decision'?'Decision needed':kind==='Action'?'Assign follow-up':'Meeting notes',
 field('Meeting or topic','title',previous?.title||'')+
 select('Project','project',[[-1,'Studio-wide'],...projects.map(p=>[p.id,p.name])],id)+
 note(kind==='Decision'?'What decision is needed and what do you recommend?':kind==='Action'?'Next action and expected outcome':'Agreements and changes','text','',true)+
 (kind==='Note'?'':select('Follow-up owner','owner',people.map(([name],i)=>[i,name]),0)+field('Due','due',today(),'date'))+
 '<small>Saved in this browser. No messages are sent and production progress stays unchanged.</small>',f=>{
  if(!f.text.trim())return alert('Write a short outcome first.')
  const entry={kind,title:f.title,project:+f.project,text:f.text.trim(),at:nowISO(),owner:kind==='Note'?null:+f.owner,due:f.due,source}
  deskStore().meetings.push(entry)
  if(entry.project>=0)record(projects[entry.project],'Meeting · '+kind,null,[entry.title,entry.text,entry.owner==null?'':people[entry.owner][0]+' · Due '+formatDate(entry.due)].filter(Boolean).join(' · '))
  if(deskMode!=='Management')deskMode='Meetings'
  done()
 },'Save')
}
function resolveEntry(i){
 const e=db.desk.meetings[i]
 popup(e.kind==='Decision'?'Record decision':'Complete follow-up',`<strong>${esc(e.title)}</strong>${e.source!=null?`<small>From ${esc(db.desk.meetings[e.source].title)} · ${formatDate(studioDay(db.desk.meetings[e.source].at))}</small>`:''}<p>${esc(e.text)}</p>`+note('Outcome and next steps','outcome','',true),f=>{
  if(!f.outcome.trim())return alert('Record the outcome first.')
  e.outcome=f.outcome.trim();e.closed=nowISO()
  if(e.project>=0)record(projects[e.project],e.kind==='Decision'?'Decision recorded':'Follow-up completed',null,e.title+' · '+e.outcome)
  done()
 },'Save outcome')
}
function commitments(entries){
 return entries.map(e=>`<article class="commitment"><div class="row"><small>${esc(projects[e.project]?.name||'Studio-wide')} · ${e.kind}</small><small>${stamp(e.at)}</small></div>
 <strong>${esc(e.title)}</strong><p>${esc(e.text)}</p>
 ${e.owner!=null?`<small>${esc(people[e.owner][0])} · Due ${formatDate(e.due)}${e.closed?'':' · '+timing(e.due,false).timing}</small>`:''}
 ${e.closed?`<div class="deskNote"><small>Outcome · ${stamp(e.closed)}</small>${esc(e.outcome)}</div>`:''}
 <div class="row">${!e.closed&&e.kind!=='Note'?`<button class="mode" onclick="resolveEntry(${e.i})">${e.kind==='Decision'?'Record decision':'Complete'}</button>`:''}
 <button class="link" onclick="meetingEditor('Action',${e.i})">+ Follow-up</button>
 ${e.project>=0?`<button class="link" onclick="detail(${e.project})">Project →</button>`:''}</div></article>`).join('')||deskEmpty('Nothing recorded here yet.')
}
function meetingView(data){
 return `<div class="reviewHero"><h2>After a meeting</h2><p>Record what changed. Give each action one owner and a deadline. If production work changed, update the linked project too.</p>
 <div class="row"><button class="primary" onclick="meetingEditor()">+ Meeting notes</button><button class="mode" onclick="meetingEditor('Action')">+ Follow-up</button><button class="mode" onclick="meetingEditor('Decision')">+ Decision needed</button></div></div>
 <div class="deskColumns"><section><h2>Open · ${data.open.length}</h2>${commitments(data.open)}</section><section><h2>Notes & outcomes</h2>${commitments(data.meetings.filter(e=>e.kind==='Note'||e.closed))}</section></div>`
}
function briefing(data){
 if(briefingStep>=0)return meetingAgenda(data)
 const {d,decisions,risks}=data
 const spent=sum(projects,'spent'),budget=sum(projects,'budget')
 return `<div class="reviewHero"><small>Management briefing · ${formatDate(d)}</small><h2>${risks.length} ${risks.length===1?'project needs':'projects need'} attention · ${decisions.length} decision${decisions.length===1?'':'s'} needed</h2>
 <p>${money(spent)} spent of ${money(budget)} approved · ${money(sum(data.requestsOpen,'amount'))} requested · ${model.loads.filter(l=>l.due>l.capacity).length} people over capacity</p>
 <div class="row"><button class="primary" onclick="presentBrief(0)">Start briefing →</button><button class="mode" onclick="meetingEditor('Decision')">+ Decision needed</button><button class="mode" onclick="meetingEditor()">Record meeting notes</button></div></div>
 <div class="deskColumns"><section><h2>01 · Delivery outlook</h2>${projects.slice().sort((a,b)=>Number(!!risk(b))-Number(!!risk(a))||a.due.localeCompare(b.due)).map(p=>deskRow(p.name,[states[p.state],date(p),outlook(p),p.note].filter(Boolean).join(' · '),`detail(${p.id})`,pct(p)+'%')).join('')}
 <h2>02 · Completed this week</h2>${finishedRows(data,mondayOf(d))}</section>
 <section><h2>03 · Budget</h2>${funding(data)}<h2>04 · Decisions</h2>${commitments(decisions)}
 <button class="link" onclick="switchDesk('Meetings')">Review owners and next steps →</button></section></div>`
}

function reviewHistory(){
 const reviews=db.desk?.reviews||{}
 const rows=Object.keys(reviews).filter(k=>k.startsWith('week-')===(deskMode==='Weekly')).sort().reverse()
 popup(deskMode+' review history',rows.map(k=>{
  const r=reviews[k],steps=deskPaths[deskMode]
  return `<details class="fold"><summary>${formatDate(k.replace('week-',''))} · ${r.checked.length} / ${steps.length} reviewed</summary>
  ${r.focus?`<div class="deskNote"><small>Priorities</small>${esc(r.focus)}</div>`:''}
  ${steps.map((s,i)=>`<small>${r.checked.includes(i)?'✓':'○'} ${s[1]}</small>`).join('')}
  ${r.handover?`<div class="deskNote"><small>Handover</small>${esc(r.handover)}</div>`:''}</details>`
 }).join('')||deskEmpty('Priorities, reviews and handovers will appear here.'))
}
function reviewAction(data,weekly,active,record){
 const first=data.scrum.find(x=>x.missing.length)
 const job=data.urgent[0]
 const actions=weekly?[
  ['Set weekly priorities',"reviewNote('focus')"],['Review workloads',"openDelivery(0,'Workload')"],
  ['Review projects',"go('Projects')"],['Prepare briefing',"switchDesk('Management')"]
 ]:[
  ['Set today’s priorities',"reviewNote('focus')"],
  first?['Open next Scrum',`deskScrum(${first.p.id})`]:['Capture follow-up',"meetingEditor('Action')"],
  job?[job.blocked?'Open first blocker':'Open overdue task',`task(${job.p.id},${job.i})`]:['Review decisions',"switchDesk('Management')"],
  ['Review timeline',`openDelivery(${data.due[0]?.p.id??data.active[0]?.id??0})`]
 ]
 const [label,action]=active===4?[record.handover?'Edit handover':'Write handover',"reviewNote('handover')"]:actions[active]
 return `<button class="primary" onclick="${action}">${active===0&&record.focus?'Edit priorities':label}</button>`
}
let briefingStep=-1
function presentBrief(index){
 briefingStep=index
 producerDesk()
 window.scrollTo(0,0)
}
function meetingAgenda(data){
 const {d,risks,open,decisions}=data
 const steps=['Outcomes','Delivery risks','Budget & capacity','Decisions','Confirm next steps']
 const weekly=db.desk?.reviews[reviewKey('Weekly',d)]
 const actions=open.filter(e=>e.kind==='Action')
 const pages=[
  ()=>`<p>Start with the commitments made this week and what has been delivered.</p>
  ${weekly?.focus?`<div class="deskNote">${esc(weekly.focus)}</div>`:'<small>No weekly priorities recorded.</small>'}
  <h3>Completed since Monday</h3>${finishedRows(data,mondayOf(d))}`,
  ()=>`<p>Explain the impact on the next deadline, your recovery plan and where leadership can help.</p>${riskRows(risks)}
  <h3>Next deadlines</h3>${data.active.slice().sort((a,b)=>a.due.localeCompare(b.due)).slice(0,3).map(p=>deskRow(p.name,date(p)+' · '+outlook(p),`detail(${p.id})`,pct(p)+'%')).join('')}`,
  ()=>`<p>${money(sum(projects,'spent'))} spent of ${money(sum(projects,'budget'))} approved. ${model.loads.filter(l=>l.due>l.capacity).length} people over capacity in the next 14 days.</p>
  ${funding(data)}${riskRows(projects.filter(p=>p.spent>p.budget)).replace('No project alerts.','No projects over budget.')}`,
  ()=>`<p>Present your recommendation, ask for a decision and capture the outcome.</p>
  <button class="mode" onclick="meetingEditor('Decision')">+ Decision needed</button>${commitments(decisions)}`,
  ()=>`<p>Read back each decision and confirm one owner and deadline for every follow-up.</p>
  <button class="mode" onclick="meetingEditor('Action')">+ Follow-up</button>
  <h3>Decisions recorded today</h3>${commitments(data.meetings.filter(e=>e.kind==='Decision'&&e.closed&&studioDay(e.closed)===d))}
  <h3>Open actions</h3>${commitments(actions)}`
 ]
 const i=briefingStep
 return `<section class="briefScreen"><div class="row"><small>Management briefing · ${i+1} of 5</small><button class="link" onclick="presentBrief(-1)">Exit briefing</button></div>
 ${bar((i+1)*20)}<h2>${steps[i]}</h2>${pages[i]()}
 <div class="row"><button class="mode" onclick="presentBrief(${i-1})">← Back</button><button class="primary" onclick="${i===4?"switchDesk('Meetings')":`presentBrief(${i+1})`}">${steps[i+1]||'Finish briefing'} →</button></div></section>`
}

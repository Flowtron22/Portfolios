const groups={
 'Employment':{employeeId:'Employee ID',department:'Department',employment:'Employment type',hire:'Date of hire',supervisor:'Supervisor',hours:'Work hours',location:'Remote / in-office',status:'Employee status',leave:'Leave balance (days)'},
 'Tools & technology':{engines:'Game engine proficiency',software:'Software knowledge',languages:'Programming languages'},
 'Performance':{level:'Seniority',rating:'Performance rating (1–5)',review:'Last review date',promotions:'Promotion history',notes:'Notes'},
 'Personal & contact':{birth:'Date of birth',nationality:'Nationality',gender:'Gender',phone:'Contact number',email:'Email address',address:'Home address',emergency:'Emergency contact',medical:'Medical conditions'},
 'Compensation & benefits':{bonus:'Bonus / incentives',insurance:'Insurance'}
}
let picked,locked,projectFilter=-1,taskFilter='All',scrumId=0,day=today()
function initWorkflow(){
 db.pendingPeople??={}
 if(!db.producerRenamed){
  if(people[0][0]==='Alex Tan'&&people[0][1]==='Producer'){
   people[0][0]=roster[0][0]
   for(const person of people)if(person[7]?.supervisor==='Alex Tan')person[7].supervisor=people[0][0]
  }
  db.producerRenamed=true
 }
 db.updates??=[]
 db.goals??={}
 const clients=['Lumen Interactive','Apex Motors','Fernlight Games','Dune Pictures','Pelagic Labs','Kumo Works']
 projects.forEach(p=>{
  const sample=p.name===seed[p.id]?.[0]
  p.client??=sample?clients[p.id]:'Internal'
  if(sample&&!db.workflowVersion&&p.tasks.length==4&&p.tasks[2].name=='Art & audio pass'&&[1,3].includes(p.id)){
   Object.assign(p.tasks[2],p.id==1?{kind:'Fix',issue:'Frame drops on the Tokyo circuit',action:'Profile the neon materials before QA.'}:{kind:'Amend',issue:'Revise the temple entrance',blocker:'Waiting for approved concept art',action:'Confirm sign-off with the client.'})
  }
 })
 people.forEach((person,i)=>{
  if(person[7])return
  person[7]={employeeId:'ST-'+String(i+1).padStart(3,'0')}
  if(i>=12||person[0]!==roster[i]?.[0])return
  Object.assign(person[7],{department:['Production','Art','Design','Engineering','Animation','Art','Audio','QA','Engineering','Art','Narrative','Art'][i],employment:'Full-time',hire:'2023-04-03',supervisor:i?people[0][0]:'Studio director',hours:'9 AM – 6 PM',location:'Hybrid',status:'Active',leave:'15',engines:'Unreal Engine',software:person[2],email:'team'+i+'@orbit.example',review:'2026-06-10',rating:'4',insurance:'Health, dental',nationality:'Malaysian'})
 })
 db.workflowVersion=1
}
function employeeFields(i){
 const record=people[i]?.[7]||{employeeId:'ST-'+String(people.length+1).padStart(3,'0')}
 return '<small>Demo only. Use fictional records. Anyone with this browser can see these fields.</small>'+Object.entries(groups).map(([title,fields])=>
 `<details class="fold"><summary>${title}</summary><div class="pairs">${Object.entries(fields).map(([key,label])=>{
 if(key==='level')return select(label,key,optionsFor(levels),record.level||'')
 const type=['hire','birth','review'].includes(key)?'date':key=='email'?'email':['leave','rating'].includes(key)?'number':'text'
 return field(label,key,record[key]||'',type).replace('required ','').replace('999999999',key=='rating'?'5':'999999999').replace('min="0"',key=='rating'?'min="1"':'min="0"')
 }).join('')}</div></details>`).join('')
}
function employeeData(f){
 return Object.fromEntries(Object.values(groups).flatMap(fields=>Object.keys(fields).map(k=>[k,f[k]])))
}
function profile(i){
 const [name,position,skills,expert,salary,past,,record]=people[i]
 const work=complete=>projects.filter(p=>p.team.includes(i)&&(p.state==4)==complete).map(p=>{
  const progress=employeeProgress(p,i),next=nextAssignment(p,i)
  const heading=`<span class="row assignmentTitle"><strong>${esc(p.name)}</strong>${badge(p)}</span>`
  return `<article class="assignment">
   <button onclick="detail(${p.id})">${heading}
   ${complete?'':`<span class="row assignmentProgress"><span>${progress.summary}</span><strong style="color:${progress.color}">${progress.timing}</strong></span>
   ${progress.hasTasks?bar(progress.percent):''}
   ${progress.percent===100?'':`<small>${progress.due}</small>`}`}</button>
   ${complete?'':`<details><summary>Forecasts & dates</summary>
    ${next?`<small>Next task</small><strong>${esc(next.t.name)}</strong><small>${esc(jobLabel(next.t))}</small>`:''}
    ${progress.percent===100?`<small>Task deadline · ${progress.due}</small>`:''}
    <small>Project deadline · ${date(p)}</small><span>${esc(outlook(p))}</span>
   </details>`}</article>`
 }).join('')
 popup(name,`<div class="bio">${avatar(i)}<div><h3>${esc(position)}</h3><small>${esc(record.employeeId)} · ${esc(record.department||'Unassigned')}</small><button class="link" onclick="staff(${i})">Edit profile</button></div></div>
 <div class="row"><span>Availability today</span>${attendanceBadge(i)}</div><div class="row"><span>Studio status</span>${pendingControl(i)}</div><div class="scheduleBox"><small>Workload · Next 14 days</small>${loadLabel(i)}<button class="link" onclick="showLoad(${i})">View assignments →</button></div><h3>Skills & expertise</h3><div>${esc(skills)}<small>${esc(expert)}</small></div>
 <h3>Current projects</h3>${work(false)||'None'}<h3>Previous projects</h3>${work(true)}${esc(past||(!work(true)?'None':''))}
 ${Object.entries(groups).map(([title,fields],j)=>`<details class="fold" ${j==0?'open':''}><summary>${title}</summary><div class="pairs">${j==4?`<div><small>Monthly salary</small>${money(salary)}</div>`:''}${Object.entries(fields).map(([k,label])=>`<div><small>${label}</small>${esc(record[k]&&['birth','review','hire'].includes(k)?formatDate(record[k]):record[k]||'—')}</div>`).join('')}</div>${title==='Performance'?performancePanel(i):''}</details>`).join('')}`)
}
function picker(p){
 picked=new Set(p.team);locked=new Set(p.tasks.map(t=>t.owner))
 return `<div class="row"><h3>Team</h3><span id="count">${picked.size} assigned</span></div>
 <input type="search" id="findStaff" placeholder="Find by name, role or employee ID" oninput="refreshTeam()">
 <div id="matches" class="scroll">${candidates('')}</div><small>Assigned · Reassign owned tasks before removal</small>
 <div id="assigned" class="scroll">${assigned()}</div>`
}
function pickRow(i,add){
 let fixed=locked.has(i)
 return `<div class="row pick">${avatar(i)}<div>${esc(people[i][0])}<small>${esc(people[i][1])} · ${esc(people[i][7].employeeId)}</small></div>
 ${fixed?'<small>Task owner</small>':`<button type="button" class="link" onclick="pick(${i})">${add?'+ Add':'Remove'}</button>`}</div>`
}
function matchesStaff(i,q){
 return [people[i][0],people[i][1],people[i][7].employeeId].join(' ').toLowerCase().includes(q.trim().toLowerCase())
}
function candidates(q){
 const rows=people.map((p,i)=>i).filter(i=>!picked.has(i)&&matchesStaff(i,q))
 return rows.slice(0,30).map(i=>pickRow(i,true)).join('')+(rows.length>30?'<small>Showing 30 results. Refine your search for more.</small>':'')||'<small>No unassigned matches</small>'
}
function assigned(q=''){return [...picked].filter(i=>matchesStaff(i,q)).map(i=>pickRow(i,false)).join('')||'<small>No assigned matches</small>'}
function refreshTeam(){
 $('#matches').innerHTML=candidates($('#findStaff').value)
 $('#assigned').innerHTML=assigned($('#findStaff').value)
 $('#count').textContent=picked.size+' assigned'
}
function pick(i){if(locked.has(i))return;picked.has(i)?picked.delete(i):picked.add(i);refreshTeam();$('#findStaff').focus();$('#findStaff').select()}

const note=(label,k,v='',required=false)=>`<label>${label}<textarea name="${k}" rows="2" maxlength="900" ${required?'required':''}>${esc(v)}</textarea></label>`
const projectSelect=(id,all=false)=>select('Project','project',[...(all?[[-1,'All projects']]:[]),...projects.map(p=>[p.id,p.name+' · '+p.team.length+' assigned'])],id)
const status=(p,t,i)=>isBlocked(p,t,i)?'Blocked':t.value==100?'Done':t.value?'In progress':'To do'
const progressInput=v=>field('Progress (%)','value',v,'number').replace('999999999','100')
const refImage=t=>t.ref?`<img class="reference" src="${t.ref}" alt="Task reference">`:''
function openTasks(id){
 dialog.close();scopeFilter='all';projectFilter=id;taskFilter='All';go('Task List')
}
function taskList(){
 $('main').innerHTML=`<div class="row title"><h1>Task List</h1><div class="switcher"><button aria-pressed="${!board}" onclick="board=false;taskList()">Cards</button><button aria-pressed="${board}" onclick="board=true;taskList()">Kanban</button></div><button class="primary" onclick="task(Math.max(0,projectFilter))">+ New task</button></div>
 <div class="tools row">${projectSelect(projectFilter,true).replace('<select','<select onchange="projectFilter=+this.value;scopeFilter=\'all\';taskList()"')}
 <div class="filters">${['All','To do','In progress','Amend','Fix','Blocked','Overdue','Done'].map(n=>`<button class="${taskFilter==n?'selected':''}" onclick="taskFilter='${n}';taskList()">${n}</button>`).join('')}</div>
 <label class="search">${icon('search')}<input type="search" placeholder="Task or owner" value="${esc(query)}" oninput="query=this.value;taskCards()"></label></div>${scopeControls()}<div class="grid" id="tasks"></div>`
 taskCards()
}
function taskCards(){
 $('#tasks').className=board?'lanes':'grid'
 const matches=projects.filter(p=>projectFilter<0||p.id==projectFilter).flatMap(p=>p.tasks.map((t,i)=>{
  if(!inScope(p,i)||!['All',status(p,t),t.kind,late(p,t)?'Overdue':''].includes(taskFilter)||![t.name,p.name,people[t.owner][0],t.issue,t.blocker,t.action].join(' ').toLowerCase().includes(query.toLowerCase().trim()))return ''
  return {p,t,i}
 })).filter(Boolean)
 if(board)return kanban(matches)
 $('#tasks').innerHTML=matches.map(({p,t,i})=>`<article class="panel body ticket taskTile" style="--accent:${timing(dueOf(p,t),t.value===100).color}"><div class="row"><small>${esc(p.name)} · ${esc(t.kind||'Task')}</small><span class="badge c${isBlocked(p,t)?2:t.value==100?0:4}"><i></i>${status(p,t)}</span></div>
  <h3><button onclick="task(${p.id},${i})">${esc(t.name)}</button></h3>${refImage(t)}
  <div class="row taskGauge">${member(t.owner)}<span class="dial" style="--progress:${t.value}%"><strong>${t.value}%</strong></span></div>
  ${taskMeta(p,t)}${bar(t.value)}
  ${t.deps?.length?`<small>Requires ${t.deps.map(j=>esc(p.tasks[j].name)).join(' · ')}</small>`:''}
  ${t.deps?.some(j=>dueOf(p,p.tasks[j])>dueOf(p,t)&&p.tasks[j].value<100)?'<small class="red">A prerequisite is due later than this task.</small>':''}
  ${t.issue?`<p>${esc(t.issue)}</p>`:''}${isBlocked(p,t)?`<p class="reason">Blocker · ${esc(reasons(p,t))}</p>`:''}${t.action?`<p>PM action · ${esc(t.action)}</p>`:''}
  <div class="row"><button class="link" onclick="detail(${p.id})">Project · ${pct(p)}%</button><button class="link" onclick="taskHistory(${p.id},${i})">History · ${taskLog(p,i).length}</button><button class="mode" onclick="task(${p.id},${i})">Edit task</button></div></article>`).join('')||'<p>No matching tasks.</p>'
}
function task(id,i){
 const p=projects[id],t=p.tasks[i]||{name:'',value:0}
 const fromProject=dialog.open
 popup(i==null?'New task':'Edit task',(i==null?projectSelect(id).replace('<select',`<select onchange="document.getElementById('deps').innerHTML=dependencies(projects[this.value])"`):`<small>${esc(p.name)}</small>`)+field('Task / asset name','name',t.name)+
 select('Work type','kind',['Task','Amend','Fix'].map(k=>[k,k]),t.kind)+select('Owner','owner',people.map(([n],j)=>[j,n]),t.owner??p.team[0])+progressInput(t.value)+taskSchedule(p,t,i)+evidenceFields(t,i!=null)+
 '<small>Progress sets the status. A blocker flags unfinished work. Reaching 100% resolves the blocker.</small>'+
 note('Issue / requested change','issue',t.issue)+note('Blocker / bottleneck','blocker',t.blocker)+note('PM action','action',t.action)+refImage(t)+
 (t.ref?'<label><input type="checkbox" name="remove">Remove reference</label>':'')+
 '<label>Reference image<input type="file" name="image" accept="image/jpeg,image/png,image/webp"></label>',async f=>{
  const target=projects[f.project??id],owner=+f.owner
  let ref=f.remove?'':t.ref
  if(f.image.size){
   try{
    const img=await createImageBitmap(f.image),canvas=document.createElement('canvas')
    const ratio=Math.min(1,520/Math.max(img.width,img.height))
    canvas.width=Math.max(1,img.width*ratio);canvas.height=Math.max(1,img.height*ratio)
    canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height)
    ref=canvas.toDataURL('image/webp',.78);img.close()
   }catch{return alert('Choose a readable image.')}
  }
  const deps=target.tasks.flatMap((_,j)=>f['dep'+j]?[j]:[])
  if(!commitTask(target,i,{name:f.name,owner,value:+f.value,kind:f.kind,issue:f.issue,blocker:f.blocker,action:f.action,ref,
   difficulty:f.difficulty,origin:f.origin,actualHours:f.actualHours?+f.actualHours:null,start:f.start,due:f.due,hours:f.hours?Number(f.hours):null,deps},i==null?'Task created':'Task edited',f.revision,!!f.revisionRound))return
  if(!fromProject&&i==null){scopeFilter='all';taskFilter='All';query='';if(projectFilter!=-1)projectFilter=target.id}
  done(fromProject?target.id:null)
 })
}

const goalKey=()=>scrumId+'@'+day
function sprintGoal(){
 const sprint=sprintAt(projects[scrumId],day)
 if(sprint)return sprint.goal
 const prefix=scrumId+'@'
 const key=Object.keys(db.goals).filter(k=>k.startsWith(prefix)&&k<=goalKey()).sort().pop()
 return db.goals[key]||''
}
function editGoal(){
 const goalDay=day
 popup('Daily goal',note('Goal from '+formatDate(day)+' onward','goal',sprintGoal(),true),f=>{
  if(goalDay!==today())return alert('Only today’s goal can be changed.')
  db.goals[goalKey()]=f.goal;record(projects[scrumId],'Goal updated',null,f.goal);done()
 })
}
function scrum(){
 const p=projects[scrumId],updates=db.updates.filter(u=>u.project==scrumId&&u.date==day)
 if(scrumView!=='Daily Scrum')return planning(p)
 const active=sprintAt(p,day)
 if(day!==today())return dailyArchive(p,updates)
 const participants=p.team
 const {total,missing}=scrumAttendance(p,day)
 const former=updates.filter(u=>!participants.includes(u.person)&&people[u.person])
 const blockers=p.tasks.map((t,i)=>isBlocked(p,t)?`<button class="reason" onclick="task(${p.id},${i})">${esc(t.name)} · ${esc(reasons(p,t))} →</button>`:'').join('')
 $('main').innerHTML=`<div class="row title"><h1>Scrum Master</h1><div class="row">
 ${projectSelect(scrumId).replace('<select','<select onchange="scrumId=+this.value;render()"')}
 ${datePicker()}</div></div>
 ${scrumTabs()}${dayStrip(p)}<section class="panel body goal"><div class="row"><h2>${esc(p.name)}</h2><strong>${pct(p)}% complete</strong></div>${bar(pct(p))}${projectPulse(p)}<small>Project deadline · ${date(p)}</small>${deliveryLink(p)}<div class="row"><h3>${active?esc(active.name)+' · '+sprintStats(p,active).percent+'% · Ends '+formatDate(active.end):'Daily goal'}</h3>${active?`<button class="link" onclick="planSprint(${p.sprints.indexOf(active)})">Edit sprint</button>`:'<button class="link" onclick="editGoal()">Edit goal</button>'}</div>
 <strong>${esc(sprintGoal()||'Set the outcome the team is working toward.')}</strong>
 <p>15 minutes · Check progress toward the goal, surface blockers and agree on the next day’s plan.</p>
 <a href="https://scrumguides.org/scrum-guide.html#daily-scrum" target="_blank" rel="noopener">Daily Scrum guide ↗</a></section>
 ${blockers?`<section class="obstacles"><h3>Open task blockers · live</h3>${blockers}</section>`:''}
 <div class="row title"><h2>Daily updates</h2><span>${total-missing.length} of ${total} scheduled members shared · ${participants.length-total} on leave</span></div>
 <div class="grid">${participants.map(person=>{
 const u=updates.find(u=>u.person==person)
 return `<article class="panel body ticket"><div class="row">${member(person)}<button class="link" onclick="checkIn(${person})">${u?'Edit update':'+ Update'}</button></div>
 ${u?`<small>${stamp(u.savedAt)}</small>${updateVersions(u)}<p><small>Progress</small>${esc(u.progress)}</p><p><small>Next day</small>${esc(u.plan)}</p>
 ${u.blocker?`<p class="reason">Blocker · ${esc(u.blocker)}</p>`:''}
 ${u.action?`<p>PM action · ${esc(u.action)}</p>`:''}
 ${u.task>=0?`<button class="link" onclick="task(${scrumId},${u.task})">${esc(u.taskName||p.tasks[u.task]?.name||'Task')} · ${u.value}% reported · ${p.tasks[u.task]?.value??'—'}% live →</button>`:''}`:`<p>${esc(people[person][1])}</p><small>${attendance(person,day)==='Work'?'Awaiting update':'On leave · No update expected'}</small>`}</article>`
 }).join('')||`<button class="link" onclick="edit(${p.id})">Assign team members →</button>`}</div>
 ${former.length?`<details class="fold"><summary>Updates from former team members (${former.length})</summary>${former.map(u=>`<article class="ticket">${member(u.person)}<p>${esc(u.progress)}</p><p>${esc(u.plan)}</p><p>${esc(u.blocker||'')}</p><p>${esc(u.action||'')}</p></article>`).join('')}</details>`:''}
`
}
function checkIn(person){
 if(day!==today())return rollover()
 const opened=day
 const p=projects[scrumId]
 const u=db.updates.find(u=>u.project==p.id&&u.date==day&&u.person==person)||{}
 const link=select('Linked task','task',[[-1,'No task'],...p.tasks.map((t,i)=>[i,t.name+' · '+people[t.owner][0]])],u.task??-1)
 popup(people[person][0]+' · '+formatDate(day),
 note('Progress toward the goal','progress',u.progress,true)+note('Plan for the next day','plan',u.plan,true)+
 link.replace('<select','<select onchange="loadTask(+this.value)"')+
 '<div id="reported"></div>'+note('Blocker','blocker',u.blocker)+note('PM action','action',u.action),f=>{
  if(opened!==today())return alert('The studio date changed. Reopen today’s update to avoid recording it on the wrong day.')
  const index=+f.task
  if(index>=0){
   if(+f.value==100&&f.blocker.trim())return alert('Clear the blocker or report less than 100% progress.')
   if(!commitTask(p,index,{value:+f.value,blocker:f.blocker,action:f.action},'Daily Scrum',f.progress))return
  }
  if(u.person==null)db.updates.push(u)
  else{
   const {versions,...previous}=u
   u.versions=[...(versions||[]),previous]
  }
  Object.assign(u,{date:day,project:p.id,person,savedAt:nowISO(),personName:people[person][0],taskName:p.tasks[index]?.name,
   deadline:index>=0?dueOf(p,p.tasks[index]):null,progress:f.progress,plan:f.plan,blocker:f.blocker,action:f.action,task:index,value:+f.value||0})
  db.days??={}
  db.days[goalKey()]={...projectSnapshot(p),at:u.savedAt,goal:sprintGoal(),sprint:sprintAt(p,day)?.name}
  done()
 },'Save update')
 loadTask(u.task??-1)
}
function loadTask(i){
 const t=projects[scrumId].tasks[i]
 $('#reported').innerHTML=t?progressInput(t.value)+taskMeta(projects[scrumId],t)+`<small>Saving also updates task progress, blocker and PM action.</small>`:''
 if(t){
  $('[name=blocker]').value=t.blocker||''
  $('[name=action]').value=t.action||''
 }
}

// Job titles remain strings, including titles from older saved profiles.
function positionPicker(current){
 const titles=[...new Set(['Producer','Executive Producer','Associate Producer','Project Manager','Scrum Master','Creative Director','Game Director','Designer','Game Designer','Level Designer','Systems Designer','Narrative Designer','UX Designer','Art Director','Concept Artist','2D Artist','3D Artist','Character Artist','Environment Artist','Animator','Rigger','UI Artist','Tech Artist','Technical Artist','VFX Artist','Programmer','Gameplay Programmer','Tools Programmer','Lead Programmer','Technical Director','Sound Designer','Composer','Writer','QA Lead','QA Tester',...people.map(p=>p[1])])].sort()
 const options=titles.map(title=>`<option value="${esc(title)}" ${title===current?'selected':''}>${esc(title)}</option>`).join('')
 return `<label>Position<select required name="1" onchange="customTitle(this)"><option value="" disabled ${current?'':'selected'}>Select a position</option>${options}<option value="__custom__">Other position…</option></select></label>
 <label id="customTitleField" hidden>Custom position<input name="customPosition" disabled maxlength="90" required pattern=".*\\S.*"></label>`
}
function customTitle(picker){
 const custom=picker.value==='__custom__'
 $('#customTitleField').hidden=!custom
 $('[name=customPosition]').disabled=!custom
 if(custom)$('[name=customPosition]').focus()
}
function pendingControl(i){
 const pending=!!db.pendingPeople[i]
 return `<button type="button" class="pendingControl" data-person="${i}" aria-pressed="${pending}" onclick="togglePending(${i})">${pending?'Clear pending':'Set pending'}</button>`
}
function togglePending(i){
 if(db.pendingPeople[i])delete db.pendingPeople[i]
 else db.pendingPeople[i]=true
 save()
 for(const button of document.querySelectorAll('.pendingControl[data-person="'+i+'"]')){
  button.setAttribute('aria-pressed',String(!!db.pendingPeople[i]))
  button.textContent=db.pendingPeople[i]?'Clear pending':'Set pending'
 }
 document.dispatchEvent(new CustomEvent('office-status',{detail:i}))
}

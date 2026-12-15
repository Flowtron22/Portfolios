// Shared scheduling model. Milestones refer to stable task indices.
let deliveryId=0,deliveryView='Timeline',zoom=1,model
const milestoneOf=(p,i)=>p.milestones?.find(m=>m.ids.includes(i))
function prerequisiteIds(p,i,t=p.tasks[i]){
 const m=milestoneOf(p,i)
 const prior=m?p.milestones.filter(g=>g.due<m.due).flatMap(g=>g.ids):[]
 return [...new Set([...(t?.deps||[]),...prior])]
}
function gateIssue(p){
 const assigned=new Set(),dates=new Set()
 for(const m of p.milestones||[]){
  if(!m.ids.length)return 'Choose at least one task.'
  if(m.due>p.due||p.start&&m.due<p.start)return 'Keep milestone dates inside the project window.'
  if(dates.has(m.due))return 'Use separate dates for sequential milestones.'
  dates.add(m.due)
  for(const i of m.ids){
   if(assigned.has(i))return 'A task can belong to only one milestone.'
   assigned.add(i)
  }
 }
 const seen=new Set(),stack=new Set()
 function cycle(i){
  if(stack.has(i))return true
  if(seen.has(i))return false
  seen.add(i);stack.add(i)
  const loop=prerequisiteIds(p,i).some(cycle)
  stack.delete(i)
  return loop
 }
 for(const [i,t] of p.tasks.entries()){
  if(cycle(i))return 'That milestone order conflicts with task dependencies.'
  if(t.value===100&&waiting(p,t).length)return 'A completed task cannot follow unfinished prerequisites.'
 }
}
const hoursText=n=>Number(n.toFixed(2))+' h'
const dailyHours=i=>db.capacity?.[i]??6
function simulate(portfolio,staff,asOf){
 const until=shiftDate(asOf,14)
 const loads=staff.map((_,i)=>({hours:dailyHours(i),capacity:dailyHours(i)*workdays(until,i,asOf),due:0,scheduled:0,items:[],missing:0}))
 const jobs=new Map(),summary=new Map()
 for(const p of portfolio)for(const [i,t] of p.tasks.entries()){
  if(t.value===100)continue
  const load=loads[t.owner],due=dueOf(p,t),gate=milestoneOf(p,i)
  const target=gate&&gate.due<due?gate.due:due
  const remaining=t.hours?t.hours*(100-t.value)/100:null
  const reason=p.state===3?'On hold':p.state===2?'Project blocked':t.blocker?.trim()?'Blocked':!t.hours?'Estimate needed':!load.hours?'No capacity':''
  const job={p,i,t,due,target,remaining,left:remaining,reason,scheduled:0,requires:prerequisiteIds(p,i).map(j=>p.tasks[j]).filter(x=>x.value<100)}
  jobs.set(t,job);load.items.push(job)
  if(!remaining)load.missing++
  if(target<=until&&p.state!==3)load.due+=remaining||0
 }
 // Allocate one shared daily budget per person. Dependencies release on the next day.
 let pending=[...jobs.values()].filter(j=>!j.reason).sort((a,b)=>a.target.localeCompare(b.target))
 let cursor=asOf
 for(let n=1;n<=730&&pending.length;n++){
  const d=shiftDate(cursor,1),available=new Map()
  for(const j of pending){
   if(j.requires.some(t=>jobs.get(t).reason)){j.reason='Prerequisite unavailable';continue}
   if(j.requires.some(t=>!jobs.get(t).finish||jobs.get(t).finish>=d)||j.t.start>d||j.p.start>d)continue
   const id=j.t.owner
   if(!available.has(id))available.set(id,workdays(d,id,cursor)*loads[id].hours)
   const amount=Math.min(available.get(id),j.left)
   if(amount<=0)continue
   available.set(id,available.get(id)-amount)
   j.left-=amount
   if(n<=14){loads[id].scheduled+=amount;j.scheduled+=amount}
   if(j.left<1e-8)j.finish=d
  }
  pending=pending.filter(j=>!j.finish&&!j.reason)
  cursor=d
 }
 for(const j of pending)j.reason='Beyond 2 years'
 for(const p of portfolio){
  const open=p.tasks.map(t=>jobs.get(t)).filter(Boolean)
  const reason=[...new Set(open.map(j=>j.reason).filter(Boolean))].join(' · ')
  const finish=!reason&&open.length?open.map(j=>j.finish).sort().pop():null
  const slips=open.filter(j=>j.finish>j.target).length
  const label=!open.length?(p.tasks.length?'Work complete':'No tasks'):reason?'Forecast unavailable · '+reason:'Forecast '+formatDate(finish)
  summary.set(p,{finish,label,slips,reason,late:finish>p.due})
 }
 return {loads,jobs,summary,until}
}
function refreshForecast(){model=simulate(projects,people,today())}
function loadLabel(i){
 const l=model.loads[i]
 return hoursText(l.scheduled)+' scheduled / '+hoursText(l.capacity)+' available · '+hoursText(l.due)+' due'+(l.due>l.capacity?' · Over capacity':'')+(l.missing?' · '+l.missing+' unestimated':'')
}
function outlook(p){
 const f=model.summary.get(p)
 return f.label+(f.late?' · '+daysBetween(p.due,f.finish)+'d past deadline':'')+(f.slips?' · '+f.slips+' task targets at risk':'')
}
function jobLabel(t){
 const j=model.jobs.get(t)
 return j?(j.reason||'Forecast '+formatDate(j.finish)+(j.finish>j.target?' · Late risk':''))+(j.target<j.due?' · Milestone '+formatDate(j.target):''):'Done'
}
const nextAssignment=(p,i)=>model.loads[i].items.filter(j=>j.p===p).sort((a,b)=>a.due.localeCompare(b.due))[0]
function assignmentForecast(p,i){
 const next=nextAssignment(p,i)
 return [next?next.t.name+' · '+jobLabel(next.t):'', 'Project · '+outlook(p)].filter(Boolean).join(' · ')
}
function deliveryLink(p){
 return `<button class="link deliveryLink" onclick="event.stopPropagation();openDelivery(${p.id})">${outlook(p)} →</button>`
}
function openDelivery(id,view='Timeline'){
 dialog.close();deliveryId=id;deliveryView=view;zoom=1;go('Delivery')
}

function delivery(){
 const p=projects[deliveryId],work=deliveryView==='Workload'
 $('main').innerHTML=`<div class="row title"><h1>Delivery</h1>${work?'<small>All projects · Next 14 days</small>':projectSelect(p.id).replace('<select','<select onchange="deliveryId=+this.value;zoom=1;delivery()"')}</div>
 <div class="row flightNav"><div class="switcher">${['Timeline','Milestones','Workload'].map(v=>`<button aria-pressed="${v===deliveryView}" onclick="deliveryView='${v}';delivery()">${v}</button>`).join('')}</div>
 <button class="link" onclick="assumptions()">How forecasts work ↗</button></div>
 ${work?workload():hero(p)+(deliveryView==='Timeline'?timeline(p):waterfall(p))}`
 if(!work&&deliveryView==='Timeline')wireTimeline(p)
}
function assumptions(){
 popup('How forecasts work',`<div class="scheduleBox"><strong>Remaining effort</strong>
 <p>Estimate × unfinished percentage. Starting tomorrow, each person's hours are shared across projects, earliest target first. An earlier milestone takes priority over the task deadline.</p>
 <strong>Availability</strong><p>Monday to Friday, excluding studio closures and individual leave. Set focused hours per day under Workload. The default is 6 hours. Prerequisites release work on the next workday. Planned starts are respected.</p>
 <strong>Uncertainty</strong><p>Forecasts model task work only. Missing estimates, holds, blocked work and zero capacity prevent a complete forecast for the affected project. These tasks reserve no hours, so other forecasts may be optimistic. The simulation looks ahead two years.</p>
 <strong>Workload</strong><p>Due hours include overdue and blocked work through ${formatDate(model.until)}, excluding projects on hold. Scheduled hours show what fits, including work with later deadlines. An orange indicator means known demand exceeds capacity.</p></div>`)
}
function hero(p){
 const f=model.summary.get(p),delta=f.finish?daysBetween(f.finish,p.due):0
 const open=p.tasks.filter(t=>t.value<100)
 const missing=open.filter(t=>!t.hours).length
 return `<section class="flight">
 <div class="flightProject"><span class="dial" style="--progress:${pct(p)}%"><strong>${pct(p)}%</strong></span>
 <div><small>${esc(p.client)} · ${esc(p.phase)}</small><h2>${esc(p.name)}</h2><button class="link" onclick="detail(${p.id})">${open.length} open tasks · ${p.team.length} people →</button></div></div>
 <div><small>Project deadline</small><strong>${date(p)}</strong><small>${timing(p.due,p.state===4).timing}</small></div>
 <div><small>Forecast finish</small><strong>${f.finish?formatDate(f.finish):f.reason?'Unavailable':f.label}</strong>
 <small class="${f.reason?'amber':f.late?'red':'mint'}">${f.reason||(!f.finish?'':delta===0?'On deadline':Math.abs(delta)+(delta<0?' days late':' days early'))}</small></div>
 <div><small>Work remaining</small><strong>${hoursText(open.reduce((n,t)=>n+(model.jobs.get(t).remaining||0),0))}${missing?' +':''}</strong>
 <small>${missing?missing+' unestimated':f.slips?f.slips+' targets at risk':'Known effort'}</small></div></section>`
}
function rangeFor(p){
 const starts=[today(),p.start,...p.tasks.flatMap(t=>[t.start,dueOf(p,t)]),...(p.milestones||[]).map(m=>m.due)].filter(Boolean).sort()
 const end=[today(),p.due,model.summary.get(p).finish,...p.tasks.map(t=>model.jobs.get(t)?.finish)].filter(Boolean).sort().pop()
 const start=starts[0],length=daysBetween(start,end)+1
 return {start,length,x:d=>100*daysBetween(start,d)/length}
}
function timeline(p){
 const {start,length,x}=rangeFor(p)
 const labels=Math.min(length,6*zoom)
 const marks=Array.from({length:labels},(_,i)=>shiftDate(start,Math.floor(length*i/labels)))
 return `<div class="row title"><h2>Gantt timeline</h2><div class="switcher">${[1,2,4].map(n=>`<button aria-pressed="${zoom===n}" onclick="zoom=${n};delivery()">${n===1?'Fit':n+'×'}</button>`).join('')}</div></div>
 <div class="keyLine"><span>● Planned window</span><span class="mint">◆ Forecast finish</span><span class="amber">◆ Milestone</span><span>Drag a bar to move it or its right edge to change the deadline. Select a task to edit.</span></div>
 <div class="gantt"><div class="scrollPlan" style="width:${zoom*100}%;min-width:${780*zoom}px">
 <div class="runway"><div class="track"><i class="now" style="left:${x(today())}%"><b>Today</b></i>
 ${marks.map(d=>`<small style="left:${x(d)}%">${length>365?formatDate(d).slice(-8):formatDate(d).slice(0,-5)}</small>`).join('')}
 ${(p.milestones||[]).map((m,i)=>`<button class="gem" style="left:${x(m.due)+50/length}%" title="${esc(m.name)} · ${formatDate(m.due)}" onclick="editGate(${i})">◆</button>`).join('')}</div></div>
 ${p.tasks.map((t,i)=>{
 const due=dueOf(p,t),from=t.start||p.start||[today(),due].sort()[0],j=model.jobs.get(t)
 const tip=esc(t.name)+' · '+formatDate(from)+' → '+formatDate(due)+' · '+jobLabel(t)
 return `<div class="strip"><button class="stripName" onclick="task(${p.id},${i})">${avatar(t.owner)}<span>${esc(t.name)}<small>${t.value}% · ${t.start?'':'Auto start · '}${formatDate(due)}</small></span></button>
 <div class="track"><button class="beam ${t.value===100?'finished':isBlocked(p,t)?'stuck':''}" data-task="${i}" aria-label="${tip}" title="${tip}" style="left:${x(from)}%;width:${(daysBetween(from,due)+1)*100/length}%;--fill:${t.value}%"><b>${t.value}%</b><i></i></button>
 ${j?.finish?`<span class="pin ${j.finish>j.target?'red':'mint'}" title="${jobLabel(t)}" style="left:${x(j.finish)+50/length}%">◆</span>`:''}</div></div>`
 }).join('')}</div></div>
 <div class="row flightNav"><button class="link" onclick="task(${p.id})">+ Add task</button><button class="link" onclick="deliveryView='Milestones';delivery()">Waterfall milestones →</button></div>
 <div class="grid">${p.tasks.map((t,i)=>`<button class="panel body eta" onclick="task(${p.id},${i})"><strong>${esc(t.name)}</strong><small>${esc(people[t.owner][0])} · ${jobLabel(t)}</small>
 ${bar(t.value)}<small>${isBlocked(p,t)?esc(reasons(p,t)):t.value===100?'Done':model.jobs.get(t).remaining?hoursText(model.jobs.get(t).remaining)+' remaining':'Estimate needed'}</small></button>`).join('')}</div>`
}
function wireTimeline(p){
 const {length}=rangeFor(p)
 for(const beam of document.querySelectorAll('.beam')){
  const i=+beam.dataset.task,t=p.tasks[i]
  beam.onclick=e=>{if(e.detail===0)task(p.id,i)}
  beam.onpointerdown=e=>{
   if(e.button!==0)return
   const resize=e.target.tagName==='I',x=e.clientX,from=t.start||p.start||[today(),dueOf(p,t)].sort()[0]
   const width=beam.parentElement.clientWidth,base=parseFloat(beam.style.width)
   let offset=0
   beam.setPointerCapture(e.pointerId)
   beam.onpointermove=ev=>{
    offset=Math.round((ev.clientX-x)*length/width)
    if(resize)beam.style.width=Math.max(0,base+100*offset/length)+'%'
    else beam.style.transform='translateX('+offset*width/length+'px)'
    beam.querySelector('b').textContent=offset?formatDate(shiftDate(dueOf(p,t),offset)):t.value+'%'
   }
   beam.onpointercancel=()=>delivery()
   beam.onpointerup=()=>{
    beam.onpointermove=null
    delivery()
    if(!offset)return task(p.id,i)
    if(!/^\d{4}-/.test(shiftDate(dueOf(p,t),offset)))return alert('Keep dates inside the project window.')
    const change={start:resize?t.start:shiftDate(from,offset),due:shiftDate(dueOf(p,t),offset)}
    if(change.start&&(!/^\d{4}-/.test(change.start)||change.start<'0001-01-01'))return alert('Keep dates inside the project window.')
    const error=validateTask(p,i,{...t,...change})
    if(error)return alert(error)
    popup('Reschedule '+t.name,`<div class="scheduleBox"><small>New window</small><strong>${formatDate(change.start||p.start||from)} → ${formatDate(change.due)}</strong><small>This sets a fixed task deadline. Progress and milestones stay unchanged.</small></div>`,()=>{
     if(commitTask(p,i,change,'Timeline rescheduled'))done()
    },'Apply dates')
   }
  }
 }
}

function waterfall(p){
 const gates=p.milestones||[]
 return `<div class="row title"><h2>Waterfall milestones</h2><button class="primary" onclick="editGate()">+ Milestone</button></div>
 <p>Each milestone opens when every task in earlier milestones is done. Unassigned tasks run independently. Milestone dates are targets and leave task deadlines unchanged.</p>
 <div class="waterfall">${gates.map((m,i)=>{
  const tasks=m.ids.map(j=>p.tasks[j]),progress=completion(tasks)
  const locked=gates.slice(0,i).some(g=>g.ids.some(j=>p.tasks[j].value<100))
  const jobs=tasks.map(t=>model.jobs.get(t)).filter(Boolean)
  const eta=jobs.every(j=>j.finish)&&jobs.map(j=>j.finish).sort().pop()
  return `<article class="cycle"><div class="row"><div><small>◆ ${String(i+1).padStart(2,'0')} · ${progress===100?'Complete':locked?'Waiting for earlier work':'Open'}</small><h2>${esc(m.name)}</h2></div>
  <span class="dial" style="--progress:${progress}%"><strong>${progress}%</strong></span></div>
  <strong>Target ${formatDate(m.due)}</strong><small class="${eta>m.due?'red':''}">${progress===100?'All tasks done':eta?'Forecast '+formatDate(eta):'Forecast unavailable'} · ${timing(m.due,progress===100).timing}</small>
  ${m.ids.map(j=>`<button class="scope" onclick="task(${p.id},${j})">${esc(p.tasks[j].name)}<span>${p.tasks[j].value}%</span></button>`).join('')}
  <div class="row"><button class="link" onclick="editGate(${i})">Edit milestone</button><button class="mode" onclick="removeGate(${i})">Remove</button></div></article>`
 }).join('')||'<div class="cycle blank"><h2>Map your handoffs</h2><p>Group tasks into milestones such as Design approval, Playable build and Final review. Dates determine their order.</p></div>'}</div>
 <h3>Independent tasks</h3><div class="grid">${p.tasks.map((t,i)=>milestoneOf(p,i)?'':`<button class="panel body" onclick="task(${p.id},${i})">${esc(t.name)} · ${t.value}%</button>`).join('')||'All tasks assigned.'}</div>`
}
function editGate(i){
 const p=projects[deliveryId],gates=p.milestones||[],m=gates[i]
 popup(m?'Edit milestone':'New milestone',field('Milestone name','name',m?.name||'')+field('Target date','due',m?.due||p.due,'date')+
 `<small>Earlier milestones must finish before later tasks can advance. Project deadline · ${date(p)}</small>
 <div class="depList">${p.tasks.map((t,j)=>{
  const assigned=milestoneOf(p,j)
  return `<label><input type="checkbox" name="task${j}" ${assigned&&assigned!==m?'disabled':m?.ids.includes(j)?'checked':''}><span>${esc(t.name)}<small>${assigned?esc(assigned.name)+' · ':''}${t.value}% · ${formatDate(dueOf(p,t))}</small></span></label>`
 }).join('')||'Add tasks to the project first.'}</div>`,f=>{
  const next={name:f.name,due:f.due,ids:p.tasks.flatMap((_,j)=>f['task'+j]?[j]:[])}
  const list=gates.slice()
  list[i??list.length]=next
  list.sort((a,b)=>a.due.localeCompare(b.due))
  const error=gateIssue({...p,milestones:list})
  if(error)return alert(error)
  p.milestones=list
  record(p,m?'Milestone updated':'Milestone added',null,[next.name,formatDate(next.due),...next.ids.map(j=>p.tasks[j].name)].join(' · '))
  done()
 },'Save milestone')
}
function removeGate(i){
 const p=projects[deliveryId]
 if(confirm('Remove this milestone and its gate? The tasks will stay in the project.')){
  const [m]=p.milestones.splice(i,1)
  record(p,'Milestone removed',null,m.name);render()
 }
}
function workload(){
 const loads=model.loads
 return `<div class="row title"><h2>Studio workload</h2><small>${formatDate(shiftDate(today(),1))} – ${formatDate(model.until)} · ${loads.filter(l=>l.due>l.capacity).length} over capacity</small></div>
 <div class="grid">${loads.map((l,i)=>({l,i})).sort((a,b)=>(b.l.due-b.l.capacity)-(a.l.due-a.l.capacity)).map(({l,i})=>{
  const hot=l.due>l.capacity,percent=l.capacity?Math.round(100*l.scheduled/l.capacity):0
  return `<article class="cycle loadCard ${hot?'hot':''}"><div class="row">${member(i)}<span class="dial" style="--progress:${percent}%"><strong>${l.capacity?percent+'%':'—'}</strong></span></div>
  <small>${esc(people[i][1])} · ${l.hours} h/day</small>
  <h2>${hoursText(l.scheduled)} <small>scheduled / ${hoursText(l.capacity)} available</small></h2>
  <div class="allocation">${l.items.filter(j=>j.scheduled).map(j=>`<button title="${esc(j.p.name)} · ${esc(j.t.name)} · ${hoursText(j.scheduled)}" onclick="task(${j.p.id},${j.i})" style="width:${100*j.scheduled/l.capacity}%;background:hsl(${(j.p.id*67+249)%360} 78% 73%)"></button>`).join('')}</div>
  <p class="${hot?'amber':''}">${hoursText(l.due)} due${hot?' · '+hoursText(l.due-l.capacity)+' over capacity':''}${l.missing?' · '+l.missing+' unestimated':''}</p>
  <div class="row"><button class="link" onclick="showLoad(${i})">${l.items.length} open tasks →</button><button class="mode" onclick="setHours(${i})">Set hours</button></div></article>`
 }).join('')}</div>`
}
function showLoad(i){
 popup(people[i][0]+' · Workload',`<div class="scheduleBox"><small>Next 14 days · ${formatDate(model.until)}</small>${loadLabel(i)}<button class="link" onclick="setHours(${i})">Set daily capacity</button></div>
 ${model.loads[i].items.map(j=>`<button class="scope" onclick="task(${j.p.id},${j.i})"><span>${esc(j.t.name)}<small>${esc(j.p.name)} · Due ${formatDate(j.due)}</small><small>${jobLabel(j.t)} · ${hoursText(j.scheduled)} scheduled</small></span>${j.t.value}%</button>`).join('')||'<p>No open assignments.</p>'}`)
}
function setHours(i){
 popup(people[i][0]+' · Capacity',field('Focused hours per workday','hours',dailyHours(i),'number','step="0.25"').replace('999999999','24')+
 '<small>Shared across all projects. Set zero for no availability. Use Studio calendar for temporary leave.</small>',f=>{
  db.capacity??={};db.capacity[i]=+f.hours;done()
 })
}

// Evidence is attached to stable directory indices, never to display names.
const levels=['Junior','Mid-level','Senior','Lead','Principal','Director']
const difficulties=['Easy','Standard','Complex','Very complex']
const origins=['Assigned','Volunteered']
const optionsFor=items=>[['','Unspecified'],...items.map(x=>[x,x])]
function evidenceFields(t,existing){
 return `<details class="fold"><summary>Effort & revisions</summary>
 <div class="pairs">${select('Difficulty','difficulty',optionsFor(difficulties),t.difficulty||'')}
 ${select('How taken on','origin',optionsFor(origins),t.origin||'')}</div>
 ${field('Total actual hours for this assignment','actualHours',t.actualHours??'','number','step="0.25"').replace('required','').replace('min="0"','min="0.25"')}
 <small>Enter total time worked, including revisions. Reassigning starts a fresh time record.</small>
 ${existing?'<label class="revisionCheck"><input type="checkbox" name="revisionRound"> Log one revision round</label><small>Reopening a completed task already counts as one round. Routine edits and notes do not count.</small>':''}
 </details>`
}
function startEvidence(){
 db.evidenceSince??=nowISO()
 for(const p of projects)for(const [i,t] of p.tasks.entries()){
  if(t.baselineDue)continue
  t.baselineDue=dueOf(p,t)
  if(t.value!==100)continue
  const e=taskLog(p,i).find(e=>e.completedAt===t.completedAt&&e.value===100&&e.completedAt)
  const known=e&&e.owner===people[t.owner][0]&&people.filter(a=>a[0]===e.owner).length===1
  t.finished={owner:t.owner,at:known?t.completedAt:null,due:known?e.due:null,hours:known?e.hours:null,kind:e?.kind||t.kind,legacy:true}
 }
}
function trackTask(p,old,t,at,round){
 const reassigned=old&&old.owner!==t.owner
 if(reassigned){t.actualHours=null;t.origin=''}
 const previous=old&&dueOf(p,old),due=dueOf(p,t)
 if(!old||reassigned)t.baselineDue=due
 else t.baselineDue??=previous
 const revision=!!old&&(round||old.value===100&&t.value<100)
 const extension=!!old&&!reassigned&&old.value<100&&due>previous
 if(t.value!==100)t.finished=null
 else if(old?.value!==100)t.finished={owner:t.owner,at,due,baseline:t.baselineDue,hours:t.hours,kind:t.kind,difficulty:t.difficulty,origin:t.origin,actual:t.actualHours}
 else if(t.finished?.owner===t.owner)t.finished={...t.finished,kind:t.kind,difficulty:t.difficulty,origin:t.origin,actual:t.actualHours}
 return {ownerId:t.owner,revision,extension,previousDue:extension?previous:null}
}
function projectExtensions(p,next){
 if(next.due<=p.due)return []
 return p.tasks.flatMap((t,i)=>!t.due&&t.value<100?[{ownerId:t.owner,name:t.name,index:i,previousDue:p.due,due:next.due}]:[])
}
function median(values){
 if(!values.length)return null
 const sorted=values.slice().sort((a,b)=>a-b),mid=Math.floor(sorted.length/2)
 return (sorted[mid]+sorted[Math.floor((sorted.length-1)/2)])/2
}
function employeeMetrics(id,portfolio,activity,loads,staff){
 const rows=[],changes=[]
 for(const p of portfolio)for(const [index,t] of p.tasks.entries()){
  const f=t.value===100?t.finished:null
  if((f?.owner??t.owner)!==id)continue
  const day=f?.at?studioDay(f.at):null
  const delta=day&&f.due?daysBetween(day,f.due):null
  rows.push({p,index,t,f,delta,kind:f?f.kind:t.kind,difficulty:f?f.difficulty:t.difficulty,origin:f?f.origin:t.origin,
   hours:f?f.hours:t.hours,actual:f?f.actual??(t.owner===id?t.actualHours:null):t.actualHours})
 }
 for(const e of activity){
  if(e.ownerId===id&&(e.revision||e.extension))changes.push(e)
  for(const x of e.extensions||[])if(x.ownerId===id)changes.push({...x,at:e.at,extension:true})
 }
 const done=rows.filter(r=>r.f),timed=done.filter(r=>r.delta!==null)
 const measured=done.filter(r=>r.hours>0&&r.actual>0)
 const estimate=measured.reduce((n,r)=>n+r.hours,0),actual=measured.reduce((n,r)=>n+r.actual,0)
 const load=loads[id],level=staff[id][7]?.level
 const eligible=l=>l.capacity>0&&!l.missing&&l.items.some(j=>j.p.state!==3)
 const peers=loads.filter((l,i)=>i!==id&&eligible(l)&&(!level||staff[i][7]?.level===level))
 const ratio=l=>100*l.due/l.capacity
 const hard=l=>l.items.filter(j=>j.p.state!==3&&['Complex','Very complex'].includes(j.t.difficulty)).length
 const rated=l=>l.items.filter(j=>j.p.state!==3&&j.t.difficulty).length
 const mix=l=>100*hard(l)/rated(l)
 const comparable=peers.filter(rated)
 return {rows,done,timed,changes,measured,estimate,actual,
  early:timed.filter(r=>r.delta>0).length,exact:timed.filter(r=>r.delta===0).length,late:timed.filter(r=>r.delta<0).length,
  originalMiss:timed.filter(r=>r.f.baseline&&studioDay(r.f.at)>r.f.baseline&&r.delta>=0).length,
  revisions:changes.filter(e=>e.revision).length,extensions:changes.filter(e=>e.extension).length,
  utilization:eligible(load)?ratio(load):null,peer:median(peers.map(ratio)),peerCount:peers.length,level,complex:hard(load),rated:rated(load),typicalMix:median(comparable.map(mix)),mixCount:comparable.length}
}

function performancePanel(id){
 const m=employeeMetrics(id,projects,db.activity,model.loads,people)
 const rate=onTimeRate(m)
 const count=(key,value)=>m.rows.filter(r=>r[key]===value).length
 const tile=(title,value,caption)=>`<div class="evidenceTile"><small>${title}</small><b>${value}</b><small>${caption}</small></div>`
 const load=m.utilization,peer=m.peer
 const diff=load==null||peer==null?null:Math.round(load-peer)
 return `<section class="evidence"><div class="row"><h3>Delivery & effort</h3><small>All projects</small></div>
 <div class="deliveryRate"><span class="dial" style="--progress:${rate??0}%"><strong>${rate==null?'—':rate+'%'}</strong></span>
 <div><strong>${rate==null?'No dated finishes yet':'Delivered by deadline'}</strong>
 <small>${m.early} early · ${m.exact} on the day · ${m.late} late</small>
 <small>${m.timed.length} dated out of ${m.done.length} finished · ${m.rows.length-m.done.length} open</small></div></div>
 <div class="evidenceTiles">
 ${tile('Effort efficiency',m.actual?effortRate(m)+'%':'—',m.actual?hoursText(m.estimate)+' estimated / '+hoursText(m.actual)+' actual · '+m.measured.length+(m.measured.length===1?' task':' tasks'):'Add estimates and actual hours to finished tasks')}
 ${tile('Deadline extensions',m.extensions,m.originalMiss?m.originalMiss+' met a later date after missing the baseline':'Recorded deadline changes')}
 ${tile('Revision rounds',m.revisions,'Logged rounds and reopened tasks')}
 ${tile('Amendments',count('kind','Amend'),count('kind','Fix')+' fix tasks · open and finished')}
 </div>
 <div class="evidenceLoad"><strong>Demand · Next 14 days</strong><small>${loadLabel(id)}</small>
 ${load==null?'<small>Comparison needs active work, estimates and available hours.</small>':`<div class="row">Due hours / capacity <strong>${Math.round(load)}%</strong></div>${bar(load)}
 ${peer==null?'<small>No comparable colleagues yet.</small>':`<div class="row">${m.level?esc(m.level):'Studio'} median · ${m.peerCount} peers <strong>${Math.round(peer)}%</strong></div>${bar(peer)}
 <small>${diff===0?'At the median':Math.abs(diff)+' percentage points '+(diff>0?'above':'below')+' the median'}</small>`}`}
 ${m.rated?`<small class="complexShare">Complex or very complex · ${m.complex} of ${m.rated} rated open tasks${m.typicalMix==null?'':' · '+Math.round(m.typicalMix)+'% median across '+m.mixCount+' peers'}</small>`:''}
 </div>
 <div class="mix"><strong>Task mix · ${m.rows.length} tasks</strong>
 <small>${count('origin','Assigned')} assigned · ${count('origin','Volunteered')} volunteered · ${m.rows.filter(r=>!r.origin).length} unspecified</small>
 ${[...difficulties,'Unspecified'].map((d,i)=>{
  const items=m.rows.filter(r=>(r.difficulty||'Unspecified')===d)
  return items.length?`<div class="row"><span><i style="background:${['#6ee4bc','#88bcff','#b69eff','#ffca86','#999bac'][i]}"></i>${d}</span><small>${items.filter(r=>r.f).length} of ${items.length} done</small></div>`:''
 }).join('')}</div>
 <details><summary>Task evidence · ${m.rows.length}</summary>
 ${m.rows.map(({p,t,index,f,delta,actual,hours,difficulty,origin})=>`<button type="button" class="scope" onclick="task(${p.id},${index})"><span>${esc(t.name)}<small>${esc(p.name)} · ${esc(difficulty||'Difficulty unknown')} · ${esc(origin||'Source unknown')}</small>
 <small>${f?'Due '+formatDate(f.due)+' · '+(delta==null?'Timing unavailable':'Finished '+formatDate(studioDay(f.at))+' · '+(delta===0?'On date':Math.abs(delta)+'d '+(delta>0?'early':'late'))):'Due '+formatDate(dueOf(p,t))+' · '+status(p,t)}</small>
 <small>${hours?hoursText(hours)+' estimated':'Unestimated'} · ${actual?hoursText(actual)+' actual':'No actual hours'}</small></span>${t.value}%</button>`).join('')||'<p>No tasks yet.</p>'}
 </details>
 <details><summary>Revision & extension log · ${m.changes.length}</summary>
 ${m.changes.slice().reverse().map(e=>`<div class="moment"><small>${stamp(e.at)}</small><strong>${esc(e.name)}</strong>${e.revision?'Revision round':''}${e.extension?`<small>${formatDate(e.previousDue)} → ${formatDate(e.due)}</small>`:''}${e.reason?esc(e.reason):''}</div>`).join('')||'<p>No recorded changes.</p>'}</details>
 <details><summary>How to read these numbers</summary>
 <p>Each task counts once. The latest finish uses the owner and deadline at completion, in Kuala Lumpur time. Reopened work returns to open. Missing dates are excluded from the on-time rate.</p>
 <p>Effort efficiency divides total estimated hours at completion by total actual hours for finished tasks with both values. 100% matches the estimate. Higher means fewer hours than planned. Estimates can be inaccurate.</p>
 <p>Baseline dates start at rollout or handoff. Revisions and extensions are logged from ${formatDate(studioDay(db.evidenceSince))}. A project extension counts once for each unfinished task following that deadline.</p>
 <p>Demand compares known due hours with available hours, excluding holds. Peers need capacity, active work and complete estimates. Set seniority in Edit profile to compare within a level. Difficulty and assignment source are entered in Edit task.</p>
 <p>Client changes, scope and estimation quality affect these figures. They do not change the manual rating.</p></details></section>`
}

const attendanceNames={Work:'Work',AL:'Annual leave',MC:'Medical leave',Leave:'Leave'}
function attendance(id,day=today()){
 const entry=db.exceptions?.find(e=>e.owner===id&&e.start<=day&&day<=e.end)
 return entry?entry.type||'Leave':'Work'
}
// Replace only the selected days. Preserve closures, other people and adjacent days.
function changeAttendance(dates,owner,type,start,end){
 const next=[]
 for(const e of dates){
  if(e.owner!==owner||e.end<start||e.start>end){next.push(e);continue}
  if(e.start<start)next.push({...e,end:shiftDate(start,-1)})
  if(e.end>end)next.push({...e,start:shiftDate(end,1)})
 }
 if(type!=='Work')next.push({owner,type,start,end})
 return next.sort((a,b)=>a.start.localeCompare(b.start))
}
function attendanceBadge(i){
 const code=attendance(i)
 return `<button type="button" class="attendance mark${code}" onclick="editAttendance(${i})" aria-label="Change status for ${esc(people[i][0])}, currently ${attendanceNames[code]}" title="${attendanceNames[code]} · Edit schedule"><i></i>${code} <span>⌄</span></button>`
}
function editAttendance(i){
 const current=attendance(i)
 const dates=(db.exceptions||[]).filter(e=>e.owner===i&&e.end>=today())
 popup(people[i][0]+' · Availability',`<small>Today · ${formatDate(today())} · Kuala Lumpur</small>
 <div class="availabilityChoices">${['Work','AL','MC'].map(code=>`<label class="mark${code}"><input type="radio" required name="code" value="${code}" ${code===current?'checked':''}><strong>${code}</strong><small>${code==='Work'?'Regular schedule':attendanceNames[code]}</small></label>`).join('')}</div>
 <div class="pairs dates">${field('From','start',today(),'date')}${field('Through','end',today(),'date')}</div>
 <small>Replaces these dates only. Work clears personal leave. Weekends and studio closures still apply. Leave changes availability, not task progress or the review rating.</small>
 ${dates.length?`<strong>Current and upcoming leave</strong>${dates.map(e=>`<button type="button" class="scope" onclick="this.form.elements.start.value='${e.start}';this.form.elements.end.value='${e.end}';this.form.elements.code.value='${e.type||''}'">${attendanceNames[e.type||'Leave']}<small>${formatDate(e.start)} – ${formatDate(e.end)}</small></button>`).join('')}`:''}`,f=>{
  if(f.start>f.end)return alert('End date must be on or after the start.')
  db.exceptions=changeAttendance(db.exceptions||[],i,f.code,f.start,f.end)
  done()
 },'Save status')
}

let comparePeople=true,attendanceFilter='All',peopleOrder='name',peopleLevel='All'
const pinnedPeople=new Set()
function teamPage(){
 const counts={Work:0,AL:0,MC:0,Leave:0}
 people.forEach((_,i)=>counts[attendance(i)]++)
 if(!counts.Leave&&attendanceFilter==='Leave')attendanceFilter='All'
 $('main').innerHTML=`<div class="row title"><h1>People</h1>
 <div class="switcher"><button aria-pressed="${comparePeople}" onclick="comparePeople=true;teamPage()">Performance</button><button aria-pressed="${!comparePeople}" onclick="comparePeople=false;teamPage()">Directory</button></div>
 <button class="primary" onclick="staff()">${icon('plus')}Add person</button></div>
 <div class="presenceBar"><button aria-pressed="${attendanceFilter==='All'}" onclick="attendanceFilter='All';teamPage()">All staff <b>${people.length}</b></button>
 ${Object.keys(counts).filter(k=>k!=='Leave'||counts[k]).map(k=>`<button class="mark${k}" aria-pressed="${attendanceFilter===k}" onclick="attendanceFilter='${k}';teamPage()"><i></i>${k==='Work'||k==='Leave'?k:k+' · '+attendanceNames[k]} <b>${counts[k]}</b></button>`).join('')}</div>
 <div class="row tools teamTools"><label class="search">${icon('search')}<input type="search" placeholder="Name, role or department" value="${esc(query)}" oninput="query=this.value;teamCards()"></label>
 ${select('Level','levelFilter',[['All','All levels'],...levels.map(x=>[x,x]),['Unknown','Unspecified']],peopleLevel).replace('<select','<select onchange="peopleLevel=this.value;teamCards()"')}
 ${comparePeople?select('Sort by','order',[['name','Directory order'],['rate','On time'],['efficiency','Effort efficiency'],['done','Tasks finished'],['load','Demand'],['revisions','Revisions'],['extensions','Extensions']],peopleOrder).replace('<select','<select onchange="peopleOrder=this.value;teamCards()"'):''}
 <button class="link" onclick="teamGuide()">How to read this ↗</button></div>
 <div id="matchCount"></div><section id="list" class="grid staffCards"></section>`
 teamCards()
}
function teamGuide(){
 popup('Team comparison',`<div class="scheduleBox"><strong>Availability today</strong><p>Work is the default schedule, not live attendance. AL is annual leave. MC is medical leave. Select a status to edit dates. Older leave stays unclassified until edited.</p>
 <strong>All recorded tasks</strong><p>On time includes early finishes and finishes on the deadline. Only dated completions count. Effort efficiency divides estimated hours by actual hours for finished tasks with both values. Higher means fewer hours than estimated. A dash means insufficient data.</p>
 <strong>Next 14 days</strong><p>Demand compares hours due with available hours. Missing estimates prevent a full comparison. Complex counts rated open tasks outside holds. Sorting puts higher values first and unknowns last. Pin people to bring their cards together.</p>
 <small>Leave, review ratings and delivery measures are separate. Use fictional staff data only. Anyone with access to this browser can view it.</small></div>`)
}
function pinEmployee(i){
 if(pinnedPeople.has(i))pinnedPeople.delete(i)
 else pinnedPeople.add(i)
 teamCards()
}
function teamCards(){
 const list=[]
 people.forEach((person,i)=>{
  const r=person[7]||{}
  if(peopleLevel!=='All'&&peopleLevel!==(r.level||'Unknown'))return
  if(attendanceFilter!=='All'&&attendanceFilter!==attendance(i))return
  if(![...person.slice(0,4),r.employeeId,r.department,r.level].join(' ').toLowerCase().includes(query.trim().toLowerCase()))return
  const m=comparePeople?employeeMetrics(i,projects,db.activity,model.loads,people):null
  const scores=m?{rate:onTimeRate(m),efficiency:effortRate(m),load:m.utilization,done:m.done.length,revisions:m.revisions,extensions:m.extensions}:{}
  list.push({i,m,scores})
 })
 if(comparePeople)list.sort((a,b)=>Number(pinnedPeople.has(b.i))-Number(pinnedPeople.has(a.i))||(b.scores[peopleOrder]??-1)-(a.scores[peopleOrder]??-1))
 $('#matchCount').innerHTML=`<small>${list.length} of ${people.length} people · ${comparePeople?'All projects · All recorded tasks':'Availability today'}</small>${comparePeople&&pinnedPeople.size?'<button class="link" onclick="pinnedPeople.clear();teamCards()">Unpin all</button>':''}`
 $('#list').innerHTML=list.map(comparisonCard).join('')||'<p>No matching employees.</p>'
}
const onTimeRate=m=>m.timed.length?Math.round(100*(m.early+m.exact)/m.timed.length):null
const effortRate=m=>m.actual?Math.round(100*m.estimate/m.actual):null
function comparisonCard({i,m,scores}){
 const [name,role]=people[i],l=model.loads[i],pin=pinnedPeople.has(i)
 const heading=`<div class="row personHead"><button onclick="profile(${i})">${avatar(i)}<span><strong>${esc(name)}</strong><small>${esc(role)}${people[i][7]?.level?' · '+esc(people[i][7].level):''}</small></span></button>${attendanceBadge(i)}</div>`
 if(!m)return `<article class="panel staffCard">${heading}<small>14 days · ${loadLabel(i)}</small></article>`
 const percent=v=>v==null?'—':Math.round(v)+'%'
 const number=(label,n)=>`<span><b>${n}</b><small>${label}</small></span>`
 return `<article class="panel staffCard ${pin?'pinned':''}">${heading}
 <div class="scorePair"><div><small>On time</small><b>${percent(scores.rate)}</b><small>${m.timed.length} dated</small></div>
 <div><small>Efficiency</small><b>${percent(scores.efficiency)}</b><small>${m.measured.length} measured</small></div>
 <div><small>Finished</small><b>${m.done.length}<em> / ${m.rows.length}</em></b><small>${m.rows.length-m.done.length} open</small></div></div>
 <div class="finishStrip" aria-hidden="true">${m.rows.map(r=>`<i class="${r.f?'closed':''}"></i>`).join('')}</div>
 <div class="resultBand">${number('Early',m.early)}${number('On date',m.exact)}${number('Late',m.late)}${number('Extended',m.extensions)}</div>
 <div class="resultBand">${number('Amend',m.rows.filter(r=>r.kind==='Amend').length)}${number('Fix',m.rows.filter(r=>r.kind==='Fix').length)}${number('Revisions',m.revisions)}${number('Complex',m.rated?m.complex+'/'+m.rated:'—')}</div>
 <small class="sourceMix">${m.rows.filter(r=>r.origin==="Assigned").length} assigned · ${m.rows.filter(r=>r.origin==="Volunteered").length} volunteered · ${m.rows.filter(r=>!r.origin).length} unknown</small>
 <div class="teamDemand"><div class="row"><small>Demand · 14 days</small><strong>${l.due>l.capacity?'Over capacity':percent(scores.load)}</strong></div>
 ${bar(scores.load??0)}<small>${hoursText(l.due)} due / ${hoursText(l.capacity)} available${l.missing?' · '+l.missing+' unestimated':''}</small></div>
 <div class="row"><button class="link" aria-expanded="false" onclick="inlineEvidence(${i},this)">Task mix & details</button><button class="mode" aria-pressed="${pin}" onclick="pinEmployee(${i})">${pin?'Unpin':'Pin'}</button></div>
 <div id="mix${i}"></div></article>`
}
function inlineEvidence(i,button){
 const el=$('#mix'+i)
 el.innerHTML=el.childElementCount?'':performancePanel(i)
 button.setAttribute('aria-expanded',!!el.childElementCount)
 button.textContent=el.childElementCount?'Hide details':'Task mix & details'
}

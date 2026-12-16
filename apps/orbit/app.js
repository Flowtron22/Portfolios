const $=s=>document.querySelector(s), dialog=$('dialog')
const icons={
 Today:'M3 4h18v16H3z M3 9h18 M10 9v11 M13 14l2 2 4-4',
 Delivery:'M3 3v18h18M7 6h7M10 11h10M14 16h5',
 'Task List':'M9 5h12M9 12h12M9 19h12M2 4l2 2 3-4M2 11l2 2 3-4M2 18l2 2 3-4',
 'Scrum Master':'M3 5h18v13H9l-6 4zM7 10h10M7 14h6',
 Projects:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 People:'M15 21v-2a6 5 0 0 0-13 0v2 M12 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0 M16 4q6 3 0 6 M18 15q4 1 4 6',
 Budgets:'M20 8H5a2 2 0 0 1 0-4h13v4 M3 6v13q0 2 2 2h15V8 M21 12h-6v5h6z',
 alert:'M11 4Q12 2 13 4L22 19Q23 21 21 21H3Q1 21 2 19Z M12 9v5m0 3v.2',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6',
 date:'M3 5h18v16H3z M7 3v4 M17 3v4 M3 10h18',
 plus:'M12 5v14 M5 12h14', close:'M5 5l14 14M19 5L5 19',
 cube:'M12 2l9 5v10l-9 5-9-5V7z M3 7l9 5 9-5 M12 12v10',
 folder:'M2 5h8l2 3h10l-2 12H2z'}
const icon=k=>`<svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" fill="none"><path d="${icons[k]}"/></svg>`
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const money=v=>'RM '+v.toLocaleString('en-MY'), sum=(a,key)=>a.reduce((n,p)=>n+p[key],0)
const states=['On track','At risk','Blocked','On hold','Complete']
const roster=[
['FadzilNasharuddin','Producer','Planning, Leadership','Studio operations',9200, ''],
['Aina Ismail','Art Director','Concept art, Lighting','Visual development',9800,'Paper Moon'],
['Kai Tan','Game Designer','Unity, Prototyping','Systems design',6700,'Sunfall'],
['Dev Rao','Lead Engineer','C++, Unreal','Rendering',11800,'Paper Moon'],
['Sofia Lim','Animator','Maya, Rigging','Creature motion',5800,'Wild Hearts'],
['Nadia Aziz','3D Artist','Blender, Substance','Environment art',6100,'Paper Moon'],
['Ben Chong','Sound Designer','Wwise, Foley','Interactive audio',5400,'Sunfall'],
['Zara Ali','QA Lead','Automation, Jira','Release testing',6800,'Wild Hearts'],
['Ian Lee','Engineer','C#, Unity','Gameplay',7200,'Sunfall'],
['Sam Wong','UI Artist','Figma, Motion','Interface design',5500,'Paper Moon'],
['Rina Noor','Writer','Dialogue, Ink','Narrative design',5100,'Wild Hearts'],
['Eli Chan','Technical Artist','Houdini, GLSL','Shaders',8200,'Sunfall']]
const seed=[
['Nova Frontier','Production',0,420,285,45,[1,3,5,6,7,11],[100,90,70,28],'Orbital station lighting'],
['Midnight Circuit','Beta testing',1,280,249,18,[2,3,7,8,9],[100,100,84,48],'Frame rate below target'],
['Elderwood','Pre-production',0,190,54,90,[1,2,4,10],[80,40,20,0],'Forest encounter prototype'],
['Sands of Sol','Production',2,240,198,30,[2,5,8,10,11],[100,60,32,0],'Awaiting publisher approval'],
['Blue Horizon','Prototype',3,120,23,120,[4,6,8],[60,20,0,0],'Paused pending funding'],
['Skybound','Polish',0,350,290,25,[1,4,5,7,9,11],[100,100,96,72],'Final release review']]
const key='orbit.studio.v1'
let db=JSON.parse(localStorage.getItem(key))||{people:roster,requests:[],projects:seed.map(([name,phase,state,b,s,d,team,values,note],id)=>{
 const start=shiftDate(today(),-14)
 return {id,name,phase,state,budget:b*1000,spent:s*1000,start,due:shiftDate(today(),d),team,note,tasks:values.map((value,i)=>({hours:[8,24,24,8][i],due:i===3?'':shiftDate(today(),Math.floor(d*[.15,.45,.75][i])),name:['Design brief','Build playable scene','Art & audio pass','Quality review'][i],owner:team[i%team.length],value}))}
})}
const {people,projects,requests}=db
initWorkflow()
syncTeams()
startHistory()
startEvidence()
const save=()=>{
 try{localStorage.setItem(key,JSON.stringify(db))}
 catch{ $('footer').textContent='Storage full or disabled. Latest changes are only available until you reload.'; $('footer').className='warning' }
}
const bar=value=>`<div class="bar"><div style="width:${Math.min(100,value)}%"></div></div>`
const avatar=i=>`<img class="face" src="${people[i][6]||`assets/${i%12}.svg`}" alt="${esc(people[i][0])}">`
const member=i=>`<button class="person" onclick="profile(${i})">${avatar(i)}${esc(people[i][0])}</button>`
const badge=p=>`<span class="badge c${p.state}"><i></i>${states[p.state]}</span>`
const cover=p=>`<div class="cover" style="--x:${p.id%2*100}%;--y:${Math.floor(p.id%6/2)*50}%">${badge(p)}</div>`
const date=p=>formatDate(p.due)
let tab='Today',filter=-1,query='',space=false,cleanup
function go(name){tab=name;filter=-1;query='';space=false;render();window.scrollTo(0,0)}
// The directory supplies studio headcount. Membership is unique within
// each project and includes every task owner, even in older saved projects.
function syncTeams(){
 for(const project of projects){
  const members=new Set()
  for(const id of [...project.team,...project.tasks.map(task=>task.owner)]){
   if(Number.isInteger(id)&&people[id])members.add(id)
  }
  project.team=[...members]
 }
}
function render(){
 syncTeams()
 refreshForecast()
 save()
 studioClock()
 $('nav').innerHTML=['Today','Projects','Task List','Scrum Master','Delivery','People','Budgets'].map(n=>`<button class="${tab==n?'active':''}" onclick="go('${n}')">${icon(n)}${n}${n=='Budgets'&&requests.some(r=>r.status=='Pending')?`<span class="pending">${requests.filter(r=>r.status=='Pending').length} pending</span>`:''}</button>`).join('')
 if(tab==='Today'){cleanup?.();cleanup=null;return producerDesk()}
 if(tab==='People'){cleanup?.();cleanup=null;return teamPage()}
 if(tab==='Delivery'){cleanup?.();cleanup=null;return delivery()}
 if(tab=='Task List'||tab=='Scrum Master'){
  cleanup?.();cleanup=null
  return tab=='Task List'?taskList():scrum()
 }
 if(space&&tab=='Projects'){cleanup?.();cleanup=null;studio();return}
 let b=sum(projects,'budget'),s=sum(projects,'spent')
 let stats=[['folder','Total projects',projects.length,"go('Projects')"],['People','Studio employees',people.length,"go('People')"],['alert','Needs attention',projects.filter(risk).length,"tab='Projects';filter=-2;query='';render()"],['Budgets','Budget used',b?Math.round(s/b*100)+'%':'—',"go('Budgets')"]]
 $('main').innerHTML=`<div class="row title"><h1>${tab=='Projects'?'Studio overview':'Studio budgets'}</h1><button class="primary" onclick="${tab=='Projects'?'edit()':'request()'}">${icon('plus')}${tab=='Projects'?'New project':'Request budget'}</button></div>
 <section class="stats">${stats.map(([k,label,v,action])=>`<button onclick="${action}"><span class="symbol">${icon(k)}</span><span>${label}<b>${v}${k=='Budgets'?`<small>${money(s)} of ${money(b)}</small>`:''}</b></span></button>`).join('')}</section>
 ${tab=='Budgets'?finance():`<div class="row tools">${tab=='Projects'?`<div class="filters">${['All projects',...states].map((v,i)=>`<button class="${filter==i-1?'selected':''}" onclick="filter=${i-1};render()">${i?`<i class="c${i-1}"></i>`:''}${v}</button>`).join('')}${filter==-2?'<button class="selected" onclick="filter=-1;render()">Needs attention ×</button>':''}</div>`:''}
 <label class="search">${icon('search')}<input type="search" placeholder="Search ${tab.toLowerCase()}" value="${esc(query)}" oninput="query=this.value;list()"></label>
 ${tab=='Projects'?`<button class="mode" onclick="chooseOffice(-1)">${icon('cube')}3D view</button>`:''}</div><section id="list"></section>`}`
 list()
}
function list(){
 cleanup?.();cleanup=null
 if(tab=='Budgets')return
 let match=n=>n.toLowerCase().includes(query.trim().toLowerCase())
 let items=projects.filter(p=>match(p.name+' '+p.client)&&(filter==-1||filter==p.state||filter==-2&&risk(p)))
 let el=$('#list');el.className='grid'
 if(!items.length){el.innerHTML='<p>No matches found.</p>';return}

 el.innerHTML=items.map(p=>`<article class="panel card" onclick="detail(${p.id})">${cover(p)}
 <div class="body"><div class="row"><h2><button onclick="event.stopPropagation();detail(${p.id})">${esc(p.name)}</button></h2><button title="Edit project" onclick="event.stopPropagation();edit(${p.id})">•••</button></div>
 <div class="client">${esc(p.client)}</div><div class="row info">${esc(p.phase)} <span>${icon('date')}${date(p)}</span></div>${projectPulse(p)}${deliveryLink(p)}
  ${filter==-2?`<p class="reason">${esc(p.note)} ${esc(p.tasks.filter(t=>isBlocked(p,t)||late(p,t)).map(t=>t.name+' · '+(reasons(p,t)||'Overdue')).join(" · "))} ${p.spent>p.budget?money(p.spent-p.budget)+' over budget':''}</p>`:''}
 <div class="row progress">Progress <strong>${pct(p)}%</strong></div>${bar(pct(p))}
 <div class="row bottom"><div class="stack">${p.team.slice(0,3).map(i=>`<button title="${esc(people[i][0])}" onclick="event.stopPropagation();profile(${i})">${avatar(i)}</button>`).join('')}${p.team.length} assigned</div>
 <span class="${p.spent>p.budget?'red':''}">${icon('Budgets')}${money(p.spent)} / ${p.budget.toLocaleString('en-MY')}</span></div></div></article>`).join('')
}

let back=[]
function popup(title,body,submit,action='Save'){
 const previous=dialog.innerHTML,handler=dialog.onsubmit
 if(dialog.open)back.push(()=>{dialog.innerHTML=previous;dialog.onsubmit=handler})
 else back=[]
 dialog.innerHTML=`<div class="row"><h2>${esc(title)}</h2><button aria-label="Close" onclick="dialog.close()">${icon('close')}</button></div>${back.length?'<button class="link" onclick="back.pop()()">← Back</button>':''}<form>${body}${submit?`<button class="primary">${action}</button>`:''}</form>`
 dialog.querySelectorAll('button:not(.primary)').forEach(b=>b.type='button')
 dialog.onsubmit=e=>{e.preventDefault();if(submit)submit(Object.fromEntries(new FormData(e.target)))}
 dialog.showModal();dialog.scrollTop=0
}
function done(id){dialog.close();render();if(id!=null)detail(id)}
const field=(label,k,v='',type='text',extra='')=>`<label>${label}<input required name="${k}" type="${type}" value="${esc(v)}" ${type==='date'?'min="0001-01-01" max="9999-12-31"':type=='number'?'min="0" max="999999999"':type=='text'?'pattern=".*\\S.*" maxlength="90"':''} ${extra}></label>`
const select=(label,k,opts,v)=>`<label>${label}<select name="${k}">${opts.map(([id,n])=>`<option value="${id}" ${id==v?'selected':''}>${esc(n)}</option>`).join('')}</select></label>`
function edit(id){
 let p=projects[id]||{name:'',phase:'Planning',state:0,due:'',budget:0,spent:0,team:[],tasks:[],note:''}
 popup(id==null?'New project':'Edit project',field('Project name','name',p.name)+field('Client','client',p.client??'Internal')+field('Stage','phase',p.phase)+select('Status','state',states.map((n,i)=>[i,n]),p.state)+scheduleFields(p)+field('Approved budget (RM)','budget',p.budget,'number')+field('Spent to date (RM)','spent',p.spent,'number')+`<label>Production update<input name="note" value="${esc(p.note)}" maxlength="240"></label>${picker(p)}`,f=>{
 let team=[...picked]
 let index=id??projects.length
 const next={...p,start:f.start,id:index,client:f.client,name:f.name,phase:f.phase,due:f.due,note:f.note,state:+f.state,budget:+f.budget,spent:+f.spent,team,tasks:p.tasks}
 const error=validateProject(next)
 if(error)return alert(error)
 const at=nowISO()
 if(id==null)next.createdAt=at
 if(next.state!==4)next.completedAt=null
 else if(p.state!==4)next.completedAt=at
 delete next.previousState
 projects[index]=next
 record(next,id==null?'Project created':'Project updated',null,'',undefined,{extensions:projectExtensions(p,next)})
 if(id==null){filter=-1;query=''}
 done(index)
 })
}
function detail(id){
 let p=projects[id]
 popup(p.name,`${cover(p)}<div class="row"><strong>${esc(p.client)}</strong><button class="link" onclick="openTasks(${id})">Task List →</button></div><div class="row">${esc(p.phase)}<button class="link" onclick="edit(${id})">Edit project</button></div>
 ${esc(p.note)}${projectSchedule(p)}${deliveryLink(p)}${projectSprints(p)}<div class="row"><h3 data-total>Project progress · ${pct(p)}%</h3><button class="link" onclick="task(${id})">+ Add task</button></div>${bar(pct(p))}
 ${p.tasks.map((t,i)=>`<section class="task"><div class="row"><button class="link" onclick="task(${id},${i})">${esc(t.name)}${isBlocked(p,t)?" · Blocked":""}</button>${member(t.owner)}</div>${taskMeta(p,t)}<div class="row"><input aria-label="${esc(t.name)} progress" type="range" style="--filled:${t.value}%" value="${t.value}" oninput="previewProgress(${id},${i},this)" onchange="changeProgress(${id},${i},+this.value)"> <output>${t.value}%</output></div></section>`).join('')}
 <div class="row"><h3>Project team · ${p.team.length} assigned</h3><button class="link" onclick="chooseOffice(${p.id})">View team in 3D →</button></div><div class="checks">${p.team.map(member).join('')}</div>
 <div class="row"><h3>Budget</h3><button class="link" onclick="request(${id})">Request funds</button></div>${cost(p)}${historyPanel(p)}`)
}
function previewProgress(id,i,slider){
 const percent=completion(projects[id].tasks.map((t,j)=>i===j?{...t,value:+slider.value}:t))
 slider.style.setProperty('--filled',slider.value+'%')
 slider.nextElementSibling.textContent=slider.value+'%'
 const total=dialog.querySelector('[data-total]')
 total.textContent='Project progress · '+percent+'%'
 total.parentElement.nextElementSibling.firstElementChild.style.width=percent+'%'
}
function changeProgress(id,i,v){
 const p=projects[id],t=p.tasks[i]
 const scroll=dialog.scrollTop
 if(v!==t.value&&commitTask(p,i,{value:v},'Progress changed'))render()
 dialog.close();detail(id);dialog.scrollTop=scroll
 dialog.querySelectorAll('input[type=range]')[i]?.focus({preventScroll:true})
}
function staff(i){
 popup('Employee profile',['Full name','Position','Skills','Expertise','Monthly salary (RM)','Previous credits'].map((n,j)=>j===1?positionPicker(people[i]?.[1]):field(n,j,people[i]?.[j]??'',j==4?'number':'text').replace('required name="5"','name="5"')).join('')+employeeFields(i)+'<label>Portrait (optional)<input type="file" name="photo" accept="image/png,image/jpeg,image/webp"></label>',async f=>{
 let portrait=people[i]?.[6]
 if(f.photo.size){
  try{
   const image=await createImageBitmap(f.photo)
   const canvas=document.createElement('canvas')
   canvas.width=canvas.height=192
   const size=Math.min(image.width,image.height)
   canvas.getContext('2d').drawImage(image,(image.width-size)/2,(image.height-size)/2,size,size,0,0,192,192)
   portrait=canvas.toDataURL('image/jpeg',.86)
   image.close()
  }catch{return alert('Choose a readable PNG, JPEG or WebP portrait.')}
 }
 people[i??people.length]=[f[0],f[1]==='__custom__'?f.customPosition.trim():f[1],f[2],f[3],+f[4],f[5],portrait,employeeData(f)];if(i===0)accountLabel();done()
 })
}
function cost(p){
 let left=p.budget-p.spent
 return `<div class="${left<0?'red':''}">${money(p.spent)} spent of ${money(p.budget)}${bar(p.budget?100*p.spent/p.budget:p.spent?100:0)}${money(Math.abs(left))} ${left<0?'over budget':'remaining'}</div>`
}
function request(id){
 popup('Budget request',select('Project','id',projects.map(p=>[p.id,p.name]),id)+field('Additional funds (RM)','amount','','number').replace('min="0"','min="1"')+field('Reason','reason'),f=>{
 requests.unshift({id:+f.id,amount:+f.amount,reason:f.reason,status:'Pending',submittedAt:nowISO()});record(projects[f.id],'Funding requested',null,f.reason+' · '+money(+f.amount));dialog.close();go('Budgets')
 },'Submit request')
}
function decide(i,status){
 let r=requests[i]
 if(r.status!='Pending')return
 r.status=status;r.decidedAt=nowISO();if(status=='Approved')projects[r.id].budget+=r.amount;record(projects[r.id],'Funding '+status.toLowerCase(),null,r.reason+' · '+money(r.amount));render()
}
function finance(){
 return `<h2>Funding requests</h2>${requests.map((r,i)=>`<div class="row panel body"><span>${esc(projects[r.id].name)} · ${money(r.amount)}<small>${esc(r.reason)}</small><small>Submitted ${stamp(r.submittedAt)}${r.decidedAt?' · '+r.status+' '+stamp(r.decidedAt):''}</small></span>${r.status=='Pending'?`<button onclick="decide(${i},'Declined')">Decline</button><button class="primary" onclick="decide(${i},'Approved')">Approve</button>`:r.status}</div>`).join('')||'<p>No funding requests yet.</p>'}<h2>Project spending</h2><div class="grid">${projects.map(p=>`<button class="panel body" onclick="detail(${p.id})"><h3>${esc(p.name)}</h3>${cost(p)}</button>`).join('')}</div>`
}
function accountLabel(){
 $('#account').innerHTML=avatar(0)+'<span>'+esc(people[0][0])+'<small>'+esc(people[0][1])+'</small></span>'
}
accountLabel()
render()

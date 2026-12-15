// Offline clalt scene modules, loaded only when the office is opened.
// See assets/CLALT-LICENSE.txt and assets/CREDITS.txt.
let kitReady, officeProject=-1, officeFloor=0, officePaused=matchMedia('(prefers-reduced-motion: reduce)').matches
const officeColors=['#9674ee','#ec855d','#48ba91','#dca642','#489bdc','#d570ab','#519caa','#afb4c8']
const activities={Working:'#5be8b4',Pending:'#ffbe5c',Relaxing:'#c1a1ff',Lunch:'#74ceff',Walking:'#f9abce',AL:'#9abaff',MC:'#ff91af',Leave:'#ccc'}
async function loadStudio(){
 if(!window.officeKit)await new Promise((ok,fail)=>{
  const script=document.createElement('script')
  script.src='assets/clalt.js';script.onload=ok;script.onerror=fail;document.head.append(script)
 })
 const urls={}
 try{
  for(const [file,source] of officeKit.modules){
   const code=source.replace(/@orbit\/([\w./-]+\.js)/g,(_,key)=>urls[key])
   urls[file]=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
  }
  const kit={}
  const modules=['vendor/three/three.module.min','js/assets','js/agent','js/stage','js/scene/plan','js/scene/items','js/scene/dynamic','js/scene/deck','js/scene/shell','js/scene/backdrop','js/agentShadow','js/dispose']
  await Promise.all(modules.map(async file=>{
   kit[file.split('/').pop()]=await import(urls[file+'.js'])
  }))
  await kit.assets.loadAll()
  return kit
 }finally{Object.values(urls).forEach(url=>URL.revokeObjectURL(url))}
}

// Give each person one desk, seating the least flexible people first.
function officeGroups(){
 const teams=projects.filter(p=>officeProject<0?p.state!==4:p.id===officeProject)
 const groups=teams.map(p=>({p,ids:[]}))
 const spare={ids:[]}
 const choices=people.map((_,id)=>({id,options:groups.filter(g=>g.p.team.includes(id))}))
 choices.sort((a,b)=>a.options.length-b.options.length)
 for(const {id,options} of choices){
  if(!options.length){if(officeProject<0)spare.ids.push(id);continue}
  // Fill a free desk on another assigned team before opening an extra cubicle.
  const score=g=>Math.floor(g.ids.length/2)*10+g.ids.length*2+(g.p.tasks.some(t=>t.owner===id&&t.value<100)?0:3)+(g.p.state===3?1:0)
  options.sort((a,b)=>score(a)-score(b))
  options[0].ids.push(id)
 }
 if(officeProject<0&&spare.ids.length>1)groups.push({ids:spare.ids.splice(1)})
 const blocks=groups.flatMap(g=>{
  const result=[]
  for(let i=0;i<Math.max(1,g.ids.length);i+=2)result.push({p:g.p,ids:g.ids.slice(i,i+2)})
  return result
 })
 const floors=Math.max(1,Math.ceil(blocks.length/6))
 officeFloor=Math.min(officeFloor,floors-1)
 const rooms=blocks.slice(officeFloor*6,officeFloor*6+6)
 if(officeFloor===0&&spare.ids.length)rooms.push({...spare,lobby:true})
 return {rooms,floors}
}
function chooseOffice(id){
 if(dialog.open)dialog.close()
 tab='Projects';space=true;officeProject=id;officeFloor=0
 render();window.scrollTo(0,0)
}
function studio(){
 const {rooms,floors}=officeGroups()
 const ids=rooms.flatMap(g=>g.ids)
 const rosterGroups=Array.from(new Set(rooms.map(g=>g.p))).map(p=>({p,ids:rooms.filter(g=>g.p===p).flatMap(g=>g.ids)}))
 const title=g=>g.p?.name||'Studio staff'
 const selected=projects[officeProject]
 const scope=selected?selected.team.length+' assigned to '+esc(selected.name):people.length+' studio employees'
 function teamSummary(g){
  if(!g.p)return '<small>No active project assigned</small>'
  const others=g.p.team.filter(id=>!g.ids.includes(id))
  const here=officeProject<0?'seated here':'on this floor'
  return `<div class="row assignmentCount"><span>${g.p.team.length} assigned · ${g.ids.length} ${here}</span>
  ${officeProject<0?`<button class="link" onclick="chooseOffice(${g.p.id})">View team →</button>`:''}</div>
  ${others.length?`<div class="otherSeats"><small>${officeProject<0?'Seated elsewhere':'On other floors'} · ${others.length}</small>${others.map(member).join('')}</div>`:''}`
 }
 const shade=g=>officeColors[(g.p?.id??7)%officeColors.length]
 const main=$('main')
 main.innerHTML=`<div class="row studioTitle"><div><h1>Studio floor</h1><small>${scope} · ${ids.length} on this floor</small></div>
 <div class="row"><select aria-label="Show project team" onchange="chooseOffice(+this.value)"><option value="-1">Whole studio · ${people.length}</option>${projects.map(p=>`<option value="${p.id}" ${p.id===officeProject?'selected':''}>${esc(p.name)} · ${p.team.length} assigned</option>`).join('')}</select>
 ${floors>1?`<select aria-label="Floor" onchange="officeFloor=+this.value;render()">${Array.from({length:floors},(_,i)=>`<option value="${i}" ${i===officeFloor?'selected':''}>Floor ${i+1}</option>`).join('')}</select>`:''}
 <button class="mode" onclick="space=false;render()">${icon('Projects')}Project cards</button></div></div>
 <div class="seatNote">${selected?'Project view shows everyone assigned to this project.':'Each employee has one desk. People can work on multiple projects.'} Bars show work completed. Countdowns use calendar days to the next unfinished deadline. Team (T) shows project progress when no tasks are assigned. An orange outline marks people over capacity in the next 14 days. Select a person for workload and forecasts. Activities are simulated.</div>
 <section class="room panel"><div class="row roomTools"><div class="legend"></div><div class="row controls">
 <button id="pause">${officePaused?'Play':'Pause'}</button><button id="front">Front</button><button id="top">Top</button><button id="minus" aria-label="Zoom out">−</button><button id="plus" aria-label="Zoom in">+</button><button id="fit">Fit</button></div></div>
 <div class="officeView"><div class="loading">Preparing the studio…</div></div></section>
 <div class="row studioTitle"><small>Drag to rotate · Shift-drag to pan · Scroll to zoom · Select a project sign to see its team</small></div>
 <div class="grid staffList">${rosterGroups.map(g=>`<div class="panel bay" style="--bay:${shade(g)}"><div class="row"><h3>${esc(title(g))}</h3>${g.p?`<button class="link" onclick="detail(${g.p.id})">Project →</button>`:''}</div>
 ${teamSummary(g)}${g.ids.map(i=>`<div class="staffStatus"><button class="employee" onclick="profile(${i})">${avatar(i)}<span>${esc(people[i][0])}<small>${esc(people[i][1])}</small></span><span id="state${i}" class="activity"></span></button>${pendingControl(i)}</div>`).join('')||'<p>No one seated</p>'}</div>`).join('')}</div>
 <p class="credit">Office adapted from <a href="https://github.com/dhitalkamal/clalt" target="_blank" rel="noopener">clalt by Kamal Dhital</a> · Models by Kenney</p>`
 const host=$('.officeView')
 let stopped=false,release
 cleanup=()=>{stopped=true;release?.()}
 kitReady??=loadStudio()
 kitReady.then(async kit=>{
  await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)))
  if(!stopped)release=drawOffice(kit,host,rooms,title,shade)
 }).catch(e=>{
  console.error(e);kitReady=null
  if(!stopped)host.innerHTML='<p>Could not load the 3D room. Check that WebGL is enabled and the assets folder is present. Profiles are available below.</p>'
 })
}
function drawOffice(kit,host,rooms,title,shade){
 const T=kit['three.module.min'],view=kit.stage
 const canvas=document.createElement('canvas')
 const loading=host.querySelector('.loading')
 host.classList.add('preparing')
 host.append(canvas)
 const stage=view.createStage(canvas),{renderer,camera,scene}=stage
 stage.sun.shadow.mapSize.set(2048,2048)
 kit.agentShadow.setStaticShadows(true)
 renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true
 const layout=structuredClone(officeKit.layout)
 layout.furniture=layout.furniture.filter(f=>f.x>=28||f.x<4&&f.z>=6)
 layout.rooms=layout.rooms.filter(r=>r.x>=28||r.id==='lobby')
 const add=(item,x,z,id)=>layout.furniture.push({id:id||'extra'+layout.furniture.length,item,x,z,rot:0,level:0})
 const seats=[],occupied=new Map(),labels=[],actors=[]
 rooms.forEach((g,j)=>{
  const x=g.lobby?0:4+j%3*8,z=g.lobby?1:1+Math.floor(j/3)*9
  const tag='team'+j
  const room={id:tag,type:'cabins',x,z,w:g.lobby?4:8,d:4,level:0,label:title(g)}
  layout.rooms.push(room)
  g.anchor=[x+room.w/2,z+4.84]
  for(let k=0;k<(g.lobby?1:2);k++){
   const id=tag+'seat'+k
   add('cabin',x+4*k,z,id)
   const person=g.ids[k]
   if(person==null)continue
   const s={id:'employee'+person,account:tag,seed:person+1,role:'worker',project:title(g),name:people[person][0],state:'busy',tint:parseInt(shade(g).slice(1),16)}
   occupied.set(id,s);seats.push({id,s,person,project:g.p})
  }
 })
 for(const [item,x,z] of [['plant',4,18],['tv-cabinet',5,18],['printer-table',7,18],['plant',9,18],['plant',19,18],['rack',20,18],['rack',21,18],['rack',22,18],['plant',23,18],['lamp-floor',25,18],['plant',27,18],['plant',27,8],['plant',4,8],['plant',11,8],['plant',19,8],['plant',34,18],['plant',43,18]])add(item,x,z)
 const L=kit.plan.compile(layout,officeKit.catalog)
 // The lounge occupies the front strip outside the paths to the cafe.
 function furnish(name,x,z,yaw=0,scale=1){
  const obj=kit.assets.furniture(name,{scale})
  obj.position.set(L.X(x),.012,L.Z(z));obj.rotation.y=yaw;scene.add(obj)
 }
 furnish('rugRectangle',14.4,18.3,0,1.45)
 furnish('loungeSofa',14.4,17.65,0,1.18)
 furnish('loungeChair',11.85,18.2,1.1)
 furnish('loungeChair',16.95,18.2,-1.1)
 furnish('tableCoffee',14.4,19.05)
 furnish('pottedPlant',10.8,17.45,0,1.2)
 furnish('pottedPlant',18.1,17.45,0,1.2)
 furnish('bookcaseOpen',29,19,Math.PI)
 furnish('bookcaseOpen',31,19,Math.PI)
 furnish('bookcaseClosed',33,19,Math.PI)
 scene.background=new T.Color(0x242634)
 renderer.toneMappingExposure=.78
 scene.environmentIntensity=.34
 stage.sun.intensity=2.35
 // A shallow plinth and a single batched parquet surface under the glass cabins.
 const slab=new T.Mesh(new T.BoxGeometry(L.W+.12,.36,L.D+.12),new T.MeshStandardMaterial({color:0x80614c}))
 slab.position.y=-.19;scene.add(slab)
 const planks=new T.InstancedMesh(new T.BoxGeometry(1.99,.005,.24),new T.MeshStandardMaterial({roughness:.86}),480)
 const m=new T.Matrix4()
 for(let i=0;i<480;i++){
  planks.setMatrixAt(i,m.makeTranslation(-11+i%12*2,.002,-4.875+Math.floor(i/12)*.25))
  planks.setColorAt(i,new T.Color([0xb48e72,0xb58d70,0xb39176,0xab856b,0xb89076][(i*11+Math.floor(i/12)*7)%5]))
 }
 planks.receiveShadow=true;scene.add(planks)
 const shell=kit.shell.buildShell(L),builder=kit.items.makeBuilder(),hotRef={until:0}
 scene.add(shell,kit.deck.buildDeck(L))
 for(const it of L.items)if(!it.def.tags.includes('seat')){
  const h=kit.items.placeItem(it,builder,hotRef)
  if(h)scene.add(h)
 }
 const dynamic=kit.dynamic.buildDynamic(L,occupied,key=>parseInt(shade(rooms[+key.slice(4)]).slice(1),16))
 scene.add(dynamic.group)
 const walls=[]
 scene.traverse(o=>{if(o.userData.cut)walls.push(o)})
 function label(name,cls,fn){
  const el=document.createElement(fn?'button':'span')
  el.className=cls;el.textContent=name;if(fn)el.onclick=fn
  host.append(el);return el
 }
 for(const g of rooms){
  if(officeProject>=0&&g!==rooms[0])continue
  if(officeProject>=0)g.anchor[0]=4+4*Math.min(3,rooms.length)
  const el=label(g.p?title(g)+' · '+g.p.team.length+' assigned':title(g),'projectSign',g.p?()=>chooseOffice(officeProject===g.p.id?-1:g.p.id):null)
  if(g.p&&officeProject<0){
   const seated=document.createElement('small')
   el.textContent=title(g)
   seated.textContent=g.p.team.length+' assigned · '+g.ids.length+' here'
   el.append(seated)
  }
  el.title=title(g)+(g.p?' · '+g.p.team.length+' assigned':'')
  el.style.setProperty('--bay',shade(g))
  labels.push({el,pos:new T.Vector3(L.X(g.anchor[0]),.06,L.Z(g.anchor[1]))})
 }
 for(const [name,x,y,z] of [['Review room',32,1.4,8.2],['Meeting room',40,1.4,8.2],['Café',32,.1,17],['Games',40,.1,17]]){
  labels.push({el:label(name,'zoneTag'),pos:new T.Vector3(L.X(x),y,L.Z(z))})
 }
 const env={hotRef,agents:new Map(),occupant:key=>actors.find(a=>a.spot?.name===key)}
 for(const {id,s,person,project} of seats){
  const slot=L.seatSlot(L.itemById.get(id))
  const a=new kit.agent.Agent(s,scene,slot,kit.assets.CHARACTERS[(person^1)%12])
  useMonitorSheet(T,a.screenTex)
  a.scale=1;a.rig.scale.setScalar(1);a.L=L;a.env=env;a.sit();a.tag.visible=false
  a.person=person;a.model.traverse(o=>o.userData.employee=person)
  a.label=label(people[person][0].split(' ')[0],'workerTag',()=>profile(person))
  if(a.label.textContent.length>11){
   a.label.classList.add('longTag')
   a.label.textContent=a.label.textContent.replace(/([a-z])([A-Z])/g,'$1\n$2')
  }
  a.project=project
  a.tagName=a.label.textContent
  a.row=$('#state'+person)
  actors.push(a);env.agents.set(s.id,a)
 }

 // Keep the progress readout in the existing HTML tag, outside WebGL.
 function refreshTag(a,day){
  const p=a.project
  const tag=a.label
  let description='No active project'
  a.away=attendance(a.person,day)
  if(a.away==='Work')a.away=''
  tag.textContent=a.tagName+(a.away?' · '+a.away:'')
  if(p){
   const info=employeeProgress(p,a.person,day)
   tag.classList.add('hasProgress')
   tag.style.setProperty('--deadline',info.color)
   const percent=info.hasTasks?info.percent+'%':'—'
   tag.innerHTML=`<span class="tagLine"><span class="tagName">${esc(a.tagName)}</span><span class="tagPct">${percent}</span></span>
    <span class="tagTrack"><span style="width:${info.percent}%"></span></span>
    <span class="tagTime">${info.team&&info.hasTasks?'Team · ':''}${info.timing}</span>
    <span class="tagShort">${info.team&&info.hasTasks?'T · ':''}${info.timing.replace(' left','').replace('Due today','Today').replace(' late','!')}</span>`
   description=[p.name,info.summary,info.due,info.timing,assignmentForecast(p,a.person)].join(' · ')
  }
  tag.classList.toggle('hotLoad',model.loads[a.person].due>model.loads[a.person].capacity)
  if(p&&a.away)for(const line of tag.querySelectorAll('.tagTime,.tagShort'))line.textContent=a.away
  a.progressDescription=description+' · Next 14 days · '+loadLabel(a.person)
  tagTitle(a)
 }
 function tagTitle(a){
  a.label.title=[people[a.person][0],a.status,a.progressDescription].filter(Boolean).join(' · ')
  a.label.setAttribute('aria-label',a.label.title)
 }
 let tagDay=today()
 for(const a of actors)refreshTag(a,tagDay)
 function refreshDay(){
  const current=today()
  if(current===tagDay)return
  tagDay=current
  for(const a of actors)refreshTag(a,tagDay)
  tick(0);invalidate()
 }
 document.addEventListener('studio-day',refreshDay)
 const legend=$('.legend'),pause=$('#pause'),presets={top:$('#top'),front:$('#front')}
 let time=0,frame,last=0,width,height,drag,turn=0,next=6
 function send(a,lunch,instant){
  if(a.away||db.pendingPeople[a.person])return
  const spot=L.groups[lunch?'table':'bag'][0]
  const plan={steps:[{act:spot.act,spot:spot.name,dur:lunch?14:19}]}
  a.s.state='idle';a.activity=lunch?'Lunch':'Relaxing'
  if(instant)a.instantBreak(plan,0)
  else{a.planOffer=plan;a.nextBreakAt=0}
 }
 if(actors.length>=8){send(actors[4],true,true);send(actors[7],false,true)}
 function applyStatus(a){
  const pending=!!db.pendingPeople[a.person]
  // A manual change takes precedence, even during a break or a walk.
  a.path=a.plan=a.planOffer=a.spot=a.curSpot=a.activity=null
  a.hideProps()
  a.s.state=pending?'needs-you':'busy'
  if(pending&&a.slot.stand?.length)a.instantStand()
  else a.sit()
 }
 for(const a of actors)if(db.pendingPeople[a.person])applyStatus(a)
 function statusChanged(event){
  const a=actors.find(a=>a.person===event.detail)
  if(!a)return
  applyStatus(a)
  tick(0)
  invalidate()
 }
 function tick(dt){
  time+=dt
  if(time>=next&&actors.length){
   const a=actors[turn%actors.length]
   if(a.mode==='seated'&&a.s.state==='busy'){
    const lunch=turn%2===0
    if(!actors.some(b=>b.activity===(lunch?'Lunch':'Relaxing')))send(a,lunch,false)
   }
   next=time+10;turn++
  }
  let dirty=false
  for(const a of actors){
   if(!a.away||!a.status)a.update(dt,time,a.slot,L,env)
   if(a.activity&&!a.plan&&!a.planOffer&&a.mode==='seated'){a.activity=null;a.s.state='busy'}
   const status=a.away||(db.pendingPeople[a.person]?'Pending':a.mode==='walking'?'Walking':a.mode==='leisure'?a.activity||'Relaxing':'Working')
   if(status!==a.status){
    a.status=status;dirty=true;a.label.style.setProperty('--status',activities[status])
    tagTitle(a)
    a.row.style.color=activities[status];a.row.textContent=status
   }
  }
  if(dirty||!legend.childElementCount)legend.innerHTML=`<strong>On floor · ${actors.length}</strong>`+Object.entries(activities).filter(([name])=>!['AL','MC','Leave'].includes(name)||actors.some(a=>a.away===name)).map(([name,c])=>`<span><i style="background:${c}"></i>${name} ${actors.filter(a=>a.status===name).length}</span>`).join('')
  for(const fn of builder.ticks)fn(time)
 }
 const v=new T.Vector3(),ray=new T.Raycaster()
 function position(el,pos){
  v.copy(pos).project(camera)
  const transform='translate('+Math.round((1+v.x)*width/2)+'px,'+Math.round((1-v.y)*height/2)+'px) translate(-50%,-50%)'
  if(el._lastTransform!==transform){el.style.transform=transform;el._lastTransform=transform}
  const hidden=v.z>1||v.z< -1
  if(el.hidden!==hidden)el.hidden=hidden
 }
 function draw(){
  const density=width*stage.base.dist/stage.view.dist
  for(const preset of ['front','top']){
   const active=stage.view.az===0&&stage.view.el===view.PRESETS[preset]
   const control=presets[preset]
   if(control.getAttribute('aria-pressed')!==String(active))control.setAttribute('aria-pressed',String(active))
  }
  host.classList.toggle('compactTags',density<1150)
  host.classList.toggle('smallMap',density<670)
  host.classList.toggle('miniTags',density<960)
  host.classList.toggle('tinyMap',density<465)
  for(const o of walls){
   const {x,z,nx,nz}=o.userData.cut
   o.visible=(camera.position.x-x)*nx+(camera.position.z-z)*nz<0
  }
  updateDisplays()
  renderer.render(scene,camera)
  if(loading.isConnected){loading.remove();host.classList.remove('preparing')}
  for(const item of labels)position(item.el,item.pos)
  for(const a of actors){
   a.bones.head.getWorldPosition(v);v.y+=.39
   position(a.label,v);a.label.style.translate='0 '+(density<960?(a.project?-21:-12):a.project?-35:-20)+'px'
  }
 }
 function fit(full=false){
  width=host.clientWidth;height=host.clientHeight
  if(!width||!height)return
  renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix()
  view.frameRoom(stage,L.W,L.D,camera.aspect)
  view.setPreset(stage,'top')
  if(!full&&officeProject<0&&width<650){stage.view.target.set(-4.6,.52,-1);stage.view.dist*=.54}
  if(!full&&officeProject>=0&&rooms.length){
   const cols=Math.min(3,rooms.length)
   stage.view.target.set(L.X(4+4*cols),.54,L.Z(rooms.length>3?7.5:3.4))
   stage.view.dist=Math.max(rooms.length>3?16:8,(cols*4+1.4)/(.48*camera.aspect))
  }
  view.applyView(stage);invalidate()
 }
 // Pointer and wheel events can arrive faster than the display refreshes.
 // Queue one draw for all camera changes, including while paused.
 let ready=false,disposed=false,visible=true,invalid=false,interactingUntil=0
 function schedule(){
  if(ready&&!disposed&&!frame&&visible&&!document.hidden)frame=requestAnimationFrame(animate)
 }
 function invalidate(){
  invalid=true
  interactingUntil=performance.now()+180
  schedule()
 }
 function animate(now){
  frame=0
  if(!visible||document.hidden)return
  const moving=!officePaused&&!dialog.open
  const step=moving&&now-last>=(now<interactingUntil?16:32)
  if(step){tick(Math.min(.15,(now-last)/1000));last=now}
  if(step||invalid){draw();invalid=false}
  if(moving)schedule()
 }
 function play(){
  cancelAnimationFrame(frame);frame=0;last=performance.now()
  pause.textContent=officePaused?'Play':'Pause'
  if(!officePaused||invalid)schedule()
 }
 const visibility=new IntersectionObserver(([entry])=>{
  visible=entry.isIntersecting
  play()
 })
 visibility.observe(host)
 document.addEventListener('office-status',statusChanged)
 dialog.addEventListener('close',play)
 pause.onclick=()=>{officePaused=!officePaused;play()}
 document.addEventListener('visibilitychange',play)
 $('#fit').onclick=()=>fit(true)
 for(const k of ['top','front'])$('#'+k).onclick=()=>{view.setPreset(stage,k);invalidate()}
 const zoom=(factor,x=0,y=0)=>{view.zoomAt(stage,new T.Vector2(x,y),factor);invalidate()}
 $('#plus').onclick=()=>zoom(.76);$('#minus').onclick=()=>zoom(1.32)
 canvas.onwheel=e=>{e.preventDefault();zoom(e.deltaY>0?1.12:.89,2*e.offsetX/width-1,1-2*e.offsetY/height)}
 canvas.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY,moved:false};canvas.setPointerCapture(e.pointerId)}
 canvas.onpointermove=e=>{
  if(!drag)return
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y
  if(!drag.moved&&Math.hypot(dx,dy)<4)return
  drag={x:e.clientX,y:e.clientY,moved:true}
  if(e.shiftKey||e.pointerType==='touch')view.pan(stage,dx,dy)
  else view.orbit(stage,dx,dy)
  invalidate()
 }
 canvas.onpointercancel=()=>drag=null
 canvas.onpointerup=e=>{
  if(drag&&!drag.moved){
   ray.setFromCamera({x:2*e.offsetX/width-1,y:1-2*e.offsetY/height},camera)
   const hit=ray.intersectObjects(actors.flatMap(a=>[a.model,a.rig]),true)[0]?.object
   const who=hit?.userData.employee??hit?.userData.agent?.person
   if(who!=null)profile(who)
  }
  drag=null
 }
 tick(.1)
 batchOffice(T,scene,actors,walls)
 const releaseEffects=batchOfficeEffects(T,scene,actors)
 const updateDisplays=batchDisplays(T,scene,actors)
 ray.layers.enable(1);fit();play()
 // Let the driver link shaders without blocking input during the first draw.
 const warmed=(async()=>{
  await new Promise(resolve=>requestAnimationFrame(resolve))
  if(disposed)return
  try{
   await renderer.compileAsync(scene,camera)
  }catch(error){console.warn('Using normal shader initialization',error)}
  if(disposed)return
  ready=true
  invalidate()
 })()
 const observer=new ResizeObserver(()=>{if(width!==host.clientWidth||height!==host.clientHeight)fit()});observer.observe(host)
 return ()=>{
  disposed=true
  document.removeEventListener('office-status',statusChanged)
  document.removeEventListener('studio-day',refreshDay);observer.disconnect();visibility.disconnect();dialog.removeEventListener('close',play);cancelAnimationFrame(frame);document.removeEventListener('visibilitychange',play)
  // The compiler polls the WebGL context until linking finishes.
  warmed.then(()=>{
   releaseEffects();actors.forEach(a=>a.dispose());kit.dispose.disposeTree(scene);scene.environment?.dispose()
   planks.dispose();stage.sun.shadow.dispose();renderer.dispose();renderer.forceContextLoss()
  })
 }
}

// Bake static parts into a few vertex-coloured meshes. Keep the source
// objects on a picking-only layer so desk clicks still find their owners.
function batchOffice(T,scene,actors,walls){
 const dynamic=new Set(actors.flatMap(a=>[a.model,a.flair]))
 const desks=new Set(actors.map(a=>a.detail))
 const batches=new Map()
 scene.updateMatrixWorld(true)
 function visit(obj,cut){
  if(!obj.visible||dynamic.has(obj)||(obj.userData.tick&&!desks.has(obj)))return
  cut=obj.userData.cut||cut
  const mat=obj.material
  if(obj.isMesh&&!obj.isInstancedMesh&&!obj.isSkinnedMesh&&(mat?.isMeshStandardMaterial||mat?.isMeshBasicMaterial)&&!mat.map&&!mat.transparent&&!mat.vertexColors&&!mat.emissive?.getHex()&&obj.geometry.index){
   const key=[mat.type,mat.toneMapped,cut?.nx,cut?.nz,mat.roughness,mat.metalness,mat.side,obj.castShadow,obj.receiveShadow].join()
   if(!batches.has(key))batches.set(key,{cut,objects:[]})
   batches.get(key).objects.push(obj)
  }
  for(const child of obj.children)visit(child,cut)
 }
 visit(scene)
 for(const {cut,objects} of batches.values()){
  if(objects.length<3)continue
  const first=objects[0],material=first.material.clone()
  material.vertexColors=true;material.color.set(0xffffff)
  const positions=[],normals=[],colors=[],indices=[]
  const v=new T.Vector3(),matrix=new T.Matrix3()
  for(const obj of objects){
   const geo=obj.geometry,offset=positions.length/3
   const {position,normal}=geo.attributes
   const {r,g,b}=obj.material.color
   matrix.getNormalMatrix(obj.matrixWorld)
   for(let i=0;i<position.count;i++){
    v.fromBufferAttribute(position,i).applyMatrix4(obj.matrixWorld)
    positions.push(v.x,v.y,v.z)
    v.fromBufferAttribute(normal,i).applyNormalMatrix(matrix)
    normals.push(v.x,v.y,v.z);colors.push(r,g,b)
   }
   for(const index of geo.index.array)indices.push(offset+index)
   obj.layers.set(1)
  }
  const geo=new T.BufferGeometry()
  for(const [key,data] of [['position',positions],['normal',normals],['color',colors]])geo.setAttribute(key,new T.Float32BufferAttribute(data,3))
  geo.setIndex(indices)
  const mesh=new T.Mesh(geo,material)
  mesh.castShadow=first.castShadow;mesh.receiveShadow=first.receiveShadow
  if(cut){mesh.userData.cut=cut;walls.push(mesh)}
  scene.add(mesh)
 }
}

// Each monitor selects a frame of one shared texture. No per-frame canvas
// uploads or mipmap regeneration, even when the camera is zoomed in.
let monitorSheet
function useMonitorSheet(T,screen){
 const states=['busy','idle','needs-you','ended'],cols=8,w=192,h=120
 if(!monitorSheet){
  const sheet=document.createElement('canvas')
  sheet.width=w*cols;sheet.height=h*states.length
  const ctx=sheet.getContext('2d')
  states.forEach((state,row)=>{
   for(let col=0;col<cols;col++){
    screen.last=-1
    screen.draw(state,col*.24)
    ctx.drawImage(screen.canvas,col*w,row*h,w,h)
   }
  })
  monitorSheet=new T.CanvasTexture(sheet)
  monitorSheet.colorSpace=T.SRGBColorSpace
 }
 const tex=screen.tex
 tex.source=monitorSheet.source
 tex.repeat.set(1/cols,1/states.length)
 screen.canvas=screen.ctx=null
 screen.draw=(state,time)=>{
  const col=(Math.floor(time*5)+screen.seed)%cols
  tex.offset.set(col/cols,1-(states.indexOf(state)+1)/states.length)
 }
}

// Each group shares geometry and a shading model. A four-component colour
// attribute lets each instance keep its own animated opacity and tint.
function batchOfficeEffects(T,scene,actors){
 const batches=[]
 function group(sources,planes=false){
  const items=sources.filter(Boolean)
  if(items.length<2)return
  const first=items[0]
  const geometry=planes?new T.PlaneGeometry(1,1):first.geometry.clone()
  const material=first.material.clone()
  material.color.set(0xffffff)
  material.vertexColors=true
  material.opacity=1
  const rgba=new T.InstancedBufferAttribute(new Float32Array(items.length*4),4)
  rgba.setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('color',rgba)
  const mesh=new T.InstancedMesh(geometry,material,items.length)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled=false
  mesh.renderOrder=first.renderOrder
  scene.add(mesh)
  for(const item of items)item.layers.set(1)
  batches.push({items,mesh,rgba,planes})
 }
 const lights=[]
 for(const a of actors){
  lights.push(a.deskGlow)
  a.detail.traverse(o=>{
   if(o.isMesh&&o.material.map===a.deskGlow.material.map&&o.material.blending===T.AdditiveBlending)lights.push(o)
  })
 }
 group(lights,true)
 group(actors.flatMap(a=>a.keys))
 group(actors.flatMap(a=>a.ring.children))
 group(actors.map(a=>a.groundRing))
 group(actors.map(a=>a.blob))
 const matrix=new T.Matrix4(),scale=new T.Vector3()
 // Three updates world transforms before this hook. Read them here so
 // moving shadows and status indicators stay aligned in the same frame.
 scene.onBeforeRender=()=>{
  for(const {items,mesh,rgba,planes} of batches){
   let n=0
   for(const o of items){
    if(!o.visible||o.material.opacity<=0)continue
    let parent=o.parent
    while(parent&&parent.visible)parent=parent.parent
    if(parent)continue
    const {color,opacity}=o.material
    rgba.setXYZW(n,color.r,color.g,color.b,opacity)
    matrix.copy(o.matrixWorld)
    if(planes){
     const {width,height}=o.geometry.parameters
     matrix.scale(scale.set(width,height,1))
    }
    mesh.setMatrixAt(n++,matrix)
   }
   mesh.count=n
   mesh.instanceMatrix.needsUpdate=rgba.needsUpdate=true
  }
 }
 return ()=>{for(const {mesh} of batches)mesh.dispose()}
}

// All desk displays already share an atlas. Draw their fixed quads in one
// call and only move the UVs when a monitor changes its animation frame.
function batchDisplays(T,scene,actors){
 if(actors.length<2)return ()=>{}
 const material=actors[0].screenMat.clone()
 const atlas=material.map=material.map.clone()
 atlas.offset.set(0,0);atlas.repeat.set(1,1)
 const positions=[],indices=[],uv=new T.BufferAttribute(new Float32Array(actors.length*8),2)
 uv.setUsage(T.DynamicDrawUsage)
 const v=new T.Vector3()
 for(const a of actors){
  const plane=a.screenPlane,geo=plane.geometry,offset=positions.length/3
  for(let i=0;i<geo.attributes.position.count;i++){
   v.fromBufferAttribute(geo.attributes.position,i).applyMatrix4(plane.matrixWorld)
   positions.push(v.x,v.y,v.z)
  }
  for(const index of geo.index.array)indices.push(offset+index)
  plane.layers.set(1)
 }
 const geometry=new T.BufferGeometry()
 geometry.setIndex(indices)
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geometry.setAttribute('uv',uv)
 scene.add(new T.Mesh(geometry,material))
 return ()=>{
  let changed=false
  for(let i=0;i<actors.length;i++){
   const a=actors[i],{offset,repeat}=a.screenTex.tex,src=a.screenPlane.geometry.attributes.uv
   const start=i*4
   if(uv.getX(start)===offset.x&&uv.getY(start)===offset.y+repeat.y)continue
   for(let k=0;k<4;k++)uv.setXY(start+k,offset.x+src.getX(k)*repeat.x,offset.y+src.getY(k)*repeat.y)
   changed=true
  }
  if(changed)uv.needsUpdate=true
 }
}

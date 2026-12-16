import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const source=readFileSync(new URL('../apps/orbit/schedule.js',import.meta.url),'utf8')
function setup(){
 const db={activity:[],exceptions:[]}
 const p={id:0,name:'Demo',team:[0,1],state:0,start:'2026-12-01',due:'2026-12-31',tasks:[
  {owner:0,name:'A',hours:3,value:0,due:'2026-12-17'},
  {owner:0,name:'B',hours:1,value:100}
 ]}
 const context=vm.createContext({document:{addEventListener(){},querySelector(){return this}},setInterval(){},
  db,p,states:['On track'],people:[['A'],['B']],alert(){}})
 vm.runInContext(source,context)
 vm.runInContext(readFileSync(new URL('../apps/orbit/delivery.js',import.meta.url),'utf8'),context)
 vm.runInContext(readFileSync(new URL('../apps/orbit/planning.js',import.meta.url),'utf8'),context)
 vm.runInContext(readFileSync(new URL('../apps/orbit/performance.js',import.meta.url),'utf8'),context)
 vm.runInContext(readFileSync(new URL('../apps/orbit/desk.js',import.meta.url),'utf8'),context)
 return {db,p,...context,reviewKey:vm.runInContext('reviewKey',context),studioDay:vm.runInContext('studioDay',context)}
}
test('Midnight in Kuala Lumpur and inclusive deadlines',()=>{
 const s=setup()
 assert.equal(s.studioDay('2026-12-15T15:59:59Z'),'2026-12-15')
 assert.equal(s.studioDay('2026-12-15T16:00:00Z'),'2026-12-16')
 assert.equal(s.timing('2026-12-15',false,'2026-12-15').timing,'Due today')
 assert.equal(s.timing('2026-12-15',false,'2026-12-16').timing,'1d late')
})
test('Workdays exclude overlapping leave, closures and weekends once',()=>{
 const {db,workdays}=setup()
 db.exceptions=[{owner:0,start:'2026-12-17',end:'2026-12-20'},{owner:-1,start:'2026-12-18',end:'2026-12-21'}]
 assert.equal(workdays('2026-12-22',0,'2026-12-15'),2)
 assert.equal(workdays('2026-12-22',1,'2026-12-15'),3)
})
test('Shared progress, inherited deadlines and team fallback',()=>{
 const {p,completion,employeeProgress}=setup()
 assert.equal(completion(p.tasks),25)
 const team=employeeProgress(p,1,'2026-12-15')
 assert.equal(team.team,true)
 assert.equal(team.percent,25)
 assert.equal(team.timing,'2d left')
 p.tasks[0].due=''
 delete p.tasks[1].hours
 assert.equal(employeeProgress(p,0,'2026-12-15').timing,'16d left')
 assert.equal(completion(p.tasks),50)
 assert.equal(completion([{hours:1000,value:100},{hours:1,value:99}]),99)
 assert.equal(completion([]),0)
})
test('Invalid windows, circular dependencies and premature completion are rejected',()=>{
 const {p,validateTask,validateProject,commitTask}=setup()
 assert.ok(validateTask(p,0,{...p.tasks[0],due:'2027-01-01'}))
 assert.ok(validateProject({...p,state:4}))
 p.tasks[1].value=0
 p.tasks[1].deps=[0]
 assert.equal(commitTask(p,0,{deps:[1]},'Edit'),false)
 assert.equal(commitTask(p,1,{value:1},'Edit'),false)
 assert.equal(commitTask(p,0,{value:100},'Edit'),true)
 assert.equal(commitTask(p,1,{value:100},'Edit'),true)
 assert.equal(commitTask(p,0,{value:0},'Edit'),false)
 assert.equal(validateProject({...p,state:4}),undefined)
})
test('Revision snapshots survive renames and reopening',()=>{
 const {p,db,commitTask,projectSnapshot}=setup()
 const snapshot=projectSnapshot(p)
 commitTask(p,0,{value:100},'Daily Scrum')
 const finished=p.tasks[0].completedAt
 assert.ok(finished&&p.tasks[0].actualStart)
 commitTask(p,0,{name:'New A'},'Edit')
 assert.equal(p.tasks[0].completedAt,finished)
 commitTask(p,0,{value:95},'Edit')
 assert.equal(p.tasks[0].completedAt,null)
 assert.equal(db.activity[0].completedAt,finished)
 assert.equal(db.activity[0].name,'A')
 assert.equal(snapshot.percent,25)
 assert.equal(snapshot.tasks[0].value,0)
})

test('Sprint scheduling guards dates, overlapping work and project sign-off',()=>{
 const {p,sprintIssue,validateProject,sprintAt}=setup()
 const s={start:'2026-12-01',end:'2026-12-14',name:'One',ids:[0]}
 assert.equal(sprintIssue(p,s),undefined)
 assert.ok(sprintIssue(p,{...s,end:'2026-12-29'}))
 assert.ok(sprintIssue(p,{...s,ids:[]}))
 p.sprints=[s]
 assert.equal(sprintAt(p,'2026-12-14'),s)
 assert.equal(sprintAt(p,'2026-12-15'),undefined)
 assert.ok(sprintIssue(p,{...s,ids:[1]}))
 assert.ok(sprintIssue(p,{...s,start:'2026-12-15',end:'2026-12-28'}))
 assert.ok(validateProject({...p,start:'2026-12-02'}))
 s.closed='2026-12-14T09:10:00Z'
 assert.equal(sprintIssue(p,{...s,start:'2026-12-15',end:'2026-12-28'}),undefined)
})
test('Kanban changes update live sprint progress while closed results stay frozen',()=>{
 const {p,sprintStats,commitTask}=setup()
 const s={ids:[0,1]}
 const results=sprintStats(p,s)
 assert.equal(results.percent,25)
 assert.equal(commitTask(p,0,{value:50},'Kanban · In progress'),true)
 assert.equal(sprintStats(p,s).percent,63)
 assert.equal(results.tasks[0].value,0)
 assert.equal(p.tasks[0].due,'2026-12-17')
})

test('Waterfall gates block changes, guard reopening and reject indirect cycles',()=>{
 const {p,gateIssue,commitTask,validateProject}=setup()
 p.tasks[1].value=0
 p.milestones=[{name:'Build',due:'2026-12-17',ids:[0]},{name:'Review',due:'2026-12-22',ids:[1]}]
 assert.equal(gateIssue(p),undefined)
 assert.equal(commitTask(p,1,{value:50},'Daily Scrum'),false)
 assert.equal(commitTask(p,0,{deps:[1]},'Task edited'),false)
 assert.ok(validateProject({...p,due:'2026-12-19'}))
 assert.equal(commitTask(p,0,{value:100},'Progress changed'),true)
 assert.equal(commitTask(p,1,{value:100},'Kanban'),true)
 assert.equal(commitTask(p,0,{value:10},'Edit'),false)
 assert.ok(gateIssue({...p,milestones:[...p.milestones,{due:'2026-12-26',ids:[0]}]}))
})
test('Shared capacity spans projects and excludes leave, holidays and weekends',()=>{
 const {simulate,p,db}=setup()
 db.capacity={0:4}
 db.exceptions=[{owner:0,start:'2026-12-17',end:'2026-12-17'},{owner:-1,start:'2026-12-18',end:'2026-12-18'}]
 const other={...p,id:1,tasks:[{owner:0,value:50,hours:10,due:'2026-12-22'}]}
 const m=simulate([other,p],[{}],'2026-12-15')
 assert.equal(m.summary.get(p).finish,'2026-12-16')
 assert.equal(m.summary.get(other).finish,'2026-12-21')
 assert.equal(m.loads[0].capacity,32)
 assert.equal(m.loads[0].scheduled,8)
 assert.equal(m.loads[0].due,8)
 assert.equal(m.jobs.get(other.tasks[0]).scheduled,5)
})
test('Forecast respects planned starts, milestone handoffs and partial availability',()=>{
 const {simulate,p,db}=setup()
 p.tasks[0].start='2026-12-17'
 Object.assign(p.tasks[1],{owner:1,value:0})
 p.milestones=[{due:'2026-12-16',ids:[0]},{due:'2026-12-18',ids:[1]}]
 const forecast=()=>simulate([p],[{},{}],'2026-12-15')
 assert.equal(forecast().summary.get(p).finish,'2026-12-18')
 assert.equal(forecast().summary.get(p).slips,1)
 db.capacity={0:0}
 assert.equal(forecast().summary.get(p).finish,null)
 db.capacity={0:6}
 p.tasks[0].hours=null
 assert.equal(forecast().loads[0].missing,1)
 assert.equal(forecast().jobs.get(p.tasks[1]).reason,'Prerequisite unavailable')
 p.tasks[0].hours=4
 p.tasks[0].blocker='Approval'
 assert.equal(forecast().summary.get(p).finish,null)
 p.state=3
 assert.equal(forecast().loads[0].due,0)
 assert.equal(forecast().summary.get(p).reason,'On hold')
})

test('Performance uses dated finishes, frozen deadlines and explicit revisions only',()=>{
 const {db,p,commitTask,employeeMetrics}=setup()
 const loads=[{capacity:30,due:15,items:[{p,t:p.tasks[0]}]}]
 const metrics=()=>employeeMetrics(0,[p],db.activity,loads,[[]])
 p.tasks[0].due='2001-01-01'
 p.due='2099-01-01';p.start='2000-01-01'
 p.tasks[1].finished={owner:0,at:null}
 assert.ok(commitTask(p,0,{due:'2098-01-01',actualHours:2,value:100},'Task edited','Client change',true))
 assert.equal(metrics().early,1)
 assert.equal(metrics().timed.length,1)
 assert.equal(metrics().done.length,2)
 assert.equal(metrics().originalMiss,1)
 assert.equal(metrics().extensions,1)
 assert.equal(metrics().actual,2)
 assert.equal(metrics().estimate,3)
 commitTask(p,0,{due:'2001-01-01'},'Task edited')
 assert.equal(metrics().early,1)
 assert.equal(metrics().revisions,1)
 commitTask(p,0,{value:20},'Kanban','',true)
 assert.equal(metrics().revisions,2)
 assert.equal(metrics().timed.length,0)
 commitTask(p,0,{owner:1},'Task edited')
 assert.equal(p.tasks[0].actualHours,null)
 assert.equal(metrics().rows.length,1)
})
test('Project extensions only count open inherited dates and comparisons use level peers',()=>{
 const {p,projectExtensions,employeeMetrics}=setup()
 p.tasks[1].value=20
 const extensions=projectExtensions(p,{due:'2027-01-07'})
 assert.equal(extensions.length,1)
 assert.equal(extensions[0].index,1)
 const loads=[15,18,30,60].map(due=>({capacity:30,due,items:[{p,t:p.tasks[1]}]}))
 const team=['Senior','Senior','Senior','Junior'].map(level=>({7:{level}}))
 const m=employeeMetrics(0,[p],[{extensions}],loads,team)
 assert.equal(m.extensions,1)
 assert.equal(m.utilization,50)
 assert.equal(m.peerCount,2)
 assert.equal(m.peer,80)
})

test('Leave status expires, respects neighbouring dates and preserves studio closures',()=>{
 const {db,attendance,changeAttendance,workdays}=setup()
 const dates=[{owner:-1,start:'2026-12-17',end:'2026-12-17'},{owner:1,start:'2026-12-18',end:'2026-12-18'}]
 db.exceptions=changeAttendance(dates,0,'AL','2026-12-15','2026-12-18')
 assert.equal(workdays('2026-12-18',0,'2026-12-14'),0)
 db.exceptions=changeAttendance(db.exceptions,0,'MC','2026-12-16','2026-12-16')
 assert.equal(attendance(0,'2026-12-15'),'AL')
 assert.equal(attendance(0,'2026-12-16'),'MC')
 assert.equal(attendance(0,'2026-12-18'),'AL')
 assert.equal(attendance(0,'2026-12-19'),'Work')
 assert.equal(attendance(1,'2026-12-18'),'Leave')
 db.exceptions=changeAttendance(db.exceptions,0,'Work','2026-12-16','2026-12-17')
 assert.equal(attendance(0,'2026-12-16'),'Work')
 assert.equal(workdays('2026-12-18',0,'2026-12-14'),1)
 assert.equal(attendance(0,'2026-12-18'),'AL')
})

test('Producer desk resets daily and on Monday while retaining the previous handover',()=>{
 const {reviewState,reviewKey,updateReview,previousHandover}=setup()
 const day='2027-01-03'
 const daily=updateReview(day)
 daily.handover='Confirm sign-off'
 daily.checked.push(0,1)
 const week=updateReview(reviewKey('Weekly',day))
 week.checked.push(0)
 week.handover='Review carryover'
 assert.equal(reviewKey('Weekly',day),'week-2026-12-28')
 assert.equal(reviewState('Weekly','2027-01-01').next,1)
 assert.equal(reviewState('Daily',day).next,2)
 assert.equal(reviewState('Daily','2027-01-04').next,0)
 assert.equal(reviewState('Weekly','2027-01-04').next,0)
 assert.equal(previousHandover('2027-01-04').text,daily.handover)
 assert.equal(previousHandover('week-2027-01-04').text,week.handover)
})
test('Desk and Scrum use project-specific updates and exclude leave',()=>{
 const {p,db,scrumAttendance}=setup()
 const date='2026-12-16'
 db.updates=[{date,person:0,project:1},{date,person:1,project:0}]
 db.exceptions=[{owner:1,start:date,end:date,type:'AL'}]
 const result=scrumAttendance(p,date)
 assert.equal(result.total,1)
 assert.deepEqual([...result.missing],[0])
 db.updates.push({date,person:0,project:0})
 assert.equal(scrumAttendance(p,date).missing.length,0)
})

# Orbit — Producer workspace

Open index.html in Chrome or Edge. Keep the assets folder next to it. No npm install, portfolio server or internet connection is needed. The folder can also be served as a static site. Moving it or changing browser, profile or hosting address can change which local data you see.

## Producer desk

Orbit opens on Today. The times are suggested Kuala Lumpur checkpoints. Select any step, or use Reviewed · Next to move to the next unchecked review. Reopen a step if needed. Return with Today after visiting another section. Review history preserves daily and weekly notes. Reviewing a checkpoint only updates your checklist.

- Daily at 08:30, read the previous handover, check availability and choose up to three outcomes. At 09:00 open Daily Scrum for each active team. At 10:00 resolve obstacles or escalate a decision. At 14:00 verify upcoming handoffs and forecast risks. At 17:30 confirm finished work and write what tomorrow's producer needs to do first.
- Weekly on Monday, agree on outcomes and sprint scope. On Tuesday balance capacity and leave. On Wednesday inspect deadlines and risk. On Thursday prepare costs and requests. On Friday review results, run retrospectives and leave a handover. A new weekly checklist starts on Monday.
- Meetings records notes, decisions needed and dated follow-ups. Create a follow-up from a note or a decision to keep the link. Record outcomes as owners report back. Open actions remain visible across dates. Update project tasks separately when scope changes. No notifications are sent.
- Management opens a live portfolio summary. Start briefing takes you through outcomes, delivery risk, funding and capacity, decisions, then owners and dates. Exit to Meetings for follow-up. Use fictional data in this browser-local version.

## Five-minute review

1. Select Needs attention. The list includes At risk and Blocked projects plus projects over budget, overdue projects, and those with blocked or overdue tasks. On hold is a deliberate pause. Use Edit project to update the status, deadline and production note.
2. Open a project. Drag a task bar or click its name to change the assignment. Progress is weighted by estimated hours when every task has an estimate. Otherwise all tasks in that calculation count equally. An unfinished set is capped at 99% even if rounding would give 100%. Status is a producer decision, so reaching 100% does not automatically sign off a project.
3. Click a name or portrait to see the person's current work, previous credits, expertise and monthly pay. Completed projects move to previous work. Add a portrait through Edit profile.
4. Enter actual spending manually through Edit project. Request funds, then open Budgets to approve or decline. Only approval increases the approved amount. Studio utilization is total spending divided by total approved funds. Amounts are whole Malaysian ringgit. Payroll is separate.
5. Select 3D view in Projects. Click a project sign or use the project menu to see all assigned team members, including people shared with other projects. Select a character or name for their profile. Drag to rotate, Shift-drag or touch-drag to pan, and use the wheel or + and − to zoom. Fit frames the office. Pause stops the simulation. The 3D scene needs WebGL 2.

The overview shows each person once. People with fewer eligible projects are seated first. Unfinished task ownership, the number already seated and on-hold status determine placement among assigned projects. Completed projects are available from the menu. Staff without an active assignment sit in Studio staff. Each floor holds six pairs of project desks and the first has one extra staff seat. Change floors for larger teams. This is a visual arrangement only. It never changes assignments.

The office opens in Top view. Use Set pending in an employee profile or under the 3D view to flag a person until you choose Clear pending. Pending persists across reloads. Working, Relaxing, Lunch and Walking are simulated on the current floor. They are independent of real attendance, tasks, login and employee records. Switching floors or reopening the view restarts the simulation.

## Research behind the design

- [Asana project updates](https://help.asana.com/s/article/share-project-updates?language=en_US) informed the separate health labels and short production notes.
- [Autodesk Flow tasks and pipeline steps](https://help.autodesk.com/cloudhelp/ENU/SG-Producer/files/pr-scheduling-tasks/SG_Producer_pr_scheduling_tasks_pr_tasks_pipeline_steps_html.html) informed the production stage and named task owners.
- [Float cost reporting](https://support.float.com/en/articles/13741716-cost-rates) distinguishes planned and recorded costs. Orbit starts with approved funds and recorded spend. It does not forecast labor costs.

## Demo scope

Fictional staff, credits and budgets. Changes and portraits use localStorage. Clearing site data clears edits. Use one tab at a time. There is no shared database, authentication, role enforcement or audit trail. Anyone using the demo can reveal salary and approve their own request. Keep real personnel and financial records out of the demo. A company deployment would need shared storage, server-side permissions and approval history.

## Credits

Project covers generated for this demo. Illustrated portraits generated with [DiceBear Personas by Draftbit](https://www.dicebear.com/styles/personas/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Three.js r170 is bundled with the office under the MIT license.

The 3D office is adapted from [clalt](https://github.com/dhitalkamal/clalt/tree/d3a9d2b2c4736c2b6ef2b81e3a3fb40e74d3292f/internal/office/web), MIT © 2026 Kamal Dhital. The character and furniture models are from Kenney's CC0 Mini Characters and Furniture Kit. See assets/CLALT-LICENSE.txt, assets/CREDITS.txt and assets/THREE-LICENSE.txt. The local assets/clalt.js package contains the scene modules, model data, furniture catalog and layout template. The loader uses embedded models, partitions separate adjacent project groups and account rings run independently of clalt's editor. Orbit's studio.js drives the animation and seating. No CLI, session access, server, login or real activity feed is used.

## Production workflow

- Edit a project to set its client and search both available and assigned staff by name, role or employee ID. Task owners stay assigned until their tasks are reassigned.
- In People, choose Edit profile to select a position or enter a custom title under Other position. Expand the sections to enter employment, tools, performance, contact and compensation details. The sample fields are illustrative. Collapsing a section does not restrict access.
- Open Task List from a project or the navigation. Filter work by project, owner search, work type or state. Amend and Fix describe the type of work. Progress determines status, with an unresolved blocker taking precedence on unfinished work. Finishing a task clears its blocker. The studio attention count includes projects with open task blockers.
- Scrum Master uses the [official Scrum Guide](https://scrumguides.org/scrum-guide.html#daily-scrum). The 15-minute Daily Scrum gives Developers time to inspect progress toward the Sprint Goal and adapt the plan. The prompts are Orbit's suggested format. Choose a project and date, set a goal and record one editable update per person per day. A daily goal carries forward until replaced. During a sprint the planned sprint goal takes precedence. Linking a task today writes progress, blocker and PM action to that task. Use the date strip or calendar picker to review earlier days. Previous days are read-only. The project snapshot reflects the last check-in that day. The change log also shows later edits. Today's reported and live task values can differ after further edits.
- Reference images are compressed and saved in browser storage. Large collections can exhaust the browser quota. This demo is intended for fictional data only.

## Sprint planning, retrospectives and Kanban

1. In Scrum Master, open Sprints and choose Plan sprint. Pick tasks from the project backlog, enter the goal and set up to 28 calendar days inside the project window. Separate sprints cannot reserve the same day or the same unfinished task. A planned sprint becomes active on its first day in Kuala Lumpur. A sprint that passes its end date awaits manual closure.
2. Review the active goal in Daily Scrum. Sprint completion uses only selected tasks. Task dates stay independent, and the sprint card flags unfinished work due after the sprint. Open Kanban from a sprint to see just its tasks.
3. Task List offers Cards and Kanban. Drag a task between columns or use Move. Confirm progress or enter a blocker before saving. In a single project, the optional work-in-progress limit warns when the entire In progress column exceeds it. This is advisory. The backlog contains unfinished work outside open sprints.
4. Close a sprint with a delivery review. The recorded result reflects progress at close, even if the review is late. Closing freezes task results and returns incomplete work to the backlog. A closed sprint stays in history.
5. In Retrospectives, save one reflection per closed sprint. An optional assigned follow-up creates a regular estimated task. Its live status appears next to the saved notes. Adding scope can change project progress while closed results stay fixed.

## Scheduling and history

- Studio calendar uses Asia/Kuala_Lumpur. A date stays due through that day. Actual timestamps are displayed in MYT. Native form inputs follow your browser's date format.
- Workdays count weekdays after today through the deadline. Add studio closures, holidays and individual leave in Studio calendar. Overlapping days count once. Leave affects individual countdown details and does not change the HR leave balance, deadlines or completion.
- Edit a task to set its planned start, deadline and estimate in quarter hours. A blank deadline follows the project deadline. Explicit task dates must stay within project dates. Prerequisites prevent progress increases until finished. Cycles are rejected. Reopen completed dependents before their prerequisites.
- First recorded work starts a task. Reaching 100% records completion. Project completion requires explicit sign-off after every task reaches 100%. Reopening preserves earlier events in history. Older projects marked complete with unfinished tasks move to At risk for review.
- Production history and task revisions begin with the first snapshot in this version. Earlier times are left unknown. Older stored dates and progress are preserved. Daily updates keep prior versions. All history lives in the same browser as the project.

## Employee counts

Studio employees counts each directory entry once. A project counts each assigned employee once, including task owners. An employee can contribute to multiple projects, so project counts overlap. A person with no active project still contributes to studio headcount.

The whole-studio map allocates one desk per employee. The project signs distinguish assigned people from desks in that cubicle. Select a sign or View team in 3D for the complete project, with floor navigation for larger teams. Activity counts describe only the displayed floor. Scrum counts current team members and keeps updates from former members separate.

## Employee progress in 3D

Each employee label uses the project associated with their desk. The bar uses the same progress calculation for that person's assigned tasks, and the countdown uses the earliest unfinished task deadline in Kuala Lumpur calendar days. Team (T on small labels) indicates the overall project progress if the employee has no tasks there. Staff without a project have no deadline bar. Green indicates done, amber means due within seven days, red indicates overdue and purple indicates more time remains. Select a person to see exact dates and progress across projects.

## Delivery

- Select Delivery or a project's forecast link. The Gantt timeline shows planned dates, recorded completion percentages, forecast finishes and milestone targets. Fit, 2× and 4× change the scale. Select a task to edit exact dates. Drag a bar to move its window or its right edge to resize it. Confirming sets a fixed task deadline. A task with no start uses its project start, otherwise today or its earlier deadline for display.
- In Milestones, group tasks into dated waterfall stages. Each task can belong to one stage. All previous stages must finish before a later task can advance. Existing explicit prerequisites continue to apply. Independent work remains free of these stage gates. Milestones mark task completion automatically, with no separate client approval. Removing a milestone leaves tasks intact.
- Forecasts estimate remaining task work, excluding sign-off time. The simulation begins tomorrow in Kuala Lumpur and covers up to 730 calendar days. It uses estimated hours multiplied by the unfinished fraction. Each person's available hours are shared across projects, earliest target first. An earlier milestone can move the target ahead of a task deadline. Work respects planned starts and waits until the next workday after a prerequisite finishes. Sprint dates and simulated office activities do not change task deadlines or available hours.
- The default is six focused hours per workday. Change it per person in Workload. Weekends, closures and individual leave are excluded. Missing estimates, manual blockers, zero availability, holds and blocked projects prevent a complete forecast when they affect open work. Unscheduled effort reserves no hours, so other forecasts can be optimistic. Forecasts never overwrite dates or progress.
- Workload compares the next 14 calendar days of capacity against estimated work due by then, including overdue and blocked tasks, excluding projects on hold. Scheduled hours may include work due later. Orange outlines flag excess demand on workload cards and in 3D. Hover over an employee label or open the profile for task and project forecasts and studio-wide capacity details.

## Performance

Open People, select a person and expand Performance. Set seniority under Edit profile. In the task editor, expand Effort & revisions to enter difficulty, assignment source, total hours worked or a revision round. Routine saves are not revisions. Reopening a task counts once even with the checkbox selected. Reassigning starts a new baseline and clears actual hours and assignment source.

Delivery uses each currently completed task's last recorded finish and deadline at that time. Legacy finishes without reliable dates are excluded. Efficiency is the sum of estimated hours at completion divided by actual hours for finished work with both figures. It measures performance against estimates, not quality. Extensions count per unfinished task, including inherited project extensions. Revision and extension counts begin at rollout.

Peer comparisons use the median due effort relative to capacity across other staff with available capacity, active work and complete estimates, restricted to the same seniority when set. Complexity compares rated open tasks only. Neither peer context nor effort automatically changes the manual review rating.

## Team comparison and availability

People opens with Performance cards. Search, filter by level or today's status, sort by a metric or pin people together. Directory shows a compact roster. A dash means the records needed to calculate the metric are missing. Task mix & details expands the same Performance breakdown used in profiles.

Use the status control on a card or profile to schedule annual leave (AL), medical leave (MC) or a return to Work for an inclusive date range in Kuala Lumpur. Only those dates change. Work is the default schedule, not live attendance. Calendar closures still apply. Existing generic leave is labelled Leave until classified. Days off affect workdays, future capacity, forecasts and 3D labels. They do not change task completion, reviews, the HR leave balance or the manual Pending flag. Availability is visible to anyone using this local demo. Use fictional records only.

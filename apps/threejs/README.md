# Orbit — Producer workspace

Open index.html in Chrome or Edge. Keep the assets folder next to it. No npm install, portfolio server or internet connection is needed. The folder can also be served as a static site. Moving it or changing browser, profile or hosting address can change which local data you see.

## Five-minute review

1. Select Needs attention. The list includes At risk and Blocked projects plus any project over budget. On hold is a deliberate pause. Use Edit project to update the status, deadline and production note.
2. Open a project. Drag a task bar or click its name to change the assignment. Each task counts equally in project progress. Status is a producer decision, so reaching 100% does not automatically sign off a project.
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
- Scrum Master uses the [official Scrum Guide](https://scrumguides.org/scrum-guide.html#daily-scrum). The 15-minute Daily Scrum gives Developers time to inspect progress toward the Sprint Goal and adapt the plan. The prompts are Orbit's suggested format. Choose a project and date, set a goal and record one editable update per person per day. The goal carries forward until replaced. Linking a task today writes progress, blocker and PM action to that task. Editing another date only changes the daily record. Open blockers always show the current task state.
- Reference images are compressed and saved in browser storage. Large collections can exhaust the browser quota. This demo is intended for fictional data only.

## Employee counts

Studio employees counts each directory entry once. A project counts each assigned employee once, including task owners. An employee can contribute to multiple projects, so project counts overlap. A person with no active project still contributes to studio headcount.

The whole-studio map allocates one desk per employee. The project signs distinguish assigned people from desks in that cubicle. Select a sign or View team in 3D for the complete project, with floor navigation for larger teams. Activity counts describe only the displayed floor. Scrum counts current team members and keeps updates from former members separate.

## Employee progress in 3D

Each employee label uses the project associated with their desk. The bar is the average of that person's assigned tasks, and the countdown uses the project deadline in local calendar days. Team (T on small labels) indicates the overall project progress if the employee has no tasks there. Staff without a project have no deadline bar. Green indicates done, amber means due within seven days, red indicates overdue and purple indicates more time remains. Select a person to see exact dates and progress across projects.

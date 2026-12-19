const profile = 'Game development and animation professional with 17+ years of experience in creative direction, technical art and production. Founder of Ureka Games and current Producer / Project Manager at Todak Studios.';

const roles = [
  ['Ureka Games', '', 'Founder', 'Independent game development', [
    'Lead game design and prototyping at Ureka Games. Direct PANDORA and develop gameplay concepts for MAUT.'
  ]],
  ['Todak Studios Sdn Bhd', '2025–Present', 'Producer / Project Manager', 'Studio-wide production delivery', [
    'Coordinate production across 40–45 staff. Plan milestones, allocate resources, track dependencies and escalate delivery risks.',
    'Coordinate deliverables for the open beta build, monthly events and exhibitions.',
    'Support hiring and voice auditions, and organize structured QA playtests to identify and prioritize critical defects.'
  ]],
  ['Todak Studios Sdn Bhd', 'Apr 2022–2024', 'Creative Director', 'Creative and early game-design leadership', [
    'Set creative and technical art direction, art briefs and visual standards for Mastra Battle Arena.',
    'Set performance benchmarks and technical limits for target platforms and guided art and engineering teams in meeting them.',
    'Led narrative direction and world-building, defined the audio style, and guided early gameplay design and hero mechanics.',
    'Built the Game Design Document (GDD) framework and designed Live Ops structures for online games.',
    'Advised on game and level design, led quality reviews and gave feedback to refine core gameplay mechanics.',
    'Taught game designers, 3D artists, and concept artists design theory, best practices, and practical problem-solving.',
    'Contributed to the opening trailer’s visual storytelling, shot composition, pacing and editing.'
  ]],
  ['Virtuos Kuala Lumpur', 'Mar 2021–Apr 2022', '3D Artist', 'Commercial game co-development', [
    'Produced 3D assets for Medal of Honor: Above and Beyond and CrossFire HD, including optimization for VR.'
  ]],
  ['Studio Kamii', 'Jan 2018–Mar 2021', 'Technical Art Director', 'Independent game development', [
    'Directed technical art and asset production for ToGather:Island (Steam) and NevaLogik in collaboration with the Game Director and concept artists.'
  ]],
  ['Animonsta Studios Sdn Bhd', 'Oct 2014–Dec 2017', '3D Environment Artist', 'Animation production', [
    'Created environments for BoBoiBoy: The Movie and BoBoiBoy Galaxy, and contributed VFX and compositing to the film.'
  ]],
  ['Earlier creative production', '2009–2014', '3D Artist / Animator / Compositor', '', [
    '3D Animator, Anifora Multimedia (2013–2014): HadiHuda educational animation series.',
    '3D Artist, E-One Studio / Quark Energy System (2009–2013): environment assets and animation, including Hoodwink.',
    'Compositor, Les’ Copaque (2009): colour correction and quality checking for Upin &amp; Ipin.'
  ]]
];

const selectedWork = [
  ['Commercial &amp; studio projects', [
    ['Mastra Battle Arena', 'Creative direction, visual identity and early gameplay design'],
    ['Mastra Opening Trailer', 'Cinematic visual direction and editing'],
    ['Medal of Honor: Above and Beyond', '3D production and VR optimisation'],
    ['CrossFire HD', '3D asset production'],
    ['ToGather:Island', 'Technical art direction'],
    ['NevaLogik', 'Technical art and asset production']
  ]],
  ['Personal &amp; independent', [
    ['PANDORA', 'Game Director and Technical Artist on an action RPG roguelite in development'],
    ['MAUT', 'Early gameplay concept about a Death Dealer hunting creatures from folklore'],
    ['UrekaTools', 'Unity HDRP toolset for model imports and material setup'],
    ['Police N Thief', 'Solo developer, Epic MegaJam 2026']
  ]]
];

const expertise = 'Creative direction · Game and level design · Narrative and world-building · Audio direction · GDD frameworks · Live Ops · Core mechanics · Design reviews · Technical art direction · Target-platform performance benchmarks · Prototyping · Team training · Production planning · QA playtesting';

const cvPdf = 'assets/Ahmad-Fadzil-CV.pdf';

export function cv() {
  return `<article class="cv-document">
    <div class="page-head">
      <h1>Ahmad Fadzil <span>Bin Ahmad Nasharuddin</span></h1>
      <p>Creative direction · Game development · Production leadership</p>
    </div>
    <div class="page-content cv-layout">
      <aside class="cv-aside">
        <img class="cv-portrait" src="assets/cv-portrait.jpg" alt="Ahmad Fadzil Bin Ahmad Nasharuddin" width="600" height="600">
        <p class="cv-contact">Selangor, Malaysia<br><a href="tel:+60169364687">+60 16-936 4687</a><br><a href="mailto:ahmadfadzil22@gmail.com">ahmadfadzil22@gmail.com</a></p>
        <p><a class="text-link" href="https://a-fadzil.vercel.app/">Portfolio</a> · <a class="text-link" href="https://www.linkedin.com/in/z341/">LinkedIn</a></p>
        <div class="actions cv-actions">
          <a class="button primary" href="${cvPdf}" download>Download CV · PDF</a>
          <a class="button" id="print-cv" href="${cvPdf}" target="_blank" rel="noopener">Open PDF to print</a>
        </div>
        <h2>Profile</h2>
        <p>${profile}</p>
      </aside>
      <div class="cv-career">
        <h2>Professional experience</h2>
        ${roles.map(([company, period, title, focus, duties]) => `<section class="experience cv-role">
          <div class="cv-role-heading"><h3>${company}</h3>${period ? `<span class="cv-period">${period}</span>` : ''}</div>
          <p><strong>${title}</strong>${focus ? ` · ${focus}` : ''}</p>
          <ul>${duties.map(duty => `<li>${duty}</li>`).join('')}</ul>
        </section>`).join('')}
        <section class="experience cv-selected-work">
          <h2>Selected work</h2>
          ${selectedWork.map(([group, projects]) => `<div class="cv-work-group"><h3>${group}</h3>
            <ul>${projects.map(([name, detail]) => `<li><strong>${name}</strong> — ${detail}</li>`).join('')}</ul>
          </div>`).join('')}
        </section>
        <section class="experience cv-expertise">
          <h2>Expertise</h2>
          <p>${expertise}</p>
        </section>
      </div>
    </div>
  </article>`;
}

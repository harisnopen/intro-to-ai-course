import { api } from '../api';
import { MiraHead } from '../components/Mira';
import { Brand, Link, Sponsor } from '../components/ui';
import { LESSON_3, MODULES, STEPS, WORLDS } from '../shared/course';
import type { PageProps } from '../main';

const NEXT = {
  lesson: { to: '/lesson', cta: 'Start the lesson', line: "Today you'll ask AI for something yourself, and I'll show you one small trick that changes the answer." },
  task: { to: '/task', cta: 'Try the task', line: 'You have seen how detail changes an answer. Now see if you can spot the stronger prompt.' },
  playground: { to: '/playground', cta: 'Open the playground', line: 'Time to try it for real. Build a prompt and watch the answer change.' },
} as const;

export function Home({ me, setMe }: PageProps) {
  const next = STEPS.find((s) => !me.done.includes(`m3.${s}`));
  const finished = !next;
  const step = NEXT[next ?? 'playground'];
  const about = me.prefs.world ? WORLDS[me.prefs.world].about : null;

  async function signOut() { await api.logout().catch(() => {}); location.assign('/'); }

  return (
    <div class="page">
      <div class="top" style={{ justifyContent: 'space-between' }}><Brand /><Sponsor me={me} /></div>

      <div class="col" style={{ gap: '4px' }}>
        <h1 style={{ fontSize: '32px' }}>{me.name ? `Welcome back, ${me.name}` : 'Welcome'}</h1>
        <p class="muted">{finished ? 'You finished Module 3. More modules are on their way.' : `Module 3 is open: ${me.done.filter((d) => d.startsWith('m3.')).length} of 3 steps done.`}</p>
      </div>

      <div class="card night" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: '24px', padding: '32px' }}>
        <MiraHead size={120} />
        <div class="col" style={{ flex: '1 1 360px', gap: '12px' }}>
          <span class="eyebrow">{finished ? 'Module 3 complete' : 'Up next with Mira · Module 3'}</span>
          <h2 style={{ fontSize: '28px', lineHeight: 1.2 }}>{LESSON_3.title}</h2>
          <p class="muted" style={{ maxWidth: '54ch' }}>“{finished ? 'Nicely done. The playground stays open, so come back and practise whenever you like.' : step.line}”</p>
          <div class="row" style={{ gap: '16px', alignItems: 'center' }}>
            <Link to={step.to} class="btn light">{finished ? 'Practise in the playground' : step.cta}</Link>
            {about && <span class="muted" style={{ fontSize: '14px' }}>Your examples: {about}</span>}
          </div>
        </div>
      </div>

      <div class="col">
        <h2 style={{ fontSize: '20px' }}>Your path</h2>
        {MODULES.map((m) => {
          const done = m.live && finished;
          return (
            <div class={`module ${m.live ? 'live' : ''} ${done ? 'done' : ''}`}>
              <span class="n">{m.id}</span>
              <div class="col" style={{ gap: '2px' }}><b style={{ fontSize: '17px' }}>{m.title}</b><span class="muted" style={{ fontSize: '14px' }}>{m.meta}</span></div>
              <span class="s">{done ? 'Done' : m.live ? 'Open now' : 'Coming soon'}</span>
            </div>
          );
        })}
      </div>

      <div class="row" style={{ gap: '12px', alignItems: 'center' }}>
        <Link to="/welcome" class="btn ghost">Change my choices</Link>
        <button class="btn ghost" onClick={signOut}>Sign out on this device</button>
        <span class="muted" style={{ fontSize: '14px' }}>Your progress is saved with your access code.</span>
      </div>
    </div>
  );
}

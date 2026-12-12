import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import './fonts.css';
import './styles.css';
import { api, ApiError } from './api';
import { go, onRoute } from './router';
import type { Me } from './shared/course';
import { Landing } from './pages/Landing';
import { Personalise } from './pages/Personalise';
import { Home } from './pages/Home';
import { Lesson } from './pages/Lesson';
import { PrivacyCheck, Task } from './pages/Task';
import { Playground } from './pages/Playground';
import { Certificate } from './pages/Certificate';
import { Admin } from './pages/admin';
import { SponsorDash } from './pages/SponsorDash';
import { Report, Poster } from './pages/SponsorPrint';
import { Companies, Verify } from './pages/Public';
import { Daily, Keep } from './pages/Extras';
import { Talk } from './pages/Talk';
import { MiraBuddy, setMiraBadge } from './components/Mira';
import { Course } from './pages/Course';
import { SponsorEnter, SponsorLogin } from './pages/SponsorLogin';
import { isCourse } from './shared/course';
import { shade } from './shared/util';
import { Legal } from './pages/Legal';
import { Support } from './components/Support';
import { isLegalPage } from './shared/legal';

export interface PageProps { me: Me; setMe: (me: Me) => void }

function App() {
  const [path, setPath] = useState(location.pathname);
  const [me, setMe] = useState<Me | null | undefined>(undefined);   // undefined: still checking

  useEffect(() => onRoute(setPath), []);
  useEffect(() => {
    api.me().then(setMe).catch((e) => { if (!(e instanceof ApiError) || e.status !== 401) console.error(e); setMe(null); });
  }, []);

  // Signed-out visitors only see the landing page; signed-in ones skip it.
  useEffect(() => {
    if (me === undefined) return;
    if (!me && path !== '/') go('/', true);
    if (me && path === '/') go(me.prefs.world ? '/home' : '/welcome', true);
  }, [me, path]);

  // Mira wears the sponsor's logo wherever she appears
  useEffect(() => { const logo = me?.sponsor.logoUrl; setMiraBadge(logo ? (logo.startsWith('/') ? logo : '/api/sponsor-logo') : null); }, [me?.sponsor.logoUrl]);

  // the sponsor's own colour replaces the standard indigo on buttons and highlights
  useEffect(() => {
    const color = me?.sponsor.color, root = document.documentElement.style;
    const set: [string, string][] = color ? [['--accent', color], ['--accent-ink', shade(color, -0.25)], ['--accent-tint', shade(color, 0.9)], ['--accent-soft', shade(color, 0.95)]] : [];
    for (const name of ['--accent', '--accent-ink', '--accent-tint', '--accent-soft']) root.removeProperty(name);
    for (const [name, value] of set) root.setProperty(name, value);
  }, [me?.sponsor.color]);

  if (me === undefined) return <div class="page" aria-busy="true" />;
  if (!me) return <Landing onIn={setMe} />;
  const p: PageProps = { me, setMe };
  // /lesson/4 and /task/4; plain /lesson and /task mean Module 3, as in the first version of the site
  const [, page, arg, sub, num] = path.split('/');
  // pages without Mira's stage get a small live Mira in the corner, so she can react there too
  const buddy = ['task', 'playground', 'certificate', 'daily', 'privacy'].includes(page) || (page === 'course' && (sub === 'task' || sub === 'certificate')) ? <MiraBuddy /> : null;
  if (page === 'course' && isCourse(arg) && me.sponsor.courses.includes(arg)) return <><Course {...p} course={arg} page={sub} n={Number(num)} />{buddy}</>;
  const module = Math.min(6, Math.max(1, Number(arg) || 3));
  const view = () => {
  switch (page) {
    case 'welcome': return <Personalise {...p} />;
    case 'lesson': return <Lesson key={module} {...p} module={module} />;
    case 'task': return <Task {...p} module={module} />;
    case 'playground': return <Playground {...p} />;
    case 'certificate': return <Certificate key="main" {...p} />;
    case 'talk': case 'roleplay': return <Talk {...p} />;
    case 'daily': return <Daily {...p} />;
    case 'keep': return <Keep {...p} />;
    case 'privacy': return <PrivacyCheck {...p} />;
    default: return <Home {...p} />;
  }
  };
  return <>{view()}{buddy}</>;
}

// Pages with their own sign-in, or none, sit outside the learner app.
function Root() {
  const [path, setPath] = useState(location.pathname);
  useEffect(() => onRoute(setPath), []);
  // one main landmark and a skip link, so keyboard and screen-reader users reach the content directly
  return <><a class="skip" href="#main">Skip to content</a><main id="main" tabIndex={-1}>{page(path)}</main>{path.split('/')[1] !== 'admin' && <Support />}</>;
}

function page(path: string) {
  const [, first, second, third] = path.split('/');
  if (first === 'admin') return <Admin path={path} />;
  if (first === 'legal' && isLegalPage(second)) return <Legal key={second} page={second} />;
  if (first === 'companies') return <Companies />;
  if (first === 'verify' && second) return <Verify id={second} course={third} />;
  if (first === 'sponsor' && !second) return <SponsorLogin />;
  if (first === 'sponsor' && second === 'enter' && third) return <SponsorEnter token={third} />;
  if (first === 'sponsor' && second) return third === 'report' ? <Report token={second} /> : third === 'poster' ? <Poster token={second} /> : <SponsorDash token={second} />;
  return <App />;
}

render(<Root />, document.getElementById('app')!);

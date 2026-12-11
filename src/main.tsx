import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import './styles.css';
import { api, ApiError } from './api';
import { go, onRoute } from './router';
import type { Me } from './shared/course';
import { Landing } from './pages/Landing';
import { Personalise } from './pages/Personalise';
import { Home } from './pages/Home';
import { Lesson } from './pages/Lesson';
import { Task } from './pages/Task';
import { Playground } from './pages/Playground';
import { Certificate } from './pages/Certificate';
import { Admin } from './pages/Admin';
import { SponsorDash } from './pages/SponsorDash';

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

  if (me === undefined) return <div class="page" aria-busy="true" />;
  if (!me) return <Landing onIn={setMe} />;
  const p: PageProps = { me, setMe };
  // /lesson/4 and /task/4; plain /lesson and /task mean Module 3, as in the first version of the site
  const [, page, arg] = path.split('/');
  const module = Math.min(6, Math.max(1, Number(arg) || 3));
  switch (page) {
    case 'welcome': return <Personalise {...p} />;
    case 'lesson': return <Lesson key={module} {...p} module={module} />;
    case 'task': return <Task {...p} module={module} />;
    case 'playground': return <Playground {...p} />;
    case 'certificate': return <Certificate {...p} />;
    default: return <Home {...p} />;
  }
}

// The company side has its own sign-in, so it sits outside the learner app.
function Root() {
  const [path, setPath] = useState(location.pathname);
  useEffect(() => onRoute(setPath), []);
  if (path === '/admin') return <Admin />;
  if (path.startsWith('/sponsor/')) return <SponsorDash token={path.slice('/sponsor/'.length)} />;
  return <App />;
}

render(<Root />, document.getElementById('app')!);

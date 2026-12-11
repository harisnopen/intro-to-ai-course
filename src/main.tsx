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
  switch (path) {
    case '/welcome': return <Personalise {...p} />;
    case '/lesson': return <Lesson {...p} />;
    case '/task': return <Task {...p} />;
    case '/playground': return <Playground {...p} />;
    default: return <Home {...p} />;
  }
}

render(<App />, document.getElementById('app')!);

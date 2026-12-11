// A very small router: the app has six screens.
const listeners = new Set<(path: string) => void>();

export function go(path: string, replace = false) {
  if (path !== location.pathname) history[replace ? 'replaceState' : 'pushState'](null, '', path);
  window.scrollTo(0, 0);
  listeners.forEach((fn) => fn(path));
}

export function onRoute(fn: (path: string) => void) {
  listeners.add(fn);
  const pop = () => fn(location.pathname);
  addEventListener('popstate', pop);
  return () => { listeners.delete(fn); removeEventListener('popstate', pop); };
}

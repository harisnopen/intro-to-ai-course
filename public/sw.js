// The site's small background script. Its only job: show a reminder when the site sends a notification,
// and open the course when the reminder is tapped. The language comes from the address it was registered with.
const lang = new URL(self.location.href).searchParams.get('lang') === 'el' ? 'el' : 'en';
const TEXT = {
  en: { title: 'Mira is waiting for you', body: 'Five minutes today keeps your course moving. Tap to continue.' },
  el: { title: 'Η Mira σε περιμένει', body: 'Πέντε λεπτά σήμερα και το πρόγραμμά σου προχωράει. Πάτα για να συνεχίσεις.' },
}[lang];

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
self.addEventListener('push', (event) => {
  event.waitUntil(self.registration.showNotification(TEXT.title, { body: TEXT.body, icon: '/icon-192.png', badge: '/icon-192.png', tag: 'reminder' }));
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(self.clients.matchAll({ type: 'window' }).then((open) => (open[0] ? open[0].focus() : self.clients.openWindow('/'))));
});

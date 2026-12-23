// Service Worker der Kinderkarte – NUR für Benachrichtigungen über neue Kinder-Events.
// Er speichert nichts zwischen und greift nicht in das Laden der Seite ein.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => e.waitUntil((async () => {
  let fresh = [];
  try {
    const d = await (await fetch('./events.json', { cache: 'no-store' })).json();
    const t = Date.parse(d.today);
    fresh = d.events.filter(x => !x.baseline && (t - Date.parse(x.firstSeen)) / 864e5 < 7);
  } catch (err) {}
  const n = fresh.length;
  const body = n ? fresh.slice(0, 3).map(x => x.title).join(' · ') + (n > 3 ? ` + ${n - 3} weitere` : '') : 'Die Event-Liste wurde aktualisiert.';
  await self.registration.showNotification(n ? `${n} neue Kinder-Events` : 'Kinder-Events aktualisiert',
    { body, icon: 'icon-192.png', badge: 'icon-192.png', tag: 'kinder-events', data: { url: './?ansicht=events' } });
})()));
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.openWindow((e.notification.data && e.notification.data.url) || './'));
});

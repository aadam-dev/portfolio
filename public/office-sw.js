/* The Office's notifications. Nothing is cached: pages always come from the network. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let n = {};
  try {
    n = event.data ? event.data.json() : {};
  } catch {
    // shown as a plain alert below
  }
  const count = Number(n.unread) || 0;
  event.waitUntil(
    Promise.all([
      self.registration.showNotification(n.title || "Office", {
        body: n.body || "",
        ...(n.tag ? { tag: n.tag, renotify: !n.quiet } : {}),
        silent: !!n.quiet,
        icon: "/office-app/icon-192.png",
        badge: "/office-app/badge-96.png",
        data: { id: n.id },
      }),
      self.navigator.setAppBadge ? (count ? self.navigator.setAppBadge(count) : self.navigator.clearAppBadge()).catch(() => undefined) : undefined,
      // an open Office shows the new number at once
      self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((all) => all.forEach((c) => c.postMessage({ type: "office-unread", unread: count }))),
    ]),
  );
});

/* Opening one marks it read, then goes to what it is about. */
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const id = Number(event.notification.data?.id);
  const href = new URL(id ? `/office/alerts/open?id=${id}` : "/office/alerts", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (all) => {
      const open = all.find((c) => /^\/office(\/|$)/.test(new URL(c.url).pathname));
      if (!open) return self.clients.openWindow(href);
      await open.focus().catch(() => undefined);
      return open.navigate(href).catch(() => self.clients.openWindow(href));
    }),
  );
});

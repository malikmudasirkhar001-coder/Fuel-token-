self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {
    title: "FUEL TOKEN REMINDER",
    body: "آپ کا ٹائم ہو گیا ہے، فیول (پیٹرول) لے لیں!",
  };

  if (event.data) {
    try {
      data = event.data.json();
    } catch {
      data.body = event.data.text();
    }
  }

  const options = {
    body: data.body,
    icon: data.icon || "/icon-192.png",
    vibrate: [300, 100, 300, 100, 300],
    silent: false,
    requireInteraction: true,
    tag: "fuel-token-alert-" + Date.now(),
    renotify: true,
    data: data.data || { url: "/" },
  };

  event.waitUntil(self.registration.showNotification(data.title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ("focus" in client) return client.focus();
      }
      return clients.openWindow(event.notification.data?.url || "/");
    })
  );
});

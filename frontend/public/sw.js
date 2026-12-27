self.addEventListener('push',event=>{
  event.waitUntil(self.registration.showNotification('Domus',{body:'יש עדכון חדש בלוח הבית',icon:'/domus-192.png',tag:'domus'}));
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  event.waitUntil(self.clients.openWindow('/'));
});

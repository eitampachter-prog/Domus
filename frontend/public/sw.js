// The text names no person and no chore, since it can show on a locked screen.
const TEXT = {
  claimed: 'שותף לקח מטלה שפרסמת',
  performed: 'בוצעה מטלה שפרסמת',
  disputed: 'ערערו על ביצוע מטלה שלך',
};
self.addEventListener('push',event=>{
  let data={};
  try { data=event.data.json(); } catch { /* no payload: show the generic text */ }
  const task=Number.isInteger(data.task)?data.task:null;
  event.waitUntil(self.registration.showNotification('Domus',{body:TEXT[data.type]??'יש עדכון חדש בלוח הבית',
    icon:'/domus-192.png',tag:task?`domus-${task}`:'domus',data:{url:task?`/tasks/${task}`:'/'}}));
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  event.waitUntil(self.clients.openWindow(event.notification.data?.url??'/'));
});

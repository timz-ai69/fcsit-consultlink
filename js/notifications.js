// In-app notifications (FR10)
const NOTIF_KEY = "cl_notifications";

function getNotifications() {
  return JSON.parse(localStorage.getItem(NOTIF_KEY)) || [];
}

function saveNotifications(list) {
  localStorage.setItem(NOTIF_KEY, JSON.stringify(list));
}

function pushNotification(recipientId, message, meta = {}) {
  const list = getNotifications();
  const item = {
    id: "notif_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
    recipientId,
    message,
    meta,
    isRead: false,
    createdAt: new Date().toISOString(),
  };
  list.push(item);
  saveNotifications(list);
  return item;
}

function getUserNotifications(userId) {
  return getNotifications().filter((n) => n.recipientId === userId);
}

function markNotificationRead(notifId) {
  const list = getNotifications();
  const target = list.find((n) => n.id === notifId);
  if (target) {
    target.isRead = true;
    saveNotifications(list);
  }
}
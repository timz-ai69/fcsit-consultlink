// In-app notifications (FR10)
const NOTIF_KEY = "cl_notifications";
const SEEN_REQ_KEY = "cl_seen_lecturer_requests";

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

// Surfaces new Pending student requests as lecturer notifications without modifying storage.js
function syncIncomingRequestNotifications(lecturerId) {
  const seen = JSON.parse(localStorage.getItem(SEEN_REQ_KEY)) || [];
  const seenSet = new Set(seen);
  const pending = getAppointments().filter(
    (a) => a.lecturerId === lecturerId && a.status === "Pending"
  );

  let added = false;
  for (const apt of pending) {
    if (!seenSet.has(apt.id)) {
      pushNotification(
        lecturerId,
        `New ${apt.type} request (${apt.id}) from ${apt.studentId}: ${apt.purpose}`,
        { aptId: apt.id, type: "incoming_request" }
      );
      seenSet.add(apt.id);
      added = true;
    }
  }

  if (added) {
    localStorage.setItem(SEEN_REQ_KEY, JSON.stringify([...seenSet]));
  }
}
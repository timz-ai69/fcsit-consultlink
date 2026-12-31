// Lecturer slot helpers built on top of shared storage.js
function toMinutes(hhmm) {
  const [h, m] = String(hhmm || "0:0").split(":").map(Number);
  return h * 60 + m;
}

function overlaps(aStart, aEnd, bStart, bEnd) {
  return toMinutes(aStart) < toMinutes(bEnd) && toMinutes(bStart) < toMinutes(aEnd);
}

function getLecturerSlots(lecturerId) {
  return getSlots().filter((s) => s.lecturerId === lecturerId);
}

function createSlotValidated(lecturerId, date, startTime, endTime, repeatGroupId = null) {
  if (!date || !startTime || !endTime) return { ok: false, message: "Date, start time, and end time are required." };
  if (toMinutes(endTime) <= toMinutes(startTime)) return { ok: false, message: "End time must be after start time." };

  const slots = getSlots();
  const hasConflict = slots.some(
    (s) => s.lecturerId === lecturerId && s.date === date && overlaps(startTime, endTime, s.startTime, s.endTime)
  );
  if (hasConflict) return { ok: false, message: "This slot overlaps with an existing slot." };

  const newSlot = {
    id: "slot_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
    lecturerId,
    date,
    startTime,
    endTime,
    isBooked: false,
    repeatGroupId,
  };
  slots.push(newSlot);
  localStorage.setItem(STORAGE_KEYS.SLOTS, JSON.stringify(slots));
  return { ok: true, slot: newSlot };
}

function editSlot(slotId, patch) {
  const slots = getSlots();
  const slot = slots.find((s) => s.id === slotId);
  if (!slot) return { ok: false, message: "Slot not found." };
  if (slot.isBooked) return { ok: false, message: "Cannot edit a booked slot." };

  const nextDate = patch.date || slot.date;
  const nextStart = patch.startTime || slot.startTime;
  const nextEnd = patch.endTime || slot.endTime;
  if (toMinutes(nextEnd) <= toMinutes(nextStart)) return { ok: false, message: "End time must be after start time." };

  const clash = slots.some(
    (s) => s.id !== slotId && s.lecturerId === slot.lecturerId && s.date === nextDate && overlaps(nextStart, nextEnd, s.startTime, s.endTime)
  );
  if (clash) return { ok: false, message: "Edited time overlaps another slot." };

  slot.date = nextDate;
  slot.startTime = nextStart;
  slot.endTime = nextEnd;
  localStorage.setItem(STORAGE_KEYS.SLOTS, JSON.stringify(slots));
  return { ok: true, slot };
}

function closeSlot(slotId) {
  return deleteSlot(slotId);
}
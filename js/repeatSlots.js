// Weekly recurring slots (FR11)
const REPEAT_KEY = "cl_repeat_groups";

function addDaysIso(dateStr, days) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function createWeeklySlots(lecturerId, startDate, startTime, endTime, weeks) {
  const count = Math.min(Math.max(Number(weeks) || 1, 1), 12);
  const groupId = "rep_" + Date.now();
  const created = [];
  const skipped = [];

  for (let i = 0; i < count; i++) {
    const date = addDaysIso(startDate, i * 7);
    const res = createSlotValidated(lecturerId, date, startTime, endTime, groupId);
    if (res.ok) created.push(res.slot);
    else skipped.push({ date, reason: res.message });
  }

  const groups = JSON.parse(localStorage.getItem(REPEAT_KEY)) || [];
  groups.push({ id: groupId, lecturerId, startDate, startTime, endTime, weeks: count, createdCount: created.length });
  localStorage.setItem(REPEAT_KEY, JSON.stringify(groups));
  return { ok: created.length > 0, groupId, created, skipped };
}
// 24-hour consultation reminders (FR12)
function getUpcomingRemindersForLecturer(lecturerId, hoursAhead = 24) {
  const now = Date.now();
  const cutoff = now + hoursAhead * 60 * 60 * 1000;
  const slotsById = new Map(getSlots().map((s) => [s.id, s]));

  return getAppointments()
    .filter((a) => a.lecturerId === lecturerId && a.status === "Approved")
    .map((a) => ({ apt: a, slot: slotsById.get(a.slotId) }))
    .filter(({ slot }) => {
      if (!slot) return false;
      const startMs = new Date(`${slot.date}T${slot.startTime}:00`).getTime();
      return startMs >= now && startMs <= cutoff;
    });
}
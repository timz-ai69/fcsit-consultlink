// .ics calendar download (FR13)
function toIcsStamp(dateStr, timeStr) {
  return `${dateStr.replace(/-/g, "")}T${timeStr.replace(/:/g, "")}00`;
}

function downloadConsultationIcs(apt, slot, studentName = "Student") {
  if (!apt || !slot) return;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//FCSIT ConsultLink//EN",
    "BEGIN:VEVENT",
    `UID:${apt.id}@consultlink.um.edu.my`,
    `DTSTART:${toIcsStamp(slot.date, slot.startTime)}`,
    `DTEND:${toIcsStamp(slot.date, slot.endTime)}`,
    `SUMMARY:FCSIT Consultation (${apt.type}) - ${studentName}`,
    `DESCRIPTION:${String(apt.purpose || "").replace(/\r?\n/g, " ")}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  const blob = new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `consultlink-${apt.id}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}
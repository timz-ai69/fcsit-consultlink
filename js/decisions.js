// Approve / reject consultation requests (FR04–FR07, FR10)
function getPendingRequestsForLecturer(lecturerId) {
  return getAppointments().filter((a) => a.lecturerId === lecturerId && a.status === "Pending");
}

function decideAppointment(aptId, decision, remark = "") {
  if (decision !== "Approved" && decision !== "Rejected") {
    return { ok: false, message: "Decision must be Approved or Rejected." };
  }
  const cleanRemark = String(remark || "").trim();
  if (decision === "Rejected" && !cleanRemark) {
    return { ok: false, message: "Please enter a rejection remark." };
  }

  const res = updateAppointmentStatus(aptId, decision, decision === "Rejected" ? cleanRemark : "");
  if (!res.ok) return res;

  const apt = res.appointment;
  const msg =
    decision === "Approved"
      ? `Your ${apt.type} consultation (${apt.id}) was approved.`
      : `Your ${apt.type} consultation (${apt.id}) was rejected: ${cleanRemark}`;
  pushNotification(apt.studentId, msg, { aptId: apt.id, status: decision });
  return { ok: true, appointment: apt };
}
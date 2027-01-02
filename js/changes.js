// Cancellations & reschedule decisions (FR08, FR10)
const CHANGES_KEY = "cl_changes";

function getChangeRequests() {
  return JSON.parse(localStorage.getItem(CHANGES_KEY)) || [];
}

function cancelConsultation(aptId, reason, actorRole = "lecturer") {

    const cleanReason = String(reason || "").trim();

    // Validate cancellation reason
    if (!cleanReason) {
        return {
            ok: false,
            message: "A cancellation reason is required."
        };
    }

    // Find the appointment
    const appointment = getAppointments().find(
        a => a.id === aptId
    );

    if (!appointment) {
        return {
            ok: false,
            message: "Appointment not found."
        };
    }

    // Prevent cancellation of inactive appointments
    if (!["Pending", "Approved", "Reschedule Requested"]
        .includes(appointment.status)) {
        return {
            ok: false,
            message: "This appointment cannot be cancelled."
        };
    }

    // Update appointment status and release the slot
    const res = updateAppointmentStatus(
        aptId,
        "Cancelled",
        cleanReason
    );

    if (!res.ok) return res;

    const apt = res.appointment;

    // Cancel any pending rescheduling requests
    const changes = getChangeRequests();

    for (const change of changes) {
        if (
            change.aptId === aptId &&
            change.status === "Pending"
        ) {
            change.status = "Cancelled";
        }
    }

    localStorage.setItem(
        CHANGES_KEY,
        JSON.stringify(changes)
    );

    // Notify the other party
    const recipient = actorRole === "lecturer"
        ? apt.studentId
        : apt.lecturerId;

    pushNotification(
        recipient,
        `Consultation ${apt.id} was cancelled. Reason: ${cleanReason}`,
        { aptId: apt.id }
    );

    return {
        ok: true,
        appointment: apt
    };
}

function decideRescheduleRequest(changeId, approve) {
  const changes = getChangeRequests();
  const chg = changes.find((c) => c.id === changeId);
  if (!chg) return { ok: false, message: "Reschedule request not found." };

  const apts = getAppointments();
  const apt = apts.find((a) => a.id === chg.aptId);
  const slots = getSlots();
  if (!apt) return { ok: false, message: "Appointment not found." };

  if (approve) {
    const newSlot = slots.find((s) => s.id === chg.newSlotId);
    if (!newSlot || newSlot.isBooked) return { ok: false, message: "Target slot is no longer available." };

    const oldSlot = slots.find((s) => s.id === apt.slotId);
    if (oldSlot) oldSlot.isBooked = false;
    newSlot.isBooked = true;
    apt.slotId = newSlot.id;
    apt.status = "Approved";
    chg.status = "Approved";
    pushNotification(apt.studentId, `Reschedule approved for ${apt.id} (${newSlot.date} ${newSlot.startTime}).`);
  } else {
    apt.status = "Approved";
    chg.status = "Rejected";
    pushNotification(apt.studentId, `Reschedule request for ${apt.id} was declined; original slot remains active.`);
  }

  localStorage.setItem(STORAGE_KEYS.SLOTS, JSON.stringify(slots));
  localStorage.setItem(STORAGE_KEYS.APPOINTMENTS, JSON.stringify(apts));
  localStorage.setItem(CHANGES_KEY, JSON.stringify(changes));
  return { ok: true, change: chg };
}
// Check whether a consultation slot is in the future
function futureSlot(slot) {
    return !!slot &&
        Date.parse(
            slot.date + "T" + slot.startTime + "+08:00"
        ) > Date.now();
}

// Prevent students from booking overlapping appointments
function studentConflict(studentId, target, exceptId) {
    const slots = getSlots();

    return getAppointments().some(a => {
        if (
            a.id === exceptId ||
            a.studentId !== studentId ||
            !["Pending", "Approved", "Reschedule Requested"]
                .includes(a.status)
        ) {
            return false;
        }

        const s = slots.find(slot => slot.id === a.slotId);

        return s &&
            s.date === target.date &&
            overlaps(
                s.startTime,
                s.endTime,
                target.startTime,
                target.endTime
            );
    });
}

// Allow students to request appointment rescheduling
function requestTimeChange(apt, slot) {
    const changes = getChangeRequests();

    if (
        apt.status !== "Approved" ||
        slot.lecturerId !== apt.lecturerId ||
        changes.some(c =>
            c.aptId === apt.id &&
            c.status === "Pending"
        )
    ) {
        return {
            ok: false,
            message: "This appointment cannot be rescheduled."
        };
    }

    // Keep the original appointment until lecturer approval
    changes.push({
        id: "chg_" + Date.now(),
        aptId: apt.id,
        newSlotId: slot.id,
        date: slot.date,
        startTime: slot.startTime,
        endTime: slot.endTime,
        status: "Pending"
    });

    localStorage.setItem(
        CHANGES_KEY,
        JSON.stringify(changes)
    );

    // Notify the lecturer
    pushNotification(
        apt.lecturerId,
        "Time change requested for " +
        apt.id + " to " +
        slot.date + " " +
        slot.startTime
    );

    return { ok: true };
}

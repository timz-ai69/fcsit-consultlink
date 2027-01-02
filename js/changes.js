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
    const chg = changes.find(c => c.id === changeId);

    // Check whether the request exists
    if (!chg) {
        return {
            ok: false,
            message: "Reschedule request not found."
        };
    }

    // Prevent repeated decisions
    if (chg.status !== "Pending") {
        return {
            ok: false,
            message: "This request is no longer pending."
        };
    }

    const apts = getAppointments();
    const apt = apts.find(a => a.id === chg.aptId);
    const slots = getSlots();

    // Validate appointment
    if (!apt || apt.status !== "Approved") {
        return {
            ok: false,
            message: "Appointment is no longer active."
        };
    }

    // Check lecturer identity
    const actor = getCurrentUser();

    if (
        !actor ||
        actor.role !== "lecturer" ||
        actor.id !== apt.lecturerId
    ) {
        return {
            ok: false,
            message: "You cannot manage this appointment."
        };
    }

    if (approve) {

        const newSlot = slots.find(
            s => s.id === chg.newSlotId
        );

        const oldSlot = slots.find(
            s => s.id === apt.slotId
        );

        // Validate original appointment time
        if (!futureSlot(oldSlot)) {
            return {
                ok: false,
                message: "The original appointment has passed."
            };
        }

        // Validate the requested slot
        if (
            !futureSlot(newSlot) ||
            newSlot.isBooked ||
            newSlot.lecturerId !== apt.lecturerId
        ) {
            return {
                ok: false,
                message: "Requested slot is no longer available."
            };
        }

        // Check whether the requested time was modified
        if (
            chg.date &&
            (
                chg.date !== newSlot.date ||
                chg.startTime !== newSlot.startTime ||
                chg.endTime !== newSlot.endTime
            )
        ) {
            return {
                ok: false,
                message: "The requested time has changed."
            };
        }

        // Prevent overlapping student appointments
        if (
            studentConflict(
                apt.studentId,
                newSlot,
                apt.id
            )
        ) {
            return {
                ok: false,
                message: "Student has another appointment at this time."
            };
        }

        // Release the original slot
        oldSlot.isBooked = false;

        // Reserve the new slot
        newSlot.isBooked = true;

        // Update appointment details
        apt.slotId = newSlot.id;
        apt.status = "Approved";
        chg.status = "Approved";

        // Notify student of approval
        pushNotification(
            apt.studentId,
            `Your rescheduling request was approved. ` +
            `New appointment: ${newSlot.date} ` +
            `at ${newSlot.startTime}.`
        );

    } else {

        // Retain the original appointment
        apt.status = "Approved";
        chg.status = "Rejected";

        // Notify student of rejection
        pushNotification(
            apt.studentId,
            "Your rescheduling request was rejected. " +
            "Your original appointment remains active."
        );
    }

    // Save updated information
    localStorage.setItem(
        STORAGE_KEYS.SLOTS,
        JSON.stringify(slots)
    );

    localStorage.setItem(
        STORAGE_KEYS.APPOINTMENTS,
        JSON.stringify(apts)
    );

    localStorage.setItem(
        CHANGES_KEY,
        JSON.stringify(changes)
    );

    return {
        ok: true,
        change: chg
    };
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

// FCSIT ConsultLink - Shared Data & Business Logic (localStorage)
const STORAGE_KEYS = {
  USERS: "cl_users",
  SLOTS: "cl_slots",
  APPOINTMENTS: "cl_appointments",
  CURRENT_USER: "cl_current_user",
};

// Default fictional demo accounts & seed data
const SEED_USERS = [
  { id: "stu1", name: "Aiman Hakim", email: "aiman@siswa.um.edu.my", password: "123", role: "student", department: "Artificial Intelligence" },
  { id: "stu2", name: "Nurul Izzah", email: "izzah@siswa.um.edu.my", password: "123", role: "student", department: "Software Engineering" },
  { id: "lec1", name: "Dr. Razak Ismail", email: "razak@um.edu.my", password: "123", role: "lecturer", department: "Artificial Intelligence" },
  { id: "lec2", name: "Dr. Siti Aminah", email: "siti@um.edu.my", password: "123", role: "lecturer", department: "Software Engineering" },
];

const SEED_SLOTS = [
  { id: "slot1", lecturerId: "lec1", date: "2027-01-04", startTime: "10:00", endTime: "10:30", isBooked: false },
  { id: "slot2", lecturerId: "lec1", date: "2027-01-04", startTime: "11:00", endTime: "11:30", isBooked: true },
  { id: "slot3", lecturerId: "lec2", date: "2027-01-05", startTime: "14:00", endTime: "14:30", isBooked: false },
];

const SEED_APPOINTMENTS = [
  {
    id: "apt1",
    slotId: "slot2",
    studentId: "stu1",
    lecturerId: "lec1",
    type: "FYP",
    purpose: "Review Chapter 2 literature draft",
    status: "Pending", // Pending | Approved | Rejected | Cancelled | Reschedule Requested
    rejectionRemark: "",
    createdAt: "2026-12-31T00:00:00Z",
  },
];

// Initialize localStorage once if empty
function initDB() {
  if (!localStorage.getItem(STORAGE_KEYS.USERS)) {
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(SEED_USERS));
  }
  if (!localStorage.getItem(STORAGE_KEYS.SLOTS)) {
    localStorage.setItem(STORAGE_KEYS.SLOTS, JSON.stringify(SEED_SLOTS));
  }
  if (!localStorage.getItem(STORAGE_KEYS.APPOINTMENTS)) {
    localStorage.setItem(STORAGE_KEYS.APPOINTMENTS, JSON.stringify(SEED_APPOINTMENTS));
  }
}

// --- Read Helpers ---
function getUsers() { return JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS)) || []; }
function getSlots() { return JSON.parse(localStorage.getItem(STORAGE_KEYS.SLOTS)) || []; }
function getAppointments() { return JSON.parse(localStorage.getItem(STORAGE_KEYS.APPOINTMENTS)) || []; }
function getCurrentUser() { return JSON.parse(localStorage.getItem(STORAGE_KEYS.CURRENT_USER)); }

// --- Auth Helpers ---
function login(email, password) {
  const user = getUsers().find((u) => u.email.toLowerCase() === email.toLowerCase() && u.password === password);
  if (!user) return { ok: false, message: "Invalid email or password." };
  localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(user));
  return { ok: true, user };
}

function logout() {
  localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
}

// --- Lecturer Slot Helpers ---
function createSlot(lecturerId, date, startTime, endTime) {
  const slots = getSlots();
  // Prevent duplicate time slots for the same lecturer
  const conflict = slots.some((s) => s.lecturerId === lecturerId && s.date === date && s.startTime === startTime);
  if (conflict) return { ok: false, message: "You already have a slot at this date and time." };

  const newSlot = { id: "slot_" + Date.now(), lecturerId, date, startTime, endTime, isBooked: false };
  slots.push(newSlot);
  localStorage.setItem(STORAGE_KEYS.SLOTS, JSON.stringify(slots));
  return { ok: true, slot: newSlot };
}

function deleteSlot(slotId) {
  const slots = getSlots();
  const target = slots.find((s) => s.id === slotId);
  if (!target) return { ok: false, message: "Slot not found." };
  if (target.isBooked) return { ok: false, message: "Cannot delete a slot that is already booked." };

  localStorage.setItem(STORAGE_KEYS.SLOTS, JSON.stringify(slots.filter((s) => s.id !== slotId)));
  return { ok: true };
}

// --- Appointment Helpers (Conflict Prevention + Status Transitions) ---
function requestAppointment(studentId, slotId, type, purpose) {
  const slots = getSlots();
  const slot = slots.find((s) => s.id === slotId);
  if (!slot || slot.isBooked) return { ok: false, message: "This slot is no longer available." };

  slot.isBooked = true;
  localStorage.setItem(STORAGE_KEYS.SLOTS, JSON.stringify(slots));

  const apts = getAppointments();
  const newApt = {
    id: "apt_" + Date.now(),
    slotId,
    studentId,
    lecturerId: slot.lecturerId,
    type,
    purpose,
    status: "Pending",
    rejectionRemark: "",
    createdAt: new Date().toISOString(),
  };
  apts.push(newApt);
  localStorage.setItem(STORAGE_KEYS.APPOINTMENTS, JSON.stringify(apts));
  return { ok: true, appointment: newApt };
}

function updateAppointmentStatus(aptId, status, rejectionRemark = "") {
  const apts = getAppointments();
  const apt = apts.find((a) => a.id === aptId);
  if (!apt) return { ok: false, message: "Appointment not found." };

  apt.status = status;
  apt.rejectionRemark = rejectionRemark;
  localStorage.setItem(STORAGE_KEYS.APPOINTMENTS, JSON.stringify(apts));

  // Free up the slot if rejected or cancelled
  if (status === "Rejected" || status === "Cancelled") {
    const slots = getSlots();
    const slot = slots.find((s) => s.id === apt.slotId);
    if (slot) {
      slot.isBooked = false;
      localStorage.setItem(STORAGE_KEYS.SLOTS, JSON.stringify(slots));
    }
  }
  return { ok: true, appointment: apt };
}

initDB();
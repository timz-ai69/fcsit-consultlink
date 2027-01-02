const byId = id => document.getElementById(id);
const student = getCurrentUser();
const modal = document.querySelector("dialog");
const slotById = id => getSlots().find(s => s.id === id);
const lecturer = id => getUsers().find(u => u.id === id)?.name || "Lecturer";
const mine = () => getAppointments().filter(a => a.studentId === student.id);
const active = a => ["Pending","Approved","Reschedule Requested"].includes(a.status) && futureSlot(slotById(a.slotId));
const ordered = (a,b) => (a.date+a.startTime).localeCompare(b.date+b.startTime);
const dateText = date => new Date(date+"T12:00:00Z").toLocaleDateString("en-GB", {
  weekday:"short", day:"numeric", month:"short", year:"numeric", timeZone:"UTC"
});
const time = s => s.startTime+" – "+s.endTime;
const when = s => s ? dateText(s.date)+" · "+time(s) : "Slot removed";
let historyView = false;

function validSession() {
  if (student?.role === "student" && getCurrentUser()?.id === student.id) return true;
  location.replace("../../index.html");
  return false;
}

function add(parent, tag, text, cls = "") {
  const el = document.createElement(tag);
  el.textContent = text;
  el.className = cls;
  parent.append(el);
  return el;
}

function available(s, apt) {
  return futureSlot(s) && !s.isBooked && (!apt || apt.lecturerId === s.lecturerId) &&
    !studentConflict(student.id, s, apt?.id);
}

function renderSlots() {
  const box = byId("slots");
  box.replaceChildren();
  const id = byId("lecturer").value;
  const date = byId("date").value;
  const groups = new Map();
  for (const s of getSlots().sort(ordered)) {
    if ((id && id !== s.lecturerId) || (date && date !== s.date) || !available(s)) continue;
    const key = s.lecturerId + "/" + s.date;
    if (!groups.has(key)) {
      const group = add(box,"div","");
      add(group,"h3",lecturer(s.lecturerId));
      add(group,"p",dateText(s.date));
      groups.set(key,group);
    }
    add(groups.get(key),"button",time(s)).onclick = () => openForm("book",s);
  }
  if (!groups.size) add(box,"p","No available times. Try another lecturer or date.");
}

function card(a) {
  const item = add(byId("meetings"),"article","");
  const row = add(item,"div","","row");
  add(row,"h3",lecturer(a.lecturerId));
  add(row,"span",a.status,"badge "+a.status);
  add(item,"div",when(slotById(a.slotId)),"time");
  add(item,"p",(a.type === "FYP" ? "FYP supervision" : a.type)+" · "+a.purpose);
  if (a.rejectionRemark) add(item,"p","Reason — "+a.rejectionRemark);
  const change = getChangeRequests().filter(c => c.aptId === a.id).pop();
  const waiting = change?.status === "Pending";
  if (waiting) add(item,"p","Time change pending for "+when(change.date ? change : slotById(change.newSlotId))+". Your original time is still booked.");
  if (change?.status === "Rejected") add(item,"p","Time change declined. Original time retained.");
  if (!active(a)) return;
  const buttons = add(item,"div","","buttons");
  if (a.status === "Approved" && !waiting) {
    add(buttons,"button","Reschedule","primary").onclick = () => openForm("move",slotById(a.slotId),a);
  }
  add(buttons,"button","Cancel","danger").onclick = () => openForm("cancel",slotById(a.slotId),a);
}

function render() {
  if (!validSession()) return;
  const all = mine();
  const next = all.filter(active).sort((a,b) => ordered(slotById(a.slotId),slotById(b.slotId)));
  const past = all.filter(a => !active(a)).reverse();
  byId("summary").textContent = next.length ? next.filter(a=>a.status === "Approved").length+" confirmed  ·  "+next.filter(a=>a.status === "Pending").length+" awaiting approval" : "Choose a time for your next consultation.";
  byId("active").textContent = "Upcoming ("+next.length+")";
  byId("history").textContent = "History ("+past.length+")";
  byId("active").setAttribute("aria-pressed",!historyView);
  byId("history").setAttribute("aria-pressed",historyView);
  byId("meetings").replaceChildren();
  const list = historyView ? past : next;
  list.forEach(card);
  if (!list.length) add(byId("meetings"),"article",historyView ? "No consultation history yet." : "No upcoming consultations.");
  renderSlots();
}

function openForm(mode, original, apt) {
  const booking = mode === "book", moving = mode === "move";
  const fields = byId("fields");
  fields.replaceChildren();
  byId("error").textContent = "";
  byId("title").textContent = booking ? "Request a consultation" : moving ? "Reschedule consultation" : "Cancel consultation?";
  byId("details").textContent = lecturer(original.lecturerId)+" · "+when(original);
  const confirm = byId("confirm");
  confirm.textContent = booking ? "Send request" : moving ? "Request change" : "Confirm cancellation";
  confirm.className = booking || moving ? "primary" : "danger";
  confirm.disabled = false;
  const choices = new Map();
  let select, note;
  if (booking || moving) {
    add(fields,"label",booking ? "Consultation type" : "New time").htmlFor = "choice";
    select = add(fields,"select","");
    select.id = "choice";
    if (booking) {
      select.add(new Option("General academic consultation","General"));
      select.add(new Option("Final-year project supervision","FYP"));
    } else {
      for (const s of getSlots().filter(s => available(s,apt)).sort(ordered)) {
        choices.set(s.id,s);
        select.add(new Option(when(s),s.id));
      }
      confirm.disabled = !choices.size;
      add(fields,"p",choices.size ? "Your original time stays booked until the lecturer approves the change." : "This lecturer has no alternative times available.");
    }
  }
  if (!moving) {
    add(fields,"label",booking ? "Consultation purpose" : "Reason for cancellation").htmlFor = "note";
    note = add(fields,"textarea","");
    note.id = "note";
    note.required = true;
    note.rows = 4;
    note.maxLength = 500;
  }
  byId("action").onsubmit = event => {
    event.preventDefault();
    if (!validSession()) return;
    const fail = message => byId("error").textContent = message;
    const current = apt && mine().find(a => a.id === apt.id);
    if (apt && (!current || current.slotId !== original.id || !active(current))) return fail("Appointment changed. Go back and try again.");
    if (note && !note.value.trim()) return fail("Please enter a short explanation.");
    const selected = moving ? choices.get(select.value) : original;
    const slot = slotById(selected.id);
    if (!slot || when(slot) !== when(selected) || slot.lecturerId !== selected.lecturerId ||
        ((booking || moving) && !available(slot,current))) return fail("Time no longer available. Go back and choose another.");
    const result = booking ? requestAppointment(student.id,slot.id,select.value,note.value.trim())
      : moving ? requestTimeChange(current,slot) : cancelConsultation(current.id,note.value,"student");
    if (!result.ok) return fail(result.message);
    modal.close();
    historyView = mode === "cancel";
    byId("notice").textContent = booking ? "Request sent for lecturer approval." : moving ? "Time change requested." : "Consultation cancelled.";
    render();
    window.scrollTo(0,0);
  };
  modal.showModal();
}

if (validSession()) {
  byId("name").textContent = student.name;
  byId("greeting").textContent = "Hello, "+student.name.split(" ")[0]+"!";
  byId("today").textContent = new Date().toLocaleDateString("en-GB",{timeZone:"Asia/Kuala_Lumpur",dateStyle:"full"});
  byId("lecturer").add(new Option("All lecturers",""));
  for (const u of getUsers().filter(u=>u.role === "lecturer")) byId("lecturer").add(new Option(u.name,u.id));
  byId("lecturer").onchange = byId("date").onchange = renderSlots;
  for (const id of ["active","history"]) byId(id).onclick = () => {
    historyView = id === "history";
    byId("notice").textContent = "";
    render();
  };
  byId("back").onclick = () => {modal.close();render();};
  byId("logout").onclick = () => {logout();location.replace("../../index.html");};
  window.addEventListener("storage",render);
  window.addEventListener("pageshow",render);
  render();
}

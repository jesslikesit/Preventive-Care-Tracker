export const timingGroups = ["Due now", "Coming up", "Up to date", "Needs verification", "Discuss with patient"];
export const actions = ["Ordered", "Completed", "Reconciled", "Declined", "Deferred"];

export function localDay(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part, index) => String(part).padStart(index === 0 ? 4 : 2, "0")).join("-");
}

export function formatDay(day) {
  return new Date(day + "T12:00:00").toLocaleDateString("en-US", {
    month: "short", day: "numeric", year: "numeric",
  });
}

export function addInterval(day, { days = 0, months = 0, years = 0 }) {
  const date = new Date(day + "T12:00:00");
  const originalDay = date.getDate();
  date.setDate(1);
  date.setMonth(date.getMonth() + months + years * 12);
  const lastOfMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  date.setDate(Math.min(originalDay, lastOfMonth) + days);
  return localDay(date);
}

export function ageInMonths(profile, today) {
  if (!profile.dob) {
    if (profile.age === "" || profile.age == null) return null;
    return Number(profile.age) * (profile.ageUnit === "months" ? 1 : 12);
  }
  const [year, month, day] = today.split("-").map(Number);
  const [birthYear, birthMonth, birthDay] = profile.dob.split("-").map(Number);
  return (year - birthYear) * 12 + month - birthMonth - (day < birthDay ? 1 : 0);
}

export function patientBMI(profile) {
  if (Number(profile.bmi) > 0) return Number(profile.bmi);
  const height = Number(profile.height) * (profile.units === "us" ? 0.0254 : 0.01);
  const weight = Number(profile.weight) * (profile.units === "us" ? 0.45359237 : 1);
  return height > 0 && weight > 0 ? Math.round(10 * weight / height ** 2) / 10 : null;
}

export function recordEvent(record, action, day, today, eventId = globalThis.crypto.randomUUID()) {
  if (!actions.includes(action) || !day || day > today) return record;
  const event = { id: eventId, action, day };
  const events = (record.events ?? []).filter(existing => existing.id !== eventId);
  return { ...record, events: [...events, event] };
}

export function careTiming(item, record = {}, today, horizon) {
  const events = record.events ?? [];
  const lastCare = events.filter(event => ["Completed", "Reconciled"].includes(event.action))
    .map(event => event.day).sort().at(-1);
  const interval = item.intervals?.[record.method ?? (item.intervals?.length === 1 ? 0 : -1)];
  const startingDate = record.startDate || (interval?.event ? "" : lastCare);
  const label = interval?.event || "Last completed";
  const explanation = startingDate && interval ? `${label} ${formatDay(startingDate)} · ${interval.label}` : "";
  const due = record.dueDate || (startingDate && interval ? addInterval(startingDate, interval) : "");
  if (item.discuss) return { status: "Discuss with patient", due: "", reason: item.why };
  if (due) {
    const status = due <= today ? "Due now" : due <= addInterval(today, {days:horizon}) ? "Coming up" : "Up to date";
    return { status, due, reason: record.dueDate ? "Clinician-entered follow-up date" : explanation };
  }
  if (lastCare && item.once) return { status:"Up to date", due:"", reason:"Prior completion documented" };
  if (record.noPrior && !lastCare && !item.requiresPlan) {
    return { status:"Due now", due:"", reason:"Eligible · no prior care confirmed" };
  }
  let reason = "Verify history or set a follow-up date";
  if (item.intervals?.length > 1 && !interval) reason = "Choose the method or clinical scenario";
  else if (interval) reason = `${interval.label} · ${label.toLowerCase()} date needed`;
  else if (lastCare || item.requiresPlan) reason = "Individualize based on clinical judgment";
  return { status:"Needs verification", due:"", reason };
}

export function summarySections(items, records, today, horizon) {
  const sections = {
    "Today's visit":[], "Due now":[], "Needs verification":[],
    "Follow-up plan":[], "Upcoming":[], "Past history":[],
  };
  for (const item of items) {
    const record = records[item.id] ?? {};
    for (const event of record.events ?? []) {
      const label = event.action === "Reconciled" ? "Completed" : event.action;
      const destination = event.day === today ? "Today's visit" : "Past history";
      sections[destination].push({ id:event.id, day:event.day,
        text:`${item.title} — ${label} on ${formatDay(event.day)}` });
    }
    if (record.plan?.trim()) sections["Follow-up plan"].push({ id:"documented:" + item.id, text:item.title+" — "+record.plan.trim() });
    const timing = careTiming(item, record, today, horizon);
    const destination = timing.status === "Coming up" ? "Upcoming" : timing.status;
    if (["Due now", "Needs verification"].includes(destination)
      && record.events?.some(event => event.day === today)) continue;
    sections[destination]?.push({ id:"plan:" + item.id, day:timing.due,
      text:`${item.title} — ${timing.due ? formatDay(timing.due) : timing.reason}` });
  }
  sections["Past history"].sort((a,b) => b.day.localeCompare(a.day));
  sections.Upcoming.sort((a,b) => a.day.localeCompare(b.day));
  return Object.entries(sections).filter(([,rows]) => rows.length);
}

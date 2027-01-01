import { buildDemoHistory, DEMO_SAFETY_PLAN } from "./demo.js";
import { localDateKey } from "./dates.js";
import { SIGNAL_IDS } from "./signals.js";

const STORAGE_KEY = "crisismind.v1";

const EMPTY_PLAN = {
  warningSigns: [],
  coping: [],
  people: [],
  professionalHelp: [],
};

function emptyState() {
  return {
    version: 1,
    checkIns: [],
    safetyPlan: { ...EMPTY_PLAN, people: [] },
    demoActive: false,
    welcomeSeen: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function readRaw() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function writeRaw(state) {
  const next = { ...state, updatedAt: new Date().toISOString() };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  return next;
}

function normalizePlan(plan) {
  return {
    warningSigns: Array.isArray(plan?.warningSigns) ? plan.warningSigns.filter(Boolean) : [],
    coping: Array.isArray(plan?.coping) ? plan.coping.filter(Boolean) : [],
    people: Array.isArray(plan?.people)
      ? plan.people
          .filter((person) => person && (person.name || person.contact))
          .map((person) => ({
            name: String(person.name || "").trim(),
            contact: String(person.contact || "").trim(),
          }))
      : [],
    professionalHelp: Array.isArray(plan?.professionalHelp)
      ? plan.professionalHelp.filter(Boolean)
      : [],
  };
}

function normalizeCheckIn(entry) {
  if (!entry || !entry.date) return null;
  const normalized = {
    id: entry.id || `checkin-${entry.date}`,
    date: entry.date,
    note: typeof entry.note === "string" ? entry.note : "",
    demo: Boolean(entry.demo),
    createdAt: entry.createdAt || new Date().toISOString(),
    updatedAt: entry.updatedAt || new Date().toISOString(),
  };
  for (const id of SIGNAL_IDS) {
    const value = Number(entry[id]);
    if (!Number.isInteger(value) || value < 1 || value > 5) return null;
    normalized[id] = value;
  }
  return normalized;
}

export function loadState() {
  const raw = readRaw();
  if (!raw) {
    const seeded = emptyState();
    seeded.checkIns = buildDemoHistory();
    seeded.safetyPlan = clone(DEMO_SAFETY_PLAN);
    seeded.demoActive = true;
    return writeRaw(seeded);
  }

  const state = emptyState();
  state.welcomeSeen = Boolean(raw.welcomeSeen);
  state.demoActive = Boolean(raw.demoActive);
  state.createdAt = raw.createdAt || state.createdAt;
  state.safetyPlan = normalizePlan(raw.safetyPlan);
  state.checkIns = (Array.isArray(raw.checkIns) ? raw.checkIns : [])
    .map(normalizeCheckIn)
    .filter(Boolean)
    .sort((a, b) => a.date.localeCompare(b.date));
  return state;
}

export function saveState(state) {
  return writeRaw({
    ...state,
    safetyPlan: normalizePlan(state.safetyPlan),
    checkIns: sortUnique(state.checkIns),
  });
}

function sortUnique(checkIns) {
  const byDate = new Map();
  for (const entry of checkIns) {
    const normalized = normalizeCheckIn(entry);
    if (normalized) byDate.set(normalized.date, normalized);
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

export function getTodayCheckIn(state, today = localDateKey()) {
  return state.checkIns.find((entry) => entry.date === today) || null;
}

export function upsertCheckIn(state, payload) {
  const today = payload.date || localDateKey();
  const existing = getTodayCheckIn(state, today);
  const now = new Date().toISOString();
  const nextEntry = normalizeCheckIn({
    ...payload,
    date: today,
    id: existing?.id || `checkin-${today}`,
    demo: false,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  });
  if (!nextEntry) {
    throw new Error("Check-in needs a score from 1 to 5 for each signal.");
  }

  const checkIns = state.checkIns.filter((entry) => entry.date !== today);
  checkIns.push(nextEntry);
  const demoActive = checkIns.some((entry) => entry.demo);
  return saveState({ ...state, checkIns, demoActive });
}

export function updateSafetyPlan(state, safetyPlan) {
  return saveState({ ...state, safetyPlan });
}

export function markWelcomeSeen(state) {
  return saveState({ ...state, welcomeSeen: true });
}

export function clearDemoHistory(state) {
  const checkIns = state.checkIns.filter((entry) => !entry.demo);
  return saveState({
    ...state,
    checkIns,
    demoActive: false,
    safetyPlan: state.demoActive ? clone(EMPTY_PLAN) : state.safetyPlan,
  });
}

export function deleteAllData() {
  const cleared = emptyState();
  cleared.welcomeSeen = true;
  cleared.demoActive = false;
  return writeRaw(cleared);
}

export function exportPayload(state) {
  return {
    app: "CrisisMind",
    exportedAt: new Date().toISOString(),
    disclaimer:
      "Personal check-in data. Pattern detection only. Not a diagnosis and not emergency care.",
    checkIns: state.checkIns,
    safetyPlan: state.safetyPlan,
  };
}

export function restoreDemo(state) {
  const own = state.checkIns.filter((entry) => !entry.demo);
  const today = localDateKey();
  const demo = buildDemoHistory(today).filter(
    (entry) => !own.some((item) => item.date === entry.date),
  );
  return saveState({
    ...state,
    checkIns: [...demo, ...own],
    safetyPlan:
      state.safetyPlan.warningSigns.length ||
      state.safetyPlan.coping.length ||
      state.safetyPlan.people.length ||
      state.safetyPlan.professionalHelp.length
        ? state.safetyPlan
        : clone(DEMO_SAFETY_PLAN),
    demoActive: demo.length > 0,
  });
}

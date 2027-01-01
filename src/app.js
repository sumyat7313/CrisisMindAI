import {
  compareToBaseline,
  comparisonPhrase,
  computeBaseline,
  detectEarlySignal,
  joinLabels,
  listMovedSignalLabels,
  round1,
} from "./patterns.js";
import {
  formatLongDate,
  formatShortDate,
  greetingForHour,
  localDateKey,
} from "./dates.js";
import { GROUNDING_STEPS, HELP_RESOURCES, noteSuggestsImmediateDanger, pickNextStep } from "./safety.js";
import { SIGNALS, scoreLabel, signalById } from "./signals.js";
import {
  clearDemoHistory,
  deleteAllData,
  exportPayload,
  getTodayCheckIn,
  loadState,
  markWelcomeSeen,
  restoreDemo,
  updateSafetyPlan,
  upsertCheckIn,
} from "./store.js";

const ROUTES = ["today", "check-in", "signal", "pause", "plan", "help", "history", "data"];

let state = loadState();
let route = parseRoute();
let checkInDraft = blankDraft();
let groundingIndex = 0;
let nextStep = pickNextStep();
let helpReason = "";
let planDraft = emptyPlanDraft();
let confirmDelete = false;

function blankDraft() {
  return {
    mood: null,
    sleep: null,
    energy: null,
    connection: null,
    hope: null,
    note: "",
  };
}

function emptyPlanDraft() {
  return {
    warningSigns: "",
    coping: "",
    personName: "",
    personContact: "",
    professionalHelp: "",
  };
}

function parseRoute() {
  const hash = location.hash.replace(/^#\/?/, "") || "today";
  const name = hash.split("?")[0];
  return ROUTES.includes(name) ? name : "today";
}

function navigate(next, { reason } = {}) {
  if (reason) helpReason = reason;
  const target = `#/${next}`;
  if (location.hash === target) {
    route = next;
    render();
    return;
  }
  location.hash = target;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function todayKey() {
  return localDateKey();
}

function earlySignal() {
  return detectEarlySignal(state.checkIns);
}

function baselineForToday() {
  return computeBaseline(state.checkIns, { excludeDate: todayKey() });
}

function startApp(root) {
  window.addEventListener("hashchange", () => {
    const next = parseRoute();
    if (next !== "help") helpReason = "";
    route = next;
    if (route === "pause") groundingIndex = 0;
    render();
    window.scrollTo(0, 0);
  });

  root.addEventListener("click", onClick);
  root.addEventListener("submit", onSubmit);
  root.addEventListener("input", onInput);

  if (!location.hash) location.hash = "#/today";
  else render();
}

function onInput(event) {
  const target = event.target;
  if (target.matches("[data-note]")) {
    checkInDraft.note = target.value;
  }
  if (target.matches("[data-plan-field]")) {
    planDraft[target.dataset.planField] = target.value;
  }
}

function onClick(event) {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const action = button.dataset.action;

  if (action === "go") {
    if (button.dataset.route === "help" && !helpReason) helpReason = "";
    if (button.dataset.route !== "help") helpReason = "";
    navigate(button.dataset.route);
    return;
  }
  if (action === "score") {
    checkInDraft[button.dataset.signal] = Number(button.dataset.value);
    render();
    return;
  }
  if (action === "welcome-continue") {
    state = markWelcomeSeen(state);
    render();
    return;
  }
  if (action === "welcome-clear") {
    state = markWelcomeSeen(clearDemoHistory(state));
    render();
    return;
  }
  if (action === "clear-demo") {
    state = clearDemoHistory(state);
    confirmDelete = false;
    render();
    return;
  }
  if (action === "restore-demo") {
    state = restoreDemo(state);
    render();
    return;
  }
  if (action === "ground-next") {
    groundingIndex = Math.min(groundingIndex + 1, GROUNDING_STEPS.length);
    render();
    return;
  }
  if (action === "ground-back") {
    groundingIndex = Math.max(groundingIndex - 1, 0);
    render();
    return;
  }
  if (action === "new-step") {
    nextStep = pickNextStep(Date.now() + Math.random() * 1000);
    render();
    return;
  }
  if (action === "export") {
    downloadExport();
    return;
  }
  if (action === "ask-delete") {
    confirmDelete = true;
    render();
    return;
  }
  if (action === "cancel-delete") {
    confirmDelete = false;
    render();
    return;
  }
  if (action === "confirm-delete") {
    state = deleteAllData();
    checkInDraft = blankDraft();
    confirmDelete = false;
    helpReason = "";
    navigate("today");
    render();
    return;
  }
  if (action === "remove-plan-item") {
    removePlanItem(button.dataset.list, Number(button.dataset.index));
  }
}

function onSubmit(event) {
  const form = event.target;
  if (form.matches("[data-checkin-form]")) {
    event.preventDefault();
    saveCheckIn();
    return;
  }
  if (form.matches("[data-plan-form]")) {
    event.preventDefault();
    addPlanItem(form.dataset.planForm);
  }
}

function saveCheckIn() {
  const missing = SIGNALS.some((signal) => !checkInDraft[signal.id]);
  if (missing) {
    const error = document.querySelector("[data-checkin-error]");
    if (error) error.hidden = false;
    return;
  }

  const note = checkInDraft.note.trim();
  state = upsertCheckIn(state, { ...checkInDraft, note, date: todayKey() });
  checkInDraft = blankDraft();

  if (noteSuggestsImmediateDanger(note)) {
    navigate("help", {
      reason:
        "Your note sounds like you may need support right now. Please reach a person. You do not have to handle this alone.",
    });
    return;
  }

  navigate("today");
}

function addPlanItem(list) {
  const plan = structuredClone(state.safetyPlan);
  if (list === "people") {
    const name = planDraft.personName.trim();
    const contact = planDraft.personContact.trim();
    if (!name && !contact) return;
    plan.people.push({ name, contact });
    planDraft.personName = "";
    planDraft.personContact = "";
  } else {
    const field = list === "professionalHelp" ? "professionalHelp" : list;
    const value = planDraft[field].trim();
    if (!value) return;
    plan[list].push(value);
    planDraft[field] = "";
  }
  state = updateSafetyPlan(state, plan);
  render();
}

function removePlanItem(list, index) {
  const plan = structuredClone(state.safetyPlan);
  plan[list].splice(index, 1);
  state = updateSafetyPlan(state, plan);
  render();
}

function downloadExport() {
  const blob = new Blob([JSON.stringify(exportPayload(state), null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `crisismind-export-${todayKey()}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function render() {
  const root = document.getElementById("app");
  const today = getTodayCheckIn(state);
  if (route === "check-in" && today && !SIGNALS.some((signal) => checkInDraft[signal.id])) {
    checkInDraft = {
      mood: today.mood,
      sleep: today.sleep,
      energy: today.energy,
      connection: today.connection,
      hope: today.hope,
      note: today.note || "",
    };
  }

  root.innerHTML = `
    <div class="shell">
      ${header()}
      ${state.welcomeSeen ? "" : welcome()}
      <main id="main" class="main">${page()}</main>
      ${footer()}
      ${mobileNav()}
    </div>
  `;
}

function header() {
  return `
    <header class="topbar">
      <a class="brand" href="#/today" data-action="go" data-route="today">
        <span class="brand-mark" aria-hidden="true"></span>
        <span>
          <strong>CrisisMind</strong>
          <small>Private check-in</small>
        </span>
      </a>
      <nav class="desktop-nav" aria-label="Primary">
        ${navLinks()}
      </nav>
      <a class="help-now" href="#/help" data-action="go" data-route="help">Help now</a>
    </header>
  `;
}

function navLinks() {
  const items = [
    ["today", "Today"],
    ["check-in", "Check-in"],
    ["plan", "Safety plan"],
    ["history", "History"],
    ["data", "Your data"],
  ];
  return items
    .map(
      ([id, label]) => `
        <a href="#/${id}" data-action="go" data-route="${id}" class="${route === id ? "is-active" : ""}">${label}</a>
      `,
    )
    .join("");
}

function mobileNav() {
  return `
    <nav class="mobile-nav" aria-label="Primary">
      ${navLinks()}
    </nav>
  `;
}

function footer() {
  return `
    <footer class="footer">
      <p>CrisisMind looks for patterns in your own check-ins. It is not a diagnosis, not a clinician, and not emergency care.</p>
      <p>If you are in immediate danger in Singapore, call <a href="tel:995">995</a>. For a listening ear, call SOS at <a href="tel:1767">1767</a>.</p>
    </footer>
  `;
}

function welcome() {
  return `
    <div class="welcome" role="dialog" aria-labelledby="welcome-title">
      <div class="welcome-card">
        <p class="eyebrow">A quiet first look</p>
        <h1 id="welcome-title">This stays on your device.</h1>
        <p>CrisisMind is a private check-in. There is no account. Your notes and scores stay in this browser.</p>
        ${
          state.demoActive
            ? `<p>A short demo history is loaded so you can see how a personal baseline and an early signal look. You can clear it now or later.</p>`
            : `<p>You can start with today’s check-in. A demo history is available later under Your data if you want to see the early-signal view.</p>`
        }
        <p class="fine">This is pattern detection, not a diagnosis. It cannot prevent a crisis, and it is not emergency care.</p>
        <div class="row">
          <button class="btn primary" data-action="welcome-continue">${state.demoActive ? "Look around with the demo" : "Start"}</button>
          ${state.demoActive ? `<button class="btn" data-action="welcome-clear">Clear demo and start fresh</button>` : ""}
        </div>
      </div>
    </div>
  `;
}

function page() {
  switch (route) {
    case "check-in":
      return checkInPage();
    case "signal":
      return signalPage();
    case "pause":
      return pausePage();
    case "plan":
      return planPage();
    case "help":
      return helpPage();
    case "history":
      return historyPage();
    case "data":
      return dataPage();
    default:
      return todayPage();
  }
}

function demoBanner() {
  if (!state.demoActive) return "";
  return `
    <aside class="banner">
      <p>Demo history is on, so the early-signal view is visible. It is sample data, not yours.</p>
      <button class="btn small" data-action="clear-demo">Clear demo history</button>
    </aside>
  `;
}

function todayPage() {
  const today = getTodayCheckIn(state);
  const baseline = baselineForToday();
  const signal = earlySignal();
  const comparisons = today ? compareToBaseline(today, baseline) : null;

  return `
    ${demoBanner()}
    <section class="hero">
      <p class="eyebrow">${escapeHtml(formatLongDate(todayKey()))}</p>
      <h1>${greetingForHour()}. A minute is enough.</h1>
      <p class="lede">Notice how today sits next to your own recent days. This is pattern detection, not a diagnosis and not a clinician.</p>
    </section>

    ${
      signal.active
        ? `<section class="card signal-card">
            <p class="eyebrow">Early signal</p>
            <h2>Several signals have moved together.</h2>
            <p>${escapeHtml(joinLabels(listMovedSignalLabels(signal, signalById)))} have been lower than your usual pattern over the last few days.</p>
            <p class="fine">This is a calm notice from your own check-ins. It is not a diagnosis.</p>
            <div class="row">
              <button class="btn primary" data-action="go" data-route="signal">See what moved</button>
              <button class="btn" data-action="go" data-route="pause">Take a short pause</button>
            </div>
          </section>`
        : ""
    }

    <section class="card">
      ${
        today
          ? `<p class="eyebrow">Today’s check-in</p>
             <h2>Here is today, next to your baseline.</h2>
             ${baseline.ready ? comparisonList(today, comparisons) : baselineWait(baseline)}
             <div class="row">
               <button class="btn" data-action="go" data-route="check-in">Update today’s check-in</button>
               <button class="btn" data-action="go" data-route="history">See history</button>
             </div>`
          : `<p class="eyebrow">Today</p>
             <h2>No check-in yet.</h2>
             <p>Mood, sleep, energy, connection, and hope. An optional note if you want one.</p>
             <button class="btn primary" data-action="go" data-route="check-in">Start today’s check-in</button>`
      }
    </section>

    <section class="grid-2">
      <article class="card">
        <p class="eyebrow">If today feels heavy</p>
        <h2>A short pause</h2>
        <p>Grounding, one small next step, and your safety plan.</p>
        <button class="btn" data-action="go" data-route="pause">Begin</button>
      </article>
      <article class="card">
        <p class="eyebrow">Always reachable</p>
        <h2>Help now</h2>
        <p>Singapore lines, plus a way to find help elsewhere. CrisisMind is not emergency care.</p>
        <button class="btn" data-action="go" data-route="help">Open Help now</button>
      </article>
    </section>
  `;
}

function baselineWait(baseline) {
  return `<p>Your personal baseline needs ${baseline.needed} earlier check-ins. You have ${baseline.days} so far. Keep checking in, and the comparison will appear.</p>`;
}

function comparisonList(today, comparisons) {
  return `
    <ul class="compare-list">
      ${SIGNALS.map((signal) => {
        const comparison = comparisons?.[signal.id];
        const phrase = comparisonPhrase(signal.label, comparison);
        return `
          <li>
            <div>
              <strong>${signal.label}</strong>
              <span>${escapeHtml(scoreLabel(signal.id, today[signal.id]))}</span>
            </div>
            <p>${escapeHtml(phrase)}</p>
            ${meter(today[signal.id], comparison?.baseline)}
          </li>
        `;
      }).join("")}
    </ul>
  `;
}

function meter(value, baseline) {
  const width = (value / 5) * 100;
  const mark = baseline ? (baseline / 5) * 100 : null;
  return `
    <div class="meter" aria-hidden="true">
      <span class="meter-fill" style="width:${width}%"></span>
      ${mark == null ? "" : `<span class="meter-mark" style="left:${mark}%"></span>`}
    </div>
  `;
}

function checkInPage() {
  const today = getTodayCheckIn(state);
  return `
    <section class="hero compact">
      <p class="eyebrow">Under a minute</p>
      <h1>${today ? "Update today’s check-in" : "Today’s check-in"}</h1>
      <p class="lede">Choose what fits. There is no right score.</p>
    </section>
    <form class="card checkin-form" data-checkin-form>
      ${SIGNALS.map((signal) => scaleField(signal)).join("")}
      <label class="note-field">
        <span>Optional note</span>
        <textarea data-note rows="3" maxlength="500" placeholder="A few words, if you want them.">${escapeHtml(checkInDraft.note)}</textarea>
      </label>
      <p class="fine">If a note suggests you may be in immediate danger, CrisisMind will open Help now. Notes stay in this browser.</p>
      <p class="error" data-checkin-error hidden>Please choose a score for each signal.</p>
      <button class="btn primary" type="submit">Save check-in</button>
    </form>
  `;
}

function scaleField(signal) {
  const current = checkInDraft[signal.id];
  return `
    <fieldset class="scale">
      <legend>${escapeHtml(signal.prompt)}</legend>
      <div class="scale-options">
        ${signal.scale
          .map((label, index) => {
            const value = index + 1;
            const pressed = current === value;
            return `<button type="button" class="scale-btn ${pressed ? "is-selected" : ""}" data-action="score" data-signal="${signal.id}" data-value="${value}" aria-pressed="${pressed}">
              <span>${value}</span>
              <small>${escapeHtml(label)}</small>
            </button>`;
          })
          .join("")}
      </div>
    </fieldset>
  `;
}

function signalPage() {
  const signal = earlySignal();
  if (!signal.active) {
    return `
      <section class="hero compact">
        <p class="eyebrow">Early signal</p>
        <h1>No cluster of changes right now.</h1>
        <p class="lede">When several signals sit lower than your usual for a few days, a calm notice will appear here.</p>
        <button class="btn" data-action="go" data-route="today">Back to today</button>
      </section>
    `;
  }

  return `
    ${demoBanner()}
    <section class="hero compact">
      <p class="eyebrow">Pattern detection</p>
      <h1>A few signals have moved together.</h1>
      <p class="lede">From ${escapeHtml(formatShortDate(signal.recentFrom))} to ${escapeHtml(formatShortDate(signal.recentTo))}, these sat lower than your earlier days: ${escapeHtml(joinLabels(listMovedSignalLabels(signal, signalById)))}.</p>
    </section>
    <section class="card">
      <ul class="moved-list">
        ${signal.moved
          .map((item) => {
            const meta = signalById(item.id);
            return `<li>
              <strong>${escapeHtml(meta.label)}</strong>
              <span>Recent average ${round1(item.recentAvg)} · usual ${round1(item.priorAvg)}</span>
            </li>`;
          })
          .join("")}
      </ul>
      <p class="fine">This names a pattern in your own scores. It is not a diagnosis, not medical advice, and not a prediction.</p>
      <div class="row">
        <button class="btn primary" data-action="go" data-route="pause">Take a short pause</button>
        <button class="btn" data-action="go" data-route="plan">Open safety plan</button>
        <button class="btn" data-action="go" data-route="help">Help now</button>
      </div>
    </section>
  `;
}

function pausePage() {
  const done = groundingIndex >= GROUNDING_STEPS.length;
  const step = GROUNDING_STEPS[groundingIndex];
  return `
    <section class="hero compact">
      <p class="eyebrow">A short intervention</p>
      <h1>Come back to the room.</h1>
      <p class="lede">This is a simple pause. It is not treatment.</p>
    </section>
    <section class="card grounding">
      ${
        done
          ? `<p class="eyebrow">Grounding</p>
             <h2>You named what is here.</h2>
             <p>Stay with one more breath if you want. Then choose one small next step.</p>
             <button class="btn" data-action="ground-back">Back</button>`
          : `<p class="eyebrow">Grounding · ${step.count}</p>
             <h2>${escapeHtml(step.prompt)}</h2>
             <p class="fine">Take the time you need. There is no score.</p>
             <div class="row">
               ${groundingIndex > 0 ? `<button class="btn" data-action="ground-back">Back</button>` : ""}
               <button class="btn primary" data-action="ground-next">${groundingIndex === GROUNDING_STEPS.length - 1 ? "Finish" : "Next"}</button>
             </div>`
      }
    </section>
    <section class="card">
      <p class="eyebrow">One small next step</p>
      <h2>${escapeHtml(nextStep)}</h2>
      <button class="btn" data-action="new-step">Offer another</button>
    </section>
    <section class="card">
      <p class="eyebrow">Your safety plan</p>
      <h2>Warning signs, coping, people, and professional help.</h2>
      <p>Keep it nearby for days that feel heavier.</p>
      <div class="row">
        <button class="btn" data-action="go" data-route="plan">Open safety plan</button>
        <button class="btn" data-action="go" data-route="help">Help now</button>
      </div>
    </section>
  `;
}

function planPage() {
  const plan = state.safetyPlan;
  return `
    ${demoBanner()}
    <section class="hero compact">
      <p class="eyebrow">Personal safety plan</p>
      <h1>Write it while things are steadier.</h1>
      <p class="lede">This is yours. It stays in this browser. It is not a clinical plan unless you make one with a professional.</p>
    </section>
    ${planList("warningSigns", "Warning signs", "What tells you a harder day may be starting?", plan.warningSigns, "I go quiet")}
    ${planList("coping", "Coping", "What has helped, even a little?", plan.coping, "A short walk")}
    ${peopleList(plan.people)}
    ${planList("professionalHelp", "Professional help", "Who can you contact for care?", plan.professionalHelp, "Clinic, counsellor, or helpline")}
    <section class="card">
      <p class="fine">If you need a person now, use Help now. In Singapore: SOS 1767, national mindline 1771, emergency 995.</p>
      <button class="btn" data-action="go" data-route="help">Help now</button>
    </section>
  `;
}

function planList(id, title, prompt, items, placeholder) {
  const field = id;
  return `
    <section class="card">
      <h2>${title}</h2>
      <p>${prompt}</p>
      <ul class="plan-items">
        ${
          items.length
            ? items
                .map(
                  (item, index) => `<li>
                    <span>${escapeHtml(item)}</span>
                    <button class="text-btn" data-action="remove-plan-item" data-list="${id}" data-index="${index}">Remove</button>
                  </li>`,
                )
                .join("")
            : `<li class="empty">Nothing added yet.</li>`
        }
      </ul>
      <form class="inline-form" data-plan-form="${id}">
        <input data-plan-field="${field}" value="${escapeHtml(planDraft[field] || "")}" maxlength="120" placeholder="${escapeHtml(placeholder)}" />
        <button class="btn" type="submit">Add</button>
      </form>
    </section>
  `;
}

function peopleList(people) {
  return `
    <section class="card">
      <h2>People</h2>
      <p>Who can you reach?</p>
      <ul class="plan-items">
        ${
          people.length
            ? people
                .map(
                  (person, index) => `<li>
                    <span><strong>${escapeHtml(person.name || "Someone")}</strong>${person.contact ? ` · ${escapeHtml(person.contact)}` : ""}</span>
                    <button class="text-btn" data-action="remove-plan-item" data-list="people" data-index="${index}">Remove</button>
                  </li>`,
                )
                .join("")
            : `<li class="empty">Nothing added yet.</li>`
        }
      </ul>
      <form class="inline-form stacked" data-plan-form="people">
        <input data-plan-field="personName" value="${escapeHtml(planDraft.personName)}" maxlength="80" placeholder="Name" />
        <input data-plan-field="personContact" value="${escapeHtml(planDraft.personContact)}" maxlength="80" placeholder="Phone or how to reach them" />
        <button class="btn" type="submit">Add person</button>
      </form>
    </section>
  `;
}

function helpPage() {
  return `
    <section class="hero compact">
      <p class="eyebrow">Help now</p>
      <h1>You can reach a person.</h1>
      <p class="lede">${
        helpReason
          ? escapeHtml(helpReason)
          : "If today feels too heavy, or you might be in danger, contact someone now."
      }</p>
      <p class="fine">CrisisMind cannot call for you, and it is not emergency care.</p>
    </section>
    <section class="help-list">
      ${HELP_RESOURCES.singapore
        .map(
          (item) => `
            <article class="card help-card">
              <h2>${escapeHtml(item.name)}</h2>
              <p>${escapeHtml(item.detail)}</p>
              <div class="row">
                ${item.actions
                  .map((action) => `<a class="btn primary" href="${escapeHtml(action.href)}">${escapeHtml(action.label)}</a>`)
                  .join("")}
              </div>
            </article>
          `,
        )
        .join("")}
      <article class="card help-card">
        <h2>${escapeHtml(HELP_RESOURCES.elsewhere.name)}</h2>
        <p>${escapeHtml(HELP_RESOURCES.elsewhere.detail)}</p>
        <a class="btn" href="${HELP_RESOURCES.elsewhere.href}" target="_blank" rel="noopener noreferrer">${escapeHtml(HELP_RESOURCES.elsewhere.label)}</a>
      </article>
    </section>
    <p class="fine help-back"><button class="text-btn" data-action="go" data-route="today">Back to today</button></p>
  `;
}

function historyPage() {
  const entries = [...state.checkIns].sort((a, b) => b.date.localeCompare(a.date));
  return `
    ${demoBanner()}
    <section class="hero compact">
      <p class="eyebrow">History</p>
      <h1>Your recent days</h1>
      <p class="lede">Scores stay in this browser. Pattern detection uses these check-ins only.</p>
    </section>
    ${
      entries.length
        ? `<section class="history-list">
            ${entries
              .map(
                (entry) => `
                  <article class="card history-card">
                    <header>
                      <h2>${escapeHtml(formatLongDate(entry.date))}</h2>
                      ${entry.demo ? `<span class="pill">Demo</span>` : ""}
                    </header>
                    <ul class="score-row">
                      ${SIGNALS.map(
                        (signal) => `<li><span>${signal.label}</span><strong>${entry[signal.id]}</strong></li>`,
                      ).join("")}
                    </ul>
                    ${entry.note ? `<p class="note">${escapeHtml(entry.note)}</p>` : ""}
                  </article>
                `,
              )
              .join("")}
          </section>`
        : `<section class="card"><p>No check-ins yet.</p><button class="btn primary" data-action="go" data-route="check-in">Start a check-in</button></section>`
    }
  `;
}

function dataPage() {
  return `
    <section class="hero compact">
      <p class="eyebrow">Your data</p>
      <h1>Export or delete everything here.</h1>
      <p class="lede">CrisisMind has no account and no server copy. Clearing this browser removes the data unless you exported it.</p>
    </section>
    ${demoBanner()}
    <section class="card">
      <h2>Export</h2>
      <p>Download a JSON file of your check-ins and safety plan.</p>
      <button class="btn primary" data-action="export">Export local data</button>
    </section>
    <section class="card">
      <h2>Demo history</h2>
      <p>${state.demoActive ? "Sample days are currently loaded." : "No demo days are loaded."}</p>
      <div class="row">
        ${state.demoActive ? `<button class="btn" data-action="clear-demo">Clear demo history</button>` : `<button class="btn" data-action="restore-demo">Load demo history</button>`}
      </div>
    </section>
    <section class="card danger-card">
      <h2>Delete all local data</h2>
      <p>This removes check-ins, notes, and your safety plan from this browser.</p>
      ${
        confirmDelete
          ? `<p>Delete everything stored by CrisisMind on this device?</p>
             <div class="row">
               <button class="btn danger" data-action="confirm-delete">Yes, delete everything</button>
               <button class="btn" data-action="cancel-delete">Keep my data</button>
             </div>`
          : `<button class="btn danger" data-action="ask-delete">Delete all local data</button>`
      }
    </section>
  `;
}

export { startApp };

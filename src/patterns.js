import { SIGNAL_IDS } from "./signals.js";

const MIN_BASELINE_DAYS = 3;
const BASELINE_WINDOW = 14;
const RECENT_WINDOW = 3;
const WORSEN_DELTA = 0.75;
const MIN_WORSENED_SIGNALS = 3;

export function sortCheckIns(checkIns) {
  return [...checkIns].sort((a, b) => a.date.localeCompare(b.date));
}

export function mean(values) {
  if (!values.length) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function round1(value) {
  return Math.round(value * 10) / 10;
}

export function computeBaseline(checkIns, { excludeDate } = {}) {
  const prior = sortCheckIns(checkIns)
    .filter((entry) => entry.date !== excludeDate)
    .slice(-BASELINE_WINDOW);

  if (prior.length < MIN_BASELINE_DAYS) {
    return {
      ready: false,
      days: prior.length,
      needed: MIN_BASELINE_DAYS,
      averages: null,
    };
  }

  const averages = {};
  for (const id of SIGNAL_IDS) {
    averages[id] = mean(prior.map((entry) => entry[id]));
  }

  return {
    ready: true,
    days: prior.length,
    needed: MIN_BASELINE_DAYS,
    averages,
    from: prior[0].date,
    to: prior[prior.length - 1].date,
  };
}

export function compareValue(today, baseline) {
  if (today == null || baseline == null) return null;
  const delta = today - baseline;
  let tone = "similar";
  if (delta <= -1.25) tone = "lower";
  else if (delta <= -0.5) tone = "a-little-lower";
  else if (delta >= 1.25) tone = "higher";
  else if (delta >= 0.5) tone = "a-little-higher";
  return { delta, tone, today, baseline };
}

export function compareToBaseline(todayEntry, baseline) {
  if (!todayEntry || !baseline?.ready) return null;
  const comparisons = {};
  for (const id of SIGNAL_IDS) {
    comparisons[id] = compareValue(todayEntry[id], baseline.averages[id]);
  }
  return comparisons;
}

export function comparisonPhrase(signalLabel, comparison) {
  if (!comparison) return `${signalLabel} has no comparison yet.`;
  const label = signalLabel.toLowerCase();
  switch (comparison.tone) {
    case "lower":
      return `${signalLabel} is lower than your recent usual.`;
    case "a-little-lower":
      return `${signalLabel} is a little lower than your recent usual.`;
    case "higher":
      return `${signalLabel} is higher than your recent usual.`;
    case "a-little-higher":
      return `${signalLabel} is a little higher than your recent usual.`;
    default:
      return `${signalLabel} is close to your recent usual.`;
  }
}

export function detectEarlySignal(checkIns) {
  const sorted = sortCheckIns(checkIns);
  if (sorted.length < MIN_BASELINE_DAYS + RECENT_WINDOW) {
    return { active: false, reason: "not-enough-history" };
  }

  const recent = sorted.slice(-RECENT_WINDOW);
  const prior = sorted.slice(0, -RECENT_WINDOW).slice(-BASELINE_WINDOW);
  if (prior.length < MIN_BASELINE_DAYS || recent.length < RECENT_WINDOW) {
    return { active: false, reason: "not-enough-history" };
  }

  const moved = [];
  for (const id of SIGNAL_IDS) {
    const priorAvg = mean(prior.map((entry) => entry[id]));
    const recentAvg = mean(recent.map((entry) => entry[id]));
    const first = recent[0][id];
    const last = recent[recent.length - 1][id];
    const declinedAcrossWindow = last <= first;
    if (recentAvg <= priorAvg - WORSEN_DELTA && declinedAcrossWindow) {
      moved.push({
        id,
        priorAvg,
        recentAvg,
        delta: recentAvg - priorAvg,
      });
    }
  }

  if (moved.length < MIN_WORSENED_SIGNALS) {
    return { active: false, reason: "within-usual", moved };
  }

  return {
    active: true,
    moved,
    recentFrom: recent[0].date,
    recentTo: recent[recent.length - 1].date,
    priorDays: prior.length,
  };
}

export function listMovedSignalLabels(earlySignal, signalById) {
  if (!earlySignal?.active) return [];
  return earlySignal.moved.map((item) => signalById(item.id)?.label || item.id);
}

export function joinLabels(labels) {
  if (labels.length === 0) return "";
  if (labels.length === 1) return labels[0];
  if (labels.length === 2) return `${labels[0]} and ${labels[1]}`;
  return `${labels.slice(0, -1).join(", ")}, and ${labels[labels.length - 1]}`;
}

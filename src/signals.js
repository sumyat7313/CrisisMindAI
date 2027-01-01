export const SIGNALS = [
  {
    id: "mood",
    label: "Mood",
    prompt: "How is your mood right now?",
    low: "Very low",
    high: "Very good",
    scale: ["Very low", "Low", "Okay", "Good", "Very good"],
  },
  {
    id: "sleep",
    label: "Sleep",
    prompt: "How was your sleep?",
    low: "Very poor",
    high: "Very restful",
    scale: ["Very poor", "Poor", "Okay", "Good", "Very restful"],
  },
  {
    id: "energy",
    label: "Energy",
    prompt: "How is your energy?",
    low: "Drained",
    high: "Energized",
    scale: ["Drained", "Low", "Okay", "Good", "Energized"],
  },
  {
    id: "connection",
    label: "Connection",
    prompt: "How connected do you feel to others?",
    low: "Isolated",
    high: "Connected",
    scale: ["Isolated", "Distant", "Okay", "Close", "Connected"],
  },
  {
    id: "hope",
    label: "Hope",
    prompt: "How hopeful do things feel?",
    low: "Hard to see ahead",
    high: "Hopeful",
    scale: ["Hard to see ahead", "Low", "Okay", "Steady", "Hopeful"],
  },
];

export const SIGNAL_IDS = SIGNALS.map((signal) => signal.id);

export function signalById(id) {
  return SIGNALS.find((signal) => signal.id === id);
}

export function scoreLabel(id, value) {
  const signal = signalById(id);
  if (!signal || value < 1 || value > 5) return "";
  return signal.scale[value - 1];
}

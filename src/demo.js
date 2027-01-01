import { localDateKey, shiftDateKey } from "./dates.js";

function entry(date, scores, note = "") {
  return {
    id: `demo-${date}`,
    date,
    mood: scores.mood,
    sleep: scores.sleep,
    energy: scores.energy,
    connection: scores.connection,
    hope: scores.hope,
    note,
    demo: true,
    createdAt: `${date}T20:00:00.000Z`,
    updatedAt: `${date}T20:00:00.000Z`,
  };
}

export function buildDemoHistory(today = localDateKey()) {
  const usual = [
    { mood: 4, sleep: 4, energy: 4, connection: 4, hope: 4 },
    { mood: 4, sleep: 3, energy: 4, connection: 4, hope: 4 },
    { mood: 3, sleep: 4, energy: 4, connection: 3, hope: 4 },
    { mood: 4, sleep: 4, energy: 3, connection: 4, hope: 4 },
    { mood: 4, sleep: 4, energy: 4, connection: 4, hope: 3 },
    { mood: 4, sleep: 3, energy: 4, connection: 4, hope: 4 },
    { mood: 4, sleep: 4, energy: 4, connection: 3, hope: 4 },
  ];

  const recent = [
    {
      scores: { mood: 3, sleep: 3, energy: 3, connection: 3, hope: 3 },
      note: "A bit flatter than usual.",
    },
    {
      scores: { mood: 2, sleep: 2, energy: 2, connection: 3, hope: 2 },
      note: "Sleep was thin. Harder to get going.",
    },
    {
      scores: { mood: 2, sleep: 2, energy: 2, connection: 3, hope: 2 },
      note: "Still heavy. Keeping the day small.",
    },
  ];

  const history = [];
  usual.forEach((scores, index) => {
    const daysAgo = 10 - index;
    history.push(entry(shiftDateKey(today, -daysAgo), scores));
  });
  recent.forEach((item, index) => {
    const daysAgo = 3 - index;
    history.push(entry(shiftDateKey(today, -daysAgo), item.scores, item.note));
  });
  return history;
}

export const DEMO_SAFETY_PLAN = {
  warningSigns: [
    "Sleep gets thin for more than two nights",
    "I stop answering messages",
    "The day feels heavier than usual",
  ],
  coping: [
    "Make tea and sit by a window",
    "Walk to the void deck and back",
    "Play one familiar song",
  ],
  people: [
    { name: "A trusted friend", contact: "Add a number when you are ready" },
  ],
  professionalHelp: [
    "SOS 1767",
    "national mindline 1771",
    "My clinic or counsellor, if I have one",
  ],
};

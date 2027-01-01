const DANGER_PATTERNS = [
  /\bsuicid/i,
  /\bkill(?:ing)? myself\b/i,
  /\bend(?:ing)? my life\b/i,
  /\bwant(?:ing)? to die\b/i,
  /\bdon'?t want to (?:live|be alive|exist)\b/i,
  /\bbetter off dead\b/i,
  /\bno reason to live\b/i,
  /\bhurt(?:ing)? myself\b/i,
  /\bharm(?:ing)? myself\b/i,
  /\bself[-\s]?harm/i,
  /\bcan'?t go on\b/i,
  /\bcannot go on\b/i,
  /\bimmediate danger\b/i,
  /\bin danger right now\b/i,
];

export function noteSuggestsImmediateDanger(note) {
  if (!note || typeof note !== "string") return false;
  const text = note.trim();
  if (!text) return false;
  return DANGER_PATTERNS.some((pattern) => pattern.test(text));
}

export const HELP_RESOURCES = {
  singapore: [
    {
      id: "sos",
      name: "Samaritans of Singapore (SOS)",
      detail: "24-hour emotional support. Call 1767 or WhatsApp 9151 1767.",
      actions: [
        { label: "Call 1767", href: "tel:1767" },
        { label: "WhatsApp 9151 1767", href: "https://wa.me/6591511767" },
      ],
    },
    {
      id: "mindline",
      name: "national mindline 1771",
      detail:
        "24/7 mental health counselling. This replaced the former IMH Mental Health Helpline (6389 2222), which IMH discontinued in June 2025.",
      actions: [
        { label: "Call 1771", href: "tel:1771" },
        { label: "WhatsApp 6669 1771", href: "https://wa.me/6566691771" },
      ],
    },
    {
      id: "imh-former",
      name: "Former IMH Mental Health Helpline",
      detail:
        "6389 2222 is the number many people still remember. IMH retired it when national mindline 1771 launched. If you need IMH directly, their 24-hour main line is 6389 2000.",
      actions: [
        { label: "Call IMH 6389 2000", href: "tel:63892000" },
      ],
    },
    {
      id: "emergency",
      name: "Emergency",
      detail: "If you or someone else is in immediate physical danger, call 995.",
      actions: [{ label: "Call 995", href: "tel:995" }],
    },
  ],
  elsewhere: {
    name: "Outside Singapore",
    detail: "Find a helpline for your country at findahelpline.com.",
    href: "https://findahelpline.com",
    label: "Open findahelpline.com",
  },
};

export const NEXT_STEPS = [
  "Drink a glass of water, slowly.",
  "Step outside or to a window for two minutes.",
  "Text one person you trust, even a short hello.",
  "Sit somewhere with a little more light.",
  "Unclench your jaw and drop your shoulders.",
  "Put on a song you already know well.",
  "Wash your face with cool water.",
  "Name one small task you can finish in five minutes.",
];

export function pickNextStep(seed = Date.now()) {
  const index = Math.abs(Number(seed)) % NEXT_STEPS.length;
  return NEXT_STEPS[index];
}

export const GROUNDING_STEPS = [
  {
    count: 5,
    sense: "see",
    prompt: "Look around and name five things you can see.",
  },
  {
    count: 4,
    sense: "feel",
    prompt: "Notice four things you can feel, such as your feet on the floor.",
  },
  {
    count: 3,
    sense: "hear",
    prompt: "Listen for three sounds, near or far.",
  },
  {
    count: 2,
    sense: "smell",
    prompt: "Find two things you can smell, or two scents you like.",
  },
  {
    count: 1,
    sense: "taste",
    prompt: "Notice one taste, or take a sip of water.",
  },
];

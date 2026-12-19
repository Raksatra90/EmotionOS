export const MOODS = [
  { score: 1, label: "Very low" },
  { score: 2, label: "Low" },
  { score: 3, label: "Okay" },
  { score: 4, label: "Good" },
  { score: 5, label: "Very good" },
];

export const EMOTIONS = [
  "Calm",
  "Anxious",
  "Tired",
  "Hopeful",
  "Overwhelmed",
  "Energized",
  "Sad",
  "Grateful",
];

const MAX_NOTE_LENGTH = 500;
const MAX_HELPFUL_LENGTH = 240;
const DAY_MS = 24 * 60 * 60 * 1000;

export function createEntry(input, createdAt = new Date(), id = globalThis.crypto.randomUUID()) {
  const score = Number(input.score);
  if (!Number.isInteger(score) || score < 1 || score > 5) {
    throw new TypeError("Choose a mood from 1 to 5.");
  }

  if (!(createdAt instanceof Date) || Number.isNaN(createdAt.getTime())) {
    throw new TypeError("The check-in date is invalid.");
  }

  const emotions = Array.isArray(input.emotions) ? [...new Set(input.emotions)] : [];
  if (emotions.some((emotion) => !EMOTIONS.includes(emotion))) {
    throw new TypeError("Choose emotions from the available list.");
  }

  const note = String(input.note ?? "").trim();
  const helpful = String(input.helpful ?? "").trim();
  if (note.length > MAX_NOTE_LENGTH) {
    throw new TypeError(`Notes must be ${MAX_NOTE_LENGTH} characters or fewer.`);
  }
  if (helpful.length > MAX_HELPFUL_LENGTH) {
    throw new TypeError(`Helpful notes must be ${MAX_HELPFUL_LENGTH} characters or fewer.`);
  }

  return {
    id,
    createdAt: createdAt.toISOString(),
    score,
    emotions,
    note,
    helpful,
  };
}

function localDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function daysBetweenLocalDates(later, earlier) {
  const [laterYear, laterMonth, laterDay] = later.split("-").map(Number);
  const [earlierYear, earlierMonth, earlierDay] = earlier.split("-").map(Number);
  const laterUtc = Date.UTC(laterYear, laterMonth - 1, laterDay);
  const earlierUtc = Date.UTC(earlierYear, earlierMonth - 1, earlierDay);
  return Math.round((laterUtc - earlierUtc) / DAY_MS);
}

function averageScores(scores) {
  return scores.reduce((sum, score) => sum + score, 0) / scores.length;
}

function average(entries) {
  return averageScores(entries.map((entry) => entry.score));
}

export function getTrendSummary(entries, now = new Date()) {
  const today = localDateKey(now);
  const recent = [];
  const previous = [];

  for (const entry of entries) {
    const date = new Date(entry.createdAt);
    if (Number.isNaN(date.getTime())) {
      continue;
    }

    const ageInDays = daysBetweenLocalDates(today, localDateKey(date));
    if (ageInDays >= 0 && ageInDays <= 6) {
      recent.push(entry);
    } else if (ageInDays >= 7 && ageInDays <= 13) {
      previous.push(entry);
    }
  }

  if (recent.length === 0) {
    return {
      kind: "empty",
      recentAverage: null,
      previousAverage: previous.length ? average(previous) : null,
    };
  }

  const recentAverage = average(recent);
  if (previous.length === 0) {
    return {
      kind: "need-history",
      recentAverage,
      previousAverage: null,
    };
  }

  const previousAverage = average(previous);
  const change = recentAverage - previousAverage;
  const direction = change > 0.2 ? "higher" : change < -0.2 ? "lower" : "similar";

  return {
    kind: "comparison",
    recentAverage,
    previousAverage,
    direction,
  };
}

export function buildMoodSeries(entries, now = new Date(), numberOfDays = 14) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const byDate = new Map();

  for (const entry of entries) {
    const date = new Date(entry.createdAt);
    if (Number.isNaN(date.getTime())) {
      continue;
    }
    const key = localDateKey(date);
    const scores = byDate.get(key) ?? [];
    scores.push(entry.score);
    byDate.set(key, scores);
  }

  return Array.from({ length: numberOfDays }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() - (numberOfDays - index - 1));
    const key = localDateKey(date);
    const scores = byDate.get(key) ?? [];
    return {
      date: key,
      label: new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(date),
      average: scores.length ? averageScores(scores) : null,
      count: scores.length,
    };
  });
}

export function filterEntries(entries, query = "", score = "") {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const selectedScore = score === "" ? null : Number(score);

  return entries.filter((entry) => {
    if (selectedScore !== null && entry.score !== selectedScore) {
      return false;
    }
    if (!normalizedQuery) {
      return true;
    }
    const searchableText = [
      entry.note,
      entry.helpful,
      ...entry.emotions,
    ].join(" ").toLocaleLowerCase();
    return searchableText.includes(normalizedQuery);
  });
}

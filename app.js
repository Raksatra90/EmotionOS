import {
  EMOTIONS,
  MOODS,
  buildMoodSeries,
  createEntry,
  filterEntries,
  getTrendSummary,
} from "./emotion.js";

const STORAGE_KEY = "emotionos.check-ins.v1";
const form = document.querySelector("#checkin-form");
const timeline = document.querySelector("#timeline");
const statusMessage = document.querySelector("#status-message");
const storageNotice = document.querySelector("#storage-notice");
const searchInput = document.querySelector("#timeline-search");
const moodFilter = document.querySelector("#mood-filter");
const moodChart = document.querySelector("#mood-chart");
const trendSummary = document.querySelector("#trend-summary");

let entries = [];
let storageReady = false;

function showStatus(message, isError = false) {
  statusMessage.textContent = message;
  statusMessage.classList.toggle("is-error", isError);
  statusMessage.hidden = !message;
}

function readEntries() {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored === null) {
    return [];
  }

  const parsed = JSON.parse(stored);
  if (!Array.isArray(parsed) || parsed.some((entry) => !isStoredEntry(entry))) {
    throw new TypeError("Saved check-ins could not be read. Export or clear the local data to continue.");
  }
  return parsed;
}

function isStoredEntry(entry) {
  return entry !== null
    && typeof entry === "object"
    && typeof entry.id === "string"
    && typeof entry.createdAt === "string"
    && !Number.isNaN(new Date(entry.createdAt).getTime())
    && Number.isInteger(entry.score)
    && MOODS.some((mood) => mood.score === entry.score)
    && Array.isArray(entry.emotions)
    && entry.emotions.every((emotion) => EMOTIONS.includes(emotion))
    && typeof entry.note === "string"
    && typeof entry.helpful === "string";
}

function setControlsEnabled(enabled) {
  form.querySelectorAll("input, textarea, button").forEach((control) => {
    control.disabled = !enabled;
  });
  document.querySelector("#export-button").disabled = !enabled;
  document.querySelector("#clear-button").disabled = !enabled;
}

function persistEntries(nextEntries) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextEntries));
  } catch {
    storageReady = false;
    setControlsEnabled(false);
    showStatus("This browser could not save your check-in. Check available storage and try again.", true);
    return false;
  }

  entries = nextEntries;
  storageReady = true;
  setControlsEnabled(true);
  storageNotice.hidden = false;
  showStatus("");
  render();
  return true;
}

function moodForScore(score) {
  return MOODS.find((mood) => mood.score === score);
}

function formatDate(isoDate, options = { dateStyle: "medium", timeStyle: "short" }) {
  const date = new Date(isoDate);
  return new Intl.DateTimeFormat(undefined, options).format(date);
}

function renderTrend() {
  const result = getTrendSummary(entries);
  trendSummary.replaceChildren();

  const heading = document.createElement("p");
  heading.className = "trend-number";
  if (result.recentAverage !== null) {
    heading.textContent = `${result.recentAverage.toFixed(1)} / 5`;
  } else {
    heading.textContent = "Not enough check-ins";
  }

  const detail = document.createElement("p");
  detail.className = "muted";
  if (result.kind === "comparison") {
    detail.textContent = `Your recent average is ${result.direction} than the previous 7 days (${result.previousAverage.toFixed(1)} / 5). This is a summary of your check-ins, not a prediction.`;
  } else if (result.kind === "need-history") {
    detail.textContent = "Add check-ins across another week to compare periods. This is descriptive reflection, not a prediction.";
  } else {
    detail.textContent = "Save a check-in to start noticing your own patterns. No predictions are made.";
  }

  trendSummary.append(heading, detail);
}

function renderChart() {
  const series = buildMoodSeries(entries);
  moodChart.replaceChildren();

  const chart = document.createElement("div");
  chart.className = "chart-bars";
  chart.setAttribute("role", "img");
  chart.setAttribute("aria-label", "Average daily mood scores over the last 14 days. Empty days have no bar.");

  for (const item of series) {
    const day = document.createElement("div");
    day.className = "chart-day";

    const track = document.createElement("div");
    track.className = "bar-track";
    const bar = document.createElement("div");
    bar.className = item.average === null ? "bar is-empty" : "bar";
    if (item.average !== null) {
      bar.style.height = `${Math.max(8, item.average / 5 * 100)}%`;
      bar.title = `${item.date}: ${item.average.toFixed(1)} out of 5 (${item.count} check-in${item.count === 1 ? "" : "s"})`;
    } else {
      bar.title = `${item.date}: no check-in`;
    }
    track.append(bar);

    const label = document.createElement("span");
    label.className = "chart-label";
    label.textContent = item.label.slice(0, 1);
    label.setAttribute("aria-hidden", "true");
    day.append(track, label);
    chart.append(day);
  }

  moodChart.append(chart);
}

function makeTag(text, className = "tag") {
  const tag = document.createElement("span");
  tag.className = className;
  tag.textContent = text;
  return tag;
}

function renderTimeline() {
  const sortedEntries = [...entries].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const visibleEntries = filterEntries(sortedEntries, searchInput.value, moodFilter.value);
  timeline.replaceChildren();

  if (visibleEntries.length === 0) {
    const empty = document.createElement("li");
    empty.className = "empty-state";
    empty.textContent = entries.length === 0
      ? "Your check-ins will appear here. Start with one small note."
      : "No check-ins match that search.";
    timeline.append(empty);
    return;
  }

  for (const entry of visibleEntries) {
    const item = document.createElement("li");
    item.className = "timeline-entry";

    const topLine = document.createElement("div");
    topLine.className = "entry-topline";
    const date = document.createElement("time");
    date.dateTime = entry.createdAt;
    date.textContent = formatDate(entry.createdAt);
    const mood = moodForScore(entry.score);
    const moodTag = makeTag(`${mood.label} · ${entry.score}/5`, "tag mood-tag");
    topLine.append(date, moodTag);

    const emotionTags = document.createElement("div");
    emotionTags.className = "tag-list";
    for (const emotion of entry.emotions) {
      emotionTags.append(makeTag(emotion));
    }

    const content = document.createElement("div");
    content.className = "entry-content";
    if (entry.note) {
      const note = document.createElement("p");
      note.textContent = entry.note;
      content.append(note);
    }
    if (entry.helpful) {
      const helpful = document.createElement("p");
      helpful.className = "entry-helpful";
      helpful.textContent = `What helped: ${entry.helpful}`;
      content.append(helpful);
    }

    const actions = document.createElement("div");
    actions.className = "entry-actions";
    const deleteButton = document.createElement("button");
    deleteButton.className = "text-button";
    deleteButton.type = "button";
    deleteButton.textContent = "Delete";
    deleteButton.dataset.deleteId = entry.id;
    deleteButton.setAttribute("aria-label", `Delete check-in from ${formatDate(entry.createdAt)}`);
    actions.append(deleteButton);

    item.append(topLine, emotionTags, content, actions);
    timeline.append(item);
  }
}

function render() {
  renderTrend();
  renderChart();
  renderTimeline();
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!storageReady) {
    showStatus("Check-in storage is unavailable. Your entry was not saved.", true);
    return;
  }

  const formData = new FormData(form);
  try {
    const entry = createEntry({
      score: formData.get("score"),
      emotions: formData.getAll("emotions"),
      note: formData.get("note"),
      helpful: formData.get("helpful"),
    });
    if (persistEntries([...entries, entry])) {
      form.reset();
      showStatus("Check-in saved on this device.");
    }
  } catch (error) {
    showStatus(error instanceof Error ? error.message : "The check-in could not be saved.", true);
  }
});

timeline.addEventListener("click", (event) => {
  const button = event.target.closest("[data-delete-id]");
  if (!button) {
    return;
  }
  const nextEntries = entries.filter((entry) => entry.id !== button.dataset.deleteId);
  if (nextEntries.length === entries.length) {
    showStatus("That check-in was not found.", true);
    return;
  }
  persistEntries(nextEntries);
  showStatus("Check-in deleted from this device.");
});

searchInput.addEventListener("input", renderTimeline);
moodFilter.addEventListener("change", renderTimeline);

document.querySelector("#export-button").addEventListener("click", () => {
  try {
    const contents = JSON.stringify({
      format: "emotionos-check-ins",
      version: 1,
      exportedAt: new Date().toISOString(),
      entries,
    }, null, 2);
    const blob = new Blob([contents], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `emotionos-check-ins-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    showStatus("Your check-ins were exported.");
  } catch {
    showStatus("The export could not be created.", true);
  }
});

document.querySelector("#clear-button").addEventListener("click", () => {
  if (!storageReady || entries.length === 0) {
    showStatus(entries.length === 0 ? "There are no check-ins to delete." : "Local storage is unavailable.", entries.length > 0);
    return;
  }
  if (!window.confirm("Delete every EmotionOS check-in stored in this browser? This cannot be undone.")) {
    return;
  }
  if (persistEntries([])) {
    showStatus("All check-ins were deleted from this device.");
  }
});

try {
  entries = readEntries();
  storageReady = true;
  setControlsEnabled(true);
  storageNotice.hidden = false;
  render();
} catch (error) {
  storageReady = false;
  setControlsEnabled(false);
  storageNotice.hidden = false;
  showStatus(error instanceof Error ? error.message : "Saved data could not be read. It has not been changed.", true);
  render();
}

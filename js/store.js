/* =============================================================
   QuizMaster — js/store.js
   LocalStorage: settings, history, bookmarks, achievements,
   daily challenge log and the locally stored leaderboard.
   ============================================================= */

const KEY = "quizmaster.v1";

const DEFAULTS = {
  settings: { theme: "light", sound: true, player: "" },
  history: [],
  bookmarks: [],
  achievements: [],
  daily: {},
};

function read() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return structuredCloneSafe(DEFAULTS);
    const parsed = JSON.parse(raw);
    return {
      ...structuredCloneSafe(DEFAULTS),
      ...parsed,
      settings: { ...DEFAULTS.settings, ...(parsed.settings || {}) },
    };
  } catch (error) {
    return structuredCloneSafe(DEFAULTS);
  }
}

function write(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch (error) {
    /* storage unavailable — the app keeps working in memory */
  }
}

function structuredCloneSafe(value) {
  return JSON.parse(JSON.stringify(value));
}

export const store = {
  all: read,

  /* ---------- settings ---------- */
  settings() {
    return read().settings;
  },
  setSetting(name, value) {
    const data = read();
    data.settings = { ...data.settings, [name]: value };
    write(data);
    return data.settings;
  },

  /* ---------- quiz history ---------- */
  history() {
    return read().history;
  },
  addHistory(entry) {
    const data = read();
    data.history = [entry, ...data.history].slice(0, 100);
    write(data);
    return data.history;
  },
  clearHistory() {
    const data = read();
    data.history = [];
    write(data);
  },

  /* ---------- bookmarks ---------- */
  bookmarks() {
    return read().bookmarks;
  },
  toggleBookmark(id) {
    const data = read();
    const has = data.bookmarks.includes(id);
    data.bookmarks = has
      ? data.bookmarks.filter((b) => b !== id)
      : [...data.bookmarks, id];
    write(data);
    return { bookmarked: !has, bookmarks: data.bookmarks };
  },
  removeBookmark(id) {
    const data = read();
    data.bookmarks = data.bookmarks.filter((b) => b !== id);
    write(data);
  },

  /* ---------- achievements ---------- */
  achievements() {
    return read().achievements;
  },
  unlockAchievements(ids) {
    if (!ids || ids.length === 0) return [];
    const data = read();
    const fresh = ids.filter((id) => !data.achievements.includes(id));
    if (fresh.length) {
      data.achievements = [...data.achievements, ...fresh];
      write(data);
    }
    return fresh;
  },

  /* ---------- daily challenge log ---------- */
  dailyLog() {
    return read().daily;
  },
  markDaily(key) {
    const data = read();
    if (!data.daily[key]) {
      data.daily[key] = { done: true, at: Date.now() };
      write(data);
      return true;
    }
    return false;
  },

  reset() {
    write(structuredCloneSafe(DEFAULTS));
  },
};

/* =============================================================
   Derived statistics
   ============================================================= */
export function computeStats(history) {
  const total = history.length;
  const correct = history.reduce((sum, h) => sum + h.correct, 0);
  const answered = history.reduce((sum, h) => sum + h.total, 0);
  const percentages = history.map((h) => h.percentage);

  return {
    totalQuizzes: total,
    correctAnswers: correct,
    totalQuestions: answered,
    averageScore: total ? Math.round(percentages.reduce((a, b) => a + b, 0) / total) : 0,
    bestScore: total ? Math.max(...percentages) : 0,
    accuracy: answered ? Math.round((correct / answered) * 100) : 0,
    streak: bestStreak(history),
  };
}

/** Longest run of consecutive quizzes scored 60 % or higher. */
export function bestStreak(history) {
  let best = 0;
  let run = 0;
  history.forEach((h) => {
    if (h.percentage >= 60) {
      run += 1;
      best = Math.max(best, run);
    } else {
      run = 0;
    }
  });
  return best;
}

/* =============================================================
   Achievements
   ============================================================= */
export const ACHIEVEMENTS = [
  { id: "first-quiz", title: "First Steps", icon: "flag", desc: "Complete your first quiz" },
  { id: "perfect", title: "Perfect Score", icon: "trophy", desc: "Score 100% on any quiz" },
  { id: "streak-3", title: "On a Roll", icon: "fire", desc: "Pass 3 quizzes in a row (60%+)" },
  { id: "ten-quizzes", title: "Regular", icon: "medal", desc: "Complete 10 quizzes" },
  { id: "sharpshooter", title: "Sharpshooter", icon: "target", desc: "Reach 80% overall accuracy" },
  { id: "daily", title: "Daily Devotee", icon: "calendar", desc: "Finish a daily challenge" },
  { id: "bookworm", title: "Bookworm", icon: "bookmark", desc: "Bookmark 5 questions" },
  { id: "timekeeper", title: "Timekeeper", icon: "clock", desc: "Finish with over half the time left" },
];

/** Returns every achievement id the player currently qualifies for. */
export function evaluateAchievements({ history, bookmarks, daily, timeLeftRatio = 0 }) {
  const stats = computeStats(history);
  const unlocked = [];

  if (history.length >= 1) unlocked.push("first-quiz");
  if (history.some((h) => h.percentage === 100)) unlocked.push("perfect");
  if (stats.streak >= 3) unlocked.push("streak-3");
  if (history.length >= 10) unlocked.push("ten-quizzes");
  if (stats.accuracy >= 80 && stats.totalQuestions >= 30) unlocked.push("sharpshooter");
  if (Object.keys(daily || {}).length >= 1) unlocked.push("daily");
  if ((bookmarks || []).length >= 5) unlocked.push("bookworm");
  if (timeLeftRatio > 0.5) unlocked.push("timekeeper");

  return unlocked;
}

/* =============================================================
   Leaderboard — local player scores ranked by score, then speed
   ============================================================= */
export function leaderboard(history, limit = 10) {
  return history
    .slice()
    .sort((a, b) => {
      if (b.percentage !== a.percentage) return b.percentage - a.percentage;
      if (a.timeUsed !== b.timeUsed) return a.timeUsed - b.timeUsed;
      return b.date - a.date;
    })
    .slice(0, limit);
}

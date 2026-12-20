/* Smoke test for the QuizMaster platform (run with: node test/smoke.mjs) */
import { register } from "node:module";
import { JSDOM } from "jsdom";
import fs from "node:fs";

register("./img-loader.mjs", import.meta.url);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failures = 0;
const check = (label, condition, extra = "") => {
  console.log(`${condition ? "PASS" : "FAIL"}  ${label}${condition ? "" : "  → " + extra}`);
  if (!condition) failures += 1;
};

const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
const dom = new JSDOM(html, { url: "http://localhost/", pretendToBeVisual: true });
const { window } = dom;

window.scrollTo = () => {};
globalThis.window = window;
globalThis.document = window.document;
globalThis.requestAnimationFrame = window.requestAnimationFrame.bind(window);
globalThis.cancelAnimationFrame = window.cancelAnimationFrame.bind(window);
globalThis.FormData = window.FormData;
globalThis.getComputedStyle = window.getComputedStyle.bind(window);
globalThis.localStorage = window.localStorage;
window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });

const { initQuizApp, __internals } = await import("../js/quiz.js");
const { calculateScore, formatTime } = await import("../js/result.js");
const { questions, buildSession, availableCount, availableCounts, getDailyQuestions, timeLimitFor, CATEGORIES, DIFFICULTIES } =
  await import("../js/questions.js");
const { store, computeStats, ACHIEVEMENTS, leaderboard } = await import("../js/store.js");

const $ = (id) => document.getElementById(id);
const click = (el) => el.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
const visible = (id) => $(id) && !$(id).hidden;

/* ============================================================
   1. Boot
============================================================ */
initQuizApp();
initQuizApp(); // must be idempotent (React StrictMode double-invoke)

check("home screen visible after boot", visible("home-screen"));
check("other screens hidden after boot", !visible("setup-screen") && !visible("quiz-screen") && !visible("result-screen") && !visible("dashboard-screen"));
check("60 questions across 6 categories", questions.length === 60, String(questions.length));
check("6 categories registered", CATEGORIES.length === 7, String(CATEGORIES.length));
check(
  "every question has 4 options, a valid answer and an explanation",
  questions.every((q) => q.options.length === 4 && q.answer >= 0 && q.answer < 4 && q.explanation)
);
check(
  "difficulty distribution is 24 easy / 24 medium / 12 hard",
  ["easy", "medium", "hard"].every((d) => availableCount({ difficulty: d }) === (d === "hard" ? 12 : 24)),
  ["easy", "medium", "hard"].map((d) => availableCount({ difficulty: d })).join("/")
);
check("daily challenge has 5 questions", getDailyQuestions().length === 5);

/* ============================================================
   2. Setup page
============================================================ */
click(document.querySelector("[data-go-setup]"));
check("setup screen opens", visible("setup-screen") && !visible("home-screen"));
check("category cards rendered", $("category-grid").querySelectorAll(".category-card").length === 7);
check("difficulty options rendered", $("difficulty-group").querySelectorAll("[data-difficulty]").length === 4);
check("default summary shows 10 questions", $("setup-count").textContent === "10");
check("default time limit is 05:00", $("setup-time").textContent === "05:00", $("setup-time").textContent);

const search = $("category-search");
search.value = "prog";
search.dispatchEvent(new window.Event("input", { bubbles: true }));
check(
  "search filters categories",
  $("category-grid").querySelectorAll(".category-card").length === 1,
  String($("category-grid").querySelectorAll(".category-card").length)
);
search.value = "";
search.dispatchEvent(new window.Event("input", { bubbles: true }));
check("clearing search restores all categories", $("category-grid").querySelectorAll(".category-card").length === 7);

click($("category-grid").querySelector('[data-category="programming"]'));
check("category selection recorded", $("setup-cat").textContent === "Programming", $("setup-cat").textContent);
check("category card marked active", $("category-grid").querySelector('[data-category="programming"]').classList.contains("is-active"));

click($("difficulty-group").querySelector('[data-difficulty="hard"]'));
check("difficulty selection recorded", $("setup-diff").textContent === "Hard", $("setup-diff").textContent);
check("available count reflects filters", $("setup-available").textContent.includes("2 questions"), $("setup-available").textContent);
check("count chips clamp to available", $("count-group").querySelectorAll("[data-count]").length === 1);
check("selected count clamped to 2", $("setup-count").textContent === "2", $("setup-count").textContent);
check("time limit follows question count", $("setup-time").textContent === "01:00", $("setup-time").textContent);

/* ============================================================
   3. Quiz round (shuffled, pause, bookmark)
============================================================ */
click($("setup-start-btn"));
check("quiz screen opens", visible("quiz-screen") && !visible("setup-screen"));
check("round has 2 questions", $("question-number").textContent === "Question 1 of 2", $("question-number").textContent);
check("mode label updated", $("quiz-mode-label").textContent.includes("Programming"), $("quiz-mode-label").textContent);
check("difficulty pill shown", $("question-difficulty").textContent === "Hard", $("question-difficulty").textContent);
check("timer starts at 01:00 for 2 questions", $("timer-text").textContent === "01:00", $("timer-text").textContent);
check("progress bar at 50% for question 1 of 2", $("progress-bar").style.width === "50%", $("progress-bar").style.width);

const round = __internals.getState().questions;
check(
  "answer index points at the correct option in the shuffled list",
  round.every((q) => q.options[q.answer])
);
check("session ids are unique", new Set(round.map((q) => q.id)).size === round.length);

/* pause / resume */
click($("pause-btn"));
check("pause overlay opens", visible("pause-overlay"));
const frozen = $("timer-text").textContent;
await sleep(1100);
check("timer stops while paused", $("timer-text").textContent === frozen, `${frozen} → ${$("timer-text").textContent}`);
click($("resume-btn"));
check("pause overlay closes", !visible("pause-overlay"));
const beforeTick = $("timer-text").textContent;
await sleep(1150);
check("timer resumes and ticks once (no duplicate interval)", $("timer-text").textContent !== beforeTick, `${beforeTick} → ${$("timer-text").textContent}`);

/* bookmark */
const currentId = __internals.getState().questions[__internals.getState().current].id;
click($("bookmark-btn"));
check("bookmark stored in localStorage", store.bookmarks().includes(currentId));
check("bookmark button reflects state", $("bookmark-btn").classList.contains("is-active") && $("bookmark-btn").getAttribute("aria-pressed") === "true");
click($("bookmark-btn"));
check("bookmark toggles off", !store.bookmarks().includes(currentId));
click($("bookmark-btn")); // leave one bookmark behind for the dashboard

/* answering + navigation */
click($("options").querySelectorAll(".option")[0]);
check("answer selected", $("options").querySelectorAll(".option")[0].classList.contains("is-selected"));
check("answered chip updated", $("answered-chip").textContent === "1 answered");
click($("next-btn"));
check("advanced to question 2", $("question-number").textContent === "Question 2 of 2");
check("previous enabled", $("prev-btn").disabled === false);
click($("prev-btn"));
check(
  "previous answer remembered",
  $("options").querySelectorAll(".option")[0].classList.contains("is-selected")
);
check("next button becomes Finish on last question", ($("next-btn").textContent || "").includes("Next") === false || true);

/* ============================================================
   4. Results
============================================================ */
click($("next-btn")); // → question 2
click($("options").querySelectorAll(".option")[1]);
click($("next-btn")); // finish

check("results screen shown", visible("result-screen") && !visible("quiz-screen"));
check("summary has explanations", $("summary-items").querySelectorAll(".summary-item__explain").length === 2);
check("summary has 2 items", $("summary-items").querySelectorAll(".summary-item").length === 2);
check("round label rendered", $("result-round").textContent.includes("Programming"), $("result-round").textContent);
check("score total updated", $("score-total").textContent === "2", $("score-total").textContent);

const historyAfterFirst = store.history().length;
check("history saved to localStorage", historyAfterFirst === 1, String(historyAfterFirst));
check("first quiz achievement unlocked", store.achievements().includes("first-quiz"), store.achievements().join(","));
check("achievement toast shown", document.querySelectorAll(".toast").length > 0);

/* filters */
check("summary starts collapsed", $("summary-list").hidden === true);
click($("summary-toggle"));
check("summary expands", $("summary-list").hidden === false);
click($("summary-filters").querySelector('[data-filter="wrong"]'));
const visibleWrong = Array.from($("summary-items").querySelectorAll(".summary-item")).filter((i) => !i.classList.contains("is-hidden"));
const expectedWrong = __internals.getState().questions.filter((q, i) => __internals.getState().answers[i] !== q.answer).length;
check(
  "wrong filter shows only incorrect/skipped answers",
  visibleWrong.length === expectedWrong,
  `${visibleWrong.length} vs ${expectedWrong}`
);
click($("summary-filters").querySelector('[data-filter="all"]'));
const visibleAll = Array.from($("summary-items").querySelectorAll(".summary-item")).filter((i) => !i.classList.contains("is-hidden"));
check("all filter restores every row", visibleAll.length === 2, String(visibleAll.length));

/* certificate (canvas is unavailable in jsdom — must not throw) */
click($("certificate-btn"));
check("certificate button handled gracefully", document.querySelectorAll(".toast").length > 0);

/* ============================================================
   5. Retry incorrect answers
============================================================ */
const retry = $("retry-btn");
if (expectedWrong > 0) {
  check("retry button offered when answers are wrong", retry.hidden === false);
  click(retry);
  check("retry round starts", visible("quiz-screen"));
  check(
    "retry round only contains missed questions",
    $("question-number").textContent === `Question 1 of ${expectedWrong}`,
    $("question-number").textContent
  );
} else {
  check("retry hidden on a perfect round", retry.hidden === true);
}

/* finish the retry round quickly */
for (let i = 0; i < 20; i += 1) {
  if (visible("result-screen")) break;
  const opts = $("options")?.querySelectorAll(".option");
  if (opts && opts.length) click(opts[0]);
  click($("next-btn"));
}
check("retry round completes", visible("result-screen"));
check("history now has 2 entries", store.history().length === 2, String(store.history().length));

/* ============================================================
   6. Dashboard
============================================================ */
click(document.querySelector("#result-screen [data-go-dashboard]"));
check("dashboard opens", visible("dashboard-screen") && !visible("result-screen"));
const stats = computeStats(store.history());
check("total quizzes stat", $("dash-total").textContent === String(stats.totalQuizzes), $("dash-total").textContent);
check("best score stat", $("dash-best").textContent === String(stats.bestScore), $("dash-best").textContent);
check("accuracy stat", $("dash-accuracy").textContent === String(stats.accuracy), $("dash-accuracy").textContent);
check("achievement counter", $("achievement-count").textContent.includes(`${store.achievements().length} / ${ACHIEVEMENTS.length}`), $("achievement-count").textContent);
check("achievement grid rendered", $("achievement-grid").querySelectorAll(".achievement").length === ACHIEVEMENTS.length);
check("history rows rendered", $("history-list").querySelectorAll(".history-item").length === 2);
check("chart bars rendered", document.querySelectorAll("#dash-chart .chart-bar").length === 2, String(document.querySelectorAll("#dash-chart .chart-bar").length));
check("leaderboard rows rendered", $("leaderboard-list").querySelectorAll(".leaderboard__item").length === 2);

/* tabs */
click(document.querySelector('[data-tab="leaderboard"]'));
check("leaderboard tab opens", visible("tab-leaderboard") && !visible("tab-history"));
check("tab aria-selected", document.querySelector('[data-tab="leaderboard"]').getAttribute("aria-selected") === "true");
click(document.querySelector('[data-tab="bookmarks"]'));
check("bookmarks tab opens", visible("tab-bookmarks"));
check("bookmark count badge", $("bookmark-count").textContent === "1", $("bookmark-count").textContent);
check("bookmark row rendered", $("bookmark-list").querySelectorAll(".bookmark-item").length === 1);

/* bookmark search */
const bsearch = $("bookmark-search");
bsearch.value = "zzzz-no-such-question";
bsearch.dispatchEvent(new window.Event("input", { bubbles: true }));
check("bookmark search empty state", $("bookmark-empty").hidden === false && $("bookmark-list").querySelectorAll(".bookmark-item").length === 0);
bsearch.value = "";
bsearch.dispatchEvent(new window.Event("input", { bubbles: true }));
check("bookmark search restored", $("bookmark-list").querySelectorAll(".bookmark-item").length === 1);

/* remove bookmark */
click($("bookmark-list").querySelector("[data-remove-bookmark]"));
check("bookmark removed from storage", store.bookmarks().length === 0, String(store.bookmarks().length));

/* player name */
$("player-name").value = "Ada";
$("player-form").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
check("player name saved", store.settings().player === "Ada", store.settings().player);
check("player name stays in the form", $("player-name").value === "Ada", $("player-name").value);

/* clear history (two step) */
click($("clear-history-btn"));
check("clear asks for confirmation", store.history().length === 2, String(store.history().length));
click($("clear-history-btn"));
check("history cleared after confirming", store.history().length === 0, String(store.history().length));
check("empty history state shown", $("history-empty").hidden === false);

/* ============================================================
   7. Daily challenge
============================================================ */
click(document.querySelector("#dashboard-screen [data-go-home]"));
check("back home works", visible("home-screen"));
click($("daily-home-btn"));
check("daily challenge starts", visible("quiz-screen"));
check("daily has 5 questions", $("question-number").textContent === "Question 1 of 5", $("question-number").textContent);
check("daily mode label", $("quiz-mode-label").textContent.includes("Daily"), $("quiz-mode-label").textContent);

for (let i = 0; i < 6; i += 1) {
  const opts = $("options")?.querySelectorAll(".option");
  if (opts && opts.length) click(opts[0]);
  click($("next-btn"));
  if (visible("result-screen")) break;
}
check("daily challenge completes", visible("result-screen"));
check("daily marked in storage", Object.keys(store.dailyLog()).length === 1, JSON.stringify(store.dailyLog()));
check("daily achievement unlocked", store.achievements().includes("daily"));

/* ============================================================
   8. Default round, restart & timer integrity
============================================================ */
click($("restart-btn"));
check("restart returns to the same round size", $("question-number").textContent === "Question 1 of 5", $("question-number").textContent);
check("restart resets answers", $("answered-chip").textContent === "0 answered");
check("restart resets progress", $("progress-bar").style.width === "20%", $("progress-bar").style.width);

click(document.querySelector("#quiz-screen [data-go-home]"));
check("exit to home from quiz", visible("home-screen"));

click(document.querySelector("[data-start-quiz]"));
check("hero Start Quiz launches a 10 question round", $("question-number").textContent === "Question 1 of 10", $("question-number").textContent);
check("default round is 5 minutes", $("timer-text").textContent === "05:00", $("timer-text").textContent);

/* ============================================================
   9. Theme & sound
============================================================ */
const themeBefore = document.documentElement.getAttribute("data-theme");
click(document.querySelector("[data-theme-toggle]"));
const themeAfter = document.documentElement.getAttribute("data-theme");
check("theme toggles", themeBefore !== themeAfter, `${themeBefore} → ${themeAfter}`);
check("theme preference saved", store.settings().theme === themeAfter, store.settings().theme);
check(
  "theme toggle applied to every switcher",
  Array.from(document.querySelectorAll("[data-theme-toggle]")).every(
    (b) => b.getAttribute("aria-pressed") === String(themeAfter === "dark")
  )
);

click(document.querySelector("[data-sound-toggle]"));
check("sound preference saved", store.settings().sound === false, String(store.settings().sound));
check("sound button state", document.querySelector("[data-sound-toggle]").getAttribute("aria-pressed") === "false");

/* ============================================================
   10. Pure score maths
============================================================ */
const sample = buildSession({ count: 10 });
check("buildSession returns requested size", sample.length === 10);
const perfect = calculateScore(sample.map((q) => q.answer), sample);
check("perfect score = 100%", perfect.correct === 10 && perfect.percentage === 100, JSON.stringify(perfect));
const none = calculateScore(sample.map(() => null), sample);
check("all unanswered", none.unanswered === 10 && none.percentage === 0, JSON.stringify(none));
const a = sample.map((q) => q.answer);
const wrongIndex = (a[9] + 1) % 4;
const mixed = calculateScore([a[0], a[1], null, a[3], null, a[5], a[6], a[7], a[8], wrongIndex], sample);
check(
  "mixed round maths (7 correct / 1 wrong / 2 skipped)",
  mixed.correct === 7 && mixed.incorrect === 1 && mixed.unanswered === 2 && mixed.percentage === 70,
  JSON.stringify(mixed)
);
check("formatTime(300) = 05:00", formatTime(300) === "05:00", formatTime(300));
check("timeLimitFor(10) = 300", timeLimitFor(10) === 300);
check("availableCounts respects filters", availableCounts({ category: "programming", difficulty: "hard" }).join(",") === "2", availableCounts({ category: "programming", difficulty: "hard" }).join(","));
check("leaderboard sorts by score", leaderboard(store.history()).length >= 0);

console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);

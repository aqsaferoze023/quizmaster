# QuizMaster — Modern Quiz Platform

**CraftClash Tech · Web Development Internship · WD-001**

A feature-rich, fully responsive quiz platform built with **HTML5, CSS3 and vanilla JavaScript**.
No frameworks, no paid APIs, no backend — every preference, score and badge lives in `localStorage`.

---

## Screens

| Screen | What happens there |
| --- | --- |
| **Home** | Navigation (with mobile menu), hero, daily challenge band, About, Features, Contact |
| **Setup** | Search & pick a category, choose difficulty, choose question count, read instructions, start |
| **Quiz** | Shuffled questions and answers, countdown with pause/resume, bookmarks, progress bar |
| **Results** | Animated score ring, counters, explanations, filters, certificate, retry incorrect answers |
| **Dashboard** | Stats, score chart, achievements, history, leaderboard, bookmarks |

---

## Features

- **6 categories** — General Knowledge, Science, Technology, History, Geography, Programming (60 questions).
- **3 difficulties** — Easy / Medium / Hard, plus a mixed mode.
- **Quiz setup page** — category search + filter, difficulty, question count, instructions and a live round summary (questions, time limit).
- **Randomised every round** — question order *and* answer positions are shuffled (`buildSession`).
- **Pause / resume** — a single interval, always cleared before it is restarted; auto-pauses when the tab loses focus; the clock stops exactly where it was.
- **Answer explanations** — every result row explains *why* the answer is right.
- **Quiz history** — last 100 rounds stored locally with date, category, difficulty, score and time.
- **Performance dashboard** — total quizzes, average score, best score, accuracy and pass streak.
- **Leaderboard** — top 10 local scores, ranked by percentage then speed, with your player name.
- **Achievement badges** — 8 milestones (first quiz, perfect score, streak, 10 quizzes, sharpshooter, daily, bookworm, timekeeper) with unlock toasts.
- **Daily challenge** — 5 questions, deterministically seeded from the date so the round is identical all day.
- **Bookmarks** — save questions during a quiz, search and practise them from the dashboard.
- **Theme switcher** — light / dark, persisted.
- **Sound effects** — Web Audio API blips with a mute control (no audio files).
- **Confetti** on completion, **downloadable PNG certificate** (drawn on a canvas).
- **Retry incorrect answers** — replays only the questions you missed.
- **Search & filter** categories on the setup page; search bookmarks on the dashboard.

---

## Project structure

```
index.html                 Markup for all five screens + SVG icon sprite
css/style.css              Design tokens, layout, home/quiz/results styling, animations
css/components.css         Setup, dashboard, pause, achievements, toasts + dark theme
js/questions.js            Category/difficulty metadata, shuffling, session builder, daily seed
js/data/*.js               Question bank (one file per category, 10 questions each)
js/quiz.js                 Round state, timer, pause, bookmarks, screen flow
js/result.js               Score maths, results dashboard, history, confetti
js/setup.js                Quiz setup page
js/dashboard.js            Statistics, chart, achievements, history, leaderboard, bookmarks
js/store.js                LocalStorage layer, stats, achievements, leaderboard ranking
js/ui.js                   Screen switching, toasts, theme, sound, navigation, contact form
js/audio.js                Web Audio sound effects
js/certificate.js          Canvas certificate renderer + PNG download
assets/                    Illustrations
src/App.tsx                Boots the vanilla app inside the Vite harness
test/smoke.mjs             Headless test of the whole platform (108 checks)
README.md                  This file
```

## Design tokens

| Token | Light | Dark |
| --- | --- | --- |
| Primary purple | `#6C3BCE` | `#A57BF0` |
| Dark purple | `#4D249B` | `#D7C3FF` |
| Lavender | `#E9D8FF` | `#2E2247` |
| Light pink | `#F8DDF0` | `#3A2542` |
| Background | `#FCF9FF` | `#161022` |
| Surface | `#FFFFFF` | `#221A35` |
| Dark text | `#211638` | `#F4EFFB` |
| Secondary text | `#77718A` | `#A79FBE` |
| Success green | `#25A56A` | `#45CF92` |
| Error pink | `#E85D75` | `#FF8098` |

Typography: **Plus Jakarta Sans** (400–800) with **Caveat** for the handwritten accent.
**No blue is used anywhere** in either theme.

---

## How scoring works

```
percentage = (correct answers / total questions) × 100
unanswered = questions never selected
accuracy   = Σ correct / Σ questions across all stored rounds
time limit = max(60s, questions × 30s)   → a 10 question round is exactly 05:00
```

`finishQuiz()` is guarded so results are submitted exactly once, and `startTimer()` always clears
the previous interval first — no duplicate timers, no double-counted scores.

## Running

```bash
npm install
npm run dev        # development server
npm run build      # production build -> dist/index.html
node test/smoke.mjs   # headless test of the whole platform (npm i -D jsdom)
```

The site itself is plain HTML/CSS/JS — `index.html` can be opened directly in a browser.

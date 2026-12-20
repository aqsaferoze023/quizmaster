/* =============================================================
   QuizMaster — js/certificate.js
   Draws a completion certificate on a canvas and downloads it
   as a PNG. No external services, no dependencies.
   ============================================================= */

import { formatTime } from "./result.js";

const WIDTH = 1200;
const HEIGHT = 850;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSeal(ctx, x, y, radius, percentage) {
  ctx.save();
  ctx.translate(x, y);

  ctx.fillStyle = "#E9D8FF";
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#6C3BCE";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, radius - 8, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "#4D249B";
  ctx.textAlign = "center";
  ctx.font = '800 44px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`${percentage}%`, 0, 6);

  ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#6C3BCE";
  ctx.fillText("SCORE", 0, 34);
  ctx.restore();
}

/**
 * @param {{name:string, correct:number, total:number, percentage:number,
 *          category:string, difficulty:string, timeUsed:number, date:number}} data
 */
export function downloadCertificate(data) {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) return false;

  const date = new Date(data.date || Date.now());
  const dateLabel = date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  /* background */
  ctx.fillStyle = "#FCF9FF";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const glow = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
  glow.addColorStop(0, "rgba(233,216,255,0.95)");
  glow.addColorStop(0.5, "rgba(252,249,255,0.2)");
  glow.addColorStop(1, "rgba(248,221,240,0.9)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  /* card */
  ctx.fillStyle = "#FFFFFF";
  roundRect(ctx, 46, 46, WIDTH - 92, HEIGHT - 92, 34);
  ctx.fill();
  ctx.strokeStyle = "#E9D8FF";
  ctx.lineWidth = 4;
  roundRect(ctx, 46, 46, WIDTH - 92, HEIGHT - 92, 34);
  ctx.stroke();

  /* inner rule */
  ctx.strokeStyle = "#F8DDF0";
  ctx.lineWidth = 2;
  roundRect(ctx, 74, 74, WIDTH - 148, HEIGHT - 148, 24);
  ctx.stroke();

  ctx.textAlign = "center";

  /* brand */
  ctx.fillStyle = "#6C3BCE";
  roundRect(ctx, WIDTH / 2 - 34, 116, 68, 68, 20);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.font = '800 34px "Plus Jakarta Sans", sans-serif';
  ctx.fillText("Q", WIDTH / 2, 163);

  ctx.fillStyle = "#211638";
  ctx.font = '800 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText("QuizMaster", WIDTH / 2, 218);

  /* heading */
  ctx.fillStyle = "#77718A";
  ctx.font = '700 17px "Plus Jakarta Sans", sans-serif';
  ctx.fillText("CERTIFICATE OF ACHIEVEMENT", WIDTH / 2, 274);

  ctx.fillStyle = "#211638";
  ctx.font = '800 54px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(data.name || "Anonymous", WIDTH / 2, 356);

  ctx.strokeStyle = "#E85D75";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(WIDTH / 2 - 240, 380);
  ctx.quadraticCurveTo(WIDTH / 2, 396, WIDTH / 2 + 240, 380);
  ctx.stroke();

  ctx.fillStyle = "#77718A";
  ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText("has completed the QuizMaster challenge", WIDTH / 2, 432);

  ctx.fillStyle = "#4D249B";
  ctx.font = '800 30px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    `${data.category} · ${data.difficulty} · ${data.total} questions`,
    WIDTH / 2,
    482
  );

  /* stats row */
  const stats = [
    { label: "Score", value: `${data.correct}/${data.total}` },
    { label: "Percentage", value: `${data.percentage}%` },
    { label: "Time used", value: formatTime(data.timeUsed) },
  ];
  const boxW = 240;
  const gap = 34;
  const totalW = stats.length * boxW + (stats.length - 1) * gap;
  let x = (WIDTH - totalW) / 2;

  stats.forEach((stat) => {
    ctx.fillStyle = "#FCF9FF";
    roundRect(ctx, x, 524, boxW, 110, 20);
    ctx.fill();
    ctx.strokeStyle = "#EFE6FF";
    ctx.lineWidth = 2;
    roundRect(ctx, x, 524, boxW, 110, 20);
    ctx.stroke();

    ctx.fillStyle = "#6C3BCE";
    ctx.font = '800 38px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(stat.value, x + boxW / 2, 585);
    ctx.fillStyle = "#77718A";
    ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(stat.label.toUpperCase(), x + boxW / 2, 615);
    x += boxW + gap;
  });

  /* seal */
  drawSeal(ctx, WIDTH - 190, HEIGHT - 168, 74, data.percentage);

  /* footer */
  ctx.textAlign = "left";
  ctx.fillStyle = "#77718A";
  ctx.font = '600 17px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`Issued on ${dateLabel}`, 110, HEIGHT - 150);
  ctx.font = '500 15px "Plus Jakarta Sans", sans-serif';
  ctx.fillText("CraftClash Tech · Web Development Internship · WD-001", 110, HEIGHT - 120);

  ctx.textAlign = "right";
  ctx.fillStyle = "#211638";
  ctx.font = '700 17px "Plus Jakarta Sans", sans-serif';
  ctx.fillText("QuizMaster", WIDTH - 110, HEIGHT - 150);
  ctx.fillStyle = "#77718A";
  ctx.font = '500 15px "Plus Jakarta Sans", sans-serif';
  ctx.fillText("Official record of completion", WIDTH - 110, HEIGHT - 120);

  try {
    const link = document.createElement("a");
    const slug = (data.name || "quiz").toLowerCase().replace(/[^a-z0-9]+/g, "-");
    link.download = `quizmaster-certificate-${slug}.png`;
    link.href = canvas.toDataURL("image/png");
    document.body.appendChild(link);
    link.click();
    link.remove();
    return true;
  } catch (error) {
    return false;
  }
}

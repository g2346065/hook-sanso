// 画面まわりの小さな道具

// 投稿内容は誰でも書けるので、HTML に入れる前に必ずエスケープする
export function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[c]);
}

const WEEK = ["日", "月", "火", "水", "木", "金", "土"];
const pad = (n) => String(n).padStart(2, "0");

function parts(iso) {
  const d = new Date(iso);
  return {
    y: d.getFullYear(), m: d.getMonth() + 1, day: d.getDate(),
    w: WEEK[d.getDay()], hm: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
  };
}

// 12/14(土) 10:00
export function fmtCard(iso, withTime = true) {
  const p = parts(iso);
  return `${p.m}/${p.day}(${p.w})${withTime ? " " + p.hm : ""}`;
}

// 2026/12/14(土) 10:00
export function fmtFull(iso) {
  const p = parts(iso);
  return `${p.y}/${p.m}/${p.day}(${p.w}) ${p.hm}`;
}

// 2026/12/14(土) 10:00〜12:00
export function fmtRange(startIso, endIso) {
  if (!endIso) return fmtFull(startIso);
  const s = parts(startIso);
  const e = parts(endIso);
  const sameDay = s.y === e.y && s.m === e.m && s.day === e.day;
  return `${fmtFull(startIso)}〜${sameDay ? e.hm : fmtFull(endIso)}`;
}

// <input type="datetime-local"> 用の文字列（ローカル時刻）
export function toLocalInput(date) {
  const d = new Date(date);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// イベントの状態
export const STATUS_LABEL = { upcoming: "開催予定", reported: "報告あり", past: "開催済み" };

export function statusOf(ev, now = Date.now()) {
  if (Date.parse(ev.starts_at) > now) return "upcoming";
  return ev.report ? "reported" : "past";
}

export function statusBadge(ev) {
  const s = statusOf(ev);
  return `<span class="status status-${s}">${STATUS_LABEL[s]}</span>`;
}

// トースト
let toastTimer;
export function toast(message) {
  const el = document.getElementById("toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 3200);
}

// ダイアログ
const dialog = document.getElementById("dialog");
const dialogBody = document.getElementById("dialogBody");
let onDialogClose = null;

export function openDialog(html, { onClose } = {}) {
  dialogBody.innerHTML = html;
  onDialogClose = onClose || null;
  if (!dialog.open) dialog.showModal();
  dialogBody.scrollTop = 0;
  return dialogBody;
}

export function closeDialog() {
  if (dialog.open) dialog.close();
}

if (dialog) {
  dialog.addEventListener("close", () => {
    const cb = onDialogClose;
    onDialogClose = null;
    if (cb) cb();
  });
  // 背景クリック・×ボタンで閉じる
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog || e.target.closest("[data-action='close-dialog']")) closeDialog();
  });
}

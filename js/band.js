// イベントの帯：地図の表示範囲内のイベントを横に流す
import { esc, fmtCard, statusOf, STATUS_LABEL } from "./ui.js";

const track = document.getElementById("bandTrack");
const inner = document.getElementById("bandInner");
const empty = document.getElementById("bandEmpty");
const SECONDS_PER_CARD = 5;

let lastKey = "";
let onSelect = () => {};

// 地図が世界の「となり」にずれていても判定できるよう、経度±360も見る
function inBounds(bounds, ev) {
  return [0, 360, -360].some((d) => bounds.contains([ev.lat, ev.lng + d]));
}

// 開催予定（近い順）→ 報告あり（報告が新しい順）。報告のない過去イベントは出さない
function pick(events, bounds) {
  const now = Date.now();
  const visible = events.filter((ev) => inBounds(bounds, ev));
  const upcoming = visible
    .filter((ev) => statusOf(ev, now) === "upcoming")
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  const reported = visible
    .filter((ev) => statusOf(ev, now) === "reported")
    .sort((a, b) => Date.parse(b.report.created_at) - Date.parse(a.report.created_at));
  return [...upcoming, ...reported];
}

function card(ev, hidden) {
  const s = statusOf(ev);
  const sub = s === "reported" && ev.report.participants
    ? `参加 ${ev.report.participants}人`
    : esc(ev.place_name || "");
  return `
    <button type="button" class="event-card" data-id="${esc(ev.id)}" ${hidden ? 'tabindex="-1" aria-hidden="true"' : ""}>
      <span class="status status-${s}">${STATUS_LABEL[s]}</span>
      <div class="date">${fmtCard(ev.starts_at, s === "upcoming")}</div>
      <div class="title">${esc(ev.title)}</div>
      <div class="sub">${sub}</div>
    </button>`;
}

export function renderBand(events, bounds, select, force = false) {
  onSelect = select;
  const list = pick(events, bounds);
  const key = list.map((ev) => ev.id + statusOf(ev)).join(",");
  if (!force && key === lastKey) return;
  lastKey = key;

  inner.classList.remove("scrolling");
  empty.hidden = list.length > 0;
  track.hidden = list.length === 0;
  if (!list.length) {
    inner.innerHTML = "";
    return;
  }

  const once = list.map((ev) => card(ev, false)).join("");
  inner.innerHTML = once;

  // 画面からはみ出すときだけ流す（つなぎ目が見えないよう同じ列を2回並べる）
  if (inner.scrollWidth > track.clientWidth) {
    inner.innerHTML = once + list.map((ev) => card(ev, true)).join("");
    inner.style.setProperty("--band-duration", `${list.length * SECONDS_PER_CARD}s`);
    inner.classList.add("scrolling");
  }
}

inner.addEventListener("click", (e) => {
  const btn = e.target.closest(".event-card");
  if (btn) onSelect(btn.dataset.id);
});

// スマホ：触れている間は止める
let resumeTimer;
track.addEventListener("touchstart", () => {
  clearTimeout(resumeTimer);
  track.classList.add("paused");
}, { passive: true });
track.addEventListener("touchend", () => {
  resumeTimer = setTimeout(() => track.classList.remove("paused"), 2500);
});

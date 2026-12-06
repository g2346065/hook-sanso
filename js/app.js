// トップページ：地図・シェア・イベント
import * as store from "./store.js";
import {
  esc, fmtFull, fmtRange, toLocalInput, statusOf, statusBadge,
  toast, openDialog, closeDialog,
} from "./ui.js";
import { renderBand } from "./band.js";
import { FACES, FACE_ORDER, faceSvg, topFace, faceSize, faceOpacity } from "./faces.js";

const LABEL_ZOOM = 15;      // これ以上拡大すると名前の吹き出しが出る
const MIN_PLACE_ZOOM = 13;  // 場所を決めるのに必要な拡大率

const $ = (id) => document.getElementById(id);
const wrap = $("mapWrap");
const placeSheet = $("placeSheet");
const nameSheet = $("nameSheet");
const nameInput = $("hookName");
const meaningInput = $("hookMeaning");

let hooks = [];
let events = [];
let reactions = {}; // { hookId: { kind: { n, last } } }
let osettai = [];
const eventMarkers = new Map();
const hookMarkers = new Map();
const osettaiMarkers = new Map();

// ---------- 地図 ----------
const map = L.map("map", { worldCopyJump: true, minZoom: 2, zoomControl: true }).setView([20, 0], 2);
L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
}).addTo(map);

const hookLayer = L.markerClusterGroup({
  maxClusterRadius: 50,
  disableClusteringAtZoom: LABEL_ZOOM,
  showCoverageOnHover: false,
  iconCreateFunction(cluster) {
    const n = cluster.getChildCount();
    const size = n < 10 ? 34 : n < 100 ? 42 : 50;
    return L.divIcon({ html: String(n), className: "cluster-icon", iconSize: [size, size] });
  },
});
const eventLayer = L.featureGroup();
// お接待：最初から地図に出す
const osettaiLayer = L.markerClusterGroup({
  maxClusterRadius: 50,
  disableClusteringAtZoom: LABEL_ZOOM,
  showCoverageOnHover: false,
  iconCreateFunction(cluster) {
    const n = cluster.getChildCount();
    const size = n < 10 ? 34 : n < 100 ? 42 : 50;
    return L.divIcon({ html: String(n), className: "cluster-icon osettai-cluster", iconSize: [size, size] });
  },
});
hookLayer.addTo(map);
eventLayer.addTo(map);
osettaiLayer.addTo(map);

function updateLabels() {
  $("map").classList.toggle("labels-on", map.getZoom() >= LABEL_ZOOM);
}
map.on("zoomend", updateLabels);
updateLabels();

// ピンの見た目：顔マークがなければミントの無表情の顔、あればいちばん多い顔（数が多いほど大きい）
function hookIcon(h) {
  const top = topFace(reactions[h.id]);
  const size = top ? faceSize(top.n) : 20;
  const mark = top
    ? `<span class="hook-face" style="opacity:${faceOpacity(top.n)}">${faceSvg(top.kind)}</span>`
    : `<span class="hook-face">${faceSvg("blank")}</span>`;
  return L.divIcon({
    className: "hook-icon",
    html: `${mark}<span class="hook-label" style="bottom:${size + 2}px">${esc(h.name)}</span>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -(size / 2 + 4)],
  });
}

function facesHtml(h) {
  const mine = store.myReactions()[h.id];
  const counts = reactions[h.id] || {};
  const buttons = FACE_ORDER.map((kind) => {
    const on = mine === kind;
    const n = counts[kind]?.n || 0;
    return `<button type="button" class="face-btn" data-hook="${esc(h.id)}" data-kind="${kind}"
      aria-pressed="${on}" aria-label="「${FACES[kind].label}」を付ける（いま${n}人）">
      ${faceSvg(kind, { colored: on })}<span>${FACES[kind].label}</span>
      <span class="face-count${n ? "" : " is-zero"}">${n}</span></button>`;
  }).join("");
  return `<div class="faces" role="group" aria-label="顔マーク">${buttons}</div>`;
}

function hookPopup(h) {
  return `<div class="popup-name">「${esc(h.name)}」</div>`
    + (h.meaning ? `<p class="popup-meaning">${esc(h.meaning)}</p>` : "")
    + `<div class="popup-date">${fmtFull(h.created_at)}</div>`
    + facesHtml(h);
}

function hookMarker(h) {
  return L.marker([h.lat, h.lng], { icon: hookIcon(h), title: h.name, alt: h.name })
    .bindPopup(() => hookPopup(h), { maxWidth: 340, autoPanPaddingTopLeft: [20, 160], autoPanPaddingBottomRight: [20, 110] });
}

// 顔マークを押したとき（同じ顔をもう一度押すと取り消し）
let reacting = false;
document.addEventListener("click", async (e) => {
  const btn = e.target.closest(".face-btn");
  if (!btn || reacting) return;
  const hookId = btn.dataset.hook;
  const h = hooks.find((x) => x.id === hookId);
  if (!h) return;
  const kind = store.myReactions()[hookId] === btn.dataset.kind ? null : btn.dataset.kind;
  reacting = true;
  try {
    await store.setReaction(hookId, kind);
    reactions = await store.listReactions();
    const m = hookMarkers.get(hookId);
    if (m) {
      m.setIcon(hookIcon(h));
      m.setPopupContent(() => hookPopup(h));
      hookLayer.refreshClusters(m);
      // 押したことが分かるように、押した顔とピンをぴょこんと動かす
      const pressed = m.getPopup()?.getElement()?.querySelector(`.face-btn[data-kind="${btn.dataset.kind}"]`);
      pressed?.classList.add("just");
      m.getElement()?.classList.add("just");
    }
    toast(kind ? `「${FACES[kind].label}」を付けたよ` : "取り消したよ");
  } catch (err) {
    toast(err.message || "付けられませんでした。時間をおいてもう一度お試しください。");
  } finally {
    reacting = false;
  }
});

function eventMarker(ev) {
  const icon = L.divIcon({
    className: `event-icon ${statusOf(ev)}`,
    html: "🚲",
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  });
  return L.marker([ev.lat, ev.lng], { icon, title: ev.title, alt: ev.title, zIndexOffset: 500 })
    .on("click", () => openEventDetail(ev.id));
}

// ---------- お接待 ----------
const CUP_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 10h11v4a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 11h1.5a2.5 2.5 0 0 1 0 5H15.5"/><path d="M8.5 3.5c-.8 1 .8 2 0 3"/><path d="M12 3.5c-.8 1 .8 2 0 3"/></svg>';
const OSETTAI_SIZE = 28;

function osettaiIcon(o) {
  return L.divIcon({
    className: "osettai-icon",
    html: `<span class="osettai-mark">${CUP_SVG}</span><span class="hook-label" style="bottom:${OSETTAI_SIZE + 2}px">${esc(o.name)}</span>`,
    iconSize: [OSETTAI_SIZE, OSETTAI_SIZE],
    iconAnchor: [OSETTAI_SIZE / 2, OSETTAI_SIZE / 2],
    popupAnchor: [0, -(OSETTAI_SIZE / 2 + 4)],
  });
}

function osettaiPopup(o) {
  return `<span class="popup-kicker">お接待</span>`
    + `<div class="popup-name">${esc(o.name)}</div>`
    + `<p class="popup-content">${esc(o.content)}</p>`
    + (o.hours ? `<div class="popup-hours">やっている日・時間：${esc(o.hours)}</div>` : "")
    + (o.url ? `<div><a href="${esc(o.url)}" target="_blank" rel="noopener noreferrer">詳しい情報 ↗</a></div>` : "")
    + `<div class="popup-foot"><span class="popup-date">登録：${fmtFull(o.created_at)}</span>`
    + `<button type="button" class="osettai-del" data-osettai="${esc(o.id)}">削除する</button></div>`;
}

function osettaiMarker(o) {
  return L.marker([o.lat, o.lng], { icon: osettaiIcon(o), title: o.name, alt: o.name, zIndexOffset: 300 })
    .bindPopup(() => osettaiPopup(o), { maxWidth: 300, autoPanPaddingTopLeft: [20, 160], autoPanPaddingBottomRight: [20, 110] });
}

$("osettaiAddBtn").addEventListener("click", () => startPlacing("osettai"));

// 削除（誰でも消せる。確認してから）
document.addEventListener("click", (e) => {
  const btn = e.target.closest(".osettai-del");
  if (!btn) return;
  const o = osettai.find((x) => x.id === btn.dataset.osettai);
  if (!o) return;
  const body = openDialog(`
    <h2>このお接待を地図から消しますか？</h2>
    <p>「${esc(o.name)}」を地図から消します。消したものは元に戻せません。</p>
    <p class="form-error" id="formError" role="alert"></p>
    <div class="form-actions">
      <button type="button" class="btn btn-ghost" data-action="close-dialog">やめる</button>
      <button type="button" class="btn btn-coral" id="confirmDelete">消す</button>
    </div>`);
  body.querySelector("#confirmDelete").addEventListener("click", async (ev) => {
    ev.currentTarget.disabled = true;
    try {
      await store.deleteOsettai(o.id);
      map.closePopup();
      closeDialog();
      await refresh();
      toast("消しました");
    } catch (ex) {
      body.querySelector("#formError").textContent = ex.message || "消せませんでした。時間をおいてもう一度お試しください。";
      ev.currentTarget.disabled = false;
    }
  });
});

function openOsettaiForm(pos) {
  const inner = [
    field({ name: "name", label: "お店・団体の名前", placeholder: "例：喫茶さんぽ", required: true, attrs: 'maxlength="40"' }),
    field({ name: "content", label: "お接待の内容", type: "textarea", required: true, placeholder: "例：走っている人に麦茶を一杯どうぞ。トイレも使ってください。", attrs: 'maxlength="200"' }),
    field({ name: "hours", label: "やっている日・時間", placeholder: "例：平日 10時〜17時", attrs: 'maxlength="60"' }),
    field({ name: "url", label: "詳しい情報のURL", type: "url", placeholder: "https://", attrs: 'maxlength="300"' }),
  ].join("");
  const body = openDialog(formShell("お接待を登録", inner, "登録する"));
  handleForm(body, async (v) => {
    const item = await store.addOsettai({ ...v, lat: pos.lat, lng: pos.lng });
    closeDialog();
    await refresh();
    toast("登録しました！");
    const m = osettaiMarkers.get(item.id);
    if (m) osettaiLayer.zoomToShowLayer(m, () => m.openPopup());
  });
}

async function refresh() {
  try {
    [hooks, events, reactions, osettai] = await Promise.all([
      store.listHooks(), store.listEvents(), store.listReactions(), store.listOsettai(),
    ]);
  } catch (err) {
    toast(err.message || "読み込みに失敗しました");
    return;
  }
  hookLayer.clearLayers();
  hookMarkers.clear();
  hookLayer.addLayers(hooks.map((h) => {
    const m = hookMarker(h);
    hookMarkers.set(h.id, m);
    return m;
  }));
  eventLayer.clearLayers();
  eventMarkers.clear();
  for (const ev of events) {
    const m = eventMarker(ev).addTo(eventLayer);
    eventMarkers.set(ev.id, m);
  }
  osettaiLayer.clearLayers();
  osettaiMarkers.clear();
  osettaiLayer.addLayers(osettai.map((o) => {
    const m = osettaiMarker(o);
    osettaiMarkers.set(o.id, m);
    return m;
  }));
  updateBand(true);
}

// ---------- 表示切り替え ----------
$("filter").addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-filter]");
  if (!btn) return;
  const f = btn.dataset.filter;
  for (const b of $("filter").querySelectorAll("button")) b.setAttribute("aria-pressed", String(b === btn));
  const show = (layer, on) => (on ? map.addLayer(layer) : map.removeLayer(layer));
  show(hookLayer, f === "all" || f === "hooks");
  show(eventLayer, f === "all" || f === "events");
  show(osettaiLayer, f === "all" || f === "osettai");
});

// ---------- 地名検索（Nominatim） ----------
$("searchForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const q = $("searchInput").value.trim();
  if (!q) return;
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=ja&q=${encodeURIComponent(q)}`;
    const res = await fetch(url, { headers: { Accept: "application/json" } });
    const [hit] = await res.json();
    if (!hit) return toast("見つかりませんでした");
    const [s, n, w, ea] = hit.boundingbox.map(Number);
    map.flyToBounds([[s, w], [n, ea]], { maxZoom: 16, duration: 1.2 });
  } catch {
    toast("検索できませんでした。時間をおいてもう一度お試しください。");
  }
});

// ---------- 現在地 ----------
let hereMarker = null;
function locate(zoom = 16) {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(false);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const ll = [pos.coords.latitude, pos.coords.longitude];
        if (hereMarker) hereMarker.setLatLng(ll);
        else hereMarker = L.circleMarker(ll, { radius: 7, color: "#333", weight: 2, fillColor: "#4a90e2", fillOpacity: 1 }).addTo(map);
        map.flyTo(ll, zoom, { duration: 1 });
        resolve(true);
      },
      () => resolve(false),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 },
    );
  });
}

$("locateBtn").addEventListener("click", async () => {
  if (!(await locate())) toast("現在地が取得できませんでした。");
});

// ---------- 場所合わせ ----------
const PLACE_TEXT = {
  hook: "地図を動かして、ピンを気づいた場所に合わせてください",
  event: "地図を動かして、ピンを集合場所に合わせてください",
  report: "地図を動かして、ピンをやった場所に合わせてください",
  osettai: "地図を動かして、ピンをお店の場所に合わせてください",
};
let placing = null; // "hook" | "event" | "report" | "osettai"
let reportTarget = null;

async function startPlacing(mode) {
  closeDialog();
  placing = mode;
  wrap.classList.add("placing");
  $("centerPin").classList.toggle("is-event", mode === "event" || mode === "report");
  $("centerPin").classList.toggle("is-osettai", mode === "osettai");
  placeSheet.querySelector("p").textContent = PLACE_TEXT[mode];
  nameSheet.classList.remove("open");
  placeSheet.classList.add("open");
  wrap.scrollIntoView({ behavior: "smooth", block: "center" });
  if (!(await locate(17)) && placing) {
    toast("現在地が取得できませんでした。地図を動かして場所を合わせてください。");
  }
}

function endPlacing() {
  placing = null;
  wrap.classList.remove("placing");
  placeSheet.classList.remove("open");
  nameSheet.classList.remove("open");
  nameSheet.reset();
  $("nameCount").textContent = "0";
  $("meaningCount").textContent = "0";
}

function confirmPlace() {
  if (map.getZoom() < MIN_PLACE_ZOOM) {
    toast("もう少し地図を拡大して、場所を合わせてください");
    map.setZoom(MIN_PLACE_ZOOM);
    return;
  }
  const ll = map.getCenter().wrap();
  const pos = { lat: +ll.lat.toFixed(6), lng: +ll.lng.toFixed(6) };
  if (placing === "hook") {
    placeSheet.classList.remove("open");
    nameSheet.dataset.lat = pos.lat;
    nameSheet.dataset.lng = pos.lng;
    nameSheet.classList.add("open");
    nameInput.focus();
  } else if (placing === "event") {
    endPlacing();
    openEventForm(pos);
  } else if (placing === "report") {
    endPlacing();
    openReportOnlyForm(pos);
  } else if (placing === "osettai") {
    endPlacing();
    openOsettaiForm(pos);
  }
}

wrap.addEventListener("click", (e) => {
  const a = e.target.closest("[data-action]");
  if (!a) return;
  if (a.dataset.action === "cancel-place" || a.dataset.action === "cancel-name") endPlacing();
  if (a.dataset.action === "confirm-place") confirmPlace();
});

$("tweetBtn").addEventListener("click", () => startPlacing("hook"));
$("announceBtn").addEventListener("click", () => startPlacing("event"));
$("reportBtn").addEventListener("click", () => startPlacing("report"));

// ---------- シェア投稿 ----------
nameInput.addEventListener("input", () => {
  $("nameCount").textContent = String(nameInput.value.length);
});
meaningInput.addEventListener("input", () => {
  $("meaningCount").textContent = String(meaningInput.value.length);
});

nameSheet.addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = nameSheet.querySelector("button[type=submit]");
  btn.disabled = true;
  try {
    const hook = await store.addHook({
      name: nameInput.value,
      meaning: meaningInput.value,
      lat: Number(nameSheet.dataset.lat),
      lng: Number(nameSheet.dataset.lng),
    });
    endPlacing();
    await refresh();
    toast("シェアしました！");
    const m = hookMarkers.get(hook.id);
    if (m) hookLayer.zoomToShowLayer(m, () => m.openPopup());
  } catch (err) {
    toast(err.message || "投稿できませんでした。時間をおいてもう一度お試しください。");
  } finally {
    btn.disabled = false;
  }
});

// ---------- イベント：フォーム ----------
function field({ name, label, type = "text", placeholder = "", required = false, attrs = "" }) {
  const req = required ? '<span class="req">必須</span>' : "";
  const ph = placeholder ? `placeholder="${esc(placeholder)}"` : "";
  const input = type === "textarea"
    ? `<textarea id="f-${name}" name="${name}" ${ph} ${required ? "required" : ""} ${attrs}></textarea>`
    : `<input type="${type}" id="f-${name}" name="${name}" ${ph} ${required ? "required" : ""} ${attrs}>`;
  return `<div class="form-field"><label for="f-${name}">${label}${req}</label>${input}</div>`;
}

function eventFields({ past }) {
  const now = toLocalInput(new Date());
  const limit = past ? `max="${now}"` : `min="${now}"`;
  return [
    field({ name: "title", label: "イベント名", placeholder: "例：二子玉川HOOK散走", required: true, attrs: 'maxlength="60"' }),
    field({ name: "starts_at", label: past ? "いつやった？" : "いつ？", type: "datetime-local", required: true, attrs: limit }),
    field({ name: "ends_at", label: "終わりの時間", type: "datetime-local" }),
    field({ name: "place_name", label: "集合場所", placeholder: "例：二子玉川駅 東口", attrs: 'maxlength="60"' }),
    field({ name: "description", label: "どんなことをする？", type: "textarea", placeholder: "例：多摩川沿いを1時間ゆっくり走って、気づいたことに名前を付けます。初めての人も歓迎。", attrs: 'maxlength="500"' }),
    field({ name: "organizer", label: "主催", placeholder: "例：〇〇大学 〇〇ゼミ", attrs: 'maxlength="60"' }),
    field({ name: "url", label: "詳しい情報のURL", type: "url", placeholder: "https://", attrs: 'maxlength="300"' }),
  ].join("");
}

function reportFields() {
  return [
    field({ name: "participants", label: "何人で走った？", type: "number", placeholder: "例：8", attrs: 'min="1" max="9999" inputmode="numeric"' }),
    field({ name: "method", label: "どんなふうにやった？", type: "textarea", required: true, placeholder: "例：2人1組で30分ずつ走り、戻ってから名前を見せ合いました。スマホは止まったときだけ使うルールに。", attrs: 'maxlength="800"' }),
    field({ name: "issues", label: "名前を付けて、何が見えてきた？", type: "textarea", required: true, placeholder: "例：「崖っぷち歩道」が駅の近くに3つも。歩道が途切れる場所が多く、自転車と歩行者が危ない地域だとわかった。", attrs: 'maxlength="800"' }),
  ].join("");
}

function formShell(title, inner, submitLabel) {
  return `
    <h2>${title}</h2>
    <form id="dlgForm" novalidate>
      ${inner}
      <p class="form-error" id="formError" role="alert"></p>
      <div class="form-actions">
        <button type="button" class="btn btn-ghost" data-action="close-dialog">やめる</button>
        <button type="submit" class="btn btn-mint">${submitLabel}</button>
      </div>
    </form>`;
}

// フォームの送信を共通処理
function handleForm(body, submit) {
  const form = body.querySelector("#dlgForm");
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const err = body.querySelector("#formError");
    err.textContent = "";
    if (!form.checkValidity()) {
      const bad = form.querySelector(":invalid");
      const label = bad?.closest(".form-field")?.querySelector("label")?.childNodes[0]?.textContent || "入力";
      err.textContent = `「${label}」を確認してください`;
      bad?.focus();
      return;
    }
    const btn = form.querySelector("button[type=submit]");
    btn.disabled = true;
    try {
      await submit(Object.fromEntries(new FormData(form)));
    } catch (ex) {
      err.textContent = ex.message || "投稿できませんでした。時間をおいてもう一度お試しください。";
    } finally {
      btn.disabled = false;
    }
  });
}

function splitEvent(v, pos) {
  return {
    title: v.title, starts_at: v.starts_at, ends_at: v.ends_at || null, place_name: v.place_name,
    description: v.description, organizer: v.organizer, url: v.url, lat: pos.lat, lng: pos.lng,
  };
}

function openEventForm(pos) {
  const body = openDialog(formShell("イベントを告知", eventFields({ past: false }), "告知する"));
  handleForm(body, async (v) => {
    if (Date.parse(v.starts_at) < Date.now()) throw new Error("開始日時は今より後にしてください。終わったイベントは「やったことを報告」から登録できます。");
    const ev = await store.addEvent(splitEvent(v, pos));
    await afterEventSaved(ev, "告知しました！");
  });
}

function openReportOnlyForm(pos) {
  const inner = `${eventFields({ past: true })}<h3 class="form-section-title">やったこと</h3>${reportFields()}`;
  const body = openDialog(formShell("やったことを報告", inner, "報告する"));
  handleForm(body, async (v) => {
    const ev = await store.addEventWithReport(splitEvent(v, pos), v);
    await afterEventSaved(ev, "報告しました！");
  });
}

function openReportForm(ev) {
  reportTarget = ev.id;
  const body = openDialog(formShell(`報告を書く：${esc(ev.title)}`, reportFields(), "報告する"));
  handleForm(body, async (v) => {
    const saved = await store.addReport(reportTarget, v);
    await afterEventSaved(saved, "報告しました！");
  });
}

async function afterEventSaved(ev, message) {
  closeDialog();
  await refresh();
  toast(message);
  map.flyTo([ev.lat, ev.lng], Math.max(map.getZoom(), 15), { duration: 0.8 });
  openEventDetail(ev.id);
}

// ---------- イベント：詳細 ----------
function openEventDetail(id) {
  const ev = events.find((x) => x.id === id);
  if (!ev) return;
  const s = statusOf(ev);
  const meta = [
    `<div>${fmtRange(ev.starts_at, ev.ends_at)}${ev.place_name ? ` ／ ${esc(ev.place_name)}` : ""}</div>`,
    ev.organizer ? `<div>主催：${esc(ev.organizer)}</div>` : "",
    ev.url ? `<div><a href="${esc(ev.url)}" target="_blank" rel="noopener noreferrer">詳しい情報 ↗</a></div>` : "",
  ].join("");

  let tail = "";
  if (s === "reported") {
    const r = ev.report;
    tail = `
      <div class="report">
        ${r.participants ? `<h3>何人で走った？</h3><p>${r.participants}人</p>` : ""}
        <h3>どんなふうにやった？</h3><p>${esc(r.method)}</p>
        <h3>名前を付けて、何が見えてきた？</h3><p>${esc(r.issues)}</p>
      </div>`;
  } else if (s === "past") {
    tail = `
      <div class="no-report">
        <p>まだ報告がありません。参加した人は、どんなふうだったか教えてください。</p>
        <button type="button" class="btn btn-mint" id="writeReport">報告を書く</button>
      </div>`;
  }

  const body = openDialog(`
    <h2>${esc(ev.title)} ${statusBadge(ev)}</h2>
    <div class="detail-meta">${meta}</div>
    ${ev.description ? `<p class="detail-desc">${esc(ev.description)}</p>` : ""}
    ${tail}`);
  body.querySelector("#writeReport")?.addEventListener("click", () => openReportForm(ev));
}

// ---------- 帯 ----------
function updateBand(force = false) {
  renderBand(events, map.getBounds(), (id) => {
    const ev = events.find((x) => x.id === id);
    if (!ev) return;
    map.flyTo([ev.lat, ev.lng], Math.max(map.getZoom(), 14), { duration: 0.8 });
    openEventDetail(id);
  }, force);
}
map.on("moveend", () => updateBand());
map.on("resize", () => updateBand(true));

// ---------- 起動 ----------
if (store.isDemo) {
  $("demoBadge").hidden = false;
  window.hookSansoReset = () => { store.resetDemo(); location.reload(); };
}
refresh();

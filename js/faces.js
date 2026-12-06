// 顔マーク：手描き風の顔（SVG）と、ピンの見た目の決め方

const INK = "#333";

// 顔の中身（輪郭の円は共通）。viewBox は 0 0 40 40
const PARTS = {
  // 大笑い：目を細めて、口を大きく開ける
  omoshiroi: `
    <path d="M10.5 17.5 Q13.5 13 16.5 17.5 M23.5 17.5 Q26.5 13 29.5 17.5" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M10.5 22.5 H29.5 Q29.5 32.5 20 32.5 Q10.5 32.5 10.5 22.5 Z" fill="${INK}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
    <path d="M15 29.3 Q20 26.5 25 29.3 Q23 32 20 32 Q17 32 15 29.3 Z" fill="#e8776b"/>`,
  // にっこり：点の目と、やさしい笑い口、ほっぺ
  hokkori: `
    <circle cx="14" cy="17" r="2.1" fill="${INK}"/>
    <circle cx="26" cy="17" r="2.1" fill="${INK}"/>
    <path d="M13 24 Q20 31 27 24" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
    <ellipse cx="10.5" cy="23" rx="2.6" ry="1.7" fill="#f2a7a0"/>
    <ellipse cx="29.5" cy="23" rx="2.6" ry="1.7" fill="#f2a7a0"/>`,
  // 目がまんまる：大きな丸い目と、小さな「お」の口
  fushigi: `
    <circle cx="14" cy="17" r="4.3" fill="#fff" stroke="${INK}" stroke-width="2"/>
    <circle cx="26" cy="17" r="4.3" fill="#fff" stroke="${INK}" stroke-width="2"/>
    <circle cx="14" cy="17.5" r="1.8" fill="${INK}"/>
    <circle cx="26" cy="17.5" r="1.8" fill="${INK}"/>
    <circle cx="20" cy="28" r="2.6" fill="none" stroke="${INK}" stroke-width="2.2"/>`,
  // まだ誰も押していない：表情のない顔（「押してね」と待っている）
  blank: `
    <circle cx="14" cy="18" r="2.1" fill="${INK}"/>
    <circle cx="26" cy="18" r="2.1" fill="${INK}"/>
    <path d="M15 27 H25" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>`,
  // 青ざめ：おでこの縦線、ゆがんだ口、冷や汗
  hiyatto: `
    <path d="M13 6.5 V11.5 M17.5 5.5 V11 M22 5.5 V11 M26.5 6.5 V11.5" stroke="#3f6fb0" stroke-width="1.8" stroke-linecap="round"/>
    <circle cx="14" cy="18" r="2.1" fill="${INK}"/>
    <circle cx="26" cy="18" r="2.1" fill="${INK}"/>
    <path d="M12 28 Q14 25 16 28 Q18 31 20 28 Q22 25 24 28 Q26 31 28 28" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M32 14 Q34.5 18 32 19.5 Q29.5 18 32 14 Z" fill="#bfe0ff" stroke="#3f6fb0" stroke-width="1.2"/>`,
};

export const FACES = {
  omoshiroi: { label: "おもしろい", color: "#f7b267" },
  hokkori: { label: "ほっこり", color: "#ffe07a" },
  fushigi: { label: "ふしぎ", color: "#c9b6f0" },
  hiyatto: { label: "ひやっと", color: "#9cc6ef" },
};

export const FACE_ORDER = ["omoshiroi", "hokkori", "fushigi", "hiyatto"];

// colored = false のときは色を付けない（まだ自分が押していない顔）
// kind = "blank" は、まだ誰も押していないHOOKのピン（シェアの色＝ミント）
export function faceSvg(kind, { colored = true } = {}) {
  const fill = kind === "blank" ? "#a8dcd6" : colored ? FACES[kind].color : "#f4f4f4";
  return `<svg viewBox="0 0 40 40" aria-hidden="true" focusable="false">`
    + `<circle cx="20" cy="20" r="17.5" fill="${fill}" stroke="${INK}" stroke-width="2.4"/>`
    + PARTS[kind]
    + `</svg>`;
}

// いちばん多く付いた顔。同じ数なら、最後に押された顔
export function topFace(counts) {
  let best = null;
  for (const [kind, c] of Object.entries(counts || {})) {
    if (!FACES[kind] || c.n < 1) continue;
    if (!best || c.n > best.n || (c.n === best.n && c.last > best.last)) best = { kind, ...c };
  }
  return best;
}

// 数が多いほど大きく（4段階・いちばん大きいと今のピンの5倍）
export function faceSize(n) {
  if (n >= 10) return 80;
  if (n >= 6) return 60;
  if (n >= 3) return 40;
  return 20;
}

// 大きい顔ほど少し透かして、下の地図やほかのピンが見えるようにする
export function faceOpacity(n) {
  if (n >= 10) return 0.7;
  if (n >= 6) return 0.8;
  if (n >= 3) return 0.9;
  return 1;
}

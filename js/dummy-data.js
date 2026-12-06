// デモ用のダミーデータ。日付は「今日」から相対的に作る。
function at(daysFromNow, hour, minute = 0) {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

let seq = 0;
const id = () => `demo-${++seq}`;

export function createDummyData() {
  seq = 0;
  const hooks = [
    // 世田谷・等々力〜二子玉川あたり
    { name: "カレー時空", meaning: "夕方になると、どの家からもカレーの匂いがしてきて時間が止まったように感じる", lat: 35.6075, lng: 139.6505, created_at: at(-3, 17, 42) },
    { name: "朝の関所", meaning: "朝だけ通学の列ができて、自転車がなかなか通れない", lat: 35.6118, lng: 139.6268, created_at: at(-10, 8, 5) },
    { name: "崖っぷち歩道", meaning: "歩道が急に途切れて、車道に出るしかなくなる", lat: 35.6055, lng: 139.6488, created_at: at(-6, 15, 20) },
    { name: "崖っぷち歩道", lat: 35.6031, lng: 139.6532, created_at: at(-6, 15, 48) },
    { name: "ひとりごとを言う坂", lat: 35.6088, lng: 139.6462, created_at: at(-5, 10, 12) },
    { name: "風の抜け道", lat: 35.6103, lng: 139.6401, created_at: at(-2, 9, 30) },
    { name: "急に静かな角", lat: 35.6062, lng: 139.6556, created_at: at(-12, 14, 2) },
    { name: "猫の集会所", lat: 35.6094, lng: 139.6522, created_at: at(-1, 16, 40) },
    { name: "まぶしすぎる壁", lat: 35.6125, lng: 139.6331, created_at: at(-8, 11, 15) },
    { name: "パン屋の引力", lat: 35.6079, lng: 139.6293, created_at: at(-4, 7, 50) },
    { name: "段差の名所", lat: 35.6136, lng: 139.6290, created_at: at(-20, 13, 0) },
    { name: "ぬっと出る角", meaning: "塀で見通しが悪く、角の向こうから人や自転車がぬっと出てくる", lat: 35.6112, lng: 139.6475, created_at: at(-7, 16, 25) },
    { name: "川の匂いゾーン", lat: 35.6052, lng: 139.6332, created_at: at(-9, 17, 5) },
    // 渋谷
    { name: "人の滝", lat: 35.6595, lng: 139.7005, created_at: at(-15, 18, 30) },
    // 京都
    { name: "迷子製造路地", lat: 35.0037, lng: 135.7753, created_at: at(-30, 12, 0) },
    // 世界のどこか
    { name: "鐘が鳴りやまない広場", lat: 48.8566, lng: 2.3522, created_at: at(-40, 10, 0) },
    { name: "坂の上のカモメ", lat: 38.7139, lng: -9.1394, created_at: at(-25, 16, 0) },
  ].map((h) => ({ id: id(), ...h }));

  const events = [
    {
      title: "二子玉川HOOK散走",
      starts_at: at(9, 10),
      ends_at: at(9, 12),
      place_name: "二子玉川駅 東口",
      description: "多摩川沿いを1時間ゆっくり走って、気づいたことに名前を付けます。初めての人も歓迎。",
      organizer: "〇〇ゼミ",
      url: "",
      lat: 35.6118,
      lng: 139.6268,
      report: null,
    },
    {
      title: "等々力HOOK散走",
      starts_at: at(-5, 10),
      ends_at: at(-5, 12),
      place_name: "等々力駅",
      description: "等々力渓谷のまわりを走りました。",
      organizer: "〇〇ゼミ",
      url: "",
      lat: 35.6084,
      lng: 139.6478,
      report: {
        participants: 8,
        method: "2人1組で30分ずつ走り、戻ってから名前を見せ合いました。スマホは止まったときだけ使うルールに。",
        issues: "「崖っぷち歩道」が駅の近くに3つも。歩道が途切れる場所が多く、自転車と歩行者が危ない地域だとわかった。",
        created_at: at(-4, 20),
      },
    },
    {
      title: "尾山台ナイトHOOK散走",
      starts_at: at(-12, 19),
      ends_at: null,
      place_name: "尾山台駅前",
      description: "夜の街の音と光に注目して走ります。",
      organizer: "",
      url: "",
      lat: 35.6070,
      lng: 139.6555,
      report: null,
    },
    {
      title: "上野毛ちょい走り",
      starts_at: at(-2, 14),
      ends_at: at(-2, 15),
      place_name: "上野毛駅",
      description: "",
      organizer: "",
      url: "",
      lat: 35.6118,
      lng: 139.6388,
      report: {
        participants: 3,
        method: "告知なしで友だち3人で。1人1つは必ず名前を付けてから帰るルール。",
        issues: "坂が多いのに休める場所がない。「ひとりごとを言う坂」はみんな同意した。",
        created_at: at(-2, 18),
      },
    },
    {
      title: "京都・鴨川HOOK散走",
      starts_at: at(16, 9),
      ends_at: null,
      place_name: "出町柳駅",
      description: "鴨川沿いを北から南へ。",
      organizer: "",
      url: "",
      lat: 35.0303,
      lng: 135.7726,
      report: null,
    },
  ].map((e) => ({ id: id(), created_at: at(-20, 12), ...e }));

  // 顔マーク（大きさの段階が分かるよう、数をばらつかせる）
  const byName = (name) => hooks.find((h) => h.name === name).id;
  const reactions = [];
  const react = (name, kind, count, daysAgo) => {
    for (let i = 0; i < count; i++) {
      reactions.push({ hook_id: byName(name), client_id: `demo-client-${reactions.length}`, kind, updated_at: at(-daysAgo, 12, i) });
    }
  };
  react("カレー時空", "omoshiroi", 12, 2);
  react("カレー時空", "hokkori", 3, 1);
  react("崖っぷち歩道", "hiyatto", 7, 4);
  react("猫の集会所", "hokkori", 4, 1);
  react("ひとりごとを言う坂", "fushigi", 2, 3);
  react("段差の名所", "hiyatto", 1, 9);
  react("段差の名所", "fushigi", 1, 8);
  react("ぬっと出る角", "hiyatto", 14, 2);

  // お接待（実際に現場で支援してくれるお店など）
  const osettai = [
    { name: "喫茶さんぽ", content: "走っている人に麦茶を一杯どうぞ。トイレも使ってください。", hours: "平日 10時〜17時", url: "", lat: 35.6081, lng: 139.6497, created_at: at(-14, 11) },
    { name: "等々力パン工房", content: "自転車を店の前に少しの間止めてOK。HOOK散走中と言ってくれたら、パンを1つおまけします。", hours: "7時〜18時（月曜休み）", url: "", lat: 35.6098, lng: 139.6470, created_at: at(-9, 9) },
    { name: "上野毛商店会", content: "加盟店でHOOK散走のチラシを見せると、商店会ポイントを10ポイント加算します。", hours: "", url: "", lat: 35.6122, lng: 139.6395, created_at: at(-6, 15) },
    { name: "多摩川ベンチ茶屋", content: "ベンチでひと休みしていってください。空気入れも貸します。", hours: "土日 9時〜16時", url: "", lat: 35.6060, lng: 139.6340, created_at: at(-3, 10) },
  ].map((o) => ({ id: id(), ...o }));

  return { hooks, events, reactions, osettai };
}

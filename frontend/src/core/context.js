const $ = (id) => document.getElementById(id);

const pad = (i) => String(i).padStart(2, "0");

const presets = [
  ["连续冲突", "sequence", ...Array.from({ length: 12 }, (_, i) => i + 1)],
  ["多人冲突", "plaza", 2],
  ["嬉戏打闹", "plaza", 10],
  ["拥抱", "street", 2],
  ["双人舞", "street", 4],
  ["武术表演", "street", 7],
  ["临界样本", "street", 14],
  ["🌧 雨中冲突", "weather", 3],
  ["雨中拥抱", "weather", 2],
  ["雨中表演", "weather", 7],
  ["❄ 雪中冲突", "weather", 11],
  ["打雪仗", "weather", 12],
  ["雪中双人舞", "weather", 13],
];

const records = JSON.parse(localStorage.getItem("conflictReviews") || "[]");

const weatherNames = {
  normal: "常规",
  rain: "雨天",
  snow: "雪天",
  uncertain: "天气不确定",
};

const mode = () => $("weatherMode").value;

const limit = () => Number($("limit").value);

const risk = (i) => session.frames[i].scores[0] >= limit();

const reviewOf = (i) =>
  records.find(
    (r) =>
      r.batch === session.batch &&
      r.frame === i + 1 &&
      r.limit === limit() &&
      r.mode === mode(),
  );

const say = (id, s) => ($(id).textContent = s);

const active = () => !session.busy && session.frames.length > 0;

const session = {
  frames: [],
  selected: 0,
  center: 0,
  centers: [],
  busy: false,
  labels: [],
  source: "",
  batch: "",
};

export {
  $,
  pad,
  presets,
  session,
  records,
  weatherNames,
  mode,
  limit,
  risk,
  reviewOf,
  say,
  active,
};

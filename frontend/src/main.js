import {
  $,
  pad,
  presets,
  session,
  records,
  mode,
  limit,
  risk,
  reviewOf,
  say,
  active,
} from "./core/context.js";
import { applyMode } from "./services/weather.js";
import { message } from "./components/dialog.js";
import { load } from "./services/sequence.js";
import { locate, show, step } from "./views/conflict.js";
import { refreshReviews } from "./views/reviews.js";
import { upload } from "./services/upload.js";

$("weatherMode").onchange = () => {
  session.frames.forEach(applyMode);
  locate(session.selected);
};

$("prev").onclick = () => step(-1);

$("next").onclick = () => step(1);

$("home").onclick = () => show(session.center);

$("recenter").onclick = () => {
  session.center = session.selected;
  $("events").selectedIndex = -1;
  show(session.center);
};

$("events").onchange = (e) => {
  session.center = Number(e.target.value);
  show(session.center);
};

$("limit").oninput = locate;

$("reset").onclick = () => {
  $("limit").value = 60;
  locate();
};

$("large").onclick = $("photo").onclick = () => {
  if (!active()) return;
  const img = new Image();
  img.src = session.frames[session.selected].url;
  $("content").replaceChildren(img);
  $("dialog").showModal();
};

for (const button of document.querySelectorAll("[data-review]")) {
  button.onclick = () => {
    if (!active()) return;
    const i = session.selected;
    records.unshift({
      batch: session.batch,
      source: session.source,
      mode: mode(),
      weather: session.frames[i].weather,
      frame: i + 1,
      score: session.frames[i].scores[0],
      limit: limit(),
      decision: button.dataset.review,
      time: new Date().toLocaleString("zh-CN"),
    });
    records.splice(200);
    localStorage.setItem("conflictReviews", JSON.stringify(records));
    refreshReviews();
    show(i);
  };
}

$("log").onclick = () => {
  message(
    "人工复核记录",
    records.length ? "本机最近 200 条 · 不含图片和身份信息" : "暂无记录",
  );
  for (const r of records) {
    const p = document.createElement("p");
    p.textContent =
      r.time +
      "　" +
      r.decision +
      " · " +
      r.source +
      " #" +
      r.batch +
      "　第 " +
      r.frame +
      " 张，冲突分 " +
      r.score +
      " / 阈值 " +
      r.limit;
    $("content").append(p);
  }
};

$("export").onclick = async () => {
  if (!active()) return;
  const fd = new FormData(),
    start = Math.max(session.center - 5, 0),
    name = session.batch + "-" + pad(session.center + 1);
  const subset = session.frames.slice(start, session.center + 6);
  subset.forEach((f) => fd.append("files", f.file, "frame"));
  fd.append("center", session.center);
  fd.append("total", session.frames.length);
  fd.append(
    "report",
    JSON.stringify({
      batch: session.batch,
      source: session.source,
      weatherMode: mode(),
      threshold: limit(),
      classes: session.labels,
      frames: subset.map((f, j) => ({
        index: start + j + 1,
        weather: f.weather,
        weatherScores: f.weather_scores,
        applied: f.applied,
        originalScore: f.variants.normal[0],
        scores: f.scores,
        alert: risk(start + j),
        review: reviewOf(start + j) || null,
      })),
    }),
  );
  $("export").disabled = true;
  try {
    const res = await fetch("/api/export", { method: "POST", body: fd });
    if (!res.ok) throw Error("抓拍包生成失败");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(await res.blob());
    a.download = "review-" + name + ".zip";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  } catch (e) {
    message("导出失败", e.message);
  } finally {
    $("export").disabled = false;
  }
};

$("pick").onclick = () => $("upload").click();

$("upload").onchange = (e) => {
  upload(e.target.files);
  e.target.value = "";
};

document.ondragover = (e) => e.preventDefault();

document.ondrop = (e) => {
  e.preventDefault();
  if (!$("dialog").open) upload(e.dataTransfer.files);
};

document.onkeydown = (e) => {
  if ($("dialog").open || ["INPUT", "SELECT"].includes(e.target.tagName))
    return;
  if (e.key === "ArrowLeft") step(-1);
  if (e.key === "ArrowRight") step(1);
};

async function init() {
  const status = await (await fetch("/api/status")).json();
  session.labels = status.labels;
  say("device", status.device.toUpperCase());
  refreshReviews();
  presets.forEach(([title, group, ...ids], i) => {
    const b = document.createElement("button");
    b.textContent = title;
    b.className = "btn sm";
    b.onclick = () =>
      load(
        ids.map((id) => "/sample_data/" + group + "/" + pad(id) + ".png"),
        i,
      );
    b.dataset.sample = i;
    $(group === "weather" ? "weatherScenes" : "scenes").append(b);
  });
  $("scenes").firstChild.click();
}

init().catch((e) => message("启动失败", e.message));

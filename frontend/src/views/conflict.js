import {
  $,
  pad,
  session,
  weatherNames,
  limit,
  risk,
  reviewOf,
  say,
  active,
} from "../core/context.js";

function locate(keep) {
  say("value", limit());
  say("current", limit());
  if (!session.frames.length) return;
  session.centers = session.frames
    .map((_, i) => i)
    .filter((i) => risk(i) && (!i || !risk(i - 1)));
  const options = session.centers.map(
    (i, j) => new Option("提示 " + (j + 1) + " · 第 " + (i + 1) + " 张", i),
  );
  if (!options.length) options.push(new Option("未触发 · 浏览图片", 0));
  $("events").replaceChildren(...options);
  if (Number.isInteger(keep)) {
    session.center = keep;
    while (
      session.center > 0 &&
      risk(session.center) &&
      risk(session.center - 1) &&
      keep - session.center < 5
    )
      session.center--;
    show(keep);
  } else {
    session.center = session.centers[0] ?? 0;
    show(session.center);
  }
}

function show(i) {
  if (!session.frames[i]) return;
  session.selected = i;
  const f = session.frames[i],
    hot = risk(i),
    top = f.scores.indexOf(Math.max(...f.scores));
  const manual = $("events").querySelector("[data-manual]");
  if (manual) manual.remove();
  if (
    !session.centers.includes(session.center) &&
    (session.centers.length || session.center !== 0)
  ) {
    const opt = new Option(
      "手动中心 · 第 " + (session.center + 1) + " 张",
      session.center,
    );
    opt.dataset.manual = "1";
    $("events").append(opt);
  }
  $("events").value = String(session.center);
  const score = f.weather_scores[f.weather];
  say(
    "weatherLabel",
    score == null
      ? "天气不确定"
      : "识别为" + weatherNames[f.weather] + " · " + score.toFixed(1) + " 分",
  );
  const applied =
    f.applied === "normal" ? "使用原图" : weatherNames[f.applied] + "模式";
  const original = f.variants.normal[0].toFixed(1);
  say(
    "weatherCompare",
    applied +
      "　冲突分 " +
      original +
      (f.applied === "normal" ? "" : " → " + f.scores[0].toFixed(1)),
  );
  say("source", session.source);
  say("num", pad(i + 1) + " / " + pad(session.frames.length));
  $("prev").disabled = !i;
  $("next").disabled = i === session.frames.length - 1;
  $("photo").src = f.url;
  say(
    "tag",
    "第 " +
      pad(i + 1) +
      " 张　·　" +
      (i === session.center
        ? "中心帧"
        : i < session.center
          ? "中心前 " + (session.center - i)
          : "中心后 " + (i - session.center)),
  );
  say(
    "caption",
    session.frames.length === 1
      ? "单张判断 · 无法推断前后动作"
      : "连续图片 · 点击下方抓拍切换",
  );
  const level = hot ? "alert" : top === 0 ? "observing" : "normal";
  const color = hot ? "#f87171" : top === 0 ? "#fbbf24" : "#34d399";
  $("verdict").className = "alert-banner level-" + level;
  $("stage").style.setProperty("--indicator", color);
  $("score").style.color = color;
  say("score", f.scores[0].toFixed(1) + " 分");
  say("status", hot ? "已提示" : "未触发");
  $("status").className =
    "tag-badge " + (hot ? "red" : top === 0 ? "amber" : "pass");
  say("action", session.labels[top]);
  say("match", "匹配 " + f.scores[top].toFixed(1) + " 分");
  say(
    "sceneLabel",
    hot ? "疑似冲突" : top === 0 ? "未达阈值" : session.labels[top],
  );
  say("time", f.total_ms.toFixed(1) + " ms");
  $("time").style.color = f.total_ms <= 1000 ? "#6ee7b7" : "#fbbf24";
  say(
    "headline",
    hot
      ? "疑似激烈肢体冲突 · 待复核"
      : top === 0
        ? "接近冲突特征 · 未达阈值"
        : "更像" + session.labels[top] + " · 未触发",
  );
  say(
    "note",
    "冲突匹配 " +
      f.scores[0].toFixed(1) +
      " 分，" +
      (hot ? "达到" : "低于") +
      " " +
      limit() +
      " 分阈值。" +
      (hot ? "请结合前后画面判断。" : "仍需留意遮挡与动作相似的情况。"),
  );
  $("bars").replaceChildren();
  f.scores.forEach((v, j) => {
    const el = document.createElement("div");
    el.className = "meter";
    el.innerHTML =
      "<span>" +
      session.labels[j] +
      "</span><i><em style='width:" +
      v +
      "%;background:" +
      (j === 0 ? "#fb7185" : j === top ? "#34d399" : "#60a5fa") +
      "'></em></i><b>" +
      v.toFixed(1) +
      "</b>";
    $("bars").append(el);
  });
  const record = reviewOf(i);
  if (record) say("headline", "人工复核 · " + record.decision);

  const before = Math.min(session.center, 5),
    after = Math.min(session.frames.length - session.center - 1, 5);
  say("count", before + after + 1 + " / 11 张");
  say("group", "前 " + before + " 张　/　中心 1 张　/　后 " + after + " 张");
  say(
    "missing",
    before === 5 && after === 5
      ? "抓拍完整 · 共 11 张，按原始顺序排列"
      : "缺少前 " +
          (5 - before) +
          " 张、后 " +
          (5 - after) +
          " 张 · 仅导出现有图片",
  );
  say("home", "回到中心帧");
  $("strip").replaceChildren();
  $("home").hidden = $("recenter").hidden = i === session.center;
  $("strip").classList.toggle("single", session.frames.length === 1);
  function gap(title, hint) {
    const el = document.createElement("div");
    el.className = "gap";
    el.innerHTML = "<b>" + title + "</b><div>" + hint + "</div>";
    $("strip").append(el);
  }
  if (session.frames.length === 1)
    gap("缺少前 5 张", "当前只导入了一张静态图片");
  for (let j = session.center - 5; j <= session.center + 5; j++) {
    if (session.frames.length === 1 && j !== session.center) continue;
    const tile = document.createElement("button");
    tile.className =
      "tile" +
      (j === i ? " active" : "") +
      (session.frames[j] && risk(j) ? " risk" : "");
    if (session.frames[j]) {
      const img = document.createElement("img");
      img.src = session.frames[j].url;
      img.alt = "第 " + (j + 1) + " 张";
      tile.append(img);
      tile.onclick = () => show(j);
    } else {
      tile.disabled = true;
      tile.innerHTML = '<div class="empty">暂无</div>';
    }
    tile.append(
      j === session.center
        ? "中心帧"
        : j < session.center
          ? "前 " + (session.center - j)
          : "后 " + (j - session.center),
    );
    $("strip").append(tile);
  }
  if (session.frames.length === 1)
    gap("缺少后 5 张", "可一次导入同一场景的连续截图");
  const strip = $("strip"),
    tile = strip.querySelector(".active");
  if (tile && strip.scrollWidth > strip.clientWidth) {
    strip.scrollLeft =
      tile.offsetLeft + (tile.offsetWidth - strip.clientWidth) / 2;
  }
}

function step(n) {
  const i = session.selected + n;
  if (!active() || !session.frames[i]) return;
  if (Math.abs(i - session.center) > 5) {
    session.center = i;
    $("events").selectedIndex = -1;
  }
  show(i);
}

export { locate, show, step };

import { $, presets, session, say } from "../core/context.js";
import { applyMode } from "./weather.js";
import { message } from "../components/dialog.js";
import { locate } from "../views/conflict.js";

async function load(files, preset = -1) {
  if (session.busy || !files.length) return;
  if (
    files.length > 60 ||
    files.some((f) => f.size > 16 * 1024 * 1024) ||
    files.reduce((t, f) => t + f.size, 0) > 160 * 1024 * 1024
  )
    return message("图片过多", "最多 60 张，每张 16 MB，整组限 160 MB。");
  session.busy = true;
  document.body.classList.add("busy");
  $("wait").hidden = false;
  $("pick").disabled = true;
  $("weatherMode").disabled = true;
  const next = [];
  try {
    for (const item of files) {
      say("wait", "本机分析　" + (next.length + 1) + " / " + files.length);
      const file =
        typeof item === "string" ? await (await fetch(item)).blob() : item;
      const fd = new FormData();
      fd.append("file", file, "frame");
      const res = await fetch("/api/analyze", { method: "POST", body: fd });
      const r = await res.json();
      if (!res.ok) throw Error("第 " + (next.length + 1) + " 张：" + r.detail);
      next.push({ ...r, file, url: URL.createObjectURL(file) });
    }
    session.frames.forEach((f) => URL.revokeObjectURL(f.url));
    session.frames = next;
    session.batch = crypto.randomUUID().slice(0, 8);
    session.source =
      preset < 0 ? "本地导入" : presets[preset][0] + " · AI 演练";
    session.frames.forEach(applyMode);
    document
      .querySelectorAll("[data-sample]")
      .forEach((el) =>
        el.classList.toggle("active", Number(el.dataset.sample) === preset),
      );
    locate();
  } catch (e) {
    next.forEach((f) => URL.revokeObjectURL(f.url));
    message("分析未完成", e.message);
  } finally {
    session.busy = false;
    document.body.classList.remove("busy");
    $("wait").hidden = true;
    $("pick").disabled = false;
    $("weatherMode").disabled = false;
  }
}

export { load };

import { $, records, say } from "../core/context.js";

function refreshReviews() {
  say("nlog", records.length);
  $("recent").replaceChildren();
  for (const r of records.slice(0, 2)) {
    const row = document.createElement("div");
    row.className = "review-item";
    row.textContent =
      r.time + " · " + r.source + " · 第 " + r.frame + " 张 · " + r.decision;
    $("recent").append(row);
  }
}

export { refreshReviews };

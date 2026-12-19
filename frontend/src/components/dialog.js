import { $ } from "../core/context.js";

function message(title, desc) {
  $("content").replaceChildren();
  const h = document.createElement("h2"),
    p = document.createElement("p");
  h.textContent = title;
  p.textContent = desc;
  $("content").append(h, p);
  if (!$("dialog").open) $("dialog").showModal();
}

export { message };

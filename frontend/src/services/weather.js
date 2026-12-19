import { mode } from "../core/context.js";

function applyMode(frame) {
  const key = mode() === "auto" ? frame.weather : mode();
  frame.applied = key === "uncertain" ? "normal" : key;
  frame.scores = frame.variants[frame.applied];
}

export { applyMode };

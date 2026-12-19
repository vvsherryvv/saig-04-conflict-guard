import { load } from "./sequence.js";

function upload(files) {
  load(
    Array.from(files).sort((a, b) =>
      a.name.localeCompare(b.name, "zh-CN", { numeric: true }),
    ),
  );
}

export { upload };

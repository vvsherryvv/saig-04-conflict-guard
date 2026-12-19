"""Evaluate fixed prompt banks on 16 weather illustrations and 44 existing frames."""

from pathlib import Path
import json
import sys
from PIL import Image

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root))
from backend.app.services.conflict import Engine

truth = {
    "weather": "02013040" * 2,
    "street": "0213004120304013",
    "plaza": "4012300201403040",
    "sequence": "555550000555",
}
engine = Engine()
rows = []
for group, labels in truth.items():
    for i, label in enumerate(labels, 1):
        name = f"{group}/{i:02}.png"
        expected = ("rain" if i <= 8 else "snow") if group == "weather" else "normal"
        with Image.open(root / "sample_data" / name) as image:
            r = engine.predict(image.convert("RGB"))
        rows.append(
            dict(
                file=name,
                expected=expected,
                detected=r["weather"],
                weather_scores=r["weather_scores"],
                conflict=label == "0",
                original=r["variants"]["normal"][0],
                auto=r["scores"][0],
                ms=r["ms"],
            )
        )
        if group == "weather" or expected != r["weather"]:
            print(rows[-1])
for path in sorted((root / "sample_data/weather_check").glob("*")):
    with Image.open(path) as image:
        r = engine.predict(image.convert("RGB"))
    rows.append(
        dict(
            file="weather_check/" + path.name,
            expected="snow" if "snow" in path.name else "rain",
            detected=r["weather"],
            weather_scores=r["weather_scores"],
            conflict=False,
            original=r["variants"]["normal"][0],
            auto=r["scores"][0],
            ms=r["ms"],
        )
    )
    print(rows[-1])
for k in ["rain", "snow", "normal"]:
    subset = [
        r
        for r in rows
        if r["expected"] == k and not r["file"].startswith("weather_check/")
    ]
    print(k, len(subset), "weather correct", sum(r["detected"] == k for r in subset))
    for mode in ("original", "auto"):
        print(
            mode,
            "tp",
            sum(r["conflict"] and r[mode] >= 60 for r in subset),
            "fp",
            sum(not r["conflict"] and r[mode] >= 60 for r in subset),
        )
(root / "deliverables/weather.json").write_text(json.dumps(rows, indent=2))

"""Use the same loopback API as the UI. Sources: AI generated, labels by intended scene."""

import json, time, httpx
from pathlib import Path

root = Path(__file__).resolve().parents[1]
labels = {
    "plaza": "4012300201403040",
    "street": "0213004120304013",
    "sequence": "555550000555",
}
# 0 conflict, 1 play, 2 hug, 3 dance, 4 performance, 5 ordinary.
rows = []
with httpx.Client(
    base_url="http://127.0.0.1:8040", trust_env=False, timeout=30
) as client:
    classes = client.get("/api/status").json()["labels"]
    for group, truth in labels.items():
        for i, k in enumerate(truth, 1):
            file = root / "sample_data" / group / f"{i:02}.png"
            data = file.read_bytes()
            t = time.perf_counter()
            result = (
                client.post(
                    "/api/analyze", files={"file": ("frame.png", data, "image/png")}
                )
                .raise_for_status()
                .json()
            )
            elapsed = round(1000 * (time.perf_counter() - t), 1)
            s = result["scores"]
            rows.append(
                dict(
                    group=group,
                    frame=i,
                    truth=classes[int(k)],
                    top=classes[s.index(max(s))],
                    alert=s[0] >= 60,
                    score=s[0],
                    elapsed=elapsed,
                )
            )
for group in [*labels, "independent"]:
    samples = [
        r
        for r in rows
        if (r["group"] != "sequence" if group == "independent" else r["group"] == group)
    ]
    positive = [r for r in samples if r["truth"] == classes[0]]
    negative = [r for r in samples if r["truth"] != classes[0]]
    print(
        group,
        "TP",
        sum(r["alert"] for r in positive),
        "/",
        len(positive),
        "FP",
        sum(r["alert"] for r in negative),
        "/",
        len(negative),
        "top",
        sum(r["truth"] == r["top"] for r in samples),
        "/",
        len(samples),
    )
    for r in samples:
        if r["truth"] != r["top"] or r["alert"] != (r in positive):
            print(r)
print(
    "max ms",
    max(r["elapsed"] for r in rows),
    "mean ms",
    sum(r["elapsed"] for r in rows) / len(rows),
)
(root / "deliverables/selftest.json").write_text(
    json.dumps(rows, ensure_ascii=False, indent=2)
)

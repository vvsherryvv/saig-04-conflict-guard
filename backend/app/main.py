import json
import time
from contextlib import asynccontextmanager
from io import BytesIO
from zipfile import ZipFile

from fastapi import FastAPI, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles
from starlette.middleware.trustedhost import TrustedHostMiddleware

from backend.app.core.config import LABELS, ROOT
from backend.app.infrastructure.images import decode
from backend.app.services.conflict import Engine


@asynccontextmanager
async def lifespan(app):
    app.state.model = Engine()
    yield


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None)
app.add_middleware(
    TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1", "testserver"]
)
for folder in ["static", "sample_data"]:
    app.mount(
        "/" + folder,
        StaticFiles(directory=ROOT / ("frontend" if folder == "static" else folder)),
    )


@app.get("/")
def home():
    return FileResponse(ROOT / "frontend/index.html")


@app.get("/api/status")
def status():
    return {
        "device": app.state.model.device,
        "labels": LABELS,
        "offline": True,
        "review_required": True,
    }


@app.post("/api/analyze")
def analyze(file: UploadFile):
    start = time.perf_counter()
    result = app.state.model.predict(decode(file))
    result["total_ms"] = round((time.perf_counter() - start) * 1000, 1)
    return result


@app.post("/api/export")
def export(
    files: list[UploadFile],
    center: int = Form(),
    total: int = Form(),
    report: str = Form(),
):
    if not 0 <= center < total <= 60:
        raise HTTPException(422, "序列编号有误")
    indexes = range(max(0, center - 5), min(center + 6, total))
    if len(files) != len(indexes) or len(report) > 20000:
        raise HTTPException(422, "抓拍数量或记录长度有误")
    data = BytesIO()
    with ZipFile(data, "w") as z:
        for idx, file in zip(indexes, files):
            image = decode(file)
            buf = BytesIO()
            image.save(buf, "JPEG", quality=94, exif=b"")
            z.writestr(f"{idx + 1:02d}_T{idx - center:+d}.jpg", buf.getvalue())
        z.writestr(
            "review.json",
            json.dumps(
                {
                    "notice": "仅供人工复核，非自动定性。图片为去除元数据后的副本。",
                    "center": center + 1,
                    "before": center - indexes.start,
                    "after": indexes.stop - center - 1,
                    "review": json.loads(report),
                },
                ensure_ascii=False,
                indent=2,
            ),
        )
    return Response(
        data.getvalue(),
        media_type="application/zip",
        headers={"Cache-Control": "no-store"},
    )

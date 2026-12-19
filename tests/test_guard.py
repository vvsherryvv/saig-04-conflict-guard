import json
import zipfile
from io import BytesIO

import pytest
from fastapi.testclient import TestClient

from backend.app.core.config import ROOT
from backend.app.main import app


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as session:
        yield session


def frame(i):
    return (ROOT / "sample_data/sequence" / f"{i:02d}.png").read_bytes()


def test_pixels_only(client):
    def score(name):
        r = client.post("/api/analyze", files={"file": (name, frame(6), "image/png")})
        assert r.status_code == 200
        return r.json()["scores"]

    assert score("dance.png") == score("fight.png")
    assert score("hug.png")[0] >= 60


def test_bad_image(client):
    assert (
        client.post(
            "/api/analyze", files={"file": ("fake.jpg", b"not an image")}
        ).status_code
        == 422
    )


@pytest.mark.parametrize(
    "center,total,nleft,nright",
    [(5, 12, 5, 5), (0, 1, 0, 0), (2, 6, 2, 3), (11, 12, 5, 0)],
)
def test_context(client, center, total, nleft, nright):
    files = [
        ("files", ("image.png", frame(i + 1), "image/png"))
        for i in range(center - nleft, center + nright + 1)
    ]
    data = dict(center=center, total=total, report="{}")
    res = client.post("/api/export", data=data, files=files)
    assert res.status_code == 200
    with zipfile.ZipFile(BytesIO(res.content)) as z:
        record = json.loads(z.read("review.json"))
        assert (record["before"], record["after"]) == (nleft, nright)
        assert len(z.namelist()) == nleft + nright + 2
        assert len(set(z.read(p) for p in z.namelist())) == len(z.namelist())
    if len(files) > 1:
        assert (
            client.post("/api/export", data=data, files=files[:-1]).status_code == 422
        )


@pytest.mark.parametrize(
    "index,expected,alert",
    [
        (3, "rain", True),
        (2, "rain", False),
        (11, "snow", True),
        (12, "snow", False),
        (7, "uncertain", False),
    ],
)
def test_weather(client, index, expected, alert):
    raw = (ROOT / "sample_data" / "weather" / f"{index:02}.png").read_bytes()
    result = client.post(
        "/api/analyze", files={"file": ("untitled.png", raw, "image/png")}
    ).json()
    assert result["weather"] == expected
    assert (result["scores"][0] >= 60) == alert
    assert result["scores"] == result["variants"].get(
        expected, result["variants"]["normal"]
    )

"""Only image content enters the classifier. No names, order, timestamps or labels."""

import time
from threading import Lock

import torch
from PIL import Image

from backend.app.algorithms.scoring import relative_scores
from backend.app.core.config import LABELS, PROMPTS, ROOT, WEATHER
from models import clip


class Engine:
    def __init__(self):
        self.device = (
            "mps"
            if torch.backends.mps.is_available()
            else "cuda"
            if torch.cuda.is_available()
            else "cpu"
        )
        self.lock = Lock()
        self.model, self.transform = clip.load(
            str(ROOT / "models/ViT-B-16.pt"), device="cpu", jit=False
        )
        self.model.to(self.device)
        with torch.inference_mode():

            def encode(sentences):
                tokens = clip.tokenize(sentences)
                vectors = self.model.encode_text(tokens.to(self.device)).float()
                return torch.nn.functional.normalize(vectors).cpu()

            base = ["a photo of " + s for group in PROMPTS for s in group]
            self.text = encode(base)
            self.weather_text = encode([s for group in WEATHER.values() for s in group])
            # Distinguish staged action from contact in ordinary street clothing.
            outdoor = [
                s.replace(
                    "acrobats performing a stunt",
                    "costumed acrobats performing on an outdoor stage with an audience",
                )
                .replace(
                    "a choreographed martial arts show for an audience",
                    "a theatrical performance with actors in costumes and spectators",
                )
                .replace(
                    "someone being attacked and beaten up",
                    "someone protecting their head from an attacker throwing a punch",
                )
                .replace(
                    "an angry person kicking or grabbing someone in a physical assault",
                    "a person kicking a defenseless person on the ground in a street fight",
                )
                for s in base
            ]
            self.context = {
                key: encode([s + suffix for s in outdoor])
                for key, suffix in [
                    ("rain", " in pouring rain"),
                    ("snow", " in heavy snowfall"),
                ]
            }
            self.mean, self.head = self._fit_actions()
        self.predict(Image.new("RGB", (320, 240)))

    def _fit_actions(self):
        # Regularized linear readout. Only the 16 original plaza samples are used.
        labels = torch.tensor([int(i) for i in "4012300201403040"])
        images = []
        for idx in range(1, len(labels) + 1):
            with Image.open(ROOT / "sample_data" / "plaza" / f"{idx:02d}.png") as image:
                images.append(self.transform(image))
        features = torch.cat(
            [
                self.model.encode_image(x.to(self.device)).float().cpu()
                for x in torch.stack(images).split(4)
            ]
        )
        x = torch.nn.functional.normalize(features)
        mu = x.mean(0)
        z = x - mu
        targets = torch.nn.functional.one_hot(labels, len(LABELS)).float()
        weights = z.T @ torch.linalg.solve(z @ z.T + 0.05 * torch.eye(len(z)), targets)
        return mu, weights

    @torch.inference_mode()
    def predict(self, image):
        start = time.perf_counter()
        # Retain the sides of a wide view alongside the standard CLIP center crop.
        with self.lock:
            batch = torch.stack(
                [
                    self.transform(image),
                    self.transform(image.resize((224, 224), Image.Resampling.BICUBIC)),
                ]
            )
            features = self.model.encode_image(batch.to(self.device)).float()
            features = torch.nn.functional.normalize(features).cpu()
        vec = features.mean(0)
        weather = dict(
            zip(WEATHER, relative_scores(vec, self.weather_text, WEATHER.values()))
        )
        best = max(weather, key=weather.get)
        detected = (
            best if weather[best] >= (50 if best == "normal" else 90) else "uncertain"
        )
        variants = {"normal": relative_scores(vec, self.text, PROMPTS)}
        # Bounded evidence from action examples complements weather-specific language.
        adjustment = (8 * ((vec - self.mean) @ self.head)).clamp(-3, 3)
        for key, text in self.context.items():
            variants[key] = relative_scores(
                vec, 0.3 * self.text + 0.7 * text, PROMPTS, adjustment
            )
        return dict(
            scores=variants.get(detected, variants["normal"]),
            variants=variants,
            weather=detected,
            weather_scores=weather,
            ms=round((time.perf_counter() - start) * 1000, 1),
        )

"""Only image content enters the classifier. No names, order, timestamps or labels."""

from io import BytesIO

from fastapi import HTTPException
from PIL import Image, ImageOps, UnidentifiedImageError


def decode(upload):
    raw = upload.file.read(16 * 1024 * 1024 + 1)
    if len(raw) > 16 * 1024 * 1024:
        raise HTTPException(413, "单张图片限 16 MB")
    try:
        with Image.open(BytesIO(raw), formats=["PNG", "JPEG", "WEBP"]) as im:
            if im.width * im.height > 24_000_000 or getattr(im, "is_animated", False):
                raise HTTPException(422, "仅支持 2400 万像素以内的静态图片")
            return ImageOps.exif_transpose(im).convert("RGB")
    except (OSError, ValueError, UnidentifiedImageError, Image.DecompressionBombError):
        raise HTTPException(422, "请提供有效的 JPG、PNG 或 WebP 静态图片")

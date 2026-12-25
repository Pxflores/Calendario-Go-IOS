"""Genera el icono propio de 1024x1024 (opaco, como exige iOS). Sin dependencias."""
from math import hypot
from pathlib import Path
import struct
import zlib

SIZE, SAMPLES = 1024, 2


def rounded(x, y, left, top, right, bottom, radius):
    cx = min(max(x, left + radius), right - radius)
    cy = min(max(y, top + radius), bottom - radius)
    return hypot(x - cx, y - cy) <= radius


def colour(x, y):
    distance = hypot(x - 670, y - 670)
    if distance <= 250:
        if distance > 226 or (54 > distance >= 33) or (distance >= 54 and abs(y - 670) < 21):
            return (28, 26, 36)
        return (250, 250, 252) if distance < 33 or y > 670 else (226, 48, 56)
    if rounded(x, y, 150, 190, 770, 800, 76):
        if y < 340:
            return (124, 92, 226)
        gx, gy = (x - 215) / 138, (y - 400) / 126
        if 0 <= gx < 4 and 0 <= gy < 3 and gx % 1 < 0.7 and gy % 1 < 0.66:
            return (229, 186, 100) if (int(gx), int(gy)) == (1, 0) else (206, 198, 228)
        return (246, 243, 252)
    t = y / SIZE
    return (int(44 - 24 * t), int(36 - 16 * t), int(78 - 40 * t))


def row(py):
    line = bytearray(b"\x00")
    for px in range(SIZE):
        points = [
            colour(px + (sx + 0.5) / SAMPLES, py + (sy + 0.5) / SAMPLES)
            for sy in range(SAMPLES)
            for sx in range(SAMPLES)
        ]
        line += bytes(sum(channel) // len(points) for channel in zip(*points))
    return bytes(line)


def chunk(tag, data):
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data))


png = (
    b"\x89PNG\r\n\x1a\n"
    + chunk(b"IHDR", struct.pack(">2I5B", SIZE, SIZE, 8, 2, 0, 0, 0))
    + chunk(b"IDAT", zlib.compress(b"".join(map(row, range(SIZE))), 9))
    + chunk(b"IEND", b"")
)
target = Path(__file__).resolve().parents[1] / "App/Assets.xcassets/AppIcon.appiconset/icon.png"
target.write_bytes(png)

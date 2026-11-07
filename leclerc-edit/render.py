#!/usr/bin/env python3
"""Фан-эдит «Charles × Don't Let Me Down» — рендер 1080x1920.

    python3 render.py                 # полный рендер -> out/leclerc_edit.mp4
    python3 render.py --stills        # контактный лист кадров -> out/stills.jpg
    python3 render.py --from 12 --to 18   # рендер только отрезка

Медиа кладутся в media/<slot>.(mp4|mov|webm|jpg|jpeg|png|webp), например
media/01_crash.mp4. Нет файла — рисуется заглушка с подписью слота.
Песня: media/song.mp3 (путь и сдвиг задаются в edit.json).
"""
import argparse, glob, json, math, os, random, shutil, subprocess, sys
from functools import lru_cache
from multiprocessing import Pool

import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = os.path.dirname(os.path.abspath(__file__))
W, H = 1080, 1920
RED = (220, 18, 32)
DARK_RED = (90, 0, 8)
YELLOW = (255, 221, 0)
WHITE = (255, 255, 255)
BLACK = (10, 8, 8)
CREAM = (242, 234, 222)

F_BLACK = "/usr/share/fonts/opentype/inter/InterDisplay-Black.otf"
F_BLACK_IT = "/usr/share/fonts/opentype/inter/InterDisplay-BlackItalic.otf"
F_BOLD = "/usr/share/fonts/opentype/inter/Inter-Bold.otf"
F_SEMI = "/usr/share/fonts/opentype/inter/Inter-SemiBold.otf"
F_REG = "/usr/share/fonts/opentype/inter/Inter-Regular.otf"
F_MONO = "/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Bold.ttf"
if not os.path.exists(F_REG):
    F_REG = F_SEMI

CFG = None
MEDIA_EXT = ("mp4", "mov", "webm", "mkv", "jpg", "jpeg", "png", "webp")


# ---------------------------------------------------------------- helpers
@lru_cache(maxsize=256)
def font(path, size):
    return ImageFont.truetype(path, int(size))


def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def ease_out(x):
    x = clamp(x)
    return 1 - (1 - x) ** 3


def ease_back(x):
    x = clamp(x)
    c1, c3 = 1.70158, 2.70158
    return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2


def fit_font(text, path, max_w, max_size, min_size=30):
    size = max_size
    while size > min_size and font(path, size).getlength(text) > max_w:
        size -= 4
    return font(path, size)


def wrap(text, fnt, max_w):
    words, lines, cur = text.split(), [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if fnt.getlength(t) <= max_w or not cur:
            cur = t
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


@lru_cache(maxsize=512)
def text_img(text, path, size, fill, stroke=0, stroke_fill=None, shadow=None):
    fnt = font(path, size)
    l, t, r, b = fnt.getbbox(text, stroke_width=stroke)
    pad = 8 + (abs(shadow[0]) + abs(shadow[1]) if shadow else 0)
    im = Image.new("RGBA", (r - l + pad * 2, b - t + pad * 2), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if shadow:
        dx, dy, col = shadow
        d.text((pad - l + dx, pad - t + dy), text, font=fnt, fill=col,
               stroke_width=stroke, stroke_fill=col)
    d.text((pad - l, pad - t), text, font=fnt, fill=fill,
           stroke_width=stroke, stroke_fill=stroke_fill)
    return im


def paste_center(ov, im, cx, cy, scale=1.0, alpha=1.0, rot=0.0):
    if scale <= 0.01 or alpha <= 0.01:
        return
    if abs(scale - 1) > 1e-3:
        im = im.resize((max(1, int(im.width * scale)), max(1, int(im.height * scale))),
                       Image.BICUBIC)
    if rot:
        im = im.rotate(rot, Image.BICUBIC, expand=True)
    if alpha < 1:
        a = im.getchannel("A").point(lambda v: int(v * alpha))
        im = im.copy()
        im.putalpha(a)
    ov.alpha_composite(im, (int(cx - im.width / 2), int(cy - im.height / 2)))


def cover(im, w, h):
    s = max(w / im.width, h / im.height)
    im = im.resize((math.ceil(im.width * s), math.ceil(im.height * s)), Image.BICUBIC)
    x, y = (im.width - w) // 2, (im.height - h) // 2
    return im.crop((x, y, x + w, y + h))


def lyric(ov, text, cy, lt, at, max_w=960, size=96, color=WHITE, hl=False):
    """Строка текста песни, «выпрыгивающая» в момент at."""
    if lt < at:
        return
    p = (lt - at) / 0.22
    fnt = fit_font(text, F_BLACK, max_w, size)
    if hl:
        im = text_img(text, F_BLACK, fnt.size, WHITE)
        box = Image.new("RGBA", (im.width + 40, im.height + 10), RED + (255,))
        box.alpha_composite(im, (20, 5))
        im = box
    else:
        im = text_img(text, F_BLACK, fnt.size, color, shadow=(0, 6, (0, 0, 0, 170)))
    paste_center(ov, im, W / 2, cy, scale=0.6 + 0.4 * ease_back(p), alpha=clamp(p * 2))


# ---------------------------------------------------------------- backgrounds
_media_cache = {}


def find_media(slot):
    for ext in MEDIA_EXT:
        for p in glob.glob(os.path.join(ROOT, "media", f"{slot}.{ext}")):
            return p
    return None


def video_frames(path, slot, fps):
    cache = os.path.join(ROOT, "cache", slot)
    stamp = os.path.join(cache, ".src")
    key = f"{path}:{os.path.getmtime(path)}"
    if not (os.path.exists(stamp) and open(stamp).read() == key):
        shutil.rmtree(cache, ignore_errors=True)
        os.makedirs(cache)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", path, "-vf",
                        f"scale={W}:{H}:force_original_aspect_ratio=increase,"
                        f"crop={W}:{H},fps={fps}", "-q:v", "3",
                        os.path.join(cache, "%05d.jpg")], check=True)
        open(stamp, "w").write(key)
    return sorted(glob.glob(os.path.join(cache, "*.jpg")))


def grade(im):
    """Единый «красный» цветокор для чужих клипов."""
    arr = np.asarray(im, dtype=np.float32)
    arr = (arr - 128) * 1.15 + 118  # контраст, чуть темнее
    arr[..., 0] *= 1.06
    arr[..., 2] *= 0.88
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))


@lru_cache(maxsize=1)
def placeholder_static():
    y = np.linspace(0, 1, H)[:, None, None]
    top, bot = np.array([70, 2, 10]), np.array([12, 0, 4])
    arr = np.broadcast_to(top * (1 - y) + bot * y, (H, W, 3)).astype(np.uint8)
    im = Image.fromarray(arr).convert("RGBA")
    big = text_img("16", F_BLACK_IT, 900, (0, 0, 0, 0), stroke=6,
                   stroke_fill=(255, 40, 50, 60))
    im.alpha_composite(big, ((W - big.width) // 2 + 60, 520))
    return im


@lru_cache(maxsize=1)
def stripes():
    im = Image.new("RGBA", (W * 2, H * 2), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    for x in range(-H * 2, W * 2, 160):
        d.polygon([(x, H * 2), (x + 50, H * 2), (x + 50 + H * 2, 0), (x + H * 2, 0)],
                  fill=(255, 30, 40, 18))
    return im


def background(sc, lt, fps):
    slot = sc.get("slot")
    path = find_media(slot) if slot else None
    if path:
        if path.rsplit(".", 1)[1].lower() in ("jpg", "jpeg", "png", "webp"):
            if path not in _media_cache:
                _media_cache[path] = grade(cover(Image.open(path).convert("RGB"),
                                                 int(W * 1.12), int(H * 1.12)))
            src = _media_cache[path]
            z = 1.12 - 0.1 * (lt / sc["dur"])  # медленный наезд
            cw, ch = int(W * 1.12 / z), int(H * 1.12 / z)
            x, y = (src.width - cw) // 2, (src.height - ch) // 2
            return src.crop((x, y, x + cw, y + ch)).resize((W, H), Image.BICUBIC)
        frames = _media_cache.get(path) or video_frames(path, slot, fps)
        _media_cache[path] = frames
        idx = int(lt * fps) % len(frames)
        return grade(Image.open(frames[idx]).convert("RGB"))
    # заглушка
    im = placeholder_static().copy()
    off = int(lt * 120) % 160
    im.alpha_composite(stripes().crop((off, 0, off + W, H)))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((40, H - 130, W - 40, H - 40), 24, outline=(255, 255, 255, 90), width=3)
    d.text((70, H - 85), f"СЛОТ {slot}", font=font(F_MONO, 30), fill=(255, 255, 255, 200),
           anchor="lm")
    d.text((100 + font(F_MONO, 30).getlength(f"СЛОТ {slot}"), H - 85), sc.get("label", ""), font=font(F_SEMI, 30),
           fill=(255, 255, 255, 150), anchor="lm")
    return im.convert("RGB")


# ---------------------------------------------------------------- scenes
def sc_kinetic(ov, sc, lt, fx):
    lines = sc["lines"]
    shown = [ln for ln in lines if lt >= ln["at"]]
    n = len(lines)
    lh = 150 if n <= 2 else 130
    y0 = 1150 - (n - 1) * lh / 2
    for i, ln in enumerate(lines):
        lyric(ov, ln["text"], y0 + i * lh, lt, ln["at"], size=150 if n <= 2 else 120,
              hl=ln.get("hl", False))
    last = shown[-1]["at"] if shown else -9
    since = lt - last
    if sc.get("style") == "crash" and since < 0.45:
        k = (1 - since / 0.45) * 26
        fx["shake"] = (random.uniform(-k, k), random.uniform(-k, k))
    if sc.get("style") in ("stutter", "crash") and 0 <= since < 0.12 and last > 0.05:
        fx["flash"] = max(fx.get("flash", 0), 0.5 * (1 - since / 0.12))
    fx["dim"] = 0.25


def sc_search(ov, sc, lt, fx):
    fx["dim"] = 0.45
    d = ImageDraw.Draw(ov)
    p = ease_out(lt / 0.25)
    y = 700 + (1 - p) * 60
    d.rounded_rectangle((70, y, W - 70, y + 130), 65, fill=(255, 255, 255, int(245 * p)))
    d.ellipse((120, y + 40, 165, y + 85), outline=(110, 110, 110, int(255 * p)), width=7)
    d.line((160, y + 80, 180, y + 100), fill=(110, 110, 110, int(255 * p)), width=8)
    q = sc["query"]
    n = int(len(q) * clamp((lt - 0.2) / 1.1))
    typed = q[:n] + ("|" if int(lt * 4) % 2 == 0 else "")
    d.text((210, y + 65), typed, font=font(F_SEMI, 44), fill=(30, 30, 30), anchor="lm")
    if lt > 1.35:
        sp = ease_out((lt - 1.35) / 0.25)
        top = y + 150
        h = 110 * len(sc["suggestions"])
        d.rounded_rectangle((70, top, W - 70, top + h * sp), 36, fill=(255, 255, 255, 235))
        for i, s in enumerate(sc["suggestions"]):
            if 110 * (i + 1) <= h * sp:
                d.text((130, top + 55 + i * 110), s, font=font(F_REG, 40),
                       fill=(60, 60, 60), anchor="lm")
    lyric(ov, sc["lyric"], 1480, lt, sc["lyric_at"], size=96, hl=True)


def sc_radio(ov, sc, lt, fx):
    fx["dim"] = 0.15
    card = Image.new("RGBA", (960, 430), (0, 0, 0, 0))
    d = ImageDraw.Draw(card)
    d.rectangle((0, 0, 960, 430), fill=(12, 10, 10, 235))
    d.rectangle((0, 0, 960, 12), fill=RED)
    d.rectangle((0, 12, 230, 250), fill=YELLOW)
    d.text((115, 131), sc["number"], font=font(F_BLACK_IT, 160), fill=BLACK, anchor="mm")
    d.text((270, 40), sc["name"], font=font(F_BLACK, 96), fill=WHITE)
    d.text((270, 140), "RADIO", font=font(F_BLACK, 96), fill=RED)
    for i in range(38):  # «звуковая волна»
        a = abs(math.sin(lt * 9 + i * 0.7) * math.sin(lt * 3.3 + i * 0.31))
        h = 8 + 60 * a
        x = 20 + i * 24
        d.rounded_rectangle((x, 300 - h / 2, x + 12, 300 + h / 2), 6, fill=RED)
    q = sc["quote"]
    n = int(len(q) * clamp((lt - sc["quote_at"]) / 1.0))
    if n:
        fnt = fit_font(q, F_BLACK_IT, 900, 58)
        d.text((480, 385), q[:n], font=fnt, fill=YELLOW, anchor="mm")
    x = 60 - (1 - ease_out(lt / 0.3)) * 1100
    ov.alpha_composite(card, (int(x), 1180))


def avatar(initials, r, col=RED, size=None):
    im = Image.new("RGBA", (r * 2, r * 2), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.ellipse((0, 0, r * 2 - 1, r * 2 - 1), fill=col)
    d.text((r, r), initials, font=font(F_BLACK, size or r * 0.8), fill=WHITE, anchor="mm")
    return im


def sc_call(ov, sc, lt, fx):
    fx["dim"] = 0.6
    d = ImageDraw.Draw(ov)
    att = [a for a in sc["attempts"] if lt >= a["at"]][-1]
    alt = lt - att["at"]
    failed = lt >= att["fail_at"]
    cx, cy = W / 2, 560
    if not failed:
        for k in range(3):  # волны вызова
            ph = (alt * 0.9 + k / 3) % 1
            r = 150 + ph * 170
            d.ellipse((cx - r, cy - r, cx + r, cy + r),
                      outline=(255, 60, 70, int(160 * (1 - ph))), width=5)
    sx = 0
    if failed and lt - att["fail_at"] < 0.4:
        sx = math.sin((lt - att["fail_at"]) * 60) * 18 * (1 - (lt - att["fail_at"]) / 0.4)
    paste_center(ov, avatar(sc["initials"], 150), cx + sx, cy)
    d.text((cx, 790), sc["contact"], font=font(F_BOLD, 70), fill=WHITE, anchor="mm")
    if failed:
        d.text((cx, 870), "No answer", font=font(F_SEMI, 46), fill=(255, 80, 90), anchor="mm")
    else:
        dots = "." * (int(alt * 3) % 4)
        d.text((cx - 90, 870), "calling" + dots, font=font(F_SEMI, 46),
               fill=(220, 220, 220), anchor="lm")
    missed = sum(1 for a in sc["attempts"] if lt >= a["fail_at"])
    if missed:
        d.rounded_rectangle((cx - 190, 930, cx + 190, 990), 30, fill=(255, 255, 255, 40))
        d.text((cx, 960), f"Missed calls: {missed}", font=font(F_SEMI, 34),
               fill=WHITE, anchor="mm")
    by = 1640  # кнопка сброса
    d.ellipse((cx - 85, by - 85, cx + 85, by + 85), fill=(235, 50, 60))
    d.rounded_rectangle((cx - 50, by - 14, cx + 50, by + 14), 14, fill=WHITE)
    lyric(ov, att["a"], 1260, lt, att["at"] + 0.05, size=100)
    lyric(ov, att["b"], 1400, lt, att["fail_at"], size=100, hl=True)


def sc_chat(ov, sc, lt, fx):
    fx["dim"] = 0.0
    d = ImageDraw.Draw(ov)
    d.rectangle((0, 0, W, H), fill=(14, 12, 14, 215))
    d.rectangle((0, 0, W, 230), fill=(28, 26, 30, 255))
    d.text((50, 160), "<", font=font(F_BOLD, 64), fill=(255, 80, 90), anchor="lm")
    ov.alpha_composite(avatar(sc["initials"], 50, size=38), (110, 110))
    d.text((235, 140), sc["contact"], font=font(F_BOLD, 50), fill=WHITE, anchor="lm")
    seen = lt >= sc.get("read_at", 99)
    d.text((235, 192), "last seen recently" if seen else "online",
           font=font(F_REG, 32), fill=(160, 160, 165), anchor="lm")
    y = 320
    fnt = font(F_SEMI, 52)
    last_bottom = y
    for m in sc["messages"]:
        tw = fnt.getlength(m["text"])
        bw, bh = tw + 80, 110
        if lt >= m["at"]:
            p = ease_back((lt - m["at"]) / 0.25)
            b = Image.new("RGBA", (int(bw), bh), (0, 0, 0, 0))
            bd = ImageDraw.Draw(b)
            bd.rounded_rectangle((0, 0, bw - 1, bh - 1), 46, fill=RED)
            bd.text((40, bh / 2), m["text"], font=fnt, fill=WHITE, anchor="lm")
            paste_center(ov, b, W - 50 - bw / 2, y + bh / 2, scale=0.5 + 0.5 * p,
                         alpha=clamp(p))
            last_bottom = y + bh
        y += bh + 24
    if seen:
        d.text((W - 60, last_bottom + 30), "Read 23:59", font=font(F_REG, 30),
               fill=(160, 160, 165), anchor="rm")
    if sc.get("typing_at", 99) <= lt < sc.get("typing_end", 0):
        ty = last_bottom + 90
        d.rounded_rectangle((50, ty, 230, ty + 100), 46, fill=(52, 50, 56))
        for i in range(3):
            a = 0.5 + 0.5 * math.sin(lt * 10 - i * 0.9)
            c = int(120 + 120 * a)
            d.ellipse((92 + i * 36 - 12, ty + 38, 92 + i * 36 + 12, ty + 62), fill=(c, c, c))


def sc_story(ov, sc, lt, fx):
    fx["dim"] = 0.1
    d = ImageDraw.Draw(ov)
    segs, cur = 3, 1
    sw = (W - 60 - (segs - 1) * 10) / segs
    for i in range(segs):
        x = 30 + i * (sw + 10)
        d.rounded_rectangle((x, 40, x + sw, 48), 4, fill=(255, 255, 255, 90))
        fill = 1 if i < cur else (lt / sc["dur"] if i == cur else 0)
        if fill > 0:
            d.rounded_rectangle((x, 40, x + sw * fill, 48), 4, fill=WHITE)
    ov.alpha_composite(avatar("CL", 38, size=30), (30, 80))
    d.text((128, 104), sc["user"], font=font(F_BOLD, 38), fill=WHITE, anchor="lm")
    d.text((128 + font(F_BOLD, 38).getlength(sc["user"]) + 18, 104), sc["time"],
           font=font(F_REG, 34), fill=(230, 230, 230, 200), anchor="lm")
    d.text((128, 146), "♪ " + sc["music"], font=font(F_SEMI, 30), fill=WHITE, anchor="lm")
    y = 1200
    for ln in sc["lines"]:
        if lt >= ln["at"]:
            p = ease_back((lt - ln["at"]) / 0.25)
            fnt = font(F_BOLD, 60)
            tw = fnt.getlength(ln["text"])
            b = Image.new("RGBA", (int(tw + 60), 100), (0, 0, 0, 0))
            bd = ImageDraw.Draw(b)
            bd.rounded_rectangle((0, 0, b.width - 1, 99), 22, fill=WHITE)
            bd.text((30, 50), ln["text"], font=fnt, fill=BLACK, anchor="lm")
            paste_center(ov, b, W / 2, y, scale=0.6 + 0.4 * p, alpha=clamp(p))
        y += 120


def sc_tweet(ov, sc, lt, fx):
    fx["dim"] = 0.55
    p = ease_out(lt / 0.3)
    card = Image.new("RGBA", (960, 560), (0, 0, 0, 0))
    d = ImageDraw.Draw(card)
    d.rounded_rectangle((0, 0, 959, 559), 40, fill=(255, 255, 255, 250))
    card.alpha_composite(avatar(sc["initials"], 50, size=36), (40, 40))
    d.text((160, 70), sc["name"], font=font(F_BOLD, 46), fill=BLACK, anchor="lm")
    d.text((160, 120), sc["handle"] + " · 1m", font=font(F_REG, 36),
           fill=(110, 110, 120), anchor="lm")
    txt = sc["text"]
    n = int(len(txt) * clamp((lt - 0.3) / sc["type_dur"]))
    fnt = font(F_SEMI, 58)
    for i, line in enumerate(wrap(txt[:n], fnt, 880)):
        d.text((40, 200 + i * 76), line, font=fnt, fill=BLACK)
    likes = int(sc["likes"] * ease_out((lt - 0.8) / 2.0)) if lt > 0.8 else 0
    lk = f"{likes / 1000:.1f}K" if likes >= 1000 else str(likes)
    d.text((40, 500), "♥ " + lk, font=font(F_SEMI, 40), fill=RED, anchor="lm")
    d.text((400, 500), "↻ " + f"{likes // 9000}K" if likes > 9000 else "↻ 0",
           font=font(F_SEMI, 40), fill=(110, 110, 120), anchor="lm")
    ov.alpha_composite(card, (60, int(680 + (1 - p) * 120)))


@lru_cache(maxsize=1)
def poster_bg():
    im = Image.new("RGBA", (W + 400, H + 400), CREAM + (255,))
    t = text_img("16", F_BLACK_IT, 140, (220, 18, 32, 34))
    for yy in range(0, H + 400, 220):
        for xx in range(-200 if (yy // 220) % 2 else -60, W + 400, 300):
            im.alpha_composite(t, (xx, yy))
    return im


def sc_poster(ov, sc, lt, fx, bgsrc):
    fx["dim"] = 0.0
    fx["vignette"] = 0.5
    off = int(lt * 40) % 220
    ov.alpha_composite(poster_bg().crop((off, off, off + W, off + H)))
    d = ImageDraw.Draw(ov)
    # карточка с фото
    p = ease_back(lt / 0.45)
    cw, ch = 700, 960
    photo = cover(bgsrc, cw, ch).convert("RGBA")
    card = Image.new("RGBA", (cw + 24, ch + 24), WHITE + (255,))
    card.alpha_composite(photo, (12, 12))
    shadow = Image.new("RGBA", card.size, (0, 0, 0, 90)).filter(ImageFilter.GaussianBlur(0))
    paste_center(ov, shadow, W / 2 + 18, 860 + 22, scale=0.85 + 0.15 * p, alpha=clamp(p) * 0.6,
                 rot=-2)
    paste_center(ov, card, W / 2, 860, scale=0.85 + 0.15 * p, alpha=clamp(p * 1.5), rot=-2)
    d.text((W / 2, 300), sc["header"], font=font(F_BLACK, 58), fill=RED, anchor="mm")
    tp = ease_back((lt - 0.4) / 0.35)
    tf = fit_font(sc["title"], F_BLACK, 960, 250)
    title = text_img(sc["title"], F_BLACK, tf.size, RED, shadow=(10, 10, BLACK + (255,)))
    paste_center(ov, title, W / 2, 1470, scale=0.6 + 0.4 * tp, alpha=clamp(tp))
    d.text((W / 2, 1640), sc["sub"], font=font(F_BLACK, 50), fill=BLACK, anchor="mm")
    if lt >= sc["stamp_at"]:
        sp = ease_back((lt - sc["stamp_at"]) / 0.3)
        st = text_img(" " + sc["stamp"] + " ", F_BLACK, 64, BLACK)
        box = Image.new("RGBA", (st.width + 20, st.height + 10), YELLOW + (255,))
        box.alpha_composite(st, (10, 5))
        paste_center(ov, box, 640, 430, scale=1.6 - 0.6 * sp, alpha=clamp(sp), rot=8)
    cur = [ln for ln in sc["lines"] if lt >= ln["at"]]
    if cur:
        fnt = fit_font(cur[-1]["text"], F_BOLD, 980, 46)
        d.text((W / 2, 1760), cur[-1]["text"], font=fnt, fill=(60, 50, 50), anchor="mm")
    end = sc["dur"] - lt
    if end < 0.9:
        fx["fade"] = 1 - end / 0.9


SCENES = {"kinetic": sc_kinetic, "search": sc_search, "radio": sc_radio, "call": sc_call,
          "chat": sc_chat, "story": sc_story, "tweet": sc_tweet}


# ---------------------------------------------------------------- frame
@lru_cache(maxsize=1)
def vignette():
    yy, xx = np.mgrid[0:H, 0:W]
    r = np.sqrt(((xx - W / 2) / (W * 0.75)) ** 2 + ((yy - H / 2) / (H * 0.7)) ** 2)
    return np.clip(1 - (r - 0.55) * 0.9, 0.35, 1)[..., None].astype(np.float32)


@lru_cache(maxsize=1)
def grains():
    rng = np.random.default_rng(16)
    return [rng.normal(0, 3.5, (H, W, 1)).astype(np.float32) for _ in range(6)]


def render_frame(i):
    fps = CFG["fps"]
    t = i / fps
    sc = next((s for s in CFG["scenes"] if s["start"] <= t < s["start"] + s["dur"]),
              CFG["scenes"][-1])
    lt = t - sc["start"]
    random.seed(i)
    fx = {}
    bg = background(sc, lt, fps)
    ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    if sc["type"] == "poster":
        sc_poster(ov, sc, lt, fx, bg)
        frame = Image.new("RGB", (W, H), CREAM)
    else:
        SCENES[sc["type"]](ov, sc, lt, fx)
        z = 1 + 0.09 * (1 - ease_out(lt / 0.3))  # «панч» на склейке
        if z > 1.001:
            cw, ch = int(W / z), int(H / z)
            bg = bg.crop(((W - cw) // 2, (H - ch) // 2, (W + cw) // 2, (H + ch) // 2)
                         ).resize((W, H), Image.BILINEAR)
        frame = bg
        if fx.get("dim"):
            frame = Image.blend(frame, Image.new("RGB", (W, H), (0, 0, 0)), fx["dim"])
    frame = frame.convert("RGBA")
    frame.alpha_composite(ov)
    if "shake" in fx:
        dx, dy = fx["shake"]
        frame = frame.transform((W, H), Image.AFFINE, (1, 0, -dx, 0, 1, -dy),
                                Image.BILINEAR)
    arr = np.asarray(frame.convert("RGB"), dtype=np.float32)
    v = vignette()
    k = fx.get("vignette", 1.0)
    arr *= (1 - k) + k * v
    flash = max(fx.get("flash", 0), 0.6 * (1 - lt / 0.12)) if lt < 0.12 and i > 0 else fx.get("flash", 0)
    if flash:
        arr = arr * (1 - flash) + 255 * flash
    arr += grains()[i % 6]
    if fx.get("fade"):
        arr *= 1 - fx["fade"]
    return np.clip(arr, 0, 255).astype(np.uint8).tobytes()


def init(cfg):
    global CFG
    CFG = cfg


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--config", default=os.path.join(ROOT, "edit.json"))
    ap.add_argument("--out", default=os.path.join(ROOT, "out", "leclerc_edit.mp4"))
    ap.add_argument("--from", dest="t0", type=float, default=0)
    ap.add_argument("--to", dest="t1", type=float, default=None)
    ap.add_argument("--stills", action="store_true", help="контактный лист вместо видео")
    ap.add_argument("--jobs", type=int, default=os.cpu_count())
    a = ap.parse_args()
    cfg = json.load(open(a.config))
    init(cfg)
    fps = cfg["fps"]
    total = max(s["start"] + s["dur"] for s in cfg["scenes"])
    t1 = min(a.t1 or total, total)
    frames = range(int(a.t0 * fps), int(t1 * fps))
    os.makedirs(os.path.dirname(a.out), exist_ok=True)

    if a.stills:
        picks = []
        for s in cfg["scenes"]:
            picks += [int((s["start"] + s["dur"] * f) * fps) for f in (0.3, 0.85)]
        tw, th = W // 4, H // 4
        cols = 5
        sheet = Image.new("RGB", (tw * cols, th * math.ceil(len(picks) / cols)), (0, 0, 0))
        with Pool(a.jobs, initializer=init, initargs=(cfg,)) as pool:
            for n, raw in enumerate(pool.imap(render_frame, picks)):
                im = Image.frombytes("RGB", (W, H), raw).resize((tw, th), Image.BICUBIC)
                sheet.paste(im, ((n % cols) * tw, (n // cols) * th))
        path = os.path.join(os.path.dirname(a.out), "stills.jpg")
        sheet.save(path, quality=88)
        print(path)
        return

    audio = os.path.join(ROOT, cfg.get("audio", "")) if cfg.get("audio") else None
    cmd = ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24",
           "-s", f"{W}x{H}", "-r", str(fps), "-i", "-"]
    if audio and os.path.exists(audio):
        cmd += ["-ss", str(cfg.get("audio_offset", 0) + a.t0), "-i", audio,
                "-map", "0:v", "-map", "1:a", "-c:a", "aac", "-b:a", "192k", "-shortest"]
    else:
        print("⚠ песни нет (media/song.mp3) — рендер без звука", file=sys.stderr)
    cmd += ["-c:v", "libx264", "-preset", "medium", "-crf", "22", "-pix_fmt", "yuv420p",
            "-movflags", "+faststart", a.out]
    ff = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    with Pool(a.jobs, initializer=init, initargs=(cfg,)) as pool:
        for n, raw in enumerate(pool.imap(render_frame, frames, chunksize=4)):
            ff.stdin.write(raw)
            if n % 90 == 0:
                print(f"кадр {n}/{len(frames)}", file=sys.stderr)
    ff.stdin.close()
    sys.exit(ff.wait() or print(a.out))


if __name__ == "__main__":
    main()

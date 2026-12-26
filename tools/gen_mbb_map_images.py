#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""把 MBB 思维导图（maps-all.json）渲染为高清 WebP 图片。

支持三种语言模式：
  - bi  双语：英文在上、中文在下（默认，符合精读资料双语口径）
  - zh  中文
  - en  English

输出 frontend/public/mbb/img/<mapId>-<mode>.webp 与 img-index.json
"""
import argparse, json, os, re, sys
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUB = os.path.join(ROOT, "frontend", "public", "mbb")
OUT = os.path.join(PUB, "img")
SRC = os.path.join(PUB, "maps-all.json")

FONT_REG = "C:/Windows/Fonts/msyh.ttc"
FONT_BOLD = "C:/Windows/Fonts/msyhbd.ttc"
S = 2  # 超采样倍率

COLORS = ["#0E8A8A", "#C9962E", "#3B6FB6", "#2E8B6E", "#7B5E8C", "#C46B4F", "#4A6B8A", "#B8742A", "#5C8A3E", "#8E5C8A"]
NAVY = "#12324F"
BORDER = "#D8E1E8"
TEXT = "#1B3448"
MUTED = "#5B7183"
BG = "#FFFFFF"
MAX_W = {0: 460, 1: 380, 2: 360, 3: 320}
GAP_X, GAP_Y, MARGIN = 34, 8, 36
_font_cache = {}


def font(size, bold=False):
    key = (size, bold)
    if key not in _font_cache:
        _font_cache[key] = ImageFont.truetype(FONT_BOLD if bold else FONT_REG, int(size * S))
    return _font_cache[key]


def tokens(text):
    return re.findall(r"[A-Za-z0-9][A-Za-z0-9\-+./&()%':]*|\s+|.", text)


def wrap(draw0, text, f, max_w):
    """按像素宽度自动换行（英文按词、中文按字）。"""
    max_px = max_w * S
    lines, cur = [], ""
    for tk in tokens(text):
        cand = cur + tk
        w = draw0.textlength(cand, font=f)
        if w > max_px and cur.strip():
            lines.append(cur.rstrip())
            cur = tk.lstrip()
        else:
            cur = cand
    if cur.strip():
        lines.append(cur.rstrip())
    return lines or [""]


def same_shape(a, b):
    ca, cb = a.get("c", []), b.get("c", [])
    return len(ca) == len(cb) and all(same_shape(x, y) for x, y in zip(ca, cb))


def merge_bi(zn, en):
    """中英同骨架合并：英文在上、中文在下。"""
    out = {"t": (en["t"], zn["t"]), "c": []}
    for zc, ec in zip(zn.get("c", []), en.get("c", [])):
        out["c"].append(merge_bi(zc, ec))
    return out


def text_of(node, mode):
    t = node["t"]
    if isinstance(t, tuple):
        en, zh = t
        return (en, zh) if mode == "bi" else (zh if mode == "zh" else en,)
    return (t,)


def build_metrics(node, depth, mode, draw0):
    """递归计算每个节点的行、尺寸、子树高度。"""
    size = (22, 16, 14, 12)[min(depth, 3)] if mode != "bi" else (19, 14, 12, 11)[min(depth, 3)]
    f = font(size, bold=(depth <= 1))
    lines = []
    for seg in text_of(node, mode):
        lines.extend(wrap(draw0, seg, f, MAX_W[min(depth, 3)] - 28))
    line_h = size * 1.38
    pad_x, pad_y = 14, 7
    w = max(draw0.textlength(ln, font=f) for ln in lines) / S + pad_x * 2
    w = max(96, min(MAX_W[min(depth, 3)], w))
    h = len(lines) * line_h + pad_y * 2
    kids = [build_metrics(c, depth + 1, mode, draw0) for c in node.get("c", [])]
    sub_h = sum(k["sub_h"] for k in kids) + GAP_Y * max(0, len(kids) - 1)
    return {"lines": lines, "font": f, "size": size, "line_h": line_h, "pad_x": pad_x, "pad_y": pad_y,
            "w": w, "h": h, "sub_h": max(h, sub_h), "kids": kids}


def assign_pos(m, depth, top, col_x):
    y = top + (m["sub_h"] - m["h"]) / 2
    m["x"], m["y"] = col_x[depth], y
    cur = top
    for k in m["kids"]:
        assign_pos(k, depth + 1, cur, col_x)
        cur += k["sub_h"] + GAP_Y


def collect_cols(m, depth, cols):
    cols[depth] = max(cols.get(depth, 0), m["w"])
    for k in m["kids"]:
        collect_cols(k, depth + 1, cols)


def bezier(draw, p0, p1, color, width=2):
    x0, y0 = p0; x1, y1 = p1
    mx = (x0 + x1) / 2
    pts = []
    for i in range(25):
        t = i / 24
        u = 1 - t
        x = u**3 * x0 + 3 * u**2 * t * mx + 3 * u * t**2 * mx + t**3 * x1
        y = u**3 * y0 + 3 * u**2 * t * y0 + 3 * u * t**2 * y1 + t**3 * y1
        pts.append((x, y))
    draw.line(pts, fill=color, width=width)


def draw_node(draw, m, depth, color):
    x, y, w, h = m["x"], m["y"], m["w"], m["h"]
    box = [(x * S, y * S), ((x + w) * S, (y + h) * S)]
    r = 10 * S if depth == 0 else (8 * S if depth == 1 else 6 * S)
    if depth == 0:
        draw.rounded_rectangle(box, radius=r, fill=NAVY, outline=NAVY)
        fg = "#FFFFFF"
    elif depth == 1:
        draw.rounded_rectangle(box, radius=r, fill=color, outline=color)
        fg = "#FFFFFF"
    elif depth == 2:
        draw.rounded_rectangle(box, radius=r, fill="#F7FAFC", outline=color)
        draw.rectangle([(x * S, (y + 6) * S), ((x + 4) * S, (y + h - 6) * S)], fill=color)
        fg = TEXT
    else:
        draw.rounded_rectangle(box, radius=r, fill="#FFFFFF", outline=BORDER)
        fg = MUTED
    ty = y * S + m["pad_y"] * S
    for idx, ln in enumerate(m["lines"]):
        # 双语第二行（中文）用稍浅色，与英文主行区分
        c = fg if (m["size"] < 14 or idx == 0 or depth <= 1) else (MUTED if depth == 0 else fg)
        draw.text((x * S + m["pad_x"] * S, ty), ln, font=m["font"], fill=c)
        ty += m["line_h"] * S


def draw_tree(draw, m, depth, color):
    for k in m["kids"]:
        bezier(draw, ((m["x"] + m["w"]) * S, (m["y"] + m["h"] / 2) * S),
               (k["x"] * S, (k["y"] + k["h"] / 2) * S), color, 2 * S)
        draw_tree(draw, k, depth + 1, color)
    draw_node(draw, m, depth, color)


def render(tree, mode):
    draw0 = ImageDraw.Draw(Image.new("RGB", (10, 10)))
    m = build_metrics(tree, 0, mode, draw0)
    cols = {}
    collect_cols(m, 0, cols)
    col_x = {}
    acc = MARGIN
    for d in sorted(cols):
        col_x[d] = acc
        acc += cols[d] + GAP_X
    assign_pos(m, 0, MARGIN, col_x)
    W = acc - GAP_X + MARGIN
    H = MARGIN * 2 + m["sub_h"]
    img = Image.new("RGB", (int(W * S), int(H * S)), BG)
    draw = ImageDraw.Draw(img)
    # 顶部分支色按一级分支索引分配
    for i, k in enumerate(m["kids"]):
        c = COLORS[i % len(COLORS)]
        bezier(draw, ((m["x"] + m["w"]) * S, (m["y"] + m["h"] / 2) * S),
               (k["x"] * S, (k["y"] + k["h"] / 2) * S), c, 2 * S)
        draw_tree(draw, k, 1, c)
    draw_node(draw, m, 0, NAVY)
    return img.resize((int(W), int(H)), Image.Resampling.LANCZOS)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", default="", help="仅生成指定 mapId（调试用）")
    args = ap.parse_args()
    data = json.load(open(SRC, encoding="utf-8"))
    os.makedirs(OUT, exist_ok=True)
    index = {}
    for e in data["maps"]:
        if args.only and e["id"] != args.only:
            continue
        z, en = e.get("zh"), e.get("en")
        variants = {}
        if z and en and same_shape(z["tree"], en["tree"]):
            variants["bi"] = merge_bi(z["tree"], en["tree"])
        if z:
            variants["zh"] = z["tree"]
        if en:
            variants["en"] = en["tree"]
        info = {}
        for mode, tree in variants.items():
            p = os.path.join(OUT, "%s-%s.webp" % (e["id"], mode))
            img = render(tree, mode)
            img.save(p, "WEBP", quality=88, method=6)
            info[mode] = {"file": "%s-%s.webp" % (e["id"], mode), "w": img.width, "h": img.height}
        index[e["id"]] = {"label": e["label"], "book": e["book"], "modes": info}
        print("%-22s %s" % (e["id"], " ".join("%s:%dx%d" % (k, v["w"], v["h"]) for k, v in info.items())))
    idx_path = os.path.join(PUB, "img-index.json")
    if args.only and os.path.exists(idx_path):
        old = json.load(open(idx_path, encoding="utf-8"))
        old.update(index); index = old
    json.dump(index, open(idx_path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("完成", len(index), "张导图，索引", idx_path)


if __name__ == "__main__":
    main()

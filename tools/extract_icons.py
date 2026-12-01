"""
自动棋盘检测、格子切图、图案去重、预览图与 themes.json 生成脚本。
运行方式: py tools/extract_icons.py
不硬编码像素坐标，全程自适应检测棋盘区域与格子边界。
"""

import json
import math
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT_DIR = Path(__file__).resolve().parent.parent
ASSETS_DIR = ROOT_DIR / "assets"
ICONS_DIR = ASSETS_DIR / "icons"
OUTPUT_DIR = ROOT_DIR / "tools" / "output"

THEME_SPECS = [
    {
        "id": "sanrio",
        "name": "三丽鸥乐园",
        "title": "三丽鸥头像连连看",
        "source": ROOT_DIR / "sanrio.jpg",
        "cols": 10,
        "rows": 7,
        "background": {
            "gradientStart": "#ffd9e8",
            "gradientMid": "#ffeaf3",
            "gradientEnd": "#ffd2e6",
            "boardBg": "rgba(255, 240, 247, 0.78)",
            "boardBorder": "#f7b5d1",
            "accent": "#ff5c9c",
            "accentDark": "#d93678",
            "titleFill": "#ffffff",
            "titleStroke": "#b54877",
        },
        "decorations": ["💖", "⭐", "🎀", "✨", "🌸", "💫"],
        "fallbackEmojis": [
            "😈", "🐰", "🐱", "👑", "😎", "💙", "🎀", "🎈",
            "🌈", "⭐", "💖", "🌸", "🍓", "🍬", "🍀",
        ],
    },
    {
        "id": "hellokitty",
        "name": "Hello Kitty",
        "title": "Hello Kitty 连连看",
        "source": ROOT_DIR / "hellokitty.jpg",
        "cols": 10,
        "rows": 8,
        "background": {
            "gradientStart": "#ffc8e0",
            "gradientMid": "#ffe6f2",
            "gradientEnd": "#ffc4dd",
            "boardBg": "rgba(255, 242, 249, 0.80)",
            "boardBorder": "#f4a4c8",
            "accent": "#ff4f8b",
            "accentDark": "#cc2d68",
            "titleFill": "#ffffff",
            "titleStroke": "#c44579",
        },
        "decorations": ["❤️", "💗", "🎀", "⭐", "✨", "🍀"],
        "fallbackEmojis": [
            "🐱", "❤️", "💖", "🍀", "🍬", "⭐", "👑", "💧",
            "💍", "🌈", "😎", "🎀", "🧁", "💙", "🌸", "✨",
        ],
    },
]


def load_rgb_image(path: Path) -> np.ndarray:
    """使用 Pillow 读取图片，兼容 Windows 中文路径。"""
    with Image.open(path) as img:
        return np.array(img.convert("RGB"))


def save_rgb_image(img_rgb: np.ndarray, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(img_rgb).save(path)


def find_runs_above(signal: np.ndarray, threshold: float, min_len: int) -> list[tuple[int, int]]:
    """找出 1D 信号中高于阈值的连续区间 [start, end)。"""
    above = signal > threshold
    runs = []
    start = None
    for i, val in enumerate(above):
        if val and start is None:
            start = i
        elif not val and start is not None:
            if i - start >= min_len:
                runs.append((start, i))
            start = None
    if start is not None and len(signal) - start >= min_len:
        runs.append((start, len(signal)))
    return runs


def merge_or_split_intervals(
    intervals: list[tuple[int, int]],
    signal: np.ndarray,
    axis_start: int,
    axis_end: int,
) -> list[tuple[int, int]]:
    """
    清理检测到的卡片区间：
    - 去除明显过窄的噪声段（< 中位宽度的 45%）
    - 如果某个区间意外合并了相邻两格（> 中位宽度的 1.65 倍），在区间中段寻找谷底拆分
    """
    if not intervals:
        return []

    widths = [e - s for s, e in intervals]
    med_w = float(np.median(widths))

    # 先过滤过窄噪声
    cleaned = [(s, e) for s, e in intervals if (e - s) >= med_w * 0.45]
    if not cleaned:
        return intervals

    med_w = float(np.median([e - s for s, e in cleaned]))
    result = []
    for s, e in cleaned:
        w = e - s
        if w > med_w * 1.65:
            pieces = max(2, int(round(w / med_w)))
            step = w / pieces
            cur = s
            for k in range(1, pieces):
                est = int(round(s + k * step))
                search_lo = max(cur + int(med_w * 0.4), est - int(med_w * 0.25))
                search_hi = min(e - int(med_w * 0.4), est + int(med_w * 0.25))
                if search_hi > search_lo:
                    split_pt = search_lo + int(np.argmin(signal[search_lo:search_hi]))
                else:
                    split_pt = est
                result.append((cur, split_pt))
                cur = split_pt + 1
            result.append((cur, e))
        else:
            result.append((s, e))

    return [(axis_start + s, axis_start + e) for s, e in result]


def detect_grid(img_rgb: np.ndarray) -> dict:
    """
    完全自适应检测棋盘边界和每个格子的精确边界（不硬编码坐标）。
    思路：
    1. 计算纯白卡片底色掩码（高亮且低饱和度，排除粉色背景和粉色间隙）。
    2. 形态学闭运算融合棋盘内的全部卡片，取最大连通域作为棋盘粗区域（自动忽略顶部按钮和右下角水印）。
    3. 在棋盘区域内统计水平/垂直纯白像素占比分布，定位每个卡片的精确起止边界。
    4. 对每个格子在局部范围内微调四边，精准贴合白色圆角卡片外沿。
    """
    h, w, _ = img_rgb.shape
    r = img_rgb[:, :, 0].astype(np.int16)
    g = img_rgb[:, :, 1].astype(np.int16)
    b = img_rgb[:, :, 2].astype(np.int16)

    max_c = np.maximum(np.maximum(r, g), b)
    min_c = np.minimum(np.minimum(r, g), b)
    chroma = max_c - min_c

    # 卡片白色背景：真正纯白（极高亮度且极低色差，彻底排除淡粉色背景和粉色间隙）
    white_mask = (min_c >= 248) & (chroma <= 5)

    # 用与图像尺寸成比例的核闭运算，将所有卡片合并为棋盘整体
    kw = max(15, int(round(w * 0.025))) | 1
    kh = max(15, int(round(h * 0.025))) | 1
    kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (kw, kh))
    closed = cv2.morphologyEx(white_mask.astype(np.uint8) * 255, cv2.MORPH_CLOSE, kernel)

    num_labels, labels, stats, _ = cv2.connectedComponentsWithStats(closed, connectivity=8)
    if num_labels <= 1:
        raise RuntimeError("未能检测到棋盘区域")

    # 取面积最大的连通域（即棋盘）
    largest_idx = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
    bx = int(stats[largest_idx, cv2.CC_STAT_LEFT])
    by = int(stats[largest_idx, cv2.CC_STAT_TOP])
    bw = int(stats[largest_idx, cv2.CC_STAT_WIDTH])
    bh = int(stats[largest_idx, cv2.CC_STAT_HEIGHT])
    bx2, by2 = bx + bw, by + bh

    # 提取棋盘内的纯白掩码，计算 1D 投影（行/列纯白像素比例）
    board_white = white_mask[by:by2, bx:bx2].astype(np.float32)

    col_proj = board_white.mean(axis=0)
    row_proj = board_white.mean(axis=1)

    # 轻微平滑以消除 1px 抖动，同时保留卡片间狭小间隙的深谷
    col_smooth = cv2.GaussianBlur(col_proj.reshape(1, -1), (3, 1), 0.6).ravel()
    row_smooth = cv2.GaussianBlur(row_proj.reshape(-1, 1), (1, 3), 0.6).ravel()

    # 自适应阈值：卡片内部纯白比例较高，卡片间隙处接近 0
    col_nz = col_smooth[col_smooth > 0.05]
    row_nz = row_smooth[row_smooth > 0.05]
    col_hi = float(np.percentile(col_nz, 70)) if len(col_nz) else 0.5
    row_hi = float(np.percentile(row_nz, 70)) if len(row_nz) else 0.5
    col_thresh = max(0.08, col_hi * 0.25)
    row_thresh = max(0.08, row_hi * 0.25)

    min_cell_w = max(20, int(bw * 0.04))
    min_cell_h = max(20, int(bh * 0.04))

    raw_cols = find_runs_above(col_smooth, col_thresh, min_cell_w)
    raw_rows = find_runs_above(row_smooth, row_thresh, min_cell_h)

    col_ranges = merge_or_split_intervals(raw_cols, col_smooth, bx, bx2)
    row_ranges = merge_or_split_intervals(raw_rows, row_smooth, by, by2)

    # 过滤不含实际图案描边的外围空白/背景带（真实图标行/列一定包含高对比度深色描边）
    gray = cv2.cvtColor(img_rgb, cv2.COLOR_RGB2GRAY)
    dark_ink = (gray < 140).astype(np.float32)

    def has_icon_content_col(x1: int, x2: int) -> bool:
        y_lo = row_ranges[0][0]
        y_hi = row_ranges[-1][1]
        return float(dark_ink[y_lo:y_hi, x1:x2].mean()) > 0.015

    def has_icon_content_row(y1: int, y2: int) -> bool:
        x_lo = col_ranges[0][0]
        x_hi = col_ranges[-1][1]
        return float(dark_ink[y1:y2, x_lo:x_hi].mean()) > 0.015

    col_ranges = [rng for rng in col_ranges if has_icon_content_col(*rng)]
    row_ranges = [rng for rng in row_ranges if has_icon_content_row(*rng)]

    # 局部微调每个格子的边界，使其完整包含卡片白色圆角边缘（含轻微阴影内侧）
    # 统计典型间隙，向外扩展约 1-2px 避免切掉圆角白底，但绝不越过间隙中线
    cells = []
    n_rows = len(row_ranges)
    n_cols = len(col_ranges)

    # 计算相邻格子间的间隙中点，作为安全上限
    col_bounds = []
    for c, (x1, x2) in enumerate(col_ranges):
        left_lim = (col_ranges[c - 1][1] + x1) // 2 if c > 0 else max(0, x1 - 4)
        right_lim = (x2 + col_ranges[c + 1][0]) // 2 if c < n_cols - 1 else min(w, x2 + 4)
        col_bounds.append((max(left_lim, x1 - 2), min(right_lim, x2 + 2)))

    row_bounds = []
    for r_idx, (y1, y2) in enumerate(row_ranges):
        top_lim = (row_ranges[r_idx - 1][1] + y1) // 2 if r_idx > 0 else max(0, y1 - 4)
        bot_lim = (y2 + row_ranges[r_idx + 1][0]) // 2 if r_idx < n_rows - 1 else min(h, y2 + 4)
        row_bounds.append((max(top_lim, y1 - 2), min(bot_lim, y2 + 2)))

    for r_idx, (y1, y2) in enumerate(row_bounds):
        for c_idx, (x1, x2) in enumerate(col_bounds):
            cells.append(
                {
                    "row": r_idx,
                    "col": c_idx,
                    "box": (x1, y1, x2, y2),
                }
            )

    tight_board = (
        col_bounds[0][0],
        row_bounds[0][0],
        col_bounds[-1][1],
        row_bounds[-1][1],
    )

    return {
        "board_box": tight_board,
        "rows": n_rows,
        "cols": n_cols,
        "col_bounds": col_bounds,
        "row_bounds": row_bounds,
        "cells": cells,
    }


def draw_debug_grid(img_rgb: np.ndarray, grid: dict, save_path: Path) -> None:
    """绘制棋盘与每格边界的调试图，供人工核验。"""
    vis = Image.fromarray(img_rgb.copy())
    draw = ImageDraw.Draw(vis)

    bx1, by1, bx2, by2 = grid["board_box"]
    draw.rectangle([bx1 - 3, by1 - 3, bx2 + 3, by2 + 3], outline=(0, 120, 255), width=3)

    for cell in grid["cells"]:
        x1, y1, x2, y2 = cell["box"]
        draw.rectangle([x1, y1, x2, y2], outline=(0, 200, 60), width=2)
        label = f"{cell['row']},{cell['col']}"
        draw.rectangle([x1 + 2, y1 + 2, x1 + 30, y1 + 16], fill=(0, 160, 50))
        draw.text((x1 + 4, y1 + 3), label, fill=(255, 255, 255))

    save_path.parent.mkdir(parents=True, exist_ok=True)
    vis.save(save_path)


def normalize_cell_to_square(cell_rgb: np.ndarray, size: int = 256) -> np.ndarray:
    """
    保留白色圆角卡片底，等比缩放并居中放置到 256x256 白色卡片画布中，
    同时统一补齐柔和圆角，消除切边处的粉色残角。
    """
    ch, cw, _ = cell_rgb.shape
    # 先轻微去掉最外圈 1px 粉色边（若存在）
    trim = max(1, min(ch, cw) // 60)
    inner = cell_rgb[trim : ch - trim, trim : cw - trim]
    ih, iw, _ = inner.shape

    # 将略非正方形的格子等比缩放到 size x size，不足边用纯白填充（与卡片底色一致）
    scale = min(size / iw, size / ih)
    nw = max(1, int(round(iw * scale)))
    nh = max(1, int(round(ih * scale)))
    resized = np.array(
        Image.fromarray(inner).resize((nw, nh), Image.Resampling.LANCZOS)
    )

    canvas = np.full((size, size, 3), 255, dtype=np.uint8)
    ox = (size - nw) // 2
    oy = (size - nh) // 2
    canvas[oy : oy + nh, ox : ox + nw] = resized

    # 用圆角矩形掩码把四角可能残留的微弱粉色底替换为纯白（保留白色圆角卡片底）
    mask = Image.new("L", (size, size), 0)
    mdraw = ImageDraw.Draw(mask)
    radius = int(size * 0.14)
    inset = 2
    mdraw.rounded_rectangle(
        [inset, inset, size - inset - 1, size - inset - 1],
        radius=radius,
        fill=255,
    )
    mask_arr = (np.array(mask) > 128)[:, :, None]
    # 外角设为透明（RGBA），卡片主体保留干净白底 + 柔和圆角
    rgba = np.zeros((size, size, 4), dtype=np.uint8)
    rgba[:, :, :3] = np.where(mask_arr, canvas, 255)
    rgba[:, :, 3] = np.array(mask)
    return rgba


def prepare_feature_lab(rgba: np.ndarray, feat_size: int = 72) -> tuple[np.ndarray, np.ndarray]:
    """
    将 256x256 RGBA 图标合到白底，裁剪到前景主体包围盒并等比居中缩放至 feat_size x feat_size，
    返回:
    - lab: 经轻微平滑的标准尺度 CIE Lab 特征图 (L∈[0,100], a/b∈[-128,127])
    - color_hist: 饱和彩色像素的 2D 色度+明度直方图，用于快速区分整体配色差异
    """
    rgb = rgba[:, :, :3].copy()
    alpha = rgba[:, :, 3:4].astype(np.float32) / 255.0
    comp = (rgb * alpha + 255.0 * (1.0 - alpha)).astype(np.uint8)

    # 检测非白前景区域（忽略卡片最外 6px 边角）
    border = 6
    inner = comp[border:-border, border:-border]
    r = inner[:, :, 0].astype(np.int16)
    g = inner[:, :, 1].astype(np.int16)
    b = inner[:, :, 2].astype(np.int16)
    min_c = np.minimum(np.minimum(r, g), b)
    max_c = np.maximum(np.maximum(r, g), b)
    fg = (min_c < 236) | ((max_c - min_c) > 14)

    # 轻微开运算避免单根超长胡须过度拉伸包围盒
    fg_u8 = cv2.morphologyEx(
        fg.astype(np.uint8) * 255,
        cv2.MORPH_OPEN,
        cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)),
    )
    ys, xs = np.where(fg_u8 > 0)
    if len(xs) <= 20:
        ys, xs = np.where(fg)

    if len(xs) > 20:
        x1 = max(0, int(xs.min()) + border - 4)
        y1 = max(0, int(ys.min()) + border - 4)
        x2 = min(comp.shape[1], int(xs.max()) + border + 5)
        y2 = min(comp.shape[0], int(ys.max()) + border + 5)
        cropped = comp[y1:y2, x1:x2]
    else:
        cropped = comp

    ch, cw, _ = cropped.shape
    pad_target = feat_size - 10
    scale = min(pad_target / max(1, cw), pad_target / max(1, ch))
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))
    resized = cv2.resize(cropped, (nw, nh), interpolation=cv2.INTER_AREA)

    canvas = np.full((feat_size, feat_size, 3), 255, dtype=np.uint8)
    ox = (feat_size - nw) // 2
    oy = (feat_size - nh) // 2
    canvas[oy : oy + nh, ox : ox + nw] = resized

    # 高斯平滑消除 AI 生成图中同类图标 1-3px 描边/粗细波动
    smoothed = cv2.GaussianBlur(canvas, (7, 7), 1.9)
    lab_u8 = cv2.cvtColor(smoothed, cv2.COLOR_RGB2LAB).astype(np.float32)
    lab = np.empty_like(lab_u8)
    lab[:, :, 0] = lab_u8[:, :, 0] * (100.0 / 255.0)
    lab[:, :, 1] = lab_u8[:, :, 1] - 128.0
    lab[:, :, 2] = lab_u8[:, :, 2] - 128.0

    # 彩色区域统计特征（高色度像素在 L,a,b 空间的分布）
    chroma = np.sqrt(lab[:, :, 1] ** 2 + lab[:, :, 2] ** 2)
    colored = chroma > 14.0
    if np.any(colored):
        pts = lab[colored]
        # 6x8x8 粗直方图
        hist, _ = np.histogramdd(
            pts,
            bins=(5, 8, 8),
            range=((0, 100), (-80, 90), (-80, 90)),
        )
        hist = hist.astype(np.float32).ravel()
        hist /= hist.sum() + 1e-6
    else:
        hist = np.zeros(5 * 8 * 8, dtype=np.float32)
    return lab, hist


def rotate_lab(lab: np.ndarray, angle_deg: float) -> np.ndarray:
    """绕画布中心小角度旋转 Lab 图，外围以白色 (L=100, a=0, b=0) 填充。"""
    h, w, _ = lab.shape
    mat = cv2.getRotationMatrix2D((w / 2.0, h / 2.0), angle_deg, 1.0)
    return cv2.warpAffine(
        lab,
        mat,
        (w, h),
        flags=cv2.INTER_LINEAR,
        borderMode=cv2.BORDER_CONSTANT,
        borderValue=(100.0, 0.0, 0.0),
    )


def pair_distance(
    feat_a: tuple[np.ndarray, np.ndarray],
    feat_b: tuple[np.ndarray, np.ndarray],
) -> tuple[float, float, float]:
    """
    计算两张前景对齐图标在微小平移（±2px）和小角度旋转（0°, ±8°）下的最小感知距离：
    返回 (global_mean_dE, max_patch_dE, max_patch_chroma)。
    """
    lab_a, hist_a = feat_a
    lab_b, hist_b = feat_b
    h, w, _ = lab_a.shape
    margin = 3
    ref = lab_a[margin : h - margin, margin : w - margin]
    weights = np.array([1.0, 1.35, 1.35], dtype=np.float32)

    def eval_shift(src_b: np.ndarray, dy: int, dx: int) -> tuple[float, float, float]:
        sub = src_b[margin + dy : h - margin + dy, margin + dx : w - margin + dx]
        diff = ref - sub
        wdiff = diff * weights
        de = np.sqrt(np.sum(wdiff * wdiff, axis=2))
        g_mean = float(de.mean())
        patch_de = cv2.boxFilter(de, ddepth=-1, ksize=(11, 11), normalize=True)
        max_p_de = float(patch_de[5:-5, 5:-5].max())
        chroma_d = np.sqrt(diff[:, :, 1] ** 2 + diff[:, :, 2] ** 2)
        patch_ch = cv2.boxFilter(chroma_d, ddepth=-1, ksize=(11, 11), normalize=True)
        max_p_ch = float(patch_ch[5:-5, 5:-5].max())
        return g_mean, max_p_de, max_p_ch

    g0, mp0, mc0 = eval_shift(lab_b, 0, 0)
    # 颜色直方图 L1 距离（0~2）：配色完全不同的快速跳过精细搜索
    hist_dist = float(np.abs(hist_a - hist_b).sum())
    if g0 > 18.0 and hist_dist > 0.75:
        return g0, mp0, mc0

    best = (g0, mp0, mc0, g0 + 0.35 * mp0)

    # 先做 0° 平移对齐
    for dy in (-2, -1, 0, 1, 2):
        for dx in (-2, -1, 0, 1, 2):
            if dy == 0 and dx == 0:
                continue
            gm, mp, mc = eval_shift(lab_b, dy, dx)
            sc = gm + 0.35 * mp
            if sc < best[3]:
                best = (gm, mp, mc, sc)

    # 如果配色直方图较接近但仍有轻微错位（如四叶草/星星略微倾斜），尝试小角度旋转对齐
    if hist_dist < 0.85 and best[0] < 16.0 and best[1] > 14.0:
        for angle in (-10.0, -5.0, 5.0, 10.0):
            rot_b = rotate_lab(lab_b, angle)
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    gm, mp, mc = eval_shift(rot_b, dy, dx)
                    sc = gm + 0.35 * mp
                    if sc < best[3]:
                        best = (gm, mp, mc, sc)

    return best[0], best[1], best[2]


def deduplicate_cells(
    cells_rgba: list[np.ndarray],
    cells_meta: list[dict],
    mean_thresh: float = 6.5,
    patch_de_thresh: float = 23.5,
    patch_ch_thresh: float = 17.5,
) -> tuple[list[dict], list[tuple]]:
    """
    基于层次凝聚聚类（Average-Linkage + 最大色差保护）对图标去重：
    1. 每次合并最相似的一对簇；
    2. 只有当两个簇之间的平均整体差、平均局部最大块色差、平均局部最大色度差
       都低于阈值，且最差成员对不超过安全上限时，才允许合并。
    """
    n = len(cells_rgba)
    feats = [prepare_feature_lab(img) for img in cells_rgba]

    d_mean = np.zeros((n, n), dtype=np.float32)
    d_patch = np.zeros((n, n), dtype=np.float32)
    d_chroma = np.zeros((n, n), dtype=np.float32)

    for i in range(n):
        for j in range(i + 1, n):
            gm, mp, mc = pair_distance(feats[i], feats[j])
            d_mean[i, j] = d_mean[j, i] = gm
            d_patch[i, j] = d_patch[j, i] = mp
            d_chroma[i, j] = d_chroma[j, i] = mc

    # 层次凝聚聚类
    clusters: list[list[int]] = [[i] for i in range(n)]
    while True:
        best_pair = None
        best_score = 1e9
        m = len(clusters)
        for a in range(m):
            ca = clusters[a]
            for b in range(a + 1, m):
                cb = clusters[b]
                sub_m = d_mean[np.ix_(ca, cb)]
                sub_p = d_patch[np.ix_(ca, cb)]
                sub_c = d_chroma[np.ix_(ca, cb)]

                avg_m = float(sub_m.mean())
                avg_p = float(sub_p.mean())
                avg_c = float(sub_c.mean())
                max_p = float(sub_p.max())
                max_c = float(sub_c.max())

                if (
                    avg_m <= mean_thresh
                    and avg_p <= patch_de_thresh
                    and avg_c <= patch_ch_thresh
                    and max_p <= patch_de_thresh * 1.55
                    and max_c <= patch_ch_thresh * 1.55
                ):
                    score = avg_m + 0.35 * avg_p + 0.45 * avg_c
                    if score < best_score:
                        best_score = score
                        best_pair = (a, b)
        if best_pair is None:
            break
        a, b = best_pair
        clusters[a] = sorted(clusters[a] + clusters[b])
        clusters.pop(b)

    # 按首次出现的位置（行优先）排序
    clusters.sort(key=lambda members: members[0])

    # 为每个簇挑选最具代表性的图标（与簇内其他成员平均距离最小者）
    results = []
    for c_idx, members in enumerate(clusters):
        if len(members) == 1:
            rep = members[0]
        else:
            rep = min(
                members,
                key=lambda m: sum(d_mean[m, o] + 0.3 * d_patch[m, o] for o in members),
            )
        coords = [(cells_meta[m]["row"], cells_meta[m]["col"]) for m in members]
        results.append(
            {
                "cluster_id": c_idx + 1,
                "rep_idx": rep,
                "rep_coord": (cells_meta[rep]["row"], cells_meta[rep]["col"]),
                "count": len(members),
                "coords": coords,
                "image": cells_rgba[rep],
            }
        )

    # 输出最接近的不同簇距离，方便核验边界
    inter_info = []
    for a in range(len(clusters)):
        for b in range(a + 1, len(clusters)):
            ra = results[a]["rep_idx"]
            rb = results[b]["rep_idx"]
            inter_info.append(
                (
                    a + 1,
                    b + 1,
                    float(d_mean[ra, rb]),
                    float(d_patch[ra, rb]),
                    float(d_chroma[ra, rb]),
                    results[a]["rep_coord"],
                    results[b]["rep_coord"],
                )
            )
    inter_info.sort(key=lambda x: x[3])
    return results, inter_info


def make_preview_sheet(
    clusters: list[dict],
    title: str,
    save_path: Path,
    cols: int = 5,
    thumb: int = 160,
) -> None:
    """将所有去重后的图标排成一页预览图，并在下方标注编号和出现次数。"""
    n = len(clusters)
    rows = math.ceil(n / cols)
    pad = 24
    label_h = 44
    header_h = 64

    sheet_w = pad + cols * (thumb + pad)
    sheet_h = header_h + pad + rows * (thumb + label_h + pad)

    sheet = Image.new("RGB", (sheet_w, sheet_h), (255, 236, 245))
    draw = ImageDraw.Draw(sheet)

    try:
        font_title = ImageFont.truetype("msyh.ttc", 28)
        font_label = ImageFont.truetype("msyh.ttc", 18)
        font_small = ImageFont.truetype("msyh.ttc", 14)
    except Exception:
        font_title = ImageFont.load_default()
        font_label = ImageFont.load_default()
        font_small = ImageFont.load_default()

    draw.text((pad, 18), f"{title}（共 {n} 种图案）", fill=(165, 45, 95), font=font_title)

    for idx, cl in enumerate(clusters):
        r = idx // cols
        c = idx % cols
        x = pad + c * (thumb + pad)
        y = header_h + pad + r * (thumb + label_h + pad)

        # 轻微阴影框
        draw.rounded_rectangle(
            [x + 3, y + 3, x + thumb + 3, y + thumb + 3],
            radius=22,
            fill=(235, 195, 215),
        )
        icon_img = Image.fromarray(cl["image"]).resize(
            (thumb, thumb), Image.Resampling.LANCZOS
        )
        sheet.paste(icon_img, (x, y), icon_img)

        icon_name = f"icon_{idx + 1:02d}"
        rc = cl["rep_coord"]
        draw.text((x + 6, y + thumb + 6), f"{icon_name} (×{cl['count']})", fill=(90, 30, 60), font=font_label)
        draw.text((x + 6, y + thumb + 27), f"样例: r{rc[0]}c{rc[1]}", fill=(140, 80, 110), font=font_small)

    save_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(save_path)


def process_theme(spec: dict) -> dict:
    src = spec["source"]
    theme_id = spec["id"]
    print(f"\n=== 处理主题: {theme_id} ({src.name}) ===")

    img_rgb = load_rgb_image(src)
    h, w, _ = img_rgb.shape
    print(f"图片尺寸: {w} x {h}")

    grid = detect_grid(img_rgb)
    print(
        f"自动检测棋盘: box={grid['board_box']}, "
        f"网格={grid['cols']} 列 x {grid['rows']} 行 (共 {len(grid['cells'])} 格)"
    )

    cell_sizes = [(c["box"][2] - c["box"][0], c["box"][3] - c["box"][1]) for c in grid["cells"]]
    ws = [s[0] for s in cell_sizes]
    hs = [s[1] for s in cell_sizes]
    print(f"单格宽度范围: {min(ws)}~{max(ws)}px, 高度范围: {min(hs)}~{max(hs)}px")

    # 保存调试网格图
    debug_path = OUTPUT_DIR / f"debug_grid_{theme_id}.png"
    draw_debug_grid(img_rgb, grid, debug_path)
    print(f"已输出调试图: {debug_path}")

    # 切图并规范化到 256x256
    cells_rgba = []
    for cell in grid["cells"]:
        x1, y1, x2, y2 = cell["box"]
        crop = img_rgb[y1:y2, x1:x2]
        cells_rgba.append(normalize_cell_to_square(crop, size=256))

    # 去重
    clusters, inter_info = deduplicate_cells(cells_rgba, grid["cells"])
    print(f"去重结果: 共提取 {len(clusters)} 种独立图案")
    for cl in clusters:
        print(
            f"  icon_{cl['cluster_id']:02d}.png: 出现 {cl['count']:2d} 次, "
            f"代表格 r{cl['rep_coord'][0]}c{cl['rep_coord'][1]}"
        )

    print("最接近的 8 对不同簇距离（用于核验阈值）:")
    for a, b, gm, mp, mc, ca, cb in inter_info[:8]:
        print(
            f"  icon_{a:02d}(r{ca[0]}c{ca[1]}) vs icon_{b:02d}(r{cb[0]}c{cb[1]}): "
            f"mean={gm:.2f}, maxPatchDE={mp:.2f}, maxPatchChroma={mc:.2f}"
        )

    # 清空并写入 256x256 PNG 图标
    icon_dir = ICONS_DIR / theme_id
    icon_dir.mkdir(parents=True, exist_ok=True)
    for old_file in icon_dir.glob("icon_*.png"):
        old_file.unlink()

    icon_paths = []
    for idx, cl in enumerate(clusters, start=1):
        fname = f"icon_{idx:02d}.png"
        out_path = icon_dir / fname
        Image.fromarray(cl["image"]).save(out_path, format="PNG")
        icon_paths.append(f"assets/icons/{theme_id}/{fname}")

    # 输出预览图
    preview_path = OUTPUT_DIR / f"preview_{theme_id}.png"
    make_preview_sheet(clusters, spec["title"], preview_path)
    print(f"已输出预览图: {preview_path}")

    return {
        "id": theme_id,
        "name": spec["name"],
        "title": spec["title"],
        "cols": grid["cols"],
        "rows": grid["rows"],
        "icons": icon_paths,
        "fallbackEmojis": spec["fallbackEmojis"],
        "background": spec["background"],
        "decorations": spec["decorations"],
    }


def main() -> None:
    themes_list = []
    for spec in THEME_SPECS:
        theme_entry = process_theme(spec)
        themes_list.append(theme_entry)

    themes_data = {
        "defaultTheme": "hellokitty",
        "themes": themes_list,
    }

    themes_json_path = ASSETS_DIR / "themes.json"
    themes_json_path.parent.mkdir(parents=True, exist_ok=True)
    themes_json_path.write_text(
        json.dumps(themes_data, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(f"\n已生成主题配置: {themes_json_path}")

    # 同步生成一份 JS 降级文件，供双击 file:// 打开 index.html 时绕过浏览器本地 fetch CORS 限制
    themes_js_path = ASSETS_DIR / "themes-fallback.js"
    themes_js_content = (
        "// 自动由 tools/extract_icons.py 同步生成，供双击 file:// 打开时降级加载\n"
        "// 通过本地服务运行时，游戏会优先读取 assets/themes.json\n"
        f"window.__LLK_THEMES_FALLBACK__ = {json.dumps(themes_data, ensure_ascii=False, indent=2)};\n"
    )
    themes_js_path.write_text(themes_js_content, encoding="utf-8")
    print(f"已同步降级配置: {themes_js_path}")


if __name__ == "__main__":
    main()

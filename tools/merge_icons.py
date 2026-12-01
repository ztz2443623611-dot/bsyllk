"""
跨主题图标合并与去重脚本：
1. 读取 assets/icons/sanrio/ 与 assets/icons/hellokitty/ 全部 256×256 PNG（原文件夹保持不动）。
2. 使用与 extract_icons.py 一致的前景对齐 CIE Lab 局部色差 + 小角度旋转对齐算法做跨主题去重，
   确保颜色或配饰不同的变体全部保留，仅合并真正重复的图案。
3. 导出统一图案库至 assets/icons/all/（icon_01.png, icon_02.png ...），
   标注优先保证出现的特色角色（库洛米、美乐蒂及高辨识度非 Kitty 装饰图标），
   生成 assets/icons.json、assets/icons-fallback.js 及总览预览图 tools/output/preview_all.png。
"""

import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT_DIR / "tools"))

import extract_icons as ex

ASSETS_DIR = ROOT_DIR / "assets"
ICONS_DIR = ASSETS_DIR / "icons"
ALL_DIR = ICONS_DIR / "all"
OUTPUT_DIR = ROOT_DIR / "tools" / "output"

# 标注高辨识度角色/非 Kitty 装饰图案，用于在每关抽图时优先混入，避免满屏都是近似 Kitty 变体
# key = (source_theme, filename) -> (tag, priority_tier)
# priority_tier: 2 = 核心特色角色（库洛米、美乐蒂，每关优先必出）, 1 = 高辨识度装饰/道具, 0 = Kitty 各色变体
ICON_META = {
    ("sanrio", "icon_01.png"): ("库洛米", 2),
    ("sanrio", "icon_02.png"): ("美乐蒂", 2),
    ("sanrio", "icon_03.png"): ("红蝴蝶结Kitty", 0),
    ("sanrio", "icon_04.png"): ("爱心糖果皇冠", 1),
    ("sanrio", "icon_05.png"): ("墨镜皇冠Kitty", 0),
    ("sanrio", "icon_06.png"): ("蓝脸红结Kitty", 0),
    ("sanrio", "icon_07.png"): ("皇冠浅粉结Kitty", 0),
    ("sanrio", "icon_08.png"): ("墨镜皇冠粉结Kitty", 0),
    ("sanrio", "icon_09.png"): ("蓝脸皇冠蓝结Kitty", 0),
    ("sanrio", "icon_10.png"): ("蓝脸蓝结Kitty", 0),
    ("sanrio", "icon_11.png"): ("粉脸粉结Kitty", 0),
    ("sanrio", "icon_12.png"): ("彩色气球", 1),
    ("sanrio", "icon_13.png"): ("粉结黄星彩虹", 1),
    ("sanrio", "icon_14.png"): ("蓝结蓝星彩虹", 1),
    ("hellokitty", "icon_01.png"): ("深红结Kitty", 0),
    ("hellokitty", "icon_02.png"): ("粉蝴蝶结Kitty", 0),
    ("hellokitty", "icon_03.png"): ("红心", 1),
    ("hellokitty", "icon_04.png"): ("蓝蝴蝶结Kitty", 0),
    ("hellokitty", "icon_05.png"): ("蓝脸蓝结Kitty", 0),
    ("hellokitty", "icon_06.png"): ("浅蓝脸粉结Kitty", 0),
    ("hellokitty", "icon_07.png"): ("粉色糖果", 1),
    ("hellokitty", "icon_08.png"): ("绿色四叶草", 1),
    ("hellokitty", "icon_09.png"): ("黄蝴蝶结Kitty", 0),
    ("hellokitty", "icon_10.png"): ("墨镜黄结Kitty", 0),
    ("hellokitty", "icon_11.png"): ("爱心金戒指", 1),
    ("hellokitty", "icon_12.png"): ("草莓奶油帽Kitty", 0),
    ("hellokitty", "icon_13.png"): ("皇冠黄结Kitty", 0),
    ("hellokitty", "icon_14.png"): ("粉心", 1),
    ("hellokitty", "icon_15.png"): ("黄星星", 1),
    ("hellokitty", "icon_16.png"): ("珍珠头饰Kitty", 0),
    ("hellokitty", "icon_17.png"): ("彩虹星星", 1),
    ("hellokitty", "icon_18.png"): ("金色皇冠", 1),
    ("hellokitty", "icon_19.png"): ("蓝色水滴", 1),
    ("hellokitty", "icon_20.png"): ("粉波点白花结Kitty", 0),
    ("hellokitty", "icon_21.png"): ("粉波点粉结Kitty", 0),
}


def load_rgba(path: Path) -> np.ndarray:
    with Image.open(path) as im:
        return np.array(im.convert("RGBA"))


def make_preview_all(entries: list[dict], save_path: Path, cols: int = 6, thumb: int = 152) -> None:
    n = len(entries)
    rows = math.ceil(n / cols)
    pad = 20
    label_h = 46
    header_h = 68

    w = pad + cols * (thumb + pad)
    h = header_h + pad + rows * (thumb + label_h + pad)

    sheet = Image.new("RGB", (w, h), (255, 245, 249))
    draw = ImageDraw.Draw(sheet)

    try:
        font_title = ImageFont.truetype("msyh.ttc", 28)
        font_label = ImageFont.truetype("msyh.ttc", 16)
        font_small = ImageFont.truetype("msyh.ttc", 13)
    except Exception:
        font_title = ImageFont.load_default()
        font_label = ImageFont.load_default()
        font_small = ImageFont.load_default()

    draw.text(
        (pad, 18),
        f"统一图案库总览（跨主题去重后共 {n} 种）",
        fill=(158, 20, 68),
        font=font_title,
    )

    for idx, item in enumerate(entries):
        r = idx // cols
        c = idx % cols
        x = pad + c * (thumb + pad)
        y = header_h + pad + r * (thumb + label_h + pad)

        draw.rounded_rectangle(
            [x + 3, y + 3, x + thumb + 3, y + thumb + 3],
            radius=20,
            fill=(238, 208, 221),
        )
        icon_im = Image.fromarray(item["rgba"]).resize((thumb, thumb), Image.Resampling.LANCZOS)
        sheet.paste(icon_im, (x, y), icon_im)

        tag_mark = "★" if item["priority"] == 2 else ("◆" if item["priority"] == 1 else "")
        draw.text(
            (x + 4, y + thumb + 5),
            f"icon_{idx + 1:02d} {tag_mark}",
            fill=(158, 20, 68) if item["priority"] > 0 else (90, 30, 58),
            font=font_label,
        )
        draw.text(
            (x + 4, y + thumb + 25),
            item["label"],
            fill=(130, 74, 98),
            font=font_small,
        )

    save_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(save_path)


def main() -> None:
    sources = []
    for theme_id in ("sanrio", "hellokitty"):
        folder = ICONS_DIR / theme_id
        for p in sorted(folder.glob("icon_*.png")):
            label, priority = ICON_META.get((theme_id, p.name), (f"{theme_id}_{p.stem}", 0))
            sources.append(
                {
                    "theme": theme_id,
                    "filename": p.name,
                    "path": p,
                    "label": label,
                    "priority": priority,
                    "rgba": load_rgba(p),
                }
            )

    n = len(sources)
    print(f"待合并图标总数: {n} (sanrio + hellokitty)")

    feats = [ex.prepare_feature_lab(s["rgba"]) for s in sources]

    # 计算跨主题两两距离（同主题内部之前已经去重过，这里仅合并跨主题视觉重复项）
    cross_pairs = []
    merged_into = {}  # idx_b -> idx_a

    # 跨主题去重阈值：
    # 1) 严格相似（同底色同配饰）：mean <= 6.5 & maxPatchDE <= 23.5 & maxPatchChroma <= 17.5
    # 2) 跨图轻微色温漂移（如两张截图中同款蓝脸蓝结 Kitty 色温略差）：
    #    mean <= 9.5 & maxPatchDE <= 22.5 & maxPatchChroma <= 14.5 且高饱和彩色像素占比差 < 0.08
    def sat_ratio(feat_lab: np.ndarray) -> float:
        ch = np.sqrt(feat_lab[:, :, 1] ** 2 + feat_lab[:, :, 2] ** 2)
        return float((ch > 18.0).mean())

    sat_ratios = [sat_ratio(f[0]) for f in feats]

    def is_cross_duplicate(i: int, j: int, gm: float, mp: float, mc: float) -> bool:
        if gm <= 6.5 and mp <= 23.5 and mc <= 17.5:
            return True
        # 同款彩脸角色因两张 AI 原图色温略有偏差导致的轻微整体色差
        if (
            gm <= 9.5
            and mp <= 22.5
            and mc <= 14.5
            and abs(sat_ratios[i] - sat_ratios[j]) < 0.06
            and min(sat_ratios[i], sat_ratios[j]) > 0.25
        ):
            return True
        return False

    for i in range(n):
        for j in range(i + 1, n):
            gm, mp, mc = ex.pair_distance(feats[i], feats[j])
            if sources[i]["theme"] != sources[j]["theme"]:
                cross_pairs.append((i, j, gm, mp, mc))

    cross_pairs.sort(key=lambda x: x[3])
    print("\n最接近的 12 对跨主题图标距离:")
    for i, j, gm, mp, mc in cross_pairs[:12]:
        si, sj = sources[i], sources[j]
        flag = " [重复合并]" if is_cross_duplicate(i, j, gm, mp, mc) else ""
        print(
            f"  {si['theme']}/{si['filename']}({si['label']}) vs "
            f"{sj['theme']}/{sj['filename']}({sj['label']}): "
            f"mean={gm:.2f}, maxPatchDE={mp:.2f}, maxPatchChroma={mc:.2f}, "
            f"sat=({sat_ratios[i]:.2f},{sat_ratios[j]:.2f}){flag}"
        )

    for i, j, gm, mp, mc in cross_pairs:
        if is_cross_duplicate(i, j, gm, mp, mc):
            if j not in merged_into and i not in merged_into:
                merged_into[j] = i

    kept = [s for idx, s in enumerate(sources) if idx not in merged_into]
    print(f"\n跨主题去重完成: 合并 {len(merged_into)} 对重复图标，最终保留 {len(kept)} 种唯一图案！")

    # 排序：核心角色（库洛米、美乐蒂）最前，其次高辨识度装饰，再次各色 Kitty 变体
    kept.sort(key=lambda item: (-item["priority"], 0 if item["theme"] == "sanrio" else 1, item["filename"]))

    # 写入 assets/icons/all/
    ALL_DIR.mkdir(parents=True, exist_ok=True)
    for old in ALL_DIR.glob("icon_*.png"):
        old.unlink()

    icons_json_list = []
    for idx, item in enumerate(kept, start=1):
        fname = f"icon_{idx:02d}.png"
        out_path = ALL_DIR / fname
        Image.fromarray(item["rgba"]).save(out_path, format="PNG")
        icons_json_list.append(
            {
                "id": idx,
                "src": f"assets/icons/all/{fname}",
                "label": item["label"],
                "priority": item["priority"],
                "source": f"{item['theme']}/{item['filename']}",
            }
        )

    # 输出统一配置 assets/icons.json 与降级 assets/icons-fallback.js
    data = {
        "version": 2,
        "total": len(icons_json_list),
        "icons": icons_json_list,
    }
    icons_json_path = ASSETS_DIR / "icons.json"
    icons_json_path.write_text(
        json.dumps(data, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(f"已生成图案库配置: {icons_json_path}")

    fallback_path = ASSETS_DIR / "icons-fallback.js"
    fallback_path.write_text(
        "// 自动由 tools/merge_icons.py 同步生成，供双击 file:// 打开时降级加载\n"
        "// 通过本地服务运行时，游戏优先读取 assets/icons.json\n"
        f"window.__LLK_ICONS_FALLBACK__ = {json.dumps(data, ensure_ascii=False, indent=2)};\n",
        encoding="utf-8",
    )
    print(f"已同步降级配置: {fallback_path}")

    # 输出预览图
    preview_path = OUTPUT_DIR / "preview_all.png"
    make_preview_all(kept, preview_path)
    print(f"已输出总览预览图: {preview_path}")


if __name__ == "__main__":
    main()

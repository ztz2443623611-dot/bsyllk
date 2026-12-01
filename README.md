# 巴沙鱼特定版 · 萌趣连连看（网页版）

纯前端实现的经典 QQ 游戏大厅风格「连连看」网页游戏，零后端、零在线服务依赖（字体本地子集化、图标本地提取去重、音效由 Web Audio API 实时合成），适配桌面端与手机横竖屏。

---

## 一、运行方法

### 方式 1：一条命令启动本地服务（推荐，支持热读 `assets/icons.json`）
```bash
# 使用内置零依赖 Node 静态服务器
node tools/serve.mjs

# 或使用 npm（Windows PowerShell 若拦截脚本请用 npm.cmd）
npm start
# 或: npm.cmd start

# 或使用 Python 内置服务器
py -m http.server 5173
```
在浏览器打开：`http://127.0.0.1:5173`

### 方式 2：直接双击打开
直接双击项目根目录的 `index.html` 即可游玩（自动降级读取 `assets/icons-fallback.js` 规避浏览器 `file://` CORS 限制）。

### 运行单元测试与三难度通关测试
```bash
node --test tests/*.test.js
```

### 图标提取与跨主题合并脚本（可选）
```bash
# 重新从原始截图切图
py tools/extract_icons.py

# 重新跨主题去重合并到统一图案库 assets/icons/all/
py tools/merge_icons.py
```

---

## 二、玩法与三档难度曲线

### 核心规则（对标经典 QQ 连连看）
1. 棋盘默认 **10 列 × 8 行（80 格）**，四周逻辑上保留 1 圈不可见空位，支持绕棋盘外侧连线。
2. 依次点击两个相同图案的方块，若存在**仅经过空位且最多 2 个拐弯（最多 3 段直线）**的连线即可消除；存在多条路径时自动选取拐弯最少、路径最短的一条。
3. 再次点击已选中的方块取消选中；点到不同图案或被阻挡的方块时，被点方块轻幅抖动并将焦点切换至第二次点击的方块。
4. 每成功消除一对 `+10` 分并 `+2` 秒（不超过本关初始时间）；2 秒内连续消除触发连击 `Combo ×N`，额外加分 `+5 × (N - 1)`（单次封顶 `+50` 分），音效随连击沿五声音阶升高。
5. 开局、每次消除后与每次重排后自动检测死局，若无解自动重排并弹提示。

### 三档难度配置（全部在 `src/config.js` 的 `GAME_CONFIG.difficulties` 中可调）
| 难度 | 第 1 关图案数 | 每关递增 | 图案种类上限 | 第 1 关时间 | 每关递减 | 时间下限 |
| --- | :---: | :---: | :---: | :---: | :---: | :---: |
| **简单**（`easy`） | 9 种 | +2 种 | 21 种 | 240 秒 | -10 秒 | 120 秒 |
| **普通**（`normal`，默认） | 12 种 | +2 种 | 24 种 | 180 秒 | -10 秒 | 90 秒 |
| **困难**（`hard`） | 15 种 | +2 种 | 27 种 | 150 秒 | -10 秒 | 60 秒 |

- 图案上限同时受实际图案库总数制约，绝不会超出图案库容量；达到上限与时间下限后保持最高难度无限续关。
- 每种图案出现次数恒为**偶数且至少 2 次**，总格数恒为偶数，保证每局均可全部消完。
- **第 10 关起自动开启「方块平移模式」**（消除后棋盘内方块依次按「左 → 下 → 右 → 上」聚拢），首次到达第 10 关时会在界面弹出提示；玩家也可通过右上角按钮提前从第 3 关体验平移模式。
- 过关弹窗展示星级评定、本关统计及**「下一关：N 种图案 / M 秒」**难度预览。
- 切换难度时会弹出确认窗口，避免游玩中误触丢失进度。

### 道具与快捷键
| 道具 / 功能 | 每关次数 | 快捷键 | 说明 |
| --- | :---: | :---: | --- |
| 提示 | 3 次 | `H` | 金色呼吸光效高亮一对最优可消除方块（2 秒） |
| 重排 | 3 次 | `R` | 打乱剩余方块位置（原位置与数量不变），保证重排后必有解 |
| 炸弹 | 2 次 | — | 随机直接消除一对相同图案方块 |
| 暂停 | 不限 | `空格` | 暂停计时并用高不透明毛玻璃遮挡棋盘防偷看 |

---

## 三、统一图案库说明与如何新增图案

### 图案库合并结果
- 由 `assets/icons/sanrio/`（14 种）与 `assets/icons/hellokitty/`（21 种）经跨主题图像相似度去重合并得到 **33 种** 唯一图案（合并了跨图重复的粉红结 Kitty 与蓝脸蓝结 Kitty，原始两个目录均保留未删除），统一编号为 `icon_01.png` ~ `icon_33.png` 存放在 `assets/icons/all/`，总览预览图见 `tools/output/preview_all.png`。
- 为避免单局满屏都是近似的 Kitty 变体，图案库按辨识度分三档优先级（`priority` 字段）：
  - `priority: 2`（库洛米、美乐蒂）：每关优先保证出现；
  - `priority: 1`（13 种高辨识度非 Kitty 装饰道具：彩虹、气球、爱心、糖果、四叶草、星星、皇冠、水滴、戒指等）：每关按约 45% 比例随机抽选混入；
  - `priority: 0`（18 种配色/配饰各异的 Kitty 变体）：其余名额在未入选池中随机补齐，确保每局组合都有新鲜感。

### 如何新增图案（无需改动游戏代码）
1. 将新的 `256×256` 圆角白底 PNG 放入 `assets/icons/all/`（例如 `icon_34.png`）。
2. 在 `assets/icons.json` 的 `"icons"` 数组末尾追加一项，并更新 `"total"`：
   ```json
   {
     "id": 34,
     "src": "assets/icons/all/icon_34.png",
     "label": "玉桂狗",
     "priority": 2
   }
   ```
3. 通过 `node tools/serve.mjs` 启动后刷新页面即可生效（若需双击 `file://` 打开也能加载，同步粘贴至 `assets/icons-fallback.js` 的 `window.__LLK_ICONS_FALLBACK__` 即可）。

---

## 四、设计系统、更换照片、修改文字 Logo 与字体

### 1. 设计系统（`styles/main.css` 与 `styles/fonts.css`）
- **Design Tokens**：全站颜色、字体、字号、间距、圆角、阴影全部定义为 `:root` CSS 变量。
- **三类配色**：奶油白 + 极淡粉底色（叠加极淡圆点纹理）+ 深莓红主强调色（WCAG AA+ 清晰可读）+ 少量金色点缀（徽章、进度条末端光点、最高分、金色呼吸提示、Combo、评级星）。
- **零 Emoji 矢量图标**：全站图标、页面左右边缘低透明漂浮装饰、贴纸小闪光、过关星级均由 `src/icons.js` 提供统一风格 SVG，系统开启「减少动态效果」时自动关闭漂浮动画。
- **本地离线字体**：`assets/fonts/` 存放子集化后的 `ZCOOL QingKe HuangYou`（站酷庆科黄油体，用于贴纸 Logo 与弹窗标题）和 `Fredoka`（500/600/700，用于 `BASA FISH` 胶囊与全部数字），通过 `styles/fonts.css` 以 `font-display: swap` 离线加载；缺失时自动回退系统圆体/黑体。

### 2. 更换个人照片（`src/config.js` → `GAME_CONFIG.photo`）
把新照片复制到 `assets/logo/`（原始 `photo.jpg` 保持不动），修改 `src/config.js` 的 `GAME_CONFIG.photo` 即可：
- `src`：照片路径（找不到时自动显示浅粉圆底 + 简洁小鱼 SVG 占位图）
- `desktopSize`（默认 `104`）/ `compactDesktopSize`（`96`）/ `mobileSize`（`76`）/ `landscapeSize`（`52`）
- `objectPosition`：人脸居中焦距（默认 `'50% 48%'`）
- `tiltDeg`：贴纸倾斜角度（默认 `-4`）

### 3. 修改 Logo 文字、胶囊、副标题与配色（`src/config.js` → `GAME_CONFIG.logo`）
修改以下字段无需触碰任何逻辑或 CSS：
- `text`：贴纸主文字（默认 `'巴沙鱼特定版'`）
- `subtitle`：莓红小胶囊英文（默认 `'BASA FISH'`，留空隐藏）
- `tagline`：下方淡色小副标题（默认 `'萌趣连连看'`）
- `desktopFontSize`（`60`）/ `compactDesktopFontSize`（`56`）/ `mobileFontSize`（`38`）/ `landscapeFontSize`（`30`）
- `gradientStart` / `gradientMid` / `gradientEnd`、`strokeColor` / `strokeWidth`、`hardShadowColor`、`badgeBg` / `badgeText`、`showSparkles`

---

## 五、目录结构

```text
连连看/
├── index.html                        # 游戏主页面
├── package.json                      # 启动与测试命令
├── README.md                         # 说明文档
├── photo.jpg / sanrio.jpg / hellokitty.jpg  # 原始素材（未改动）
├── assets/
│   ├── icons.json                    # 统一图案库配置（33 种）
│   ├── icons-fallback.js             # file:// 双击模式降级图案库
│   ├── logo/photo.jpg                # 顶部大号圆形贴纸照片副本
│   ├── fonts/                        # 本地离线 WOFF2 字体（Fredoka + 站酷庆科黄油体子集）
│   └── icons/
│       ├── all/                      # 统一去重图案库（icon_01.png ~ icon_33.png）
│       ├── sanrio/                   # 原始三丽鸥切图（保留未删除）
│       └── hellokitty/               # 原始 Hello Kitty 切图（保留未删除）
├── styles/
│   ├── fonts.css                     # 本地 @font-face 声明
│   └── main.css                      # 设计令牌与全端响应式样式
├── src/
│   ├── config.js                     # 全局配置（照片、Logo、难度曲线、计分、道具、平移）
│   ├── icons.js                      # 全站统一 SVG 线性图标与矢量装饰（零 emoji）
│   ├── icon-library.js               # 统一图案库加载与图片预加载
│   ├── pathfinder.js                 # 核心路径算法（0/1/2 折、绕外圈、最优拐点）
│   ├── board.js                      # 棋盘模型、优先角色抽图、死局检测、重排与平移
│   ├── audio.js                      # Web Audio API 合成音效
│   ├── renderer.js                   # DOM 卡片网格 + Canvas 渐变折线/粒子与自适应缩放
│   ├── game.js                       # 核心游戏状态机
│   ├── ui.js                         # 顶/底栏、难度滑块、确认/过关/失败弹窗与装饰
│   └── main.js                       # 前端入口装配
├── tools/
│   ├── extract_icons.py              # 原始截图自动切图去重脚本
│   ├── merge_icons.py                # 跨主题去重合并与 preview_all.png 生成脚本
│   ├── serve.mjs                     # 零依赖 Node 静态服务器
│   └── output/                       # 调试图与预览图（含 preview_all.png）
└── tests/
    ├── pathfinder.test.js            # 路径算法单元测试（10 项）
    ├── board.test.js                 # 棋盘生成、死局检测与平移测试（6 项）
    ├── difficulty.test.js            # 三档难度曲线、上限/下限、优先角色与第 10 关平移测试（4 项）
    └── playthrough.test.js           # 三种难度各通关 3 关 + 第 10 关平移通关 + 超时重开测试（5 项）
```

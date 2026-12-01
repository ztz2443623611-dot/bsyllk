/**
 * 棋盘数据模型模块：
 * - 创建带外围 1 圈不可见空位的棋盘矩阵 (rows + 2) × (cols + 2)
 * - 按“成对生成 → 随机打乱 → 校验有解”开局
 * - 死局检测、提示查找、重排（保持原位置与图案数量不变且保证有解）
 * - 可选 QQ 版方块平移（左/右/下/上）
 */
(function (root, factory) {
  let pathfinder;
  if (typeof module === 'object' && module.exports) {
    pathfinder = require('./pathfinder.js');
    module.exports = factory(pathfinder);
  } else {
    root.LLK = root.LLK || {};
    pathfinder = root.LLK.Pathfinder;
    root.LLK.Board = factory(pathfinder);
  }
})(typeof globalThis !== 'undefined' ? globalThis : window, function (Pathfinder) {
  function shuffleArray(arr, rng = Math.random) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  /**
   * 创建全空棋盘（含外围 1 圈空位）。
   */
  function createEmptyGrid(rows, cols) {
    const grid = [];
    for (let r = 0; r < rows + 2; r++) {
      grid.push(new Array(cols + 2).fill(null));
    }
    return grid;
  }

  /**
   * 统计棋盘上剩余方块数量。
   */
  function countRemaining(grid) {
    let count = 0;
    for (let r = 1; r < grid.length - 1; r++) {
      for (let c = 1; c < grid[0].length - 1; c++) {
        if (grid[r][c] !== null) count++;
      }
    }
    return count;
  }

  /**
   * 统计每种图案的当前出现次数（用于测试校验偶数规则）。
   */
  function countByIcon(grid) {
    const counts = new Map();
    for (let r = 1; r < grid.length - 1; r++) {
      for (let c = 1; c < grid[0].length - 1; c++) {
        const val = grid[r][c];
        if (val !== null) {
          counts.set(val, (counts.get(val) || 0) + 1);
        }
      }
    }
    return counts;
  }

  /**
   * 找出当前棋盘上所有可消除的配对（按路径优劣排序）。
   */
  function findConnectablePairs(grid) {
    const groups = new Map();
    for (let r = 1; r < grid.length - 1; r++) {
      for (let c = 1; c < grid[0].length - 1; c++) {
        const val = grid[r][c];
        if (val === null) continue;
        if (!groups.has(val)) groups.set(val, []);
        groups.get(val).push({ r, c });
      }
    }

    const pairs = [];
    for (const cells of groups.values()) {
      for (let i = 0; i < cells.length; i++) {
        for (let j = i + 1; j < cells.length; j++) {
          const path = Pathfinder.findPath(grid, cells[i], cells[j]);
          if (path) {
            pairs.push({ a: cells[i], b: cells[j], path });
          }
        }
      }
    }

    pairs.sort((p1, p2) => {
      if (p1.path.turns !== p2.path.turns) return p1.path.turns - p2.path.turns;
      return p1.path.length - p2.path.length;
    });
    return pairs;
  }

  /**
   * 查找一对最优可消除方块（用于「提示」与死局检测）。
   */
  function findHint(grid) {
    const groups = new Map();
    for (let r = 1; r < grid.length - 1; r++) {
      for (let c = 1; c < grid[0].length - 1; c++) {
        const val = grid[r][c];
        if (val === null) continue;
        if (!groups.has(val)) groups.set(val, []);
        groups.get(val).push({ r, c });
      }
    }

    let best = null;
    for (const cells of groups.values()) {
      for (let i = 0; i < cells.length; i++) {
        for (let j = i + 1; j < cells.length; j++) {
          const path = Pathfinder.findPath(grid, cells[i], cells[j]);
          if (!path) continue;
          if (
            !best ||
            path.turns < best.path.turns ||
            (path.turns === best.path.turns && path.length < best.path.length)
          ) {
            best = { a: cells[i], b: cells[j], path };
            // 已经找到相邻直连对，直接返回最优提示
            if (best.path.turns === 0 && best.path.length === 1) {
              return best;
            }
          }
        }
      }
    }
    return best;
  }

  /**
   * 判断棋盘是否处于死局（仍有方块但不存在任何可消除组合）。
   */
  function isDeadlock(grid) {
    if (countRemaining(grid) === 0) return false;
    return findHint(grid) === null;
  }

  /**
   * 构造性兜底：若随机打乱多次仍无解（极罕见的残局棋盘），
   * 在当前非空位置中找一对几何上可连通的位置，将某对相同图案放入其中，确保一定有解。
   */
  function ensureSolvableDeterministically(grid, occupiedPositions, values, rng) {
    // 在 occupiedPositions 中找任意一对在当前占位几何下可 ≤2 折连通的位置
    let connectableSlots = null;
    for (let i = 0; i < occupiedPositions.length && !connectableSlots; i++) {
      for (let j = i + 1; j < occupiedPositions.length; j++) {
        const p = Pathfinder.findPath(
          grid,
          occupiedPositions[i],
          occupiedPositions[j],
          { ignoreType: true }
        );
        if (p) {
          connectableSlots = [i, j];
          break;
        }
      }
    }

    if (!connectableSlots) {
      return false;
    }

    // 找出任意一对相同的图案值
    const counts = new Map();
    let pairVal = null;
    for (const v of values) {
      counts.set(v, (counts.get(v) || 0) + 1);
      if (counts.get(v) >= 2) {
        pairVal = v;
        break;
      }
    }
    if (pairVal === null) return false;

    // 取出这两个相同图案，其余随机填入剩余格
    const remainingVals = [];
    let removed = 0;
    for (const v of values) {
      if (v === pairVal && removed < 2) {
        removed++;
      } else {
        remainingVals.push(v);
      }
    }
    shuffleArray(remainingVals, rng);

    const [slotA, slotB] = connectableSlots;
    let rIdx = 0;
    for (let idx = 0; idx < occupiedPositions.length; idx++) {
      const pos = occupiedPositions[idx];
      if (idx === slotA || idx === slotB) {
        grid[pos.r][pos.c] = pairVal;
      } else {
        grid[pos.r][pos.c] = remainingVals[rIdx++];
      }
    }
    return findHint(grid) !== null;
  }

  /**
   * 按优先级与随机性抽选本关使用的图案列表：
   * - tier 2（如库洛米、美乐蒂等核心特色角色）优先保证入选
   * - tier 1（高辨识度装饰道具）按合理比例随机混入，避免满屏都是近似 Kitty 变体
   * - 其余名额在剩余池中随机抽取，确保每关组合不重样
   */
  function selectIconsForLevel({ iconIds, iconEntries, kindsCount, rng }) {
    if (!Array.isArray(iconEntries) || iconEntries.length === 0) {
      return shuffleArray(iconIds.slice(), rng).slice(0, kindsCount);
    }

    const tier2 = shuffleArray(iconEntries.filter((e) => (e.priority || 0) >= 2).map((e) => e.id), rng);
    const tier1 = shuffleArray(iconEntries.filter((e) => (e.priority || 0) === 1).map((e) => e.id), rng);
    const tier0 = shuffleArray(iconEntries.filter((e) => (e.priority || 0) <= 0).map((e) => e.id), rng);

    const chosen = [];
    // 1. 优先保证库洛米、美乐蒂等核心特色角色出现
    for (const id of tier2) {
      if (chosen.length < kindsCount) chosen.push(id);
    }

    // 2. 至少保证约 45% 的剩余名额来自高辨识度非 Kitty 装饰图案，提升视觉区分度
    const remainAfterTier2 = kindsCount - chosen.length;
    const minDistinct = Math.min(tier1.length, Math.ceil(remainAfterTier2 * 0.45));
    for (let i = 0; i < minDistinct && chosen.length < kindsCount; i++) {
      chosen.push(tier1[i]);
    }

    // 3. 剩余名额从尚未入选的 tier1 + tier0 池中完全随机抽取，避免每局雷同
    const restPool = shuffleArray(tier1.slice(minDistinct).concat(tier0), rng);
    for (const id of restPool) {
      if (chosen.length < kindsCount) chosen.push(id);
    }

    return chosen;
  }

  /**
   * 生成开局棋盘（支持矩形全铺与异形镂空 Mask 掩码）：
   * - 若传入 mask（rows × cols 的 0/1 二维矩阵或字符串行数组），仅在 1 的位置放牌，0 保持为 null 镂空
   * - 有效放牌格总数必须为偶数
   * - 每种图案成对出现（偶数次，至少出现 2 次）
   * - 随机打乱并保证至少存在一对可消除组合
   */
  function generateBoard({
    rows = 8,
    cols = 10,
    iconIds,
    iconEntries = null,
    iconKinds,
    mask = null,
    maxRetries = 120,
    rng = Math.random,
  }) {
    let effRows = rows;
    let effCols = cols;
    const positions = [];

    if (Array.isArray(mask) && mask.length > 0) {
      effRows = mask.length;
      effCols = Array.isArray(mask[0]) ? mask[0].length : String(mask[0]).trim().length;
      for (let r = 1; r <= effRows; r++) {
        const rowDef = mask[r - 1];
        for (let c = 1; c <= effCols; c++) {
          const cellVal = Array.isArray(rowDef) ? rowDef[c - 1] : Number(String(rowDef).trim()[c - 1]);
          if (cellVal === 1 || cellVal === true) {
            positions.push({ r, c });
          }
        }
      }
    } else {
      for (let r = 1; r <= effRows; r++) {
        for (let c = 1; c <= effCols; c++) {
          positions.push({ r, c });
        }
      }
    }

    const totalCells = positions.length;
    if (totalCells <= 0 || totalCells % 2 !== 0) {
      throw new Error(`棋盘有效方块总数必须为偶数，当前为 ${effRows}×${effCols} 有效 ${totalCells} 格`);
    }

    const effectiveIds = Array.isArray(iconIds) && iconIds.length > 0
      ? iconIds
      : Array.isArray(iconEntries)
        ? iconEntries.map((e) => e.id)
        : [];
    if (effectiveIds.length === 0) {
      throw new Error('iconIds 不能为空');
    }

    const totalPairs = totalCells / 2;
    const kindsCount = Math.max(
      1,
      Math.min(iconKinds || effectiveIds.length, effectiveIds.length, totalPairs)
    );

    const pool = selectIconsForLevel({
      iconIds: effectiveIds,
      iconEntries,
      kindsCount,
      rng,
    });

    // 成对生成：先保证每种选中的图案至少出现 1 对（2 次），剩余对数循环均匀分配（始终偶数次）
    const tiles = [];
    for (let p = 0; p < totalPairs; p++) {
      const iconId = pool[p % pool.length];
      tiles.push(iconId, iconId);
    }

    const grid = createEmptyGrid(effRows, effCols);

    for (let attempt = 0; attempt < maxRetries; attempt++) {
      shuffleArray(tiles, rng);
      for (let i = 0; i < positions.length; i++) {
        const { r, c } = positions[i];
        grid[r][c] = tiles[i];
      }
      if (findHint(grid) !== null) {
        return grid;
      }
    }

    ensureSolvableDeterministically(grid, positions, tiles, rng);
    return grid;
  }

  /**
   * 重排当前棋盘上所有剩余方块：
   * - 保持占用位置集合不变
   * - 保持图案种类和各自数量完全不变
   * - 保证重排后至少存在一对可消除组合
   */
  function shuffleRemaining(grid, { maxRetries = 120, rng = Math.random } = {}) {
    const positions = [];
    const values = [];

    for (let r = 1; r < grid.length - 1; r++) {
      for (let c = 1; c < grid[0].length - 1; c++) {
        if (grid[r][c] !== null) {
          positions.push({ r, c });
          values.push(grid[r][c]);
        }
      }
    }

    if (positions.length < 2) {
      return { shuffled: false, solvable: positions.length === 0 };
    }

    const snapshot = values.slice();
    let changed = false;

    for (let attempt = 0; attempt < maxRetries; attempt++) {
      shuffleArray(values, rng);
      for (let i = 0; i < positions.length; i++) {
        const { r, c } = positions[i];
        grid[r][c] = values[i];
      }
      if (findHint(grid) !== null) {
        // 如果只有 2 个相同方块，位置不变也是合法的；更多方块时尽量避免与原布局完全一致
        const isSameLayout = values.every((v, idx) => v === snapshot[idx]);
        if (!isSameLayout || positions.length <= 2 || attempt >= 10) {
          changed = true;
          break;
        }
      }
    }

    if (!changed && findHint(grid) === null) {
      ensureSolvableDeterministically(grid, positions, values, rng);
    }

    return {
      shuffled: true,
      solvable: findHint(grid) !== null,
    };
  }

  /**
   * 消除一对坐标位置的方块。
   */
  function removePair(grid, a, b) {
    grid[a.r][a.c] = null;
    grid[b.r][b.c] = null;
  }

  /**
   * QQ 连连看可选“方块平移”模式：
   * 消除后将棋盘内部（不含外围空圈）的所有方块按指定方向紧凑平移。
   * direction: 'left' | 'right' | 'down' | 'up'
   */
  function applyShift(grid, direction) {
    if (!direction) return false;
    const rows = grid.length - 2;
    const cols = grid[0].length - 2;
    let moved = false;

    if (direction === 'left' || direction === 'right') {
      for (let r = 1; r <= rows; r++) {
        const vals = [];
        for (let c = 1; c <= cols; c++) {
          if (grid[r][c] !== null) vals.push(grid[r][c]);
        }
        const nextRow = new Array(cols).fill(null);
        if (direction === 'left') {
          for (let i = 0; i < vals.length; i++) nextRow[i] = vals[i];
        } else {
          const offset = cols - vals.length;
          for (let i = 0; i < vals.length; i++) nextRow[offset + i] = vals[i];
        }
        for (let c = 1; c <= cols; c++) {
          if (grid[r][c] !== nextRow[c - 1]) moved = true;
          grid[r][c] = nextRow[c - 1];
        }
      }
    } else if (direction === 'up' || direction === 'down') {
      for (let c = 1; c <= cols; c++) {
        const vals = [];
        for (let r = 1; r <= rows; r++) {
          if (grid[r][c] !== null) vals.push(grid[r][c]);
        }
        const nextCol = new Array(rows).fill(null);
        if (direction === 'up') {
          for (let i = 0; i < vals.length; i++) nextCol[i] = vals[i];
        } else {
          const offset = rows - vals.length;
          for (let i = 0; i < vals.length; i++) nextCol[offset + i] = vals[i];
        }
        for (let r = 1; r <= rows; r++) {
          if (grid[r][c] !== nextCol[r - 1]) moved = true;
          grid[r][c] = nextCol[r - 1];
        }
      }
    }

    return moved;
  }

  /**
   * 找出一对随机的同图案方块（供「炸弹」道具使用，不受路径连通限制）。
   */
  function findRandomSamePair(grid, rng = Math.random) {
    const groups = new Map();
    for (let r = 1; r < grid.length - 1; r++) {
      for (let c = 1; c < grid[0].length - 1; c++) {
        const val = grid[r][c];
        if (val === null) continue;
        if (!groups.has(val)) groups.set(val, []);
        groups.get(val).push({ r, c });
      }
    }

    const candidates = [];
    for (const cells of groups.values()) {
      if (cells.length >= 2) {
        candidates.push(cells);
      }
    }
    if (candidates.length === 0) return null;

    const chosenGroup = candidates[Math.floor(rng() * candidates.length)];
    const shuffled = shuffleArray(chosenGroup.slice(), rng);
    return { a: shuffled[0], b: shuffled[1] };
  }

  return {
    createEmptyGrid,
    countRemaining,
    countByIcon,
    findConnectablePairs,
    findHint,
    isDeadlock,
    generateBoard,
    shuffleRemaining,
    removePair,
    applyShift,
    findRandomSamePair,
  };
});

/**
 * QQ 连连看核心路径算法模块。
 *
 * 约定：
 * - grid 为带外围 1 圈空位的二维数组，尺寸为 (rows + 2) × (cols + 2)
 * - 空位为 null（或 0 / undefined），有方块处为非零 iconId
 * - 外圈索引 r = 0、r = totalRows - 1、c = 0、c = totalCols - 1 恒为空位，支持绕棋盘外侧连线
 * - 规则：只能经过空位、最多 3 段直线（最多 2 个拐弯）、起点与终点为目标方块本身
 * - 策略：若存在多条可行路径，优先选拐弯数最少，其次选总长度（曼哈顿距离）最短
 */
(function (root, factory) {
  const exported = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = exported;
  } else {
    root.LLK = root.LLK || {};
    root.LLK.Pathfinder = exported;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
  function isEmptyCell(grid, r, c) {
    if (r < 0 || r >= grid.length) return false;
    if (c < 0 || c >= grid[0].length) return false;
    const val = grid[r][c];
    return val === null || val === undefined || val === 0;
  }

  function isInBounds(grid, r, c) {
    return (
      Array.isArray(grid) &&
      grid.length > 0 &&
      r >= 0 &&
      r < grid.length &&
      c >= 0 &&
      c < grid[0].length
    );
  }

  /**
   * 判断同一行或同一列的两点之间（不含两端点本身）是否全部为空位。
   * 畅通时返回两点间的曼哈顿距离，被阻挡或不在同行同列时返回 -1。
   */
  function clearLineLength(grid, r1, c1, r2, c2) {
    if (r1 === r2 && c1 === c2) return 0;
    if (r1 === r2) {
      const step = c1 < c2 ? 1 : -1;
      for (let c = c1 + step; c !== c2; c += step) {
        if (!isEmptyCell(grid, r1, c)) return -1;
      }
      return Math.abs(c2 - c1);
    }
    if (c1 === c2) {
      const step = r1 < r2 ? 1 : -1;
      for (let r = r1 + step; r !== r2; r += step) {
        if (!isEmptyCell(grid, r, c1)) return -1;
      }
      return Math.abs(r2 - r1);
    }
    return -1;
  }

  /**
   * 查找两个方块之间的最优连接路径（最多 2 折）。
   *
   * @param {Array<Array<number|null>>} grid - 带外圈空位的棋盘矩阵
   * @param {{r: number, c: number}} start - 起点坐标
   * @param {{r: number, c: number}} end - 终点坐标
   * @param {{ignoreType?: boolean}} [options] - 可选参数，测试纯连通性时可传 ignoreType: true
   * @returns {{points: Array<{r: number, c: number}>, turns: number, length: number} | null}
   */
  function findPath(grid, start, end, options = {}) {
    if (!start || !end) return null;
    const { r: r1, c: c1 } = start;
    const { r: r2, c: c2 } = end;

    if (!isInBounds(grid, r1, c1) || !isInBounds(grid, r2, c2)) return null;
    if (r1 === r2 && c1 === c2) return null;

    const val1 = grid[r1][c1];
    const val2 = grid[r2][c2];
    if (isEmptyCell(grid, r1, c1) || isEmptyCell(grid, r2, c2)) return null;
    if (!options.ignoreType && val1 !== val2) return null;

    const totalRows = grid.length;
    const totalCols = grid[0].length;

    // 1. 零折（直连）：同行或同列且中间无阻挡（含相邻方块）
    const straightLen = clearLineLength(grid, r1, c1, r2, c2);
    if (straightLen >= 0) {
      return {
        points: [
          { r: r1, c: c1 },
          { r: r2, c: c2 },
        ],
        turns: 0,
        length: straightLen,
      };
    }

    // 2. 一折（L 型）：仅有两个候选拐点 (r1, c2) 与 (r2, c1)
    if (r1 !== r2 && c1 !== c2) {
      const candidates = [
        { r: r1, c: c2 },
        { r: r2, c: c1 },
      ];
      for (const corner of candidates) {
        if (!isEmptyCell(grid, corner.r, corner.c)) continue;
        const l1 = clearLineLength(grid, r1, c1, corner.r, corner.c);
        if (l1 < 0) continue;
        const l2 = clearLineLength(grid, corner.r, corner.c, r2, c2);
        if (l2 < 0) continue;
        return {
          points: [
            { r: r1, c: c1 },
            corner,
            { r: r2, c: c2 },
          ],
          turns: 1,
          length: l1 + l2,
        };
      }
    }

    // 3. 两折（U 型 / Z 型）：枚举所有水平桥接行与垂直桥接列，选取总长度最短者
    let bestTwoTurn = null;

    // 3a. 垂直-水平-垂直（桥接行 r，需满足 c1 !== c2 且 r 不同于 r1、r2）
    if (c1 !== c2) {
      for (let r = 0; r < totalRows; r++) {
        if (r === r1 || r === r2) continue;
        if (!isEmptyCell(grid, r, c1) || !isEmptyCell(grid, r, c2)) continue;

        const l1 = clearLineLength(grid, r1, c1, r, c1);
        if (l1 < 0) continue;
        const l2 = clearLineLength(grid, r, c1, r, c2);
        if (l2 < 0) continue;
        const l3 = clearLineLength(grid, r, c2, r2, c2);
        if (l3 < 0) continue;

        const totalLen = l1 + l2 + l3;
        if (!bestTwoTurn || totalLen < bestTwoTurn.length) {
          bestTwoTurn = {
            points: [
              { r: r1, c: c1 },
              { r, c: c1 },
              { r, c: c2 },
              { r: r2, c: c2 },
            ],
            turns: 2,
            length: totalLen,
          };
        }
      }
    }

    // 3b. 水平-垂直-水平（桥接列 c，需满足 r1 !== r2 且 c 不同于 c1、c2）
    if (r1 !== r2) {
      for (let c = 0; c < totalCols; c++) {
        if (c === c1 || c === c2) continue;
        if (!isEmptyCell(grid, r1, c) || !isEmptyCell(grid, r2, c)) continue;

        const l1 = clearLineLength(grid, r1, c1, r1, c);
        if (l1 < 0) continue;
        const l2 = clearLineLength(grid, r1, c, r2, c);
        if (l2 < 0) continue;
        const l3 = clearLineLength(grid, r2, c, r2, c2);
        if (l3 < 0) continue;

        const totalLen = l1 + l2 + l3;
        if (!bestTwoTurn || totalLen < bestTwoTurn.length) {
          bestTwoTurn = {
            points: [
              { r: r1, c: c1 },
              { r: r1, c },
              { r: r2, c },
              { r: r2, c: c2 },
            ],
            turns: 2,
            length: totalLen,
          };
        }
      }
    }

    return bestTwoTurn;
  }

  return {
    isEmptyCell,
    clearLineLength,
    findPath,
  };
});

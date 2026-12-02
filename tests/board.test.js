const test = require('node:test');
const assert = require('node:assert/strict');
const {
  createEmptyGrid,
  countRemaining,
  countByIcon,
  findHint,
  isDeadlock,
  generateBoard,
  shuffleRemaining,
  removePair,
  applyShift,
  findRandomSamePair,
} = require('../src/board.js');
const { findPath } = require('../src/pathfinder.js');
const { GAME_CONFIG, getLevelBoardShape } = require('../src/config.js');

/**
 * 可复现伪随机数生成器（LCG），确保单元测试稳定可复现。
 */
function makeRng(seed = 123456) {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

test('开局棋盘生成：总数为偶数、每种图案均为偶数、外圈全空且必有解', () => {
  const iconIds = Array.from({ length: 21 }, (_, i) => i + 1);
  const configs = [
    { rows: 8, cols: 10, iconKinds: 10 },
    { rows: 7, cols: 10, iconKinds: 14 },
    { rows: 8, cols: 10, iconKinds: 21 },
    { rows: 4, cols: 4, iconKinds: 3 },
  ];

  configs.forEach((cfg, idx) => {
    const grid = generateBoard({
      ...cfg,
      iconIds,
      rng: makeRng(1000 + idx),
    });

    assert.equal(grid.length, cfg.rows + 2);
    assert.equal(grid[0].length, cfg.cols + 2);

    // 验证外圈全部为 null
    for (let c = 0; c < cfg.cols + 2; c++) {
      assert.equal(grid[0][c], null);
      assert.equal(grid[cfg.rows + 1][c], null);
    }
    for (let r = 0; r < cfg.rows + 2; r++) {
      assert.equal(grid[r][0], null);
      assert.equal(grid[r][cfg.cols + 1], null);
    }

    // 验证总数与每种图案出现次数均为偶数
    const remaining = countRemaining(grid);
    assert.equal(remaining, cfg.rows * cfg.cols);
    const counts = countByIcon(grid);
    assert.equal(counts.size, cfg.iconKinds);
    for (const [iconId, cnt] of counts.entries()) {
      assert.equal(cnt % 2, 0, `图案 ${iconId} 数量必须为偶数，实际为 ${cnt}`);
    }

    // 验证开局一定存在可消除组合
    assert.equal(isDeadlock(grid), false);
    assert.ok(findHint(grid), '开局必须有可消除的组合');
  });
});

test('奇数总格子数必须报错', () => {
  assert.throws(() => {
    generateBoard({ rows: 3, cols: 3, iconIds: [1, 2, 3] });
  }, /偶数/);
});

test('死局检测与重排：识别死局，重排后位置集合与图案计数不变且必有解', () => {
  // 构造 2x2 经典死局：[[1, 2], [2, 1]]
  const grid = createEmptyGrid(2, 2);
  grid[1][1] = 1;
  grid[1][2] = 2;
  grid[2][1] = 2;
  grid[2][2] = 1;

  assert.equal(isDeadlock(grid), true);
  assert.equal(findHint(grid), null);

  const beforeCounts = countByIcon(grid);
  const res = shuffleRemaining(grid, { rng: makeRng(42) });
  assert.equal(res.shuffled, true);
  assert.equal(res.solvable, true);
  assert.equal(isDeadlock(grid), false);
  assert.ok(findHint(grid), '重排后必须存在可消除组合');

  // 检查图案数量未变化
  const afterCounts = countByIcon(grid);
  assert.deepEqual(afterCounts, beforeCounts);
});

test('部分消除后的残局重排：保持空位与占用位不变且保证有解', () => {
  // 构造带空位的 4x4 残局死局：中间 2x2 呈对角交错 [[1,2],[2,1]]，其余为空
  const grid = createEmptyGrid(4, 4);
  grid[2][2] = 1;
  grid[2][3] = 2;
  grid[3][2] = 2;
  grid[3][3] = 1;

  assert.equal(isDeadlock(grid), true);
  const res = shuffleRemaining(grid, { rng: makeRng(99) });
  assert.equal(res.solvable, true);
  assert.equal(isDeadlock(grid), false);

  // 原空位必须保持为空，原占用的 4 格必须仍有方块
  assert.equal(countRemaining(grid), 4);
  assert.notEqual(grid[2][2], null);
  assert.notEqual(grid[2][3], null);
  assert.notEqual(grid[3][2], null);
  assert.notEqual(grid[3][3], null);
  assert.equal(grid[1][1], null);
  assert.equal(grid[4][4], null);
});

test('方块平移模式（left / right / down / up）正确聚拢且不越界到外圈', () => {
  const grid = createEmptyGrid(2, 4);
  grid[1][2] = 1;
  grid[1][4] = 2;
  grid[2][1] = 3;
  grid[2][4] = 4;

  // 向左平移
  applyShift(grid, 'left');
  assert.deepEqual(grid[1].slice(1, 5), [1, 2, null, null]);
  assert.deepEqual(grid[2].slice(1, 5), [3, 4, null, null]);

  // 向右平移
  applyShift(grid, 'right');
  assert.deepEqual(grid[1].slice(1, 5), [null, null, 1, 2]);
  assert.deepEqual(grid[2].slice(1, 5), [null, null, 3, 4]);

  // 向下平移
  grid[2][3] = null;
  applyShift(grid, 'down');
  assert.equal(grid[1][3], null);
  assert.equal(grid[2][3], 1);

  // 向上平移
  applyShift(grid, 'up');
  assert.equal(grid[1][3], 1);
  assert.equal(grid[2][3], null);

  // 外圈必须始终为空
  for (let c = 0; c < 6; c++) {
    assert.equal(grid[0][c], null);
    assert.equal(grid[3][c], null);
  }
});

test('炸弹道具可随机找到一对相同图案', () => {
  const grid = createEmptyGrid(2, 2);
  grid[1][1] = 5;
  grid[2][2] = 5;
  const pair = findRandomSamePair(grid, makeRng(7));
  assert.ok(pair);
  assert.equal(grid[pair.a.r][pair.a.c], 5);
  assert.equal(grid[pair.b.r][pair.b.c], 5);
  assert.notDeepEqual(pair.a, pair.b);
});

test('25 套异形镂空关卡模板全量校验：尺寸正确、有效格数为偶数、区间合规、随难度递增、必有解且重排不破坏镂空', () => {
  const shapes = GAME_CONFIG.boardShapes;
  assert.equal(shapes.length, 25, `应内置 25 套异形模板，当前为 ${shapes.length} 套`);

  const iconIds = Array.from({ length: 30 }, (_, i) => i + 1);
  const diffOrder = ['easy', 'normal', 'hard'];
  const countRanges = {
    easy: [48, 52],
    normal: [58, 62],
    hard: [66, 72],
  };

  shapes.forEach((shape, sIdx) => {
    const countsByDiff = {};

    diffOrder.forEach((diffId, dIdx) => {
      const parsed = getLevelBoardShape(diffId, sIdx + 1, GAME_CONFIG);
      assert.ok(parsed, `${shape.id}/${diffId} 模板不应为空`);
      assert.equal(parsed.id, shape.id);
      assert.equal(parsed.rows, 8);
      assert.equal(parsed.cols, 10);
      assert.equal(parsed.tileCount % 2, 0, `${shape.name}(${diffId}) 有效格数必须为偶数`);
      assert.ok(parsed.tileCount < 80, `${shape.name}(${diffId}) 必须包含镂空位`);
      const [minC, maxC] = countRanges[diffId];
      assert.ok(
        parsed.tileCount >= minC && parsed.tileCount <= maxC,
        `${shape.name}(${diffId}) 有效格数 ${parsed.tileCount} 应在 ${minC}~${maxC} 之间`
      );

      const diffCfg = GAME_CONFIG.difficulties[diffId];
      assert.ok(
        parsed.tileCount >= diffCfg.maxKinds * 2,
        `${shape.name}(${diffId}) 有效格数 ${parsed.tileCount} 应满足最高 ${diffCfg.maxKinds} 种图案`
      );
      countsByDiff[diffId] = parsed.tileCount;

      const grid = generateBoard({
        rows: parsed.rows,
        cols: parsed.cols,
        mask: parsed.mask,
        iconIds,
        iconKinds: diffCfg.startKinds,
        rng: makeRng(5000 + sIdx * 31 + dIdx * 7),
      });

      // 校验 0 掩码位置全部为 null，1 掩码位置全部有牌
      assert.equal(countRemaining(grid), parsed.tileCount);
      for (let r = 1; r <= parsed.rows; r++) {
        for (let c = 1; c <= parsed.cols; c++) {
          if (parsed.mask[r - 1][c - 1] === 0) {
            assert.equal(grid[r][c], null, `${shape.name}(${diffId}) 镂空位 (${r},${c}) 必须为 null`);
          } else {
            assert.notEqual(grid[r][c], null, `${shape.name}(${diffId}) 有效位 (${r},${c}) 必须有牌`);
          }
        }
      }

      // 每种图案出现次数为偶数且必有解
      for (const [id, cnt] of countByIcon(grid).entries()) {
        assert.equal(cnt % 2, 0, `${shape.name}(${diffId}) 图案 ${id} 应为偶数`);
      }
      assert.equal(isDeadlock(grid), false);
      assert.ok(findHint(grid));

      // 模拟消除一对后手动重排：绝不把牌填回原镂空 0 位或已消除位，总牌数不变
      const pair = findHint(grid);
      removePair(grid, pair.a, pair.b);
      const occupiedBefore = [];
      for (let r = 1; r <= parsed.rows; r++) {
        for (let c = 1; c <= parsed.cols; c++) {
          if (grid[r][c] !== null) occupiedBefore.push(`${r},${c}`);
        }
      }
      const countsBefore = countByIcon(grid);

      const shuffleRes = shuffleRemaining(grid, { rng: makeRng(8000 + sIdx * 17 + dIdx) });
      assert.equal(shuffleRes.solvable, true);

      const occupiedAfter = [];
      for (let r = 1; r <= parsed.rows; r++) {
        for (let c = 1; c <= parsed.cols; c++) {
          if (parsed.mask[r - 1][c - 1] === 0) {
            assert.equal(grid[r][c], null, `${shape.name}(${diffId}) 重排后镂空位 (${r},${c}) 不得被填牌`);
          }
          if (grid[r][c] !== null) occupiedAfter.push(`${r},${c}`);
        }
      }
      assert.deepEqual(occupiedAfter, occupiedBefore, `${shape.name}(${diffId}) 重排后占位集合必须完全一致`);
      assert.deepEqual(countByIcon(grid), countsBefore, `${shape.name}(${diffId}) 重排后剩余图案计数必须不变`);
    });

    assert.ok(
      countsByDiff.easy < countsByDiff.normal && countsByDiff.normal < countsByDiff.hard,
      `${shape.name} 有效格数应随难度严格递增：easy=${countsByDiff.easy}, normal=${countsByDiff.normal}, hard=${countsByDiff.hard}`
    );
  });
});

test('寻路算法可将镂空 0 区域视作可通行空位，完成穿过镂空区域的 ≤2 折消除', () => {
  // 构造带内部镂空走廊的 4×5 异形棋盘：第 2 行中间 (2,2)-(2,4) 为镂空 0 格
  const grid = createEmptyGrid(4, 5);
  grid[1][1] = 1; grid[1][2] = 9; grid[1][3] = 2; grid[1][4] = 3; grid[1][5] = 4;
  grid[2][1] = 5; /* (2,2)(2,3)(2,4) 镂空为 null */               grid[2][5] = 6;
  grid[3][1] = 7; grid[3][2] = 8; /* (3,3) 镂空 */ grid[3][4] = 8; grid[3][5] = 7;
  grid[4][1] = 1; grid[4][2] = 2; grid[4][3] = 3; grid[4][4] = 9; grid[4][5] = 4;

  // 1) (3,2) 与 (3,4) 隔着镂空位 (3,3) 直线穿过镂空连通（0 折）
  const straightAcrossHole = findPath(grid, { r: 3, c: 2 }, { r: 3, c: 4 });
  assert.ok(straightAcrossHole, '连线必须可直线穿过镂空 0 格');
  assert.equal(straightAcrossHole.turns, 0);

  // 2) (1,2)=9 与 (3,4) 改为 (3,4)=9 测试 2 折穿过内部镂空走廊 (2,2)->(2,4)
  grid[3][4] = 9;
  const twoTurnThroughHole = findPath(grid, { r: 1, c: 2 }, { r: 3, c: 4 });
  assert.ok(twoTurnThroughHole && twoTurnThroughHole.turns === 2, '连线必须可借道内部镂空走廊完成 2 折连通');
});

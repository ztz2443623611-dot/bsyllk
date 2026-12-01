const test = require('node:test');
const assert = require('node:assert/strict');
const { findPath } = require('../src/pathfinder.js');
const { createEmptyGrid } = require('../src/board.js');

/**
 * 辅助：用紧凑字符串数组构建带外圈空位的棋盘（'.' 表示空位，数字字符表示图案 ID）。
 */
function buildGrid(rowsStr) {
  const rows = rowsStr.length;
  const cols = rowsStr[0].length;
  const grid = createEmptyGrid(rows, cols);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const ch = rowsStr[r][c];
      grid[r + 1][c + 1] = ch === '.' ? null : Number(ch);
    }
  }
  return grid;
}

/**
 * 辅助：验证返回的路径是否严格合法（仅经过空位、正交线段、拐弯数 <= 2）。
 */
function assertValidPath(grid, start, end, result) {
  assert.ok(result, '预期存在有效路径');
  const { points, turns, length } = result;
  assert.ok(points.length >= 2);
  assert.deepEqual(points[0], start);
  assert.deepEqual(points[points.length - 1], end);
  assert.equal(turns, points.length - 2);
  assert.ok(turns <= 2, `拐弯数不能超过 2，实际为 ${turns}`);

  let totalLen = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const p1 = points[i];
    const p2 = points[i + 1];
    assert.ok(
      p1.r === p2.r || p1.c === p2.c,
      `线段必须为水平或垂直: (${p1.r},${p1.c}) -> (${p2.r},${p2.c})`
    );
    const dr = Math.sign(p2.r - p1.r);
    const dc = Math.sign(p2.c - p1.c);
    let r = p1.r + dr;
    let c = p1.c + dc;
    while (r !== p2.r || c !== p2.c) {
      assert.equal(grid[r][c], null, `路径中间格 (${r},${c}) 必须为空位`);
      r += dr;
      c += dc;
    }
    // 非起止拐点本身也必须为空位
    if (i > 0) {
      assert.equal(grid[p1.r][p1.c], null, `拐点 (${p1.r},${p1.c}) 必须为空位`);
    }
    totalLen += Math.abs(p2.r - p1.r) + Math.abs(p2.c - p1.c);
  }
  assert.equal(length, totalLen);
}

test('同一行直连（0 折）', () => {
  const grid = buildGrid([
    '1..1',
    '....',
  ]);
  const res = findPath(grid, { r: 1, c: 1 }, { r: 1, c: 4 });
  assertValidPath(grid, { r: 1, c: 1 }, { r: 1, c: 4 }, res);
  assert.equal(res.turns, 0);
  assert.equal(res.length, 3);
});

test('同一列直连（0 折）', () => {
  const grid = buildGrid([
    '1.',
    '..',
    '..',
    '1.',
  ]);
  const res = findPath(grid, { r: 1, c: 1 }, { r: 4, c: 1 });
  assertValidPath(grid, { r: 1, c: 1 }, { r: 4, c: 1 }, res);
  assert.equal(res.turns, 0);
  assert.equal(res.length, 3);
});

test('相邻方块直连（水平与垂直，0 折，长度 1）', () => {
  const grid = buildGrid([
    '11',
    '2.',
    '2.',
  ]);
  const resH = findPath(grid, { r: 1, c: 1 }, { r: 1, c: 2 });
  assertValidPath(grid, { r: 1, c: 1 }, { r: 1, c: 2 }, resH);
  assert.equal(resH.turns, 0);
  assert.equal(resH.length, 1);

  const resV = findPath(grid, { r: 2, c: 1 }, { r: 3, c: 1 });
  assertValidPath(grid, { r: 2, c: 1 }, { r: 3, c: 1 }, resV);
  assert.equal(resV.turns, 0);
  assert.equal(resV.length, 1);
});

test('一个弯（L 型 1 折）', () => {
  const grid = buildGrid([
    '19..',
    '...1',
  ]);
  const res = findPath(grid, { r: 1, c: 1 }, { r: 2, c: 4 });
  assertValidPath(grid, { r: 1, c: 1 }, { r: 2, c: 4 }, res);
  assert.equal(res.turns, 1);
  // (1,4) 被 (1,2) 挡住，所以只能走 (2,1) 拐点
  assert.deepEqual(res.points[1], { r: 2, c: 1 });
});

test('两个弯（棋盘内部 Z 型 / U 型 2 折）', () => {
  const grid = buildGrid([
    '99999',
    '91.99',
    '99.19',
    '99999',
  ]);
  const res = findPath(grid, { r: 2, c: 2 }, { r: 3, c: 4 });
  assertValidPath(grid, { r: 2, c: 2 }, { r: 3, c: 4 }, res);
  assert.equal(res.turns, 2);
  assert.deepEqual(res.points, [
    { r: 2, c: 2 },
    { r: 2, c: 3 },
    { r: 3, c: 3 },
    { r: 3, c: 4 },
  ]);
});

test('必须绕棋盘外圈空位连通（上/下/左/右外圈）', () => {
  // 顶边两个 1 中间全被 9 挡住，只能绕 r=0 上外圈
  const gridTop = buildGrid([
    '1991',
    '9999',
  ]);
  const resTop = findPath(gridTop, { r: 1, c: 1 }, { r: 1, c: 4 });
  assertValidPath(gridTop, { r: 1, c: 1 }, { r: 1, c: 4 }, resTop);
  assert.equal(resTop.turns, 2);
  assert.equal(resTop.points[1].r, 0);
  assert.equal(resTop.points[2].r, 0);

  // 底边两个 1 中间全被 9 挡住，只能绕 r=rows+1 下外圈
  const gridBot = buildGrid([
    '9999',
    '1991',
  ]);
  const resBot = findPath(gridBot, { r: 2, c: 1 }, { r: 2, c: 4 });
  assertValidPath(gridBot, { r: 2, c: 1 }, { r: 2, c: 4 }, resBot);
  assert.equal(resBot.turns, 2);
  assert.equal(resBot.points[1].r, 3);
  assert.equal(resBot.points[2].r, 3);

  // 左边两个 1 中间被 9 挡住，只能绕 c=0 左外圈
  const gridLeft = buildGrid([
    '19',
    '99',
    '19',
  ]);
  const resLeft = findPath(gridLeft, { r: 1, c: 1 }, { r: 3, c: 1 });
  assertValidPath(gridLeft, { r: 1, c: 1 }, { r: 3, c: 1 }, resLeft);
  assert.equal(resLeft.turns, 2);
  assert.equal(resLeft.points[1].c, 0);
  assert.equal(resLeft.points[2].c, 0);

  // 右边两个 1 中间被 9 挡住，只能绕 c=cols+1 右外圈
  const gridRight = buildGrid([
    '91',
    '99',
    '91',
  ]);
  const resRight = findPath(gridRight, { r: 1, c: 2 }, { r: 3, c: 2 });
  assertValidPath(gridRight, { r: 1, c: 2 }, { r: 3, c: 2 }, resRight);
  assert.equal(resRight.turns, 2);
  assert.equal(resRight.points[1].c, 3);
  assert.equal(resRight.points[2].c, 3);
});

test('被完全包围挡住无法连通', () => {
  const grid = buildGrid([
    '9999',
    '9199',
    '9999',
    '9919',
  ]);
  const res = findPath(grid, { r: 2, c: 2 }, { r: 4, c: 3 });
  assert.equal(res, null);
});

test('拐弯数必须超过 2（至少需要 3 折）的情况必须判为不可连', () => {
  // 经典的 2x2 对角棋盘死局：即使有外围空圈，(1,1) 到 (2,2) 最少也要 3 折
  const gridDiag = buildGrid([
    '12',
    '21',
  ]);
  assert.equal(findPath(gridDiag, { r: 1, c: 1 }, { r: 2, c: 2 }), null);
  assert.equal(findPath(gridDiag, { r: 1, c: 2 }, { r: 2, c: 1 }), null);

  // 迷宫型需要 3 折才能绕过去的路径
  const gridMaze = buildGrid([
    '99999',
    '91.99',
    '99.99',
    '99..9',
    '99919',
  ]);
  // (2,2)->(2,3)->(4,3)->(4,4)->(5,4) 需要 3 折
  assert.equal(findPath(gridMaze, { r: 2, c: 2 }, { r: 5, c: 4 }), null);
});

test('起点与终点相同、空位或不同图案必须判为不可连', () => {
  const grid = buildGrid([
    '12',
    '.1',
  ]);
  assert.equal(findPath(grid, { r: 1, c: 1 }, { r: 1, c: 1 }), null);
  assert.equal(findPath(grid, { r: 1, c: 1 }, { r: 1, c: 2 }), null);
  assert.equal(findPath(grid, { r: 2, c: 1 }, { r: 2, c: 2 }), null);
});

test('多条可行路径时，优先选转弯最少、其次选总长度最短', () => {
  // (1,1) 与 (2,2) 在空旷区：既可 1 折（长2），也可 2 折（绕外圈长4），必须选 1 折
  const grid1 = buildGrid([
    '1.',
    '.1',
  ]);
  const res1 = findPath(grid1, { r: 1, c: 1 }, { r: 2, c: 2 });
  assert.equal(res1.turns, 1);
  assert.equal(res1.length, 2);

  // 同行两块被挡住，上方第 1 行空、下方有多行空，需选最近的那条 2 折路径
  const grid2 = buildGrid([
    '....',
    '1991',
    '....',
    '....',
  ]);
  const res2 = findPath(grid2, { r: 2, c: 1 }, { r: 2, c: 4 });
  assertValidPath(grid2, { r: 2, c: 1 }, { r: 2, c: 4 }, res2);
  assert.equal(res2.turns, 2);
  // 走 r=1 或 r=3 长度都是 1+3+1=5，绝不能绕去 r=0（长7）或 r=5（长9）
  assert.equal(res2.length, 5);
});

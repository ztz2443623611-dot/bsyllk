const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  GAME_CONFIG,
  getLevelParams,
  getLevelShiftDirection,
} = require('../src/config.js');
const Board = require('../src/board.js');

const iconsJson = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, '../assets/icons.json'), 'utf8')
);
const ALL_ICONS = iconsJson.icons;

function makeRng(seed = 777) {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

test('三档难度曲线：图案种类、上限、初始时间与下限完全符合配置', () => {
  const total = ALL_ICONS.length;
  assert.ok(total >= 27, `统一图案库应至少涵盖困难上限 27 种，当前 ${total} 种`);

  // 简单：9->21 (+2/关)，240s->120s (-10s/关)
  assert.deepEqual(
    { k: getLevelParams('easy', 1, total).iconKinds, t: getLevelParams('easy', 1, total).timeSeconds },
    { k: 9, t: 240 }
  );
  assert.deepEqual(
    { k: getLevelParams('easy', 2, total).iconKinds, t: getLevelParams('easy', 2, total).timeSeconds },
    { k: 11, t: 230 }
  );
  assert.deepEqual(
    { k: getLevelParams('easy', 7, total).iconKinds, t: getLevelParams('easy', 7, total).timeSeconds },
    { k: 21, t: 180 }
  );
  assert.deepEqual(
    { k: getLevelParams('easy', 25, total).iconKinds, t: getLevelParams('easy', 25, total).timeSeconds },
    { k: 21, t: 120 }
  );

  // 普通：12->24 (+2/关)，180s->90s (-10s/关)
  assert.deepEqual(
    { k: getLevelParams('normal', 1, total).iconKinds, t: getLevelParams('normal', 1, total).timeSeconds },
    { k: 12, t: 180 }
  );
  assert.deepEqual(
    { k: getLevelParams('normal', 3, total).iconKinds, t: getLevelParams('normal', 3, total).timeSeconds },
    { k: 16, t: 160 }
  );
  assert.deepEqual(
    { k: getLevelParams('normal', 10, total).iconKinds, t: getLevelParams('normal', 10, total).timeSeconds },
    { k: 24, t: 90 }
  );
  assert.deepEqual(
    { k: getLevelParams('normal', 30, total).iconKinds, t: getLevelParams('normal', 30, total).timeSeconds },
    { k: 24, t: 90 }
  );

  // 困难：15->27 (+2/关)，150s->60s (-10s/关)
  assert.deepEqual(
    { k: getLevelParams('hard', 1, total).iconKinds, t: getLevelParams('hard', 1, total).timeSeconds },
    { k: 15, t: 150 }
  );
  assert.deepEqual(
    { k: getLevelParams('hard', 7, total).iconKinds, t: getLevelParams('hard', 7, total).timeSeconds },
    { k: 27, t: 90 }
  );
  assert.deepEqual(
    { k: getLevelParams('hard', 10, total).iconKinds, t: getLevelParams('hard', 10, total).timeSeconds },
    { k: 27, t: 60 }
  );
  assert.deepEqual(
    { k: getLevelParams('hard', 50, total).iconKinds, t: getLevelParams('hard', 50, total).timeSeconds },
    { k: 27, t: 60 }
  );
});

test('图案种类绝不超过图案库实际总数，时间绝不低于下限', () => {
  const smallLibraryCount = 16;
  for (const diffId of ['easy', 'normal', 'hard']) {
    const diff = GAME_CONFIG.difficulties[diffId];
    for (let lv = 1; lv <= 20; lv++) {
      const p = getLevelParams(diffId, lv, smallLibraryCount);
      assert.ok(p.iconKinds <= smallLibraryCount, `${diffId} L${lv} 图案数不应超过库总数`);
      assert.ok(p.iconKinds <= diff.maxKinds, `${diffId} L${lv} 图案数不应超过难度上限`);
      assert.ok(p.timeSeconds >= diff.minTime, `${diffId} L${lv} 时间不应低于下限`);
    }
  }
});

test('优先角色（库洛米、美乐蒂）每关必出、每种图案均为偶数且 >= 2、每局随机不重复', () => {
  const coreIds = ALL_ICONS.filter((i) => i.priority === 2).map((i) => i.id);
  assert.ok(coreIds.length >= 2, '图案库中应包含库洛米和美乐蒂作为优先角色');

  const sets = [];
  for (let seed = 1; seed <= 6; seed++) {
    const grid = Board.generateBoard({
      rows: 8,
      cols: 10,
      iconEntries: ALL_ICONS,
      iconKinds: 12,
      rng: makeRng(seed * 997),
    });

    const counts = Board.countByIcon(grid);
    assert.equal(counts.size, 12);
    assert.equal(Board.countRemaining(grid), 80);

    for (const coreId of coreIds) {
      assert.ok(counts.has(coreId), `核心角色 id=${coreId} 必须出现在本关`);
    }
    for (const [id, cnt] of counts.entries()) {
      assert.equal(cnt % 2, 0, `图案 ${id} 必须为偶数次`);
      assert.ok(cnt >= 2, `图案 ${id} 至少出现 2 次`);
    }
    sets.push([...counts.keys()].sort((a, b) => a - b).join(','));
  }

  // 确认不同随机种子抽出的图案组合存在随机差异
  const uniqueCombos = new Set(sets);
  assert.ok(uniqueCombos.size >= 3, '不同局次抽取的图案组合应具备随机性');
});

test('第 2 章（第 11 关）起自动开启方块平移模式', () => {
  assert.equal(getLevelShiftDirection(1, false), null);
  assert.equal(getLevelShiftDirection(10, false), null);
  assert.equal(getLevelShiftDirection(11, false), 'left');
  assert.equal(getLevelShiftDirection(12, false), 'down');
  assert.equal(getLevelShiftDirection(13, false), 'right');
  assert.equal(getLevelShiftDirection(14, false), 'up');
});

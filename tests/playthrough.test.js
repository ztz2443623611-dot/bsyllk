const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { GameController } = require('../src/game.js');
const {
  GAME_CONFIG,
  getLevelParams,
  getDifficultyItems,
  getHighScoreStorageKey,
} = require('../src/config.js');
const Board = require('../src/board.js');

const ALL_ICONS = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, '../assets/icons.json'), 'utf8')
).icons;

function makeRng(seed = 2026) {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function makeMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
  };
}

for (const [idx, diffId] of ['easy', 'normal', 'hard'].entries()) {
  test(`自动化完整通关 3 关（难度：${diffId}，含图案曲线、倒计时、连击、道具与下一关预览）`, async () => {
    let fakeNow = 10000;
    const storage = makeMemoryStorage();
    const clears = [];
    const combos = [];

    const controller = new GameController({
      config: GAME_CONFIG,
      storage,
      nowFn: () => fakeNow,
      rng: makeRng(3000 + idx * 101),
      callbacks: {
        onLevelClear: (info) => clears.push(info),
        onCombo: (info) => combos.push(info),
      },
    });

    controller.setIconLibrary(ALL_ICONS, { difficultyId: diffId });

    for (let lv = 1; lv <= 3; lv++) {
      const expected = getLevelParams(diffId, lv, ALL_ICONS.length);
      assert.equal(controller.level, lv);
      assert.equal(controller.difficultyId, diffId);
      assert.equal(controller.currentIconKinds, expected.iconKinds);
      assert.equal(controller.levelInitialTime, expected.timeSeconds);
      assert.equal(Board.countByIcon(controller.grid).size, expected.iconKinds);
      assert.equal(Board.countRemaining(controller.grid), expected.tileCount);
      assert.ok(expected.tileCount % 2 === 0 && expected.tileCount < 80);

      // 第 1 关顺带验证分难度道具配额、提示、取消选中、重排与炸弹道具
      if (lv === 1) {
        const expectedItems = getDifficultyItems(diffId, GAME_CONFIG);
        assert.deepEqual(controller.items, expectedItems);

        const hint = controller.useHint();
        assert.ok(hint);
        assert.equal(controller.items.hint, expectedItems.hint - 1);

        const sel = await controller.handleTileClick(hint.a);
        assert.equal(sel.status, 'selected');
        const desel = await controller.handleTileClick(hint.a);
        assert.equal(desel.status, 'deselected');

        assert.equal(controller.useShuffle(), true);
        assert.equal(controller.items.shuffle, expectedItems.shuffle - 1);

        const bombRes = await controller.useBomb();
        assert.equal(bombRes.status, 'matched');
        assert.equal(controller.items.bomb, expectedItems.bomb - 1);
      }

      // 完整消除本关所有方块
      let steps = 0;
      while (controller.state === 'playing' && steps < 200) {
        steps++;
        const pair = Board.findHint(controller.grid);
        assert.ok(pair, `${diffId} 第 ${lv} 关第 ${steps} 步不应卡死`);

        fakeNow += 750;
        controller.tick(0.75);

        await controller.handleTileClick(pair.a);
        const res = await controller.handleTileClick(pair.b);
        assert.ok(res.status === 'matched' || res.status === 'cleared');
      }

      assert.equal(controller.state, 'cleared', `${diffId} 第 ${lv} 关应顺利通关`);
      assert.equal(Board.countRemaining(controller.grid), 0);

      const lastClear = clears[clears.length - 1];
      const nextExpected = getLevelParams(diffId, lv + 1, ALL_ICONS.length);
      assert.equal(lastClear.nextLevelParams.iconKinds, nextExpected.iconKinds);
      assert.equal(lastClear.nextLevelParams.timeSeconds, nextExpected.timeSeconds);

      if (lv < 3) {
        controller.nextLevel();
      }
    }

    assert.equal(clears.length, 3);
    assert.ok(combos.length > 10);
    assert.equal(
      Number(storage.getItem(getHighScoreStorageKey(diffId, GAME_CONFIG))),
      controller.highScore
    );
    controller.destroy();
  });
}

test('第 10 关自动开启平移模式并提示一次，且可在平移模式下顺利通关', async () => {
  let fakeNow = 5000;
  const toasts = [];
  const controller = new GameController({
    nowFn: () => fakeNow,
    rng: makeRng(9999),
    callbacks: {
      onToast: (msg) => toasts.push(msg),
    },
  });

  controller.setIconLibrary(ALL_ICONS, { difficultyId: 'normal' });
  controller.startLevel(10);

  assert.equal(controller.shiftDirection, 'left');
  assert.ok(toasts.some((m) => m.includes('第 10 关') && m.includes('平移')));

  // 确认在平移模式下能顺畅消完整个第 10 关，无死局卡死
  let steps = 0;
  while (controller.state === 'playing' && steps < 200) {
    steps++;
    const pair = Board.findHint(controller.grid);
    assert.ok(pair, `第 10 关平移模式第 ${steps} 步应有可消除对`);
    fakeNow += 600;
    await controller.handleTileClick(pair.a);
    await controller.handleTileClick(pair.b);
  }
  assert.equal(controller.state, 'cleared');

  // 进入第 11 关不再重复弹出首次自动平移提示
  const prevToastCount = toasts.filter((m) => m.includes('自动开启方块平移')).length;
  controller.nextLevel();
  const nextToastCount = toasts.filter((m) => m.includes('自动开启方块平移')).length;
  assert.equal(nextToastCount, prevToastCount);
  assert.equal(controller.shiftDirection, 'down');

  controller.destroy();
});

test('超时失败、暂停不扣时、重新开始本关与切换难度重置校验', async () => {
  let fakeNow = 1000;
  let gameOverPayload = null;
  const controller = new GameController({
    nowFn: () => fakeNow,
    rng: makeRng(123),
    callbacks: {
      onGameOver: (info) => {
        gameOverPayload = info;
      },
    },
  });

  controller.setIconLibrary(ALL_ICONS, { difficultyId: 'easy' });
  assert.equal(controller.levelInitialTime, 240);

  const pair = Board.findHint(controller.grid);
  await controller.handleTileClick(pair.a);
  const firstMatch = await controller.handleTileClick(pair.b);
  assert.equal(controller.score, firstMatch.scoreInfo.total);
  assert.ok(controller.score === 10 || controller.score === 40);

  controller.togglePause();
  const pausedLeft = controller.timeLeft;
  controller.tick(50);
  assert.equal(controller.timeLeft, pausedLeft);

  controller.togglePause();
  controller.tick(999);
  assert.equal(controller.state, 'failed');
  assert.ok(gameOverPayload);

  controller.restartLevel();
  assert.equal(controller.state, 'playing');
  assert.equal(controller.score, 0);
  const easyL1 = getLevelParams('easy', 1, ALL_ICONS.length);
  assert.equal(Board.countRemaining(controller.grid), easyL1.tileCount);

  // 切换到困难难度：回到第 1 关、15 种图案 / 150 秒，且有效牌数多于简单难度
  controller.setDifficulty('hard');
  assert.equal(controller.difficultyId, 'hard');
  assert.equal(controller.level, 1);
  assert.equal(controller.currentIconKinds, 15);
  assert.equal(controller.levelInitialTime, 150);
  const hardL1 = getLevelParams('hard', 1, ALL_ICONS.length);
  assert.equal(Board.countRemaining(controller.grid), hardL1.tileCount);
  assert.ok(hardL1.tileCount > easyL1.tileCount);

  controller.destroy();
});

test('15 套异形关卡连续通关验证（含第 15 关巴沙鱼侧影回血局与第 16 关循环）：无死局卡死且全部顺利清空', async () => {
  let fakeNow = 20000;
  const toasts = [];
  const controller = new GameController({
    config: GAME_CONFIG,
    storage: makeMemoryStorage(),
    nowFn: () => fakeNow,
    rng: makeRng(202612),
    callbacks: {
      onToast: (msg) => toasts.push(msg),
    },
  });

  controller.setIconLibrary(ALL_ICONS, { difficultyId: 'normal' });
  const visitedShapes = new Set();

  for (let lv = 1; lv <= 15; lv++) {
    const snap = controller.getSnapshot();
    visitedShapes.add(snap.shapeId);
    assert.ok(snap.shapeName, `第 ${lv} 关应有形状名称`);
    if (lv === 15) {
      assert.equal(snap.shapeId, 'bashayu');
      assert.equal(snap.isRecoveryLevel, true);
    }

    let steps = 0;
    while (controller.state === 'playing' && steps < 200) {
      steps++;
      const pair = Board.findHint(controller.grid);
      assert.ok(pair, `第 ${lv} 关(${snap.shapeName}) 第 ${steps} 步不应死局`);
      fakeNow += 600;
      await controller.handleTileClick(pair.a);
      await controller.handleTileClick(pair.b);
    }
    assert.equal(controller.state, 'cleared', `第 ${lv} 关(${snap.shapeName}) 应顺利清空`);
    assert.equal(Board.countRemaining(controller.grid), 0);

    controller.nextLevel();
  }

  assert.equal(visitedShapes.size, 15, '前 15 关应覆盖全部 15 套不同异形模板');
  assert.equal(controller.getSnapshot().shapeId, 'heart', '第 16 关应回到第 1 套爱心形循环');
  assert.ok(toasts.some((m) => m.includes('第 15 关') && m.includes('巴沙鱼侧影')));
  controller.destroy();
});

test('狂热连击（5连击触发/延长时间封顶10s/1.5倍得分/+1s加时）、巴沙鱼幸运图案暴击与分难度独立最高分', async () => {
  let fakeNow = 50000;
  const storage = makeMemoryStorage();
  const luckyEvents = [];
  const controller = new GameController({
    config: GAME_CONFIG,
    storage,
    nowFn: () => fakeNow,
    rng: makeRng(424242),
    callbacks: {
      onLuckyMatch: (ev) => luckyEvents.push(ev),
    },
  });

  controller.setIconLibrary(ALL_ICONS, { difficultyId: 'hard' });
  assert.deepEqual(controller.items, { hint: 2, shuffle: 2, bomb: 2 });
  assert.ok(controller.luckyIconId !== null);

  // 先扣掉 20 秒，便于验证狂热加时（+3s）
  controller.tick(20);
  assert.equal(controller.timeLeft, 130);

  // 连续在 2200ms 窗口内消除 5 对，触发狂热模式
  for (let i = 1; i <= 5; i++) {
    const pair = Board.findHint(controller.grid);
    assert.ok(pair);
    fakeNow += 500;
    await controller.handleTileClick(pair.a);
    const res = await controller.handleTileClick(pair.b);
    if (i < 5) {
      assert.equal(res.isFever, false);
    } else {
      assert.equal(res.isFever, true);
      assert.equal(res.scoreInfo.feverJustTriggered, true);
      assert.equal(controller.feverTimeLeft, 8);
      // 困难第 5 连击：base=15, comboCount=4 -> bonus=32 -> raw=47 -> floor(47*1.5)=70 (+30 if lucky)
      const expectedBase = Math.floor((15 + 32) * 1.5);
      assert.equal(res.scoreInfo.total, expectedBase + (res.isLucky ? 30 : 0));
    }
  }

  // 狂热期间再连消 3 对，验证延长 +1s 且封顶 10s
  for (let i = 0; i < 3; i++) {
    const pair = Board.findHint(controller.grid);
    assert.ok(pair);
    fakeNow += 400;
    await controller.handleTileClick(pair.a);
    await controller.handleTileClick(pair.b);
  }
  assert.equal(controller.feverTimeLeft, 10);

  // 狂热倒计时结束后自动退出
  controller.tick(10.5);
  assert.equal(controller.feverTimeLeft, 0);
  assert.equal(controller.getSnapshot().isFever, false);

  // 验证分难度独立保存最高分
  const hardBest = controller.highScore;
  assert.ok(hardBest > 0);
  assert.equal(Number(storage.getItem('bestScore_hard')), hardBest);
  assert.equal(storage.getItem('bestScore_easy'), null);

  controller.setDifficulty('easy');
  assert.equal(controller.highScore, 0);
  assert.deepEqual(controller.items, { hint: 4, shuffle: 4, bomb: 3 });

  controller.setDifficulty('hard');
  assert.equal(controller.highScore, hardBest);

  // 验证巴沙鱼回血局（第 15 关）每消一对多 +1s（总计 +3s）
  controller.startLevel(15);
  controller.tick(10);
  const beforeRec = controller.timeLeft;
  const recPair = Board.findHint(controller.grid);
  await controller.handleTileClick(recPair.a);
  await controller.handleTileClick(recPair.b);
  assert.equal(controller.timeLeft, beforeRec + 3);

  controller.destroy();
});

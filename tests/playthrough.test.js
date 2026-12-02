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

test('第 11 关（第 2 章）自动开启平移模式并提示一次，且可在平移模式下顺利通关', async () => {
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
  controller.startLevel(11);

  assert.equal(controller.shiftDirection, 'left');
  assert.ok(toasts.some((m) => m.includes('第 11 关') && m.includes('平移')));

  // 确认在平移模式下能顺畅消完整个第 11 关，无死局卡死
  let steps = 0;
  while (controller.state === 'playing' && steps < 200) {
    steps++;
    const pair = Board.findHint(controller.grid);
    assert.ok(pair, `第 11 关平移模式第 ${steps} 步应有可消除对`);
    fakeNow += 600;
    await controller.handleTileClick(pair.a);
    await controller.handleTileClick(pair.b);
  }
  assert.equal(controller.state, 'cleared');

  // 进入第 12 关不再重复弹出首次自动平移提示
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

test('25 套独立异形关卡连续通关验证（第 1~25 关全覆盖 + 第 50 关全通关荣誉结算与星级评定）', async () => {
  let fakeNow = 20000;
  const toasts = [];
  const clears = [];
  const controller = new GameController({
    config: GAME_CONFIG,
    storage: makeMemoryStorage(),
    nowFn: () => fakeNow,
    rng: makeRng(202612),
    callbacks: {
      onToast: (msg) => toasts.push(msg),
      onLevelClear: (info) => clears.push(info),
    },
  });

  controller.setIconLibrary(ALL_ICONS, { difficultyId: 'normal' });
  const visitedShapes = new Set();

  for (let lv = 1; lv <= 25; lv++) {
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

    if (lv < 25) controller.nextLevel();
  }

  assert.equal(visitedShapes.size, 25, '前 25 关应覆盖全部 25 套独立异形模板');
  assert.ok(toasts.some((m) => m.includes('第 15 关') && m.includes('巴沙鱼侧影')));

  // 验证第 50 关全通关荣誉结算与星级记录
  controller.startLevel(50);
  let steps50 = 0;
  while (controller.state === 'playing' && steps50 < 200) {
    steps50++;
    const pair = Board.findHint(controller.grid);
    fakeNow += 500;
    await controller.handleTileClick(pair.a);
    await controller.handleTileClick(pair.b);
  }
  const finaleInfo = clears[clears.length - 1];
  assert.equal(finaleInfo.level, 50);
  assert.equal(finaleInfo.isAllClearedFinale, true);
  assert.equal(finaleInfo.stars, 3);
  assert.equal(controller.unlockedLevel, 50);
  assert.equal(controller.levelStars['50'], 3);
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

test('无感本地自动存档与读档续玩、异常数据兜底、分难度解锁档案与选关面板逻辑', async () => {
  let fakeNow = 80000;
  const storage = makeMemoryStorage();
  const c1 = new GameController({
    config: GAME_CONFIG,
    storage,
    nowFn: () => fakeNow,
    rng: makeRng(88888),
  });

  c1.setIconLibrary(ALL_ICONS, { difficultyId: 'normal' });
  assert.equal(c1.unlockedLevel, 1);
  assert.deepEqual(c1.clearedLevels, []);

  // 1) 通关第 1 关：自动解锁第 2 关并记录已通关 [1]
  let guard = 0;
  while (c1.state === 'playing' && guard < 200) {
    guard++;
    const pair = Board.findHint(c1.grid);
    fakeNow += 500;
    await c1.handleTileClick(pair.a);
    await c1.handleTileClick(pair.b);
  }
  assert.equal(c1.state, 'cleared');
  assert.equal(c1.unlockedLevel, 2);
  assert.deepEqual(c1.clearedLevels, [1]);

  // 2) 进入第 2 关，消 3 对并使用 1 次提示，模拟中途关闭页面
  c1.nextLevel();
  c1.tick(15);
  c1.useHint();
  for (let i = 0; i < 3; i++) {
    const pair = Board.findHint(c1.grid);
    fakeNow += 600;
    await c1.handleTileClick(pair.a);
    await c1.handleTileClick(pair.b);
  }
  const snapBeforeClose = {
    difficultyId: c1.difficultyId,
    level: c1.level,
    score: c1.score,
    remainingPairs: c1.getSnapshot().remainingPairs,
    items: { ...c1.items },
    luckyIconId: c1.luckyIconId,
    grid: c1.grid.map((r) => r.slice()),
  };
  c1.destroy();

  // 3) 模拟重新打开页面：新建控制器并传 restoreSession: true，自动无感续玩
  const restoreToasts = [];
  const c2 = new GameController({
    config: GAME_CONFIG,
    storage,
    nowFn: () => fakeNow + 5000,
    rng: makeRng(11111),
    callbacks: {
      onToast: (m) => restoreToasts.push(m),
    },
  });
  c2.setIconLibrary(ALL_ICONS, { restoreSession: true });

  assert.equal(c2.difficultyId, snapBeforeClose.difficultyId);
  assert.equal(c2.level, snapBeforeClose.level);
  assert.equal(c2.score, snapBeforeClose.score);
  assert.equal(c2.getSnapshot().remainingPairs, snapBeforeClose.remainingPairs);
  assert.deepEqual(c2.items, snapBeforeClose.items);
  assert.equal(c2.luckyIconId, snapBeforeClose.luckyIconId);
  assert.deepEqual(c2.grid, snapBeforeClose.grid);
  assert.equal(c2.unlockedLevel, 2);
  assert.deepEqual(c2.clearedLevels, [1]);
  assert.ok(restoreToasts.some((m) => m.includes('已自动续上：第 2 关')));

  // 4) 选关校验：重玩已通关的第 1 关成功；点击未解锁第 3 关被拦并弹提示
  assert.equal(c2.selectLevel(1), true);
  assert.equal(c2.level, 1);
  assert.equal(c2.unlockedLevel, 2);
  assert.equal(c2.selectLevel(3), false);
  assert.ok(restoreToasts.some((m) => m.includes('先通关第 2 关解锁哦')));

  // 5) 重开本关不丢解锁进度与最高分
  const prevBest = c2.highScore;
  c2.restartLevel();
  assert.equal(c2.unlockedLevel, 2);
  assert.deepEqual(c2.clearedLevels, [1]);
  assert.equal(c2.highScore, prevBest);

  // 6) 切换难度：困难难度独立档案（初始解锁第 1 关、最高分 0），切回普通难度仍保留解锁第 2 关
  c2.setDifficulty('hard');
  assert.equal(c2.unlockedLevel, 1);
  assert.deepEqual(c2.clearedLevels, []);
  assert.equal(c2.highScore, 0);

  c2.setDifficulty('normal');
  assert.equal(c2.unlockedLevel, 2);
  assert.deepEqual(c2.clearedLevels, [1]);
  assert.equal(c2.highScore, prevBest);
  c2.destroy();

  // 7) 异常/损坏存档兜底：绝不报错，自动走默认第 1 关新局
  storage.setItem(GAME_CONFIG.storage.sessionKey, '{broken-json!!!');
  const c3 = new GameController({
    config: GAME_CONFIG,
    storage,
    nowFn: () => fakeNow,
    rng: makeRng(555),
  });
  c3.setIconLibrary(ALL_ICONS, { restoreSession: true });
  assert.equal(c3.state, 'playing');
  assert.equal(c3.level, 1);
  c3.destroy();
});

test('隐藏特权面板核心能力：时间冻结/切关恢复、透视眼常驻提示、道具补满与无限、一键解锁全50关', async () => {
  let fakeNow = 90000;
  const storage = makeMemoryStorage();
  const hints = [];
  const controller = new GameController({
    config: GAME_CONFIG,
    storage,
    nowFn: () => fakeNow,
    rng: makeRng(13579),
    callbacks: {
      onHintChange: (h) => hints.push(h),
    },
  });

  controller.setIconLibrary(ALL_ICONS, { difficultyId: 'normal' });
  assert.deepEqual(controller.cheats, { freezeTime: false, xrayHint: false, infiniteItems: false });

  // 1) 时间冻结：tick 不扣剩余时间，消除依然加分，切关自动恢复倒计时
  const t0 = controller.timeLeft;
  controller.setFreezeTime(true);
  controller.tick(30);
  assert.equal(controller.timeLeft, t0);
  const p0 = Board.findHint(controller.grid);
  await controller.handleTileClick(p0.a);
  await controller.handleTileClick(p0.b);
  assert.ok(controller.score >= 10);

  // 2) 透视眼常驻提示：开启即高亮且不扣提示次数，消一对后自动切下一对
  const hintCountBefore = controller.items.hint;
  controller.setXrayHint(true);
  assert.equal(controller.items.hint, hintCountBefore);
  assert.ok(controller.activeHint);
  const p1 = controller.activeHint;
  await controller.handleTileClick(p1.a);
  await controller.handleTileClick(p1.b);
  assert.ok(controller.activeHint, '透视眼消除后应自动高亮下一对');

  // 3) 无限道具 + 一键补满
  controller.setInfiniteItems(true);
  const bombBefore = controller.items.bomb;
  await controller.useBomb();
  assert.equal(controller.items.bomb, bombBefore);
  controller.setInfiniteItems(false);
  await controller.useBomb();
  assert.equal(controller.items.bomb, bombBefore - 1);
  controller.refillItems();
  assert.equal(controller.items.bomb, 2);

  // 4) 一键解锁全部 50 关并持久化
  controller.unlockAllLevels();
  assert.equal(controller.unlockedLevel, 50);
  const reloadedProfile = controller.getProgress('normal');
  assert.equal(reloadedProfile.unlockedLevel, 50);

  // 5) 切关后时间冻结自动恢复正常
  controller.selectLevel(50);
  assert.equal(controller.level, 50);
  assert.equal(controller.cheats.freezeTime, false);
  const t50 = controller.timeLeft;
  controller.tick(5);
  assert.equal(controller.timeLeft, t50 - 5);

  controller.destroy();
});

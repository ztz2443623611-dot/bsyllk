/**
 * 全局游戏可配置项（所有数值、品牌文案、照片、Logo 与三档难度曲线均集中在此，不写死在逻辑中）。
 */
(function (root, factory) {
  const exported = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = exported;
  } else {
    root.LLK = root.LLK || {};
    root.LLK.Config = exported;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
  const GAME_CONFIG = {
    // 顶部圆形照片贴纸配置（更换照片或调整尺寸只需修改此处）
    photo: {
      enabled: true,
      src: 'assets/logo/photo.jpg', // 照片路径（找不到时自动降级为圆形小鱼 SVG 占位图）
      alt: '巴沙鱼头像',
      desktopSize: 62,              // 电脑端名牌内头像直径（px）
      compactDesktopSize: 56,       // 极矮桌面直径（px）
      mobileSize: 48,               // 手机竖屏直径（px）
      landscapeSize: 42,            // 手机横屏直径（px）
      objectPosition: '50% 48%',    // 人脸裁切焦点
      tiltDeg: -3,                  // 轻微贴纸倾斜角度（度）
    },

    // 顶部贴纸风文字 Logo 与游戏名配置（暖粉桃色粗描边手绘艺术字）
    logo: {
      enabled: true,
      text: '巴沙鱼特定版',
      subtitle: 'BASA FISH',        // 暖棕描边小胶囊（留空隐藏）
      tagline: '萌趣连连看',         // 顶部拱形招牌大号游戏名
      showSparkles: true,           // 克制手绘小闪光
      desktopFontSize: 32,          // 电脑端名牌内品牌字号（px）
      compactDesktopFontSize: 28,   // 极矮桌面品牌字号（px）
      mobileFontSize: 22,           // 手机竖屏品牌字号（px）
      landscapeFontSize: 20,        // 手机横屏品牌字号（px）
      gradientStart: '#FF9E92',     // 渐变起点（暖桃粉）
      gradientMid: '#F3756C',       // 渐变中段（珊瑚莓粉）
      gradientEnd: '#D9585A',       // 渐变终点（暖赤粉）
      strokeColor: '#FFFDF7',       // 内层奶油白描边
      strokeWidth: 5,               // 描边粗细（px）
      hardShadowColor: '#5C3A21',   // 暖深棕描边偏移硬阴影
      badgeBg: '#5C3A21',           // 英文胶囊底色（暖深棕）
      badgeText: '#FFFDF7',         // 英文胶囊字色（奶油白）
    },

    // 棋盘尺寸配置（8 行 × 10 列画布，配合 10 套异形镂空掩码模板）
    board: {
      defaultCols: 10,
      defaultRows: 8,
      outerPadding: 1,              // 四周保留 1 圈不可见空位，供绕边连线
      maxShuffleRetries: 120,
    },

    // 10 套趣味异形镂空关卡模板（1 = 放牌，0 = 镂空透明；每档难度有效格数严格递增且恒为偶数）
    // 简单：48~50 格（>= 21×2） / 普通：60 格（>= 24×2） / 困难：68~70 格（>= 27×2）
    boardShapes: [
      {
        id: 'heart',
        name: '爱心形',
        masks: {
          easy: [
            '0110000110',
            '1111001111',
            '1111111111',
            '0111111110',
            '0111111110',
            '0011111100',
            '0001111000',
            '0000110000',
          ],
          normal: [
            '0111001110',
            '1111001111',
            '1111111111',
            '1111111111',
            '1111111111',
            '0111111110',
            '0011111100',
            '0000110000',
          ],
          hard: [
            '0111001110',
            '1111111111',
            '1111111111',
            '1111111111',
            '1111111111',
            '0111111110',
            '1011111101',
            '1100110011',
          ],
        },
      },
      {
        id: 'bow',
        name: '蝴蝶结双岛',
        masks: {
          easy: [
            '1100000011',
            '1110000111',
            '1111001111',
            '0111001110',
            '0111001110',
            '1111001111',
            '1110000111',
            '1100000011',
          ],
          normal: [
            '1100000011',
            '1111001111',
            '1111001111',
            '1111111111',
            '1111111111',
            '1111001111',
            '1111001111',
            '1100000011',
          ],
          hard: [
            '1110000111',
            '1111001111',
            '1111111111',
            '1111111111',
            '1111111111',
            '1111111111',
            '1111001111',
            '1110000111',
          ],
        },
      },
      {
        id: 'frame',
        name: '回字镂空',
        masks: {
          easy: [
            '1111111111',
            '1000000001',
            '1011111101',
            '1010000101',
            '1010000101',
            '1011111101',
            '1000000001',
            '1111111111',
          ],
          normal: [
            '0111111110',
            '1111111111',
            '1100000011',
            '1101111011',
            '1101111011',
            '1100000011',
            '1111111111',
            '0111111110',
          ],
          hard: [
            '1111111111',
            '1111111111',
            '1110000111',
            '1110110111',
            '1110110111',
            '1110000111',
            '1111111111',
            '1111111111',
          ],
        },
      },
      {
        id: 'crown',
        name: '猫耳皇冠',
        masks: {
          easy: [
            '0100000010',
            '1110000111',
            '1111001111',
            '1111111111',
            '1101111011',
            '1111111111',
            '0110000110',
            '0010000100',
          ],
          normal: [
            '1100000011',
            '1110110111',
            '1111111111',
            '1111111111',
            '1101111011',
            '1111111111',
            '0111001110',
            '0011001100',
          ],
          hard: [
            '1100110011',
            '1110110111',
            '1111111111',
            '1111111111',
            '1101111011',
            '1111111111',
            '1111111111',
            '0111111110',
          ],
        },
      },
      {
        id: 'diamond',
        name: '菱形宝石',
        masks: {
          easy: [
            '0000110000',
            '0011111100',
            '0111111110',
            '1111001111',
            '1111001111',
            '0111111110',
            '0011111100',
            '0000110000',
          ],
          normal: [
            '0011111100',
            '0111111110',
            '1111111111',
            '1110000111',
            '1110000111',
            '1111111111',
            '0111111110',
            '0011111100',
          ],
          hard: [
            '0011111100',
            '0111111110',
            '1111111111',
            '1111111111',
            '1111111111',
            '1111111111',
            '0111111110',
            '0011111100',
          ],
        },
      },
      {
        id: 'hourglass',
        name: '工字沙漏',
        masks: {
          easy: [
            '1111111111',
            '0011111100',
            '0001111000',
            '0001111000',
            '0001111000',
            '0001111000',
            '0011111100',
            '1111111111',
          ],
          normal: [
            '1111111111',
            '1111111111',
            '0011111100',
            '0001111000',
            '0001111000',
            '0011111100',
            '1111111111',
            '1111111111',
          ],
          hard: [
            '1111111111',
            '1111111111',
            '0111111110',
            '0011111100',
            '0011111100',
            '0111111110',
            '1111111111',
            '1111111111',
          ],
        },
      },
      {
        id: 'clover',
        name: '十字花瓣',
        masks: {
          easy: [
            '0001111000',
            '0001111000',
            '1111001111',
            '1111001111',
            '1111001111',
            '1111001111',
            '0001111000',
            '0001111000',
          ],
          normal: [
            '0011111100',
            '0011111100',
            '1111111111',
            '1111001111',
            '1111001111',
            '1111111111',
            '0011111100',
            '0011111100',
          ],
          hard: [
            '0111001110',
            '1111111111',
            '1111111111',
            '0111111110',
            '0111111110',
            '1111111111',
            '1111111111',
            '0111001110',
          ],
        },
      },
      {
        id: 'stairs',
        name: '斜阶梯形',
        masks: {
          easy: [
            '1111110000',
            '1111110000',
            '0111111000',
            '0111111000',
            '0011111100',
            '0011111100',
            '0001111110',
            '0000111111',
          ],
          normal: [
            '1111111000',
            '1111111000',
            '1111111100',
            '0111111110',
            '0111111110',
            '0011111111',
            '0001111111',
            '0001111111',
          ],
          hard: [
            '1111111100',
            '1111111100',
            '1111111110',
            '1111111110',
            '0111111111',
            '0111111111',
            '0011111111',
            '0011111111',
          ],
        },
      },
      {
        id: 'arch',
        name: '甜心拱门',
        masks: {
          easy: [
            '0011111100',
            '0111111110',
            '1111111111',
            '1110000111',
            '1110000111',
            '1110000111',
            '1100000011',
            '1100000011',
          ],
          normal: [
            '0011111100',
            '0111111110',
            '1111111111',
            '1111111111',
            '1110000111',
            '1110000111',
            '1110000111',
            '1111001111',
          ],
          hard: [
            '0111111110',
            '1111111111',
            '1111111111',
            '1111111111',
            '1111001111',
            '1111001111',
            '1111001111',
            '1111001111',
          ],
        },
      },
      {
        id: 'windmill',
        name: '双翼风车',
        masks: {
          easy: [
            '1111001100',
            '1111001110',
            '0011111110',
            '0001111000',
            '0001111000',
            '0111111100',
            '0111001111',
            '0011001111',
          ],
          normal: [
            '1111100111',
            '1111100111',
            '0011111111',
            '0011111100',
            '0011111100',
            '1111111100',
            '1110011111',
            '1110011111',
          ],
          hard: [
            '1111110011',
            '1111110011',
            '0111111111',
            '0111111111',
            '1111111110',
            '1111111110',
            '1100111111',
            '1100111111',
          ],
        },
      },
    ],

    // 三档难度曲线配置（所有数值均由此驱动，逻辑不写死）
    defaultDifficulty: 'normal',
    difficulties: {
      easy: {
        id: 'easy',
        label: '简单',
        startKinds: 9,              // 第 1 关图案种类数
        maxKinds: 21,               // 图案种类上限（且不超过图案库总数）
        kindsStep: 2,               // 每过一关增加的图案种类数
        startTime: 240,             // 第 1 关初始时间（秒）
        minTime: 120,               // 最低时间下限（秒）
        timeStep: 10,               // 每过一关减少的时间（秒）
      },
      normal: {
        id: 'normal',
        label: '普通',
        startKinds: 12,
        maxKinds: 24,
        kindsStep: 2,
        startTime: 180,
        minTime: 90,
        timeStep: 10,
      },
      hard: {
        id: 'hard',
        label: '困难',
        startKinds: 15,
        maxKinds: 27,
        kindsStep: 2,
        startTime: 150,
        minTime: 60,
        timeStep: 10,
      },
    },

    // 倒计时通用配置
    timing: {
      baseTimeSeconds: 180,
      timeStepPerLevel: 10,
      minTimeSeconds: 90,
      matchBonusSeconds: 2,         // 每成功消除一对增加的时间（不超过本关初始时间）
      warningThreshold: 0.2,        // 剩余时间低于 20% 时变红并闪烁
      tickIntervalMs: 100,          // 计时器刷新粒度（毫秒）
    },

    // 得分与连击配置
    scoring: {
      baseMatchPoints: 10,          // 每消除一对基础得分
      comboWindowMs: 2000,          // 连击判定窗口（毫秒）
      comboStepBonus: 5,            // 每次连击额外加分步长（+5 × 连击数）
      comboMaxBonus: 50,            // 单次连击额外加分封顶
      clearTimeBonusPerSec: 2,      // 过关时每剩余 1 秒奖励分数
    },

    // 道具配置
    items: {
      hintPerLevel: 3,              // 每关「提示」次数
      shufflePerLevel: 3,           // 每关「重排」次数
      bombPerLevel: 2,              // 每关「炸弹」次数
      hintDurationMs: 2000,         // 提示高亮持续时间（毫秒）
    },

    // 关卡与方块平移配置
    levels: {
      shiftModeEnabled: false,      // 手动提前开启平移模式的默认开关（默认关闭）
      manualShiftStartLevel: 3,     // 手动开启时生效的起始关卡
      autoShiftStartLevel: 10,      // 从第 10 关起自动开启方块平移模式
      shiftDirections: ['left', 'down', 'right', 'up'],
    },

    // 动画时长配置（毫秒）
    animation: {
      lineDurationMs: 280,
      vanishDurationMs: 260,
      shakeDurationMs: 280,
      particleCount: 12,
      toastDurationMs: 2400,
      comboDisplayMs: 1100,
    },

    // 本地持久化键名
    storage: {
      highScoreKey: 'llk_high_score_v1',
      difficultyKey: 'llk_difficulty_v1',
      soundKey: 'llk_sound_enabled_v1',
      shiftKey: 'llk_shift_mode_v1',
    },
  };

  /**
   * 获取指定难度的配置对象（无效 ID 时回退到默认难度）。
   */
  function getDifficultyConfig(difficultyId, config = GAME_CONFIG) {
    const map = config.difficulties || GAME_CONFIG.difficulties;
    return map[difficultyId] || map[config.defaultDifficulty] || map.normal;
  }

  /**
   * 返回有序难度列表（简单 / 普通 / 困难），供分段选择器渲染。
   */
  function getDifficultyList(config = GAME_CONFIG) {
    const map = config.difficulties || GAME_CONFIG.difficulties;
    return ['easy', 'normal', 'hard'].map((id) => map[id]).filter(Boolean);
  }

  /**
   * 将字符串行掩码解析为二维 0/1 矩阵，并统计有效放牌格数。
   */
  function parseBoardMask(patternRows) {
    const mask = patternRows.map((row) =>
      Array.isArray(row)
        ? row.map((v) => (v ? 1 : 0))
        : String(row)
            .trim()
            .split('')
            .map((ch) => (ch === '1' ? 1 : 0))
    );
    let tileCount = 0;
    for (const row of mask) {
      for (const cell of row) {
        if (cell === 1) tileCount++;
      }
    }
    return {
      rows: mask.length,
      cols: mask[0] ? mask[0].length : 0,
      mask,
      tileCount,
    };
  }

  /**
   * 获取指定难度与关卡号对应的异形镂空模板（按关卡循环切换 10 套趣味图形）。
   */
  function getLevelBoardShape(difficultyId, level, config = GAME_CONFIG) {
    const shapes = config.boardShapes || GAME_CONFIG.boardShapes || [];
    if (!shapes.length) return null;
    const lv = Math.max(1, Number(level) || 1);
    const diff = getDifficultyConfig(difficultyId, config);
    const shape = shapes[(lv - 1) % shapes.length];
    const rawMask = (shape.masks && (shape.masks[diff.id] || shape.masks.normal)) || null;
    if (!rawMask) return null;
    const parsed = parseBoardMask(rawMask);
    return {
      id: shape.id,
      name: shape.name,
      rows: parsed.rows,
      cols: parsed.cols,
      mask: parsed.mask,
      tileCount: parsed.tileCount,
    };
  }

  /**
   * 根据难度、关卡号与图案库总数计算本关参数：
   * - 图案种类 = min(startKinds + (level - 1) * kindsStep, maxKinds, availableIcons)
   * - 初始时间 = max(minTime, startTime - (level - 1) * timeStep)
   * - autoShift = level >= autoShiftStartLevel
   * - 异形棋盘形状与有效格数随关卡和难度切换
   */
  function getLevelParams(difficultyId, level, availableIcons, config = GAME_CONFIG) {
    const lv = Math.max(1, Number(level) || 1);
    const diff = getDifficultyConfig(difficultyId, config);
    const shape = getLevelBoardShape(diff.id, lv, config);
    const maxPairsCap = shape ? Math.floor(shape.tileCount / 2) : diff.maxKinds;
    const maxAllowed = Math.max(
      2,
      Math.min(diff.maxKinds, maxPairsCap, Number(availableIcons) || diff.maxKinds)
    );
    const rawKinds = diff.startKinds + (lv - 1) * diff.kindsStep;
    const iconKinds = Math.max(2, Math.min(rawKinds, maxAllowed));
    const timeSeconds = Math.max(diff.minTime, diff.startTime - (lv - 1) * diff.timeStep);
    const autoShift = lv >= config.levels.autoShiftStartLevel;

    return {
      level: lv,
      difficultyId: diff.id,
      difficultyLabel: diff.label,
      iconKinds,
      timeSeconds,
      autoShift,
      shapeId: shape ? shape.id : 'rect',
      shapeName: shape ? shape.name : '经典矩形',
      tileCount: shape ? shape.tileCount : config.board.defaultRows * config.board.defaultCols,
    };
  }

  /**
   * 计算指定关卡的平移方向：
   * - 达到第 10 关（autoShiftStartLevel）自动开启平移；
   * - 若玩家手动打开平移开关，则从第 3 关起即可生效。
   */
  function getLevelShiftDirection(level, manualShiftEnabled, config = GAME_CONFIG) {
    const lv = Math.max(1, Number(level) || 1);
    const autoStart = config.levels.autoShiftStartLevel || 10;
    const manualStart = config.levels.manualShiftStartLevel || 3;
    const dirs = config.levels.shiftDirections;

    if (lv >= autoStart) {
      return dirs[(lv - autoStart) % dirs.length];
    }
    if (manualShiftEnabled && lv >= manualStart) {
      return dirs[(lv - manualStart) % dirs.length];
    }
    return null;
  }

  /**
   * 计算一次消除的得分（含连击加成）。
   */
  function calculateMatchScore(comboCount, config = GAME_CONFIG) {
    const { baseMatchPoints, comboStepBonus, comboMaxBonus } = config.scoring;
    const bonus = comboCount > 0
      ? Math.min(comboMaxBonus, comboStepBonus * comboCount)
      : 0;
    return {
      base: baseMatchPoints,
      bonus,
      total: baseMatchPoints + bonus,
    };
  }

  return {
    GAME_CONFIG,
    getDifficultyConfig,
    getDifficultyList,
    parseBoardMask,
    getLevelBoardShape,
    getLevelParams,
    getLevelShiftDirection,
    calculateMatchScore,
  };
});

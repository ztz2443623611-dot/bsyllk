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
      {
        id: 'starfish',
        name: '海星五角',
        masks: {
          easy: [
            '0000110000',
            '0001111000',
            '1111111111',
            '0111111110',
            '0011111100',
            '0111001110',
            '1110000111',
            '1110000111',
          ],
          normal: [
            '0001111000',
            '0011111100',
            '1111111111',
            '1111111111',
            '0111111110',
            '0111111110',
            '1111001111',
            '1110000111',
          ],
          hard: [
            '0011111100',
            '0111111110',
            '1111111111',
            '1111111111',
            '1111111111',
            '0111111110',
            '1111001111',
            '1111001111',
          ],
        },
      },
      {
        id: 'catpaw',
        name: '猫爪肉垫',
        masks: {
          easy: [
            '0110110110',
            '0110110110',
            '1100000011',
            '1101111011',
            '0011111100',
            '0111111110',
            '0111111110',
            '0011001100',
          ],
          normal: [
            '0110110110',
            '1110110111',
            '1100110011',
            '1101111011',
            '0111111110',
            '1111111111',
            '0111111110',
            '0011111100',
          ],
          hard: [
            '0110110110',
            '1110110111',
            '1111111111',
            '1101111011',
            '1111111111',
            '1111111111',
            '1111111111',
            '0111001110',
          ],
        },
      },
      {
        id: 'bowtie',
        name: '领结双翼',
        masks: {
          easy: [
            '1100000011',
            '1111001111',
            '1101111011',
            '1001111001',
            '1001111001',
            '1101111011',
            '1111001111',
            '1100000011',
          ],
          normal: [
            '1110000111',
            '1111001111',
            '1101111011',
            '1101111011',
            '1101111011',
            '1101111011',
            '1111001111',
            '1110000111',
          ],
          hard: [
            '1111001111',
            '1111001111',
            '1111111111',
            '1101111011',
            '1101111011',
            '1111111111',
            '1111001111',
            '1111001111',
          ],
        },
      },
      {
        id: 'crescent',
        name: '弯月星轨',
        masks: {
          easy: [
            '0011111100',
            '0111111110',
            '1111100000',
            '1111000110',
            '1111000110',
            '1111100000',
            '0111111110',
            '0011111100',
          ],
          normal: [
            '0111111110',
            '1111111111',
            '1111100010',
            '1111000111',
            '1111000111',
            '1111100010',
            '1111111111',
            '0111111110',
          ],
          hard: [
            '0111111110',
            '1111111111',
            '1111110011',
            '1111100111',
            '1111100111',
            '1111110011',
            '1111111111',
            '0111111110',
          ],
        },
      },
      {
        id: 'bashayu',
        name: '巴沙鱼侧影',
        masks: {
          easy: [
            '0001110001',
            '0011111011',
            '0101111110',
            '1111111100',
            '1111111100',
            '0111111110',
            '0011110011',
            '0001000001',
          ],
          normal: [
            '0001111001',
            '0011111111',
            '0101111111',
            '1111111110',
            '1111111110',
            '0111111111',
            '0011111011',
            '0001110011',
          ],
          hard: [
            '0011111011',
            '0111111111',
            '1101111111',
            '1111111111',
            '1111111111',
            '1111111111',
            '0111111111',
            '0011110011',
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
        items: {
          hint: 4,
          shuffle: 4,
          bomb: 3,
        },
        scoring: {
          baseMatchPoints: 10,
          comboWindowMs: 2500,
          comboStepBonus: 5,
          comboMaxBonus: 40,
          clearTimeBonusPerSec: 2,
        },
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
        items: {
          hint: 3,
          shuffle: 3,
          bomb: 2,
        },
        scoring: {
          baseMatchPoints: 10,
          comboWindowMs: 2000,
          comboStepBonus: 5,
          comboMaxBonus: 50,
          clearTimeBonusPerSec: 2,
        },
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
        items: {
          hint: 2,
          shuffle: 2,
          bomb: 2,
        },
        scoring: {
          baseMatchPoints: 15,
          comboWindowMs: 2200,
          comboStepBonus: 8,
          comboMaxBonus: 80,
          clearTimeBonusPerSec: 3,
        },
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

    // 默认得分与连击配置（各难度优先读取 difficulties[id].scoring）
    scoring: {
      baseMatchPoints: 10,          // 每消除一对基础得分
      comboWindowMs: 2000,          // 连击判定窗口（毫秒）
      comboStepBonus: 5,            // 每次连击额外加分步长（+5 × 连击数）
      comboMaxBonus: 50,            // 单次连击额外加分封顶
      clearTimeBonusPerSec: 2,      // 过关时每剩余 1 秒奖励分数
    },

    // 狂热连击（Fever Mode）配置
    fever: {
      triggerComboChain: 5,         // 达成 5 连击自动触发
      durationSec: 8,               // 初始持续 8 秒
      extendSec: 1,                 // 狂热期间每次继续消除延长 1 秒
      maxDurationSec: 10,           // 剩余狂热时长封顶 10 秒
      scoreMultiplier: 1.5,         // 狂热期间消除得分倍率（向下取整）
      extraTimeBonusSec: 1,         // 狂热期间每消一对额外 +1 秒（总计 +3 秒）
    },

    // 巴沙鱼专属玩法配置（幸运图案暴击 + 后期回血局）
    bashayu: {
      luckyBonusPoints: 30,         // 消除本关幸运图案额外奖励分数
      recoveryStartLevel: 15,       // 第 15 关起逢 5 倍数关激活巴沙鱼回血局
      recoveryInterval: 5,
      recoveryExtraTimeSec: 1,      // 回血局每消一对额外 +1 秒（可与狂热叠加）
    },

    // 道具配置（各难度配额优先读取 difficulties[id].items）
    items: {
      hintPerLevel: 3,              // 默认「提示」次数
      shufflePerLevel: 3,           // 默认「重排」次数
      bombPerLevel: 2,              // 默认「炸弹」次数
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
      toastDurationMs: 2500,
      comboDisplayMs: 1100,
    },

    // 本地持久化键名
    storage: {
      highScoreKey: 'llk_high_score_v1',
      highScoreKeyPrefix: 'bestScore_', // 分难度最高分：bestScore_easy / bestScore_normal / bestScore_hard
      profileKeyPrefix: 'llk_profile_v1_', // 分难度档案：bestScore / unlockedLevel / clearedLevels
      sessionKey: 'llk_session_v1', // 当前进行中对局自动存档（无感续玩）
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
   * 获取指定难度的道具初始配额。
   */
  function getDifficultyItems(difficultyId, config = GAME_CONFIG) {
    const diff = getDifficultyConfig(difficultyId, config);
    const itemsCfg = diff && diff.items ? diff.items : null;
    return {
      hint: itemsCfg && typeof itemsCfg.hint === 'number' ? itemsCfg.hint : config.items.hintPerLevel,
      shuffle: itemsCfg && typeof itemsCfg.shuffle === 'number' ? itemsCfg.shuffle : config.items.shufflePerLevel,
      bomb: itemsCfg && typeof itemsCfg.bomb === 'number' ? itemsCfg.bomb : config.items.bombPerLevel,
    };
  }

  /**
   * 获取指定难度的计分与连击曲线配置。
   */
  function getDifficultyScoring(difficultyId, config = GAME_CONFIG) {
    const diff = getDifficultyConfig(difficultyId, config);
    return Object.assign({}, config.scoring, diff && diff.scoring ? diff.scoring : null);
  }

  /**
   * 获取指定难度对应的本地最高分存储键名（如 bestScore_easy / bestScore_normal / bestScore_hard）。
   */
  function getHighScoreStorageKey(difficultyId, config = GAME_CONFIG) {
    const diff = getDifficultyConfig(difficultyId, config);
    const prefix = (config.storage && config.storage.highScoreKeyPrefix) || 'bestScore_';
    return `${prefix}${diff.id}`;
  }

  /**
   * 获取指定难度对应的本地长期档案存储键名（含 bestScore / unlockedLevel / clearedLevels）。
   */
  function getProfileStorageKey(difficultyId, config = GAME_CONFIG) {
    const diff = getDifficultyConfig(difficultyId, config);
    const prefix = (config.storage && config.storage.profileKeyPrefix) || 'llk_profile_v1_';
    return `${prefix}${diff.id}`;
  }

  /**
   * 判断当前关卡是否为「巴沙鱼回血局」（第 15 关起每逢 5 的倍数关：15、20、25...）。
   */
  function isRecoveryLevel(level, config = GAME_CONFIG) {
    const lv = Math.max(1, Number(level) || 1);
    const bCfg = config.bashayu || GAME_CONFIG.bashayu;
    const start = bCfg.recoveryStartLevel || 15;
    const step = bCfg.recoveryInterval || 5;
    return lv >= start && lv % step === 0;
  }

  /**
   * 获取指定难度与关卡号对应的异形镂空模板（按关卡循环切换 15 套趣味图形）。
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
   * - isRecovery = 第 15 关起逢 5 倍数关（巴沙鱼回血局）
   * - 异形棋盘形状与有效格数随关卡和难度切换（15 套循环）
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
    const recovery = isRecoveryLevel(lv, config);

    return {
      level: lv,
      difficultyId: diff.id,
      difficultyLabel: diff.label,
      iconKinds,
      timeSeconds,
      autoShift,
      isRecovery: recovery,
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
   * 计算一次消除的得分（按难度计分曲线 + 连击加成 + 可选狂热倍率）。
   */
  function calculateMatchScore(comboCount, config = GAME_CONFIG, difficultyId = null, { isFever = false } = {}) {
    const scoring = difficultyId
      ? getDifficultyScoring(difficultyId, config)
      : config.scoring;
    const { baseMatchPoints, comboStepBonus, comboMaxBonus } = scoring;
    const bonus = comboCount > 0
      ? Math.min(comboMaxBonus, comboStepBonus * comboCount)
      : 0;
    const rawTotal = baseMatchPoints + bonus;
    const feverMult = isFever ? ((config.fever && config.fever.scoreMultiplier) || 1.5) : 1;
    const total = isFever ? Math.floor(rawTotal * feverMult) : rawTotal;
    return {
      base: baseMatchPoints,
      bonus,
      rawTotal,
      feverMultiplier: feverMult,
      total,
    };
  }

  return {
    GAME_CONFIG,
    getDifficultyConfig,
    getDifficultyList,
    getDifficultyItems,
    getDifficultyScoring,
    getHighScoreStorageKey,
    getProfileStorageKey,
    isRecoveryLevel,
    parseBoardMask,
    getLevelBoardShape,
    getLevelParams,
    getLevelShiftDirection,
    calculateMatchScore,
  };
});

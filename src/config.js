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
      {
        id: 'double_heart',
        name: '双心相印',
        masks: {
          easy: [
            '0101001010',
            '1111001111',
            '1111001111',
            '1111111111',
            '0111001110',
            '0111001110',
            '0011001100',
            '0010000100',
          ],
          normal: [
            '0111001110',
            '1111001111',
            '1111111111',
            '1111111111',
            '1111111111',
            '0111111110',
            '0011001100',
            '0011001100',
          ],
          hard: [
            '0111001110',
            '1111111111',
            '1111111111',
            '1111111111',
            '1111111111',
            '1111111111',
            '0111001110',
            '0111001110',
          ],
        },
      },
      {
        id: 'crown_king',
        name: '王者皇冠',
        masks: {
          easy: [
            '1000110001',
            '1100110011',
            '1110110111',
            '1101111011',
            '1101001011',
            '1111111111',
            '0110000110',
            '0011001100',
          ],
          normal: [
            '1000110001',
            '1100110011',
            '1110110111',
            '1111111111',
            '1101111011',
            '1111111111',
            '0111111110',
            '0011111100',
          ],
          hard: [
            '1100110011',
            '1101111011',
            '1111111111',
            '1111111111',
            '1101111011',
            '1111111111',
            '1111111111',
            '0011111100',
          ],
        },
      },
      {
        id: 'butterfly',
        name: '蝴蝶振翅',
        masks: {
          easy: [
            '1110000111',
            '1111001111',
            '1111111111',
            '0111111110',
            '0001111000',
            '0111001110',
            '0110000110',
            '0110000110',
          ],
          normal: [
            '1110000111',
            '1111001111',
            '1111111111',
            '1111111111',
            '0011111100',
            '0111111110',
            '0111001110',
            '0111001110',
          ],
          hard: [
            '1111001111',
            '1111001111',
            '1111111111',
            '1111111111',
            '0111111110',
            '1111111111',
            '1111001111',
            '0111001110',
          ],
        },
      },
      {
        id: 'rocket',
        name: '冲天火箭',
        masks: {
          easy: [
            '0000110000',
            '0001111000',
            '0011111100',
            '0011001100',
            '0111111110',
            '1111111111',
            '1101111011',
            '1001111001',
          ],
          normal: [
            '0001111000',
            '0011111100',
            '0111111110',
            '0111001110',
            '1111111111',
            '1111111111',
            '1101111011',
            '1101111011',
          ],
          hard: [
            '0011111100',
            '0111111110',
            '0111111110',
            '1111111111',
            '1111111111',
            '1111111111',
            '1101111011',
            '1101111011',
          ],
        },
      },
      {
        id: 'fish_bone',
        name: '烤鱼骨架',
        masks: {
          easy: [
            '0100101001',
            '1100101011',
            '1101111100',
            '1111111000',
            '1111111000',
            '1101111100',
            '1100101011',
            '0100101001',
          ],
          normal: [
            '0110101011',
            '1110101011',
            '1111111110',
            '1111111100',
            '1111111100',
            '1111111110',
            '1110101011',
            '0110101011',
          ],
          hard: [
            '0111101011',
            '1111101111',
            '1111111110',
            '1111111110',
            '1111111110',
            '1111111110',
            '1111101111',
            '0111101011',
          ],
        },
      },
      {
        id: 'castle',
        name: '童话城堡',
        masks: {
          easy: [
            '1010110101',
            '1110110111',
            '1111111111',
            '0111111110',
            '0110000110',
            '0110000110',
            '1110000111',
            '1100000011',
          ],
          normal: [
            '1010110101',
            '1110110111',
            '1111111111',
            '1111111111',
            '1110000111',
            '1110000111',
            '1111001111',
            '1110000111',
          ],
          hard: [
            '1011111101',
            '1111111111',
            '1111111111',
            '1111111111',
            '1111001111',
            '1111001111',
            '1111001111',
            '1110000111',
          ],
        },
      },
      {
        id: 'infinity',
        name: '无限符号',
        masks: {
          easy: [
            '0110000110',
            '1111001111',
            '1101111011',
            '1000110001',
            '1000110001',
            '1101111011',
            '1111001111',
            '0110000110',
          ],
          normal: [
            '0111001110',
            '1111111111',
            '1101111011',
            '1100110011',
            '1100110011',
            '1101111011',
            '1111111111',
            '0111001110',
          ],
          hard: [
            '0111111110',
            '1111111111',
            '1101111011',
            '1101111011',
            '1101111011',
            '1101111011',
            '1111111111',
            '0111111110',
          ],
        },
      },
      {
        id: 'music_note',
        name: '音符旋律',
        masks: {
          easy: [
            '0011111111',
            '0011111111',
            '0011000011',
            '0011000011',
            '0011000111',
            '1111001111',
            '1111001111',
            '0110000111',
          ],
          normal: [
            '0011111111',
            '0011111111',
            '0011111111',
            '0011000111',
            '0111000111',
            '1111101111',
            '1111101111',
            '0111001111',
          ],
          hard: [
            '0111111111',
            '0111111111',
            '0111111111',
            '0111000111',
            '1111001111',
            '1111111111',
            '1111111111',
            '0111001111',
          ],
        },
      },
      {
        id: 'paw_double',
        name: '双猫爪印',
        masks: {
          easy: [
            '1101100000',
            '1111110000',
            '1111110101',
            '0111101111',
            '1111011110',
            '1010111111',
            '0000111111',
            '0000011000',
          ],
          normal: [
            '1101100011',
            '1111110011',
            '1111110111',
            '0111111111',
            '1111111110',
            '1110111111',
            '1100111111',
            '1100000000',
          ],
          hard: [
            '1101110011',
            '1111111011',
            '1111111111',
            '0111111111',
            '1111111110',
            '1111111111',
            '1101111111',
            '1100111000',
          ],
        },
      },
      {
        id: 'trophy',
        name: '冠军奖杯',
        masks: {
          easy: [
            '1111111111',
            '1011111101',
            '1011111101',
            '0111111110',
            '0001111000',
            '0000110000',
            '0011111100',
            '0001111000',
          ],
          normal: [
            '1111111111',
            '1111111111',
            '1011111101',
            '0111111110',
            '0011111100',
            '0001111000',
            '0011111100',
            '0111111110',
          ],
          hard: [
            '1111111111',
            '1111111111',
            '1111111111',
            '0111111110',
            '0011111100',
            '0011111100',
            '0111111110',
            '1111111111',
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

    // 本地背景音乐（BGM）配置
    bgm: {
      src: './bgm.mp3',
      volume: 0.26,                 // 柔和克制，不盖过连消与连击音效
      feverPlaybackRate: 1.12,      // 狂热连击期间微微提速，结束后恢复 1.0
    },

    // 关卡与方块平移配置（5 大主题章节 × 10 关 = 50 关）
    levels: {
      totalLevels: 50,
      shiftModeEnabled: false,      // 手动提前开启平移模式的默认开关（默认关闭）
      manualShiftStartLevel: 3,     // 手动开启时生效的起始关卡
      autoShiftStartLevel: 11,      // 第 2 章（第 11 关）起自动开启方块平移模式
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

  // 5 大主题章节（每章 10 关，共 50 关）
  const CHAPTERS = [
    {
      id: 1,
      title: '萌猫初遇',
      label: '第 1 章',
      range: [1, 10],
      subtitle: '经典无平移热身，熟悉连击与巴沙鱼幸运图案',
    },
    {
      id: 2,
      title: '甜心工坊',
      label: '第 2 章',
      range: [11, 20],
      subtitle: '开启四方向自动平移，锻炼空间预判与走位',
    },
    {
      id: 3,
      title: '巴沙鱼秘境',
      label: '第 3 章',
      range: [21, 30],
      subtitle: '回血狂欢局与紧凑冲刺局交替，节奏张弛有度',
    },
    {
      id: 4,
      title: '星光游乐园',
      label: '第 4 章',
      range: [31, 40],
      subtitle: '高密度图案 + 四向循环平移 + 狂热连击高分挑战',
    },
    {
      id: 5,
      title: '巴沙鱼终极殿堂',
      label: '第 5 章',
      range: [41, 50],
      subtitle: '压轴异形阵型终极试炼，全通关解锁荣誉图鉴',
    },
  ];

  // 50 关完整编排表：1~25 关依次展示 25 套独立异形，26~50 关按进阶机制二次轮换组合
  const LEVEL_BLUEPRINTS = [
    // 第 1 章（01~10）：萌猫初遇（无自动平移）
    { level: 1,  chapterId: 1, name: '心动启程', shapeId: 'heart' },
    { level: 2,  chapterId: 1, name: '蝴蝶双岛', shapeId: 'bow' },
    { level: 3,  chapterId: 1, name: '回廊奇遇', shapeId: 'frame' },
    { level: 4,  chapterId: 1, name: '猫耳加冕', shapeId: 'crown' },
    { level: 5,  chapterId: 1, name: '菱晶初芒', shapeId: 'diamond' },
    { level: 6,  chapterId: 1, name: '时光沙漏', shapeId: 'hourglass' },
    { level: 7,  chapterId: 1, name: '四叶花语', shapeId: 'clover' },
    { level: 8,  chapterId: 1, name: '步步登高', shapeId: 'stairs' },
    { level: 9,  chapterId: 1, name: '甜心拱门', shapeId: 'arch' },
    { level: 10, chapterId: 1, name: '清风风车', shapeId: 'windmill' },

    // 第 2 章（11~20）：甜心工坊（开启单向自动平移）
    { level: 11, chapterId: 2, name: '海星拾贝', shapeId: 'starfish' },
    { level: 12, chapterId: 2, name: '软萌肉垫', shapeId: 'catpaw' },
    { level: 13, chapterId: 2, name: '领结礼盒', shapeId: 'bowtie' },
    { level: 14, chapterId: 2, name: '弯月星轨', shapeId: 'crescent' },
    { level: 15, chapterId: 2, name: '巴沙鱼驾到', shapeId: 'bashayu', isRecovery: true },
    { level: 16, chapterId: 2, name: '双心相印', shapeId: 'double_heart' },
    { level: 17, chapterId: 2, name: '王者皇冠', shapeId: 'crown_king' },
    { level: 18, chapterId: 2, name: '蝴蝶振翅', shapeId: 'butterfly' },
    { level: 19, chapterId: 2, name: '冲天火箭', shapeId: 'rocket' },
    { level: 20, chapterId: 2, name: '烤鱼盛宴', shapeId: 'fish_bone', isRecovery: true },

    // 第 3 章（21~30）：巴沙鱼秘境（回血狂欢局与紧凑冲刺局交替）
    { level: 21, chapterId: 3, name: '城堡冲刺', shapeId: 'castle', isSprint: true },
    { level: 22, chapterId: 3, name: '无限回甘', shapeId: 'infinity', isRecovery: true },
    { level: 23, chapterId: 3, name: '疾风音符', shapeId: 'music_note', isSprint: true },
    { level: 24, chapterId: 3, name: '双爪寻宝', shapeId: 'paw_double', isRecovery: true },
    { level: 25, chapterId: 3, name: '秘境奖杯', shapeId: 'trophy', isSprint: true },
    { level: 26, chapterId: 3, name: '暖心续能', shapeId: 'heart', isRecovery: true },
    { level: 27, chapterId: 3, name: '双岛速攻', shapeId: 'bow', isSprint: true },
    { level: 28, chapterId: 3, name: '星月补给', shapeId: 'crescent', isRecovery: true },
    { level: 29, chapterId: 3, name: '风车疾行', shapeId: 'windmill', isSprint: true },
    { level: 30, chapterId: 3, name: '巴沙鱼狂欢', shapeId: 'bashayu', isRecovery: true },

    // 第 4 章（31~40）：星光游乐园（高密度图案 + 持续四向平移 + 狂热挑战）
    { level: 31, chapterId: 4, name: '回字迷宫', shapeId: 'frame', feverFocus: true },
    { level: 32, chapterId: 4, name: '钻石摩天轮', shapeId: 'diamond', feverFocus: true },
    { level: 33, chapterId: 4, name: '沙漏过山车', shapeId: 'hourglass', feverFocus: true },
    { level: 34, chapterId: 4, name: '花瓣旋转马', shapeId: 'clover', feverFocus: true },
    { level: 35, chapterId: 4, name: '阶梯云梯', shapeId: 'stairs', isRecovery: true, feverFocus: true },
    { level: 36, chapterId: 4, name: '星海派送', shapeId: 'starfish', feverFocus: true },
    { level: 37, chapterId: 4, name: '音律狂想', shapeId: 'music_note', feverFocus: true },
    { level: 38, chapterId: 4, name: '领结嘉年华', shapeId: 'bowtie', feverFocus: true },
    { level: 39, chapterId: 4, name: '火箭升空', shapeId: 'rocket', feverFocus: true },
    { level: 40, chapterId: 4, name: '无限星光', shapeId: 'infinity', isRecovery: true, feverFocus: true },

    // 第 5 章（41~50）：巴沙鱼终极殿堂（压轴异形阵型）
    { level: 41, chapterId: 5, name: '猫耳圣殿', shapeId: 'crown' },
    { level: 42, chapterId: 5, name: '甜心长廊', shapeId: 'arch' },
    { level: 43, chapterId: 5, name: '猫爪圣印', shapeId: 'catpaw' },
    { level: 44, chapterId: 5, name: '烤鱼秘宝', shapeId: 'fish_bone' },
    { level: 45, chapterId: 5, name: '童话古堡', shapeId: 'castle', isRecovery: true },
    { level: 46, chapterId: 5, name: '蝶舞金殿', shapeId: 'butterfly' },
    { level: 47, chapterId: 5, name: '双爪之巅', shapeId: 'paw_double' },
    { level: 48, chapterId: 5, name: '双心永恒', shapeId: 'double_heart' },
    { level: 49, chapterId: 5, name: '王者冠冕', shapeId: 'crown_king' },
    { level: 50, chapterId: 5, name: '巴沙鱼终极冠军', shapeId: 'trophy', isRecovery: true, isFinale: true },
  ];

  const SHAPE_BY_ID = new Map(GAME_CONFIG.boardShapes.map((s) => [s.id, s]));
  const CHAPTER_BY_ID = new Map(CHAPTERS.map((ch) => [ch.id, ch]));

  function buildLevelsTable(config = GAME_CONFIG) {
    const dirs = config.levels.shiftDirections;
    const autoStart = config.levels.autoShiftStartLevel || 11;
    return LEVEL_BLUEPRINTS.map((bp) => {
      const shape = SHAPE_BY_ID.get(bp.shapeId) || config.boardShapes[(bp.level - 1) % config.boardShapes.length];
      const chapter = CHAPTER_BY_ID.get(bp.chapterId) || CHAPTERS[0];
      const autoShift = bp.level >= autoStart;
      const shiftDirection = autoShift ? dirs[(bp.level - autoStart) % dirs.length] : null;
      const isRecovery = Boolean(bp.isRecovery);
      const isSprint = Boolean(bp.isSprint);
      const tags = [];
      if (bp.isFinale) tags.push('终章');
      if (autoShift) tags.push('平移');
      if (isRecovery) tags.push('回血');
      if (isSprint) tags.push('冲刺');
      if (bp.feverFocus && !isRecovery) tags.push('狂热');

      const byDifficulty = {};
      for (const diffId of ['easy', 'normal', 'hard']) {
        const diff = config.difficulties[diffId];
        const parsed = parseBoardMask(shape.masks[diffId] || shape.masks.normal);
        const maxPairsCap = Math.floor(parsed.tileCount / 2);
        const rawKinds = diff.startKinds + (bp.level - 1) * diff.kindsStep;
        const iconKinds = Math.max(2, Math.min(rawKinds, diff.maxKinds, maxPairsCap));
        const sprintPenalty = isSprint ? 10 : 0;
        const timeSeconds = Math.max(
          diff.minTime,
          diff.startTime - (bp.level - 1) * diff.timeStep - sprintPenalty
        );
        byDifficulty[diffId] = {
          tileCount: parsed.tileCount,
          iconKinds,
          timeSeconds,
        };
      }

      return {
        level: bp.level,
        chapterId: chapter.id,
        chapterLabel: chapter.label,
        chapterTitle: chapter.title,
        name: bp.name,
        shapeId: shape.id,
        shapeName: shape.name,
        autoShift,
        shiftDirection,
        isRecovery,
        isSprint,
        isFinale: Boolean(bp.isFinale),
        tags,
        byDifficulty,
      };
    });
  }

  const LEVELS = buildLevelsTable(GAME_CONFIG);
  GAME_CONFIG.chapters = CHAPTERS;
  GAME_CONFIG.levelTable = LEVELS;

  /**
   * 获取指定关卡的完整配置项（第 1~50 关直接查 LEVELS 表；超出时兼容循环）。
   */
  function getLevelDefinition(level, config = GAME_CONFIG) {
    const list = config.levelTable || LEVELS;
    const lv = Math.max(1, Math.floor(Number(level) || 1));
    if (lv <= list.length) {
      return list[lv - 1];
    }
    const base = list[(lv - 1) % list.length];
    return { ...base, level: lv, isFinale: false };
  }

  /**
   * 根据剩余时间比例计算过关星级：>= 50% 得 3 星、>= 25% 得 2 星、通关即得 1 星。
   */
  function calculateStarRating(remainingSeconds, initialSeconds) {
    const init = Number(initialSeconds) || 0;
    const rem = Math.max(0, Number(remainingSeconds) || 0);
    const ratio = init > 0 ? rem / init : 0;
    if (ratio >= 0.5) return 3;
    if (ratio >= 0.25) return 2;
    return 1;
  }

  /**
   * 获取指定关卡所属章节（1~5）。
   */
  function getChapterForLevel(level) {
    const lv = Math.max(1, Math.min(LEVELS.length, Math.floor(Number(level) || 1)));
    return Math.min(CHAPTERS.length, Math.floor((lv - 1) / 10) + 1);
  }

  /**
   * 判断当前关卡是否为「巴沙鱼回血局」（读取 50 关配置表 isRecovery，兼容超关逢 5 倍数）。
   */
  function isRecoveryLevel(level, config = GAME_CONFIG) {
    const lv = Math.max(1, Number(level) || 1);
    const list = config.levelTable || LEVELS;
    if (lv <= list.length) {
      return Boolean(list[lv - 1].isRecovery);
    }
    const bCfg = config.bashayu || GAME_CONFIG.bashayu;
    const start = bCfg.recoveryStartLevel || 15;
    const step = bCfg.recoveryInterval || 5;
    return lv >= start && lv % step === 0;
  }

  /**
   * 获取指定难度与关卡号对应的异形镂空模板（按 50 关配置表取对应形状，25 套全覆盖）。
   */
  function getLevelBoardShape(difficultyId, level, config = GAME_CONFIG) {
    const shapes = config.boardShapes || GAME_CONFIG.boardShapes || [];
    if (!shapes.length) return null;
    const lv = Math.max(1, Number(level) || 1);
    const diff = getDifficultyConfig(difficultyId, config);
    const def = getLevelDefinition(lv, config);
    const shape = (def && shapes.find((s) => s.id === def.shapeId)) || shapes[(lv - 1) % shapes.length];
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
   * - 结合 50 关配置表与三档难度曲线计算图案种类、时间（含冲刺局紧凑时间）、平移与回血标记。
   */
  function getLevelParams(difficultyId, level, availableIcons, config = GAME_CONFIG) {
    const lv = Math.max(1, Number(level) || 1);
    const diff = getDifficultyConfig(difficultyId, config);
    const def = getLevelDefinition(lv, config);
    const shape = getLevelBoardShape(diff.id, lv, config);
    const maxPairsCap = shape ? Math.floor(shape.tileCount / 2) : diff.maxKinds;
    const maxAllowed = Math.max(
      2,
      Math.min(diff.maxKinds, maxPairsCap, Number(availableIcons) || diff.maxKinds)
    );
    const rawKinds = diff.startKinds + (lv - 1) * diff.kindsStep;
    const iconKinds = Math.max(2, Math.min(rawKinds, maxAllowed));
    const sprintPenalty = def && def.isSprint ? 10 : 0;
    const timeSeconds = Math.max(
      diff.minTime,
      diff.startTime - (lv - 1) * diff.timeStep - sprintPenalty
    );
    const autoShift = lv >= (config.levels.autoShiftStartLevel || 11);
    const recovery = isRecoveryLevel(lv, config);

    return {
      level: lv,
      levelName: def ? def.name : `第 ${lv} 关`,
      chapterId: def ? def.chapterId : getChapterForLevel(lv),
      chapterTitle: def ? def.chapterTitle : '',
      difficultyId: diff.id,
      difficultyLabel: diff.label,
      iconKinds,
      timeSeconds,
      autoShift,
      isRecovery: recovery,
      isSprint: Boolean(def && def.isSprint),
      isFinale: lv === (config.levels.totalLevels || 50),
      tags: def ? def.tags.slice() : [],
      shapeId: shape ? shape.id : 'rect',
      shapeName: shape ? shape.name : '经典矩形',
      tileCount: shape ? shape.tileCount : config.board.defaultRows * config.board.defaultCols,
    };
  }

  /**
   * 计算指定关卡的平移方向：
   * - 达到第 11 关（第 2 章，autoShiftStartLevel）自动开启平移；
   * - 若玩家手动打开平移开关，则从第 3 关起即可生效。
   */
  function getLevelShiftDirection(level, manualShiftEnabled, config = GAME_CONFIG) {
    const lv = Math.max(1, Number(level) || 1);
    const autoStart = config.levels.autoShiftStartLevel || 11;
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
    CHAPTERS,
    LEVELS,
    getDifficultyConfig,
    getDifficultyList,
    getDifficultyItems,
    getDifficultyScoring,
    getHighScoreStorageKey,
    getProfileStorageKey,
    getLevelDefinition,
    getChapterForLevel,
    calculateStarRating,
    isRecoveryLevel,
    parseBoardMask,
    getLevelBoardShape,
    getLevelParams,
    getLevelShiftDirection,
    calculateMatchScore,
  };
});

/**
 * 全站统一手绘风内联 SVG 图标模块（暖深棕粗描边 #5C3A21 + 柔和彩色填充，零 emoji）。
 * 1:1 对齐日系暖粉手绘手游 UI 控件体系。
 */
(function (root, factory) {
  const exported = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = exported;
  } else {
    root.LLK = root.LLK || {};
    root.LLK.Icons = exported;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
  const UI_ICONS = {
    // 顶部新版手绘拱形猫耳樱花招牌底板（微拱内切角奶油牌 + 融合大猫耳 + 樱花绿叶 + 虚线缝边 + 双侧猫爪 + 暖黄闪光与花瓣）
    plaqueBanner: `<svg class="plaque-banner-svg" viewBox="0 0 420 110" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="plaqueCreamGrad" x1="210" y1="12" x2="210" y2="100" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#FFFDF9"/>
          <stop offset="68%" stop-color="#FFF7EB"/>
          <stop offset="100%" stop-color="#FCECD7"/>
        </linearGradient>
        <linearGradient id="plaqueEarPink" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#FBC2CE"/>
          <stop offset="100%" stop-color="#F49DB0"/>
        </linearGradient>
      </defs>

      <!-- 底部暖杏色 3D 立体厚边 -->
      <path d="M56 97 C49 98 44 94 42 90 C22 86 16 62 28 45 C37 33 58 29 94 27 Q210 21 326 27 C362 29 383 33 392 45 C404 62 398 86 378 90 C376 94 371 98 364 97 Q210 79 56 97 Z" fill="#E6B89A" stroke="#6B3E2B" stroke-width="2.8" stroke-linejoin="round"/>

      <!-- 主体微拱形奶油牌 + 无缝融合双猫耳外轮廓 -->
      <path d="M56 92 C49 93 44 89 42 85 C22 81 16 57 28 40 C37 28 58 25 102 25 C109 8 124 3 136 8 C147 12 157 19 164 24 Q210 22 256 24 C263 19 273 12 284 8 C296 3 311 8 318 25 C362 25 383 28 392 40 C404 57 398 81 378 85 C376 89 371 93 364 92 Q210 74 56 92 Z" fill="url(#plaqueCreamGrad)" stroke="#6B3E2B" stroke-width="3" stroke-linejoin="round"/>

      <!-- 左右樱花粉内耳 -->
      <path d="M113 27 C118 15 127 11 135 14 C143 17 149 22 154 27 Q133 26 113 27 Z" fill="url(#plaqueEarPink)" stroke="#C9828D" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="M307 27 C302 15 293 11 285 14 C277 17 271 22 266 27 Q287 26 307 27 Z" fill="url(#plaqueEarPink)" stroke="#C9828D" stroke-width="1.5" stroke-linejoin="round"/>

      <!-- 内圈淡卡其手绘虚线缝线边框 -->
      <path d="M58 84 C36 81 26 62 35 45 C42 34 62 32 104 31 Q210 27 316 31 C358 32 378 34 385 45 C394 62 384 81 362 84 Q210 67 58 84 Z" stroke="#E5C6AE" stroke-width="1.9" stroke-dasharray="7 5.5" stroke-linecap="round"/>

      <!-- 顶部左右果冻高光 -->
      <path d="M38 44 C46 35 60 32 76 32" stroke="#FFFFFF" stroke-width="3.6" stroke-linecap="round" opacity="0.92"/>
      <path d="M350 32 C364 33 376 36 382 44" stroke="#FFFFFF" stroke-width="3.2" stroke-linecap="round" opacity="0.88"/>

      <!-- 左侧粉色小猫爪印 -->
      <g transform="translate(56 61) rotate(-14)" fill="#F7B3C3">
        <ellipse cx="0" cy="4.2" rx="7.2" ry="5.6"/>
        <circle cx="-6.6" cy="-3.6" r="2.6"/>
        <circle cx="-0.4" cy="-6.2" r="2.8"/>
        <circle cx="6" cy="-4" r="2.6"/>
        <circle cx="9" cy="1.2" r="2.2"/>
      </g>

      <!-- 右侧粉色小猫爪印 -->
      <g transform="translate(364 61) rotate(14)" fill="#F7B3C3">
        <ellipse cx="0" cy="4.2" rx="7.2" ry="5.6"/>
        <circle cx="-9" cy="1.2" r="2.2"/>
        <circle cx="-6" cy="-4" r="2.6"/>
        <circle cx="0.4" cy="-6.2" r="2.8"/>
        <circle cx="6.6" cy="-3.6" r="2.6"/>
      </g>

      <!-- 顶部居中樱花绿叶冠饰 -->
      <g>
        <!-- 左绿叶 -->
        <path d="M196 26 C181 30 168 25 170 18 C172 11 186 12 197 19 Z" fill="#C2D28A" stroke="#6B3E2B" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M177 20 C183 21.5 189 22 194 22.2" stroke="#7E563B" stroke-width="1.4" stroke-linecap="round"/>
        <!-- 右绿叶 -->
        <path d="M224 26 C239 30 252 25 250 18 C248 11 234 12 223 19 Z" fill="#C2D28A" stroke="#6B3E2B" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M243 20 C237 21.5 231 22 226 22.2" stroke="#7E563B" stroke-width="1.4" stroke-linecap="round"/>
        <!-- 五瓣樱花 -->
        <g stroke="#6B3E2B" stroke-width="2.2" stroke-linejoin="round">
          <circle cx="210" cy="11" r="7.2" fill="#FAB5C4"/>
          <circle cx="220" cy="18.2" r="7.2" fill="#FAB5C4"/>
          <circle cx="216.2" cy="29.2" r="7.2" fill="#FAB5C4"/>
          <circle cx="203.8" cy="29.2" r="7.2" fill="#FAB5C4"/>
          <circle cx="200" cy="18.2" r="7.2" fill="#FAB5C4"/>
          <circle cx="210" cy="20.6" r="8.2" fill="#FAB5C4" stroke="none"/>
          <circle cx="208.5" cy="9" r="1.8" fill="#FFE0E7" stroke="none"/>
          <circle cx="198.5" cy="17" r="1.6" fill="#FFE0E7" stroke="none"/>
          <circle cx="210" cy="20.6" r="4.8" fill="#FFE182" stroke="#6B3E2B" stroke-width="1.8"/>
          <circle cx="208.8" cy="19.3" r="1.2" fill="#FFFDF7" stroke="none"/>
        </g>
      </g>

      <!-- 右上两条暖黄手绘闪光线 -->
      <g stroke="#8A5638" stroke-width="1.8" stroke-linejoin="round">
        <path d="M385 26 L390 12 L397 14 L391 28 Z" fill="#FFE17D"/>
        <path d="M396 34 L407 23 L412 28 L400 38 Z" fill="#FFE17D"/>
      </g>

      <!-- 外缘漂浮樱花瓣点缀 -->
      <path d="M342 15 C345 10 352 12 351 17 C350 22 343 22 341 18 Z" fill="#FBB7C7" stroke="#C97E8E" stroke-width="1.3"/>
      <path d="M10 60 C14 55 21 56 20 61 C19 65 13 65 10 60 Z" fill="#FBB7C7" stroke="#C97E8E" stroke-width="1.2"/>
      <path d="M350 86 C355 81 367 84 366 91 C364 97 352 96 349 90 Z" fill="#FBB7C7" stroke="#B66B7B" stroke-width="1.5"/>
      <path d="M42 96 C46 92 54 93 53 98 C52 102 44 102 42 96 Z" fill="#FBB7C7" stroke="#C97E8E" stroke-width="1.2"/>
    </svg>`,

    // 兼容保留旧键名映射
    plaqueCrest: ``,

    // 提示（天蓝按钮用：发光暖黄灯泡 + 放射光芒线）
    hint: `<svg class="svg-icon svg-icon--tool" viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <g stroke="#5C3A21" stroke-width="2.6" stroke-linecap="round">
        <line x1="24" y1="3.5" x2="24" y2="7.2"/>
        <line x1="10.5" y1="9.5" x2="13.2" y2="12.2"/>
        <line x1="37.5" y1="9.5" x2="34.8" y2="12.2"/>
        <line x1="6" y1="21" x2="9.6" y2="21"/>
        <line x1="42" y1="21" x2="38.4" y2="21"/>
      </g>
      <path d="M17.5 31.2 C13.6 28.4 12.2 23.6 13.4 18.6 C14.8 13 19.2 10 24 10 C28.8 10 33.2 13 34.6 18.6 C35.8 23.6 34.4 28.4 30.5 31.2 L29.4 35.2 H18.6 Z" fill="#FFE678" stroke="#5C3A21" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M17.6 16.2 C18.8 14 21 12.8 23.2 12.6" stroke="#FFFCE5" stroke-width="2.5" stroke-linecap="round"/>
      <path d="M21.4 34.5 V26.8 C21.4 24.4 19.2 23.2 19.6 21.2 C20 19.4 22.5 19.5 24 22.2 C25.5 19.5 28 19.4 28.4 21.2 C28.8 23.2 26.6 24.4 26.6 26.8 V34.5" stroke="#5C3A21" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="18.2" y="35.2" width="11.6" height="5.4" rx="2.4" fill="#D5E9F4" stroke="#5C3A21" stroke-width="2.4"/>
      <line x1="19.5" y1="38" x2="28.5" y2="38" stroke="#5C3A21" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M20.6 40.8 C21.2 43.4 26.8 43.4 27.4 40.8" fill="#BBD6E6" stroke="#5C3A21" stroke-width="2.3" stroke-linecap="round"/>
    </svg>`,

    // 重排（珊瑚粉按钮用：粗描边奶油白立体交叉双箭头）
    shuffle: `<svg class="svg-icon svg-icon--tool" viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path d="M8.5 14 H14.2 C19.4 14 22.6 19.4 25.6 24.4 C27.9 28.2 29.8 29.8 33.4 29.8 H34 V26 L42.2 32.4 L34 38.8 V35 H33 C27 35 24 30.2 21 25.2 C18.7 21.4 16.8 19.2 13.8 19.2 H8.5 C7.1 19.2 7.1 14 8.5 14 Z" fill="#FFFDF7" stroke="#5C3A21" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M8.5 35 H13.8 C16.8 35 18.7 32.8 21 29 C24 24 27 19.2 33 19.2 H34 V23 L42.2 16.6 L34 10.2 V14 H33.4 C29.8 14 27.9 15.6 25.6 19.4 C22.6 24.4 19.4 29.8 14.2 29.8 H8.5 C7.1 29.8 7.1 35 8.5 35 Z" fill="#FFFDF7" stroke="#5C3A21" stroke-width="2.6" stroke-linejoin="round"/>
    </svg>`,

    // 炸弹（暖黄按钮用：焦糖圆球卡通炸弹 + 引信火星）
    bomb: `<svg class="svg-icon svg-icon--tool" viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path d="M27.5 15 L31.2 11.3 C32 10.5 33.3 10.5 34.1 11.3 L36.7 13.9 C37.5 14.7 37.5 16 36.7 16.8 L33 20.5 Z" fill="#C9884B" stroke="#5C3A21" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M35.2 12.8 C37.8 10 40.4 9.6 41.8 11.4" stroke="#5C3A21" stroke-width="2.6" stroke-linecap="round"/>
      <g stroke="#5C3A21" stroke-width="2.1" stroke-linecap="round">
        <line x1="40.2" y1="5.2" x2="40.2" y2="7.8"/>
        <line x1="44.2" y1="8.2" x2="45.8" y2="6.8"/>
        <line x1="44.5" y1="13" x2="46.4" y2="13.5"/>
        <line x1="35.6" y1="6.4" x2="36.8" y2="8.2"/>
      </g>
      <circle cx="21.5" cy="28.2" r="13.4" fill="#D99B5E" stroke="#5C3A21" stroke-width="2.7"/>
      <path d="M31.6 20.8 C34.2 25.5 32.8 32 27.8 35.6 C23.2 38.8 17 38.8 13.4 35.8 C17.6 39.8 24.8 40.2 30 36.4 C34.8 32.8 35.8 25.8 31.6 20.8 Z" fill="#BD7B41" opacity="0.65"/>
      <ellipse cx="16.2" cy="22.8" rx="3.4" ry="2.1" transform="rotate(-35 16.2 22.8)" fill="#FFFDF7" opacity="0.92"/>
      <circle cx="13.2" cy="27.2" r="1.2" fill="#FFFDF7" opacity="0.88"/>
    </svg>`,

    // 暂停（浅紫按钮用：双圆角奶油白粗竖条）
    pause: `<svg class="svg-icon svg-icon--tool" viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <rect x="12" y="10" width="9.2" height="28" rx="4.4" fill="#FFFDF7" stroke="#5C3A21" stroke-width="2.7"/>
      <rect x="26.8" y="10" width="9.2" height="28" rx="4.4" fill="#FFFDF7" stroke="#5C3A21" stroke-width="2.7"/>
    </svg>`,

    // 继续播放（暂停状态切换：奶油白圆角粗三角）
    play: `<svg class="svg-icon svg-icon--tool" viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path d="M16 11.6 C16 9.6 18.2 8.4 19.9 9.5 L36.6 21.8 C38 22.8 38 25.2 36.6 26.2 L19.9 38.5 C18.2 39.6 16 38.4 16 36.4 Z" fill="#FFFDF7" stroke="#5C3A21" stroke-width="2.7" stroke-linejoin="round"/>
    </svg>`,

    // 音效开（顶部圆形按键用：复刻参考图奶油白粗喇叭 + 声波）
    soundOn: `<svg class="svg-icon svg-icon--round" viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <path d="M6.8 14 H12.2 L19.8 8.4 V27.6 L12.2 22 H6.8 C5.6 22 4.8 21.1 4.8 20 V16 C4.8 14.9 5.6 14 6.8 14 Z" fill="#FFFDF7" stroke="#5C3A21" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M23.6 13.6 C25.9 15.9 25.9 20.1 23.6 22.4" stroke="#5C3A21" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M27.2 10.4 C31 14.3 31 21.7 27.2 25.6" stroke="#5C3A21" stroke-width="2.4" stroke-linecap="round"/>
    </svg>`,

    // 音效关（顶部圆形按键用：奶油白喇叭 + 暖棕斜叉）
    soundOff: `<svg class="svg-icon svg-icon--round" viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <path d="M6.8 14 H12.2 L19.8 8.4 V27.6 L12.2 22 H6.8 C5.6 22 4.8 21.1 4.8 20 V16 C4.8 14.9 5.6 14 6.8 14 Z" fill="#FFFDF7" stroke="#5C3A21" stroke-width="2.4" stroke-linejoin="round"/>
      <line x1="24" y1="14" x2="31" y2="22" stroke="#5C3A21" stroke-width="2.5" stroke-linecap="round"/>
      <line x1="31" y1="14" x2="24" y2="22" stroke="#5C3A21" stroke-width="2.5" stroke-linecap="round"/>
    </svg>`,

    // 重新开始（顶部圆形按键用：复刻参考图奶油白粗环形刷新箭头）
    restart: `<svg class="svg-icon svg-icon--round" viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <path d="M26.8 19.6 C26.2 24.4 22.2 28.2 17.2 28.2 C11.9 28.2 7.6 23.9 7.6 18.6 C7.6 13.3 11.9 9 17.2 9 C19.8 9 22.1 10 23.8 11.6 L21.4 13.8 L29.4 15.2 L28.2 7.4 L26 9.4 C23.8 7.3 20.6 6 17.2 6 C10.2 6 4.6 11.6 4.6 18.6 C4.6 25.6 10.2 31.2 17.2 31.2 C23.8 31.2 29.2 26.2 29.8 19.8 C29.9 18.4 27 18.2 26.8 19.6 Z" fill="#FFFDF7" stroke="#5C3A21" stroke-width="2.1" stroke-linejoin="round"/>
    </svg>`,

    // 返回主界面大厅（顶部圆形按键用：奶油白圆润小屋）
    home: `<svg class="svg-icon svg-icon--round" viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <path d="M6.2 17.6 L18 7.8 L29.8 17.6" stroke="#5C3A21" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M10.2 16.4 V27.4 C10.2 28.4 11 29.2 12 29.2 H24 C25 29.2 25.8 28.4 25.8 27.4 V16.4 L18 10 L10.2 16.4 Z" fill="#FFFDF7" stroke="#5C3A21" stroke-width="2.3" stroke-linejoin="round"/>
      <rect x="15.2" y="20.6" width="5.6" height="8.6" rx="2.2" fill="#FAD2B8" stroke="#5C3A21" stroke-width="2"/>
    </svg>`,

    // 平移模式（顶部圆形按键用：奶油白粗双向平移箭头）
    shift: `<svg class="svg-icon svg-icon--round" viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <path d="M8 12.2 H21.5 V8.6 L29.4 14.2 L21.5 19.8 V16.2 H8 C6.8 16.2 6.8 12.2 8 12.2 Z" fill="#FFFDF7" stroke="#5C3A21" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M28 23.8 H14.5 V27.4 L6.6 21.8 L14.5 16.2 V19.8 H28 C29.2 19.8 29.2 23.8 28 23.8 Z" fill="#FFFDF7" stroke="#5C3A21" stroke-width="2.2" stroke-linejoin="round"/>
    </svg>`,

    // 进度条可爱五角星滑块（复刻参考图右上桃粉进度条小星星）
    progressStar: `<svg class="timer-star-svg" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path d="M16 3.2 L19.6 10.5 L27.6 11.6 L21.8 17.2 L23.2 25.2 L16 21.4 L8.8 25.2 L10.2 17.2 L4.4 11.6 L12.4 10.5 Z" fill="#FFE88A" stroke="#5C3A21" stroke-width="2.6" stroke-linejoin="round"/>
      <circle cx="14.5" cy="12.5" r="1.7" fill="#FFFDF7"/>
    </svg>`,

    // 过关皇冠/奖杯
    trophy: `<svg class="svg-icon svg-icon--lg" viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <path d="M10 8 H26 V16 C26 20.5 22.4 24 18 24 C13.6 24 10 20.5 10 16 Z" fill="#FFE074" stroke="#5C3A21" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M10 10 H6.5 C5.4 10 4.5 10.9 4.5 12 V13.5 C4.5 16 6.4 17.8 9.2 17.8 H10.2" stroke="#5C3A21" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M26 10 H29.5 C30.6 10 31.5 10.9 31.5 12 V13.5 C31.5 16 29.6 17.8 26.8 17.8 H25.8" stroke="#5C3A21" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M18 24 V29 M12 29 H24" stroke="#5C3A21" stroke-width="2.6" stroke-linecap="round"/>
    </svg>`,

    // 时间到小闹钟（暖棕粗描边手绘填充）
    clock: `<svg class="svg-icon svg-icon--lg" viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <circle cx="9.5" cy="9.5" r="4" fill="#FA9687" stroke="#5C3A21" stroke-width="2.4"/>
      <circle cx="26.5" cy="9.5" r="4" fill="#FA9687" stroke="#5C3A21" stroke-width="2.4"/>
      <circle cx="18" cy="19.5" r="11.5" fill="#FFFDF7" stroke="#5C3A21" stroke-width="2.5"/>
      <path d="M18 13.5 V19.5 L22 22.2" stroke="#5C3A21" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`,

    // 过关弹窗评级星（实心暖金 / 描边浅奶）
    starFilled: `<svg class="svg-star svg-star--filled" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path d="M16 3 L19.8 10.7 L28.3 11.9 L22.1 17.9 L23.6 26.4 L16 22.4 L8.4 26.4 L9.9 17.9 L3.7 11.9 L12.2 10.7 Z" fill="#FFE074" stroke="#5C3A21" stroke-width="2.4" stroke-linejoin="round"/>
      <circle cx="14.2" cy="12.5" r="1.8" fill="#FFFDF7"/>
    </svg>`,
    starOutline: `<svg class="svg-star svg-star--empty" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path d="M16 3 L19.8 10.7 L28.3 11.9 L22.1 17.9 L23.6 26.4 L16 22.4 L8.4 26.4 L9.9 17.9 L3.7 11.9 L12.2 10.7 Z" fill="#FFF3E5" stroke="#B6937B" stroke-width="2.4" stroke-linejoin="round"/>
    </svg>`,

    // 贴纸 Logo 专属小闪光（暖金带暖棕微边）
    sparkle: `<svg class="logo-sparkle" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2C12.9 7.5 16.5 11.1 22 12C16.5 12.9 12.9 16.5 12 22C11.1 16.5 7.5 12.9 2 12C7.5 11.1 11.1 7.5 12 2Z" fill="#FFE074" stroke="#5C3A21" stroke-width="1.6" stroke-linejoin="round"/></svg>`,

    // 照片缺失时的可爱暖粉小鱼占位 SVG
    fishPlaceholder: `<svg class="photo-fish-svg" viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <path d="M46 32c-5-9-15-13-25-9-4 1.6-7.5 4.7-10 9 2.5 4.3 6 7.4 10 9 10 4 20 0 25-9Z" fill="#FAD2C2" stroke="#5C3A21" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M45 32l10-8v16l-10-8Z" fill="#FA9687" stroke="#5C3A21" stroke-width="2.8" stroke-linejoin="round"/>
      <circle cx="22" cy="30" r="2.4" fill="#5C3A21"/>
      <circle cx="26.5" cy="34.5" r="2.6" fill="#F79EB0" opacity="0.7"/>
      <path d="M31 27c2 2.5 2 7.5 0 10" stroke="#5C3A21" stroke-width="2.4" stroke-linecap="round"/>
    </svg>`,
  };

  // 兼容旧接口（背景插画已自带丰富手绘元素，仅保留空降级以防外部引用）
  const DECO_SVGS = {
    sparkle: UI_ICONS.sparkle,
  };

  function getIcon(name) {
    return UI_ICONS[name] || '';
  }

  function getDeco(name) {
    return DECO_SVGS[name] || UI_ICONS.sparkle;
  }

  return {
    UI_ICONS,
    DECO_SVGS,
    getIcon,
    getDeco,
  };
});

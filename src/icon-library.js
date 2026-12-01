/**
 * 统一图案库加载模块（替代旧双主题切换）：
 * - 通过本地服务运行时，动态读取 assets/icons.json（新增图案仅需放入 assets/icons/all/ 并更新该文件）
 * - 通过双击 index.html (file://) 打开时，自动降级读取 assets/icons-fallback.js
 */
(function (root, factory) {
  const exported = factory(root);
  if (typeof module === 'object' && module.exports) {
    module.exports = exported;
  } else {
    root.LLK = root.LLK || {};
    root.LLK.IconLibrary = exported;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window, function (root) {
  function normalizeIconsData(raw) {
    const list = raw && Array.isArray(raw.icons) ? raw.icons : [];
    const icons = list.map((item, idx) => {
      if (typeof item === 'string') {
        return {
          id: idx + 1,
          src: item,
          label: `图案 ${idx + 1}`,
          priority: 0,
        };
      }
      return {
        id: Number(item.id) || idx + 1,
        src: item.src || null,
        label: item.label || `图案 ${idx + 1}`,
        priority: Number(item.priority) || 0,
      };
    });

    if (icons.length === 0) {
      // 极端无配置降级：提供 24 个纯编号占位条目，保证逻辑可运行
      return Array.from({ length: 24 }, (_, idx) => ({
        id: idx + 1,
        src: null,
        label: `图案 ${idx + 1}`,
        priority: idx < 2 ? 2 : idx < 10 ? 1 : 0,
      }));
    }

    return icons;
  }

  async function loadIconLibrary(url = './assets/icons.json') {
    let data = null;
    if (typeof fetch === 'function') {
      try {
        const resp = await fetch(url, { cache: 'no-cache' });
        if (resp.ok) {
          data = await resp.json();
        }
      } catch (_err) {
        // file:// 双击模式下走降级脚本
      }
    }

    if (!data && root && root.__LLK_ICONS_FALLBACK__) {
      data = root.__LLK_ICONS_FALLBACK__;
    }

    return normalizeIconsData(data);
  }

  function preloadIcons(iconEntries) {
    if (typeof Image === 'undefined') {
      return Promise.resolve(new Map());
    }
    const statusMap = new Map();
    const tasks = iconEntries.map((entry) => {
      if (!entry.src) {
        statusMap.set(entry.id, false);
        return Promise.resolve();
      }
      return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          statusMap.set(entry.id, true);
          resolve();
        };
        img.onerror = () => {
          statusMap.set(entry.id, false);
          resolve();
        };
        img.src = entry.src;
      });
    });
    return Promise.all(tasks).then(() => statusMap);
  }

  return {
    normalizeIconsData,
    loadIconLibrary,
    preloadIcons,
  };
});

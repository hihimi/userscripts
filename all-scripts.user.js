// ==UserScript==
// @name         まとめスクリプト（hihimi/userscripts）
// @namespace    https://github.com/hihimi/userscripts
// @version      1.0.1
// @description  scripts/ にある全スクリプトを1本で動かす。オン・オフは Tampermonkey のメニューから
// @match        *://*/*
// @run-at       document-start
// @noframes
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @updateURL    https://raw.githubusercontent.com/hihimi/userscripts/main/all-scripts.user.js
// @downloadURL  https://raw.githubusercontent.com/hihimi/userscripts/main/all-scripts.user.js
// ==/UserScript==

// このファイルは build.js が作る。直接編集しない。
// 内容: 0fdfe11677a7c620
(function runtime(scripts) {
  const url = `${location.protocol}//${location.hostname}${location.pathname}${location.search}`;
  const isTop = window.top === window.self;

  for (const s of scripts) {
    const key = `enabled:${s.id}`;
    let on = GM_getValue(key, true);

    if (isTop) {
      const menu = (note) => {
        GM_registerMenuCommand(`${on ? '✅ オン' : '⬜ オフ'}: ${s.name}${note}`, () => {
          on = !on;
          GM_setValue(key, on);
          menu('（再読み込みで反映）');
        }, { id: key, autoClose: false });
      };
      menu('');
    }

    if (!on || (s.noframes && !isTop)) continue;
    if (!s.match.some((r) => r.test(url)) || s.exclude.some((r) => r.test(url))) continue;

    const run = () => {
      try {
        s.run();
      } catch (e) {
        console.error(`[all-scripts] ${s.name}`, e); // 1本の失敗で他を止めない
      }
    };
    if (s.runAt === 'document-start' || document.readyState !== 'loading') run();
    else document.addEventListener('DOMContentLoaded', s.runAt === 'document-end' ? run : () => setTimeout(run), { once: true });
  }
})([
  {
    id: "short-product-url",
    name: "商品ページURL短縮（Amazon / AliExpress）",
    match: [/^https:\/\/www\.amazon\.co\.jp\/.*$/, /^https:\/\/www\.amazon\.com\/.*$/, /^https:\/\/(?:[^/]+\.)?aliexpress\.com\/.*$/, /^https:\/\/(?:[^/]+\.)?aliexpress\.us\/.*$/],
    exclude: [],
    runAt: "document-idle",
    noframes: true,
    run() {
(() => {
  'use strict';

  // 商品ページなら短いURLを、それ以外なら null を返す
  function shorten(href) {
    const { origin, hostname, pathname } = new URL(href);
    if (/(^|\.)amazon\.(co\.jp|com)$/.test(hostname)) {
      const m = pathname.match(/\/(?:dp|gp\/product|gp\/aw\/d)\/([A-Z0-9]{10})(?=\/|$)/);
      return m && `${origin}/dp/${m[1]}/`;
    }
    if (/(^|\.)aliexpress\.(com|us)$/.test(hostname)) {
      const m = pathname.match(/^\/(?:item|i)\/(?:[^/]+\/)?(\d+)\.html$/);
      return m && `${origin}/item/${m[1]}.html`;
    }
    return null;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { shorten }; // Node でのテスト用
    return;
  }

  function clean() {
    const url = shorten(location.href);
    if (url && url !== location.href) history.replaceState(history.state, '', url);
  }

  // ページ側が最初に色・サイズなどのパラメータを読み終えるのを待ってから書き換える。
  // 以後も、色の切り替えなどでURLが変わるたびに短くする。
  let timer;
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(clean, 1000);
  }

  function start() {
    schedule();
    if (window.navigation) navigation.addEventListener('currententrychange', schedule);
    else addEventListener('popstate', schedule);
  }

  if (document.readyState === 'complete') start();
  else addEventListener('load', start, { once: true });
})();
    },
  },
]);

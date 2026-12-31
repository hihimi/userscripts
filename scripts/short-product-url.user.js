// ==UserScript==
// @name         商品ページURL短縮（Amazon / AliExpress）
// @namespace    https://github.com/hihimi/userscripts
// @version      1.0.0
// @description  商品ページのアドレスバーから、パラメータなどの余計な部分を再読み込みなしで取り除く
// @match        https://www.amazon.co.jp/*
// @match        https://www.amazon.com/*
// @match        https://*.aliexpress.com/*
// @match        https://*.aliexpress.us/*
// @run-at       document-idle
// @noframes
// @grant        none
// @updateURL    https://raw.githubusercontent.com/hihimi/userscripts/main/scripts/short-product-url.user.js
// @downloadURL  https://raw.githubusercontent.com/hihimi/userscripts/main/scripts/short-product-url.user.js
// ==/UserScript==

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

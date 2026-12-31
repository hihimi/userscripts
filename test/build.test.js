const test = require('node:test');
const assert = require('node:assert');
const vm = require('node:vm');
const { build, matchToRegExp } = require('../build.js');

const script = (name, meta, body) => ({
  file: `${name}.user.js`,
  source: `// ==UserScript==\n// @name ${name}\n// @grant unsafeWindow\n${meta.map((m) => `// @${m}\n`).join('')}// ==/UserScript==\n${body}`,
});

// まとめ版を偽の Tampermonkey 環境で動かす
function load(files, href, { store = {}, frame = false, readyState = 'complete' } = {}) {
  const ran = [], errors = [], menu = new Map(), ready = [];
  const self = {};
  vm.runInNewContext(build(files, '1.0.0'), {
    ran,
    location: new URL(href),
    window: { self, top: frame ? {} : self },
    document: { readyState, addEventListener: (_, f) => ready.push(f) },
    setTimeout: (f) => f(),
    console: { error: (...a) => errors.push(a) },
    GM_getValue: (k, d) => store[k] ?? d,
    GM_setValue: (k, v) => { store[k] = v; },
    GM_registerMenuCommand: (label, click, { id }) => menu.set(id, { label, click }),
  });
  return { ran, errors, menu, ready, store };
}

test('@match の判定', () => {
  const ok = (p, u) => matchToRegExp(p).test(u);
  assert(ok('https://*.aliexpress.com/*', 'https://ja.aliexpress.com/item/1.html?a=1'));
  assert(ok('https://*.aliexpress.com/*', 'https://aliexpress.com/'));
  assert(!ok('https://*.aliexpress.com/*', 'https://evilaliexpress.com/'));
  assert(!ok('https://*.aliexpress.com/*', 'https://evil.com/x.aliexpress.com/'));
  assert(!ok('https://www.amazon.com/*', 'https://wwwxamazon.com/'));
  assert(!ok('https://www.amazon.com/*', 'http://www.amazon.com/'));
  assert(ok('*://*/*', 'http://example.com/'));
  assert.throws(() => matchToRegExp('/regex/'));
});

test('合うサイトのスクリプトだけ動き、1本の失敗は他に影響しない', () => {
  const files = [
    script('bad', ['match https://a.com/*'], 'throw new Error("x")'),
    script('a', ['match https://a.com/*', 'exclude-match https://a.com/no*'], 'ran.push("a") // 末尾コメント'),
    script('b', ['match https://b.com/*'], 'ran.push("b")'),
  ];
  const r = load(files, 'https://a.com/x');
  assert.deepStrictEqual([...r.ran], ['a']);
  assert.strictEqual(r.errors.length, 1);
  assert.deepStrictEqual([...load(files, 'https://a.com/no').ran], []);
});

test('メニューで個別にオフにでき、次の読み込みから動かない', () => {
  const files = [script('a', ['match *://*/*'], 'ran.push("a")'), script('b', ['match *://*/*'], 'ran.push("b")')];
  const r = load(files, 'https://a.com/');
  assert.match(r.menu.get('enabled:a').label, /オン: a$/);
  r.menu.get('enabled:a').click();
  assert.match(r.menu.get('enabled:a').label, /オフ: a（再読み込みで反映）$/);
  const again = load(files, 'https://a.com/', { store: r.store });
  assert.deepStrictEqual([...again.ran], ['b']);
  assert.match(again.menu.get('enabled:a').label, /オフ: a$/);
});

test('@noframes と @run-at', () => {
  const files = [
    script('top', ['match *://*/*', 'noframes'], 'ran.push("top")'),
    script('any', ['match *://*/*'], 'ran.push("any")'),
    script('start', ['match *://*/*', 'run-at document-start'], 'ran.push("start")'),
  ];
  const f = load(files, 'https://a.com/', { frame: true });
  assert.deepStrictEqual([...f.ran], ['any', 'start']);
  assert.strictEqual(f.menu.size, 0);
  const l = load(files, 'https://a.com/', { readyState: 'loading' });
  assert.deepStrictEqual([...l.ran], ['start']);
  l.ready.forEach((fn) => fn());
  assert.deepStrictEqual([...l.ran], ['start', 'top', 'any']);
});

test('権限はまとめ、再現できない指定は止める', () => {
  const out = build([script('a', ['match *://*/*', 'grant GM_xmlhttpRequest', 'connect x.com'], '')], '1.0.0');
  assert.match(out, /@grant\s+GM_xmlhttpRequest/);
  assert.match(out, /@connect\s+x\.com/);
  assert.throws(() => build([script('a', ['match *://*/*', 'require https://x.com/y.js'], '')], '1.0.0'), /@require/);
});

test('文法エラーのあるスクリプトは、ファイル名を示して止める', () => {
  assert.throws(() => build([script('bad', ['match *://*/*'], 'const x = ;')], '1.0.0'), /bad\.user\.js: 文法エラー/);
});

test('@grant none と指定なしは、確認済みのもの以外は止める', () => {
  const file = (name, grant) => ({ file: name, source: `// ==UserScript==\n// @name a\n// @match *://*/*\n${grant}// ==/UserScript==\n` });
  assert.throws(() => build([file('a.user.js', '// @grant none\n')], '1.0.0'), /unsafeWindow/);
  assert.throws(() => build([file('a.user.js', '')], '1.0.0'), /unsafeWindow/);
  build([file('short-product-url.user.js', '// @grant none\n')], '1.0.0');
});

test('中身が違えば、@version が同じでも「内容」の行が変わる', () => {
  const line = (body) => build([script('a', ['match *://*/*'], body)], '1.0.1').match(/^\/\/ 内容: \w{16}$/m)[0];
  assert.notStrictEqual(line('1'), line('2'));
  assert.strictEqual(line('1'), line('1'));
});

// scripts/*.user.js を1本にまとめて all-scripts.user.js を作る。
//   node build.js          作り直す（中身が変わったら @version も自動で上がる）
//   node build.js --check  作り直し忘れがないか確かめる（CI用）
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const OUT = path.join(__dirname, 'all-scripts.user.js');
const DIR = path.join(__dirname, 'scripts');
const URL_ = 'https://raw.githubusercontent.com/hihimi/userscripts/main/all-scripts.user.js';
const RUN_AT = ['document-start', 'document-end', 'document-idle'];
const IGNORED = ['name', 'namespace', 'version', 'description', 'author', 'license', 'icon', 'updateURL', 'downloadURL'];
const USED = ['match', 'exclude-match', 'run-at', 'noframes', 'grant', 'connect'];
const BASE_GRANTS = ['GM_getValue', 'GM_setValue', 'GM_registerMenuCommand'];
// @grant none（または指定なし）でも、ページ側の変数を使わず、まとめ版で動くと確かめたもの
const SANDBOX_OK = ['short-product-url.user.js'];

function parseMeta(source, file) {
  const block = source.match(/^\/\/ ==UserScript==\r?\n([\s\S]*?)^\/\/ ==\/UserScript==/m);
  if (!block) throw new Error(`${file}: ==UserScript== がありません`);
  const meta = {};
  for (const line of block[1].split(/\r?\n/)) {
    const m = line.match(/^\/\/ @(\S+)\s*(.*?)\s*$/);
    if (!m) continue;
    // まとめ版で再現できない指定を黙って無視すると壊れ方が分かりにくいので、ここで止める
    if (!IGNORED.includes(m[1]) && !USED.includes(m[1])) throw new Error(`${file}: @${m[1]} はまとめ版では未対応です`);
    (meta[m[1]] ??= []).push(m[2]);
  }
  if (!meta.name || !meta.match) throw new Error(`${file}: @name と @match が必要です`);
  const runAt = meta['run-at']?.[0] ?? 'document-idle';
  if (!RUN_AT.includes(runAt)) throw new Error(`${file}: @run-at ${runAt} は未対応です`);
  // まとめ版は権限付きで動くので、単体の @grant none と違ってページ側の変数が直接は見えない
  if ((meta.grant ?? ['none']).includes('none') && !SANDBOX_OK.includes(file)) {
    throw new Error(`${file}: @grant none はまとめ版では再現できません。ページ側の変数を使うなら @grant unsafeWindow を付けて unsafeWindow.変数名 と書き、使わないなら build.js の SANDBOX_OK に足してください`);
  }
  return { ...meta, runAt };
}

// @match の書式を「プロトコル//ホスト/パス?クエリ」に対する正規表現へ変換する
function matchToRegExp(pattern) {
  const m = pattern.match(/^(\*|https?):\/\/(\*|(?:\*\.)?[^/*:]+)(\/.*)$/);
  if (!m) throw new Error(`未対応の @match です: ${pattern}`);
  const esc = (s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
  const scheme = m[1] === '*' ? 'https?' : m[1];
  const host = m[2] === '*' ? '[^/]+' : m[2].startsWith('*.') ? `(?:[^/]+\\.)?${esc(m[2].slice(2))}` : esc(m[2]);
  return new RegExp(`^${scheme}://${host}${esc(m[3]).replace(/\*/g, '.*')}$`);
}

// ヘッダーを除いた本体を返す。文法エラーが1本でもあるとまとめ版全体が動かなくなるので、ここで止める
function parseBody(source, file) {
  const body = source.replace(/^\/\/ ==UserScript==[\s\S]*?^\/\/ ==\/UserScript==\r?\n/m, '').trim();
  try {
    new vm.Script(`({ run() {\n${body}\n} })`);
  } catch (e) {
    throw new Error(`${file}: 文法エラーです: ${e.message}`);
  }
  return body;
}

// まとめ版の中で動く部分
function runtime(scripts) {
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
}

function build(files, version) {
  const all = files.map(({ file, source }) => ({ file, source, meta: parseMeta(source, file) }));
  const union = (key) => all.flatMap(({ meta }) => meta[key] ?? []);
  const grants = new Set([...BASE_GRANTS, ...union('grant').filter((g) => g !== 'none')]);
  const header = [
    ['name', 'まとめスクリプト（hihimi/userscripts）'],
    ['namespace', 'https://github.com/hihimi/userscripts'],
    ['version', version],
    ['description', 'scripts/ にある全スクリプトを1本で動かす。オン・オフは Tampermonkey のメニューから'],
    // 対象サイトを増やす更新は Tampermonkey が確認を求めることがあるので、最初から全サイトにしておく
    ['match', '*://*/*'],
    ['run-at', 'document-start'],
    ...(all.every(({ meta }) => meta.noframes) ? [['noframes', '']] : []),
    ...[...grants].map((g) => ['grant', g]),
    ...[...new Set(union('connect'))].map((c) => ['connect', c]),
    ['updateURL', URL_],
    ['downloadURL', URL_],
  ].map(([k, v]) => `// @${k.padEnd(12)} ${v}`.trimEnd());
  const entries = all.map(({ file, source, meta }) => {
    const list = (patterns = []) => `[${patterns.map(matchToRegExp).join(', ')}]`;
    return `  {
    id: ${JSON.stringify(path.basename(file, '.user.js'))},
    name: ${JSON.stringify(meta.name[0])},
    match: ${list(meta.match)},
    exclude: ${list(meta['exclude-match'])},
    runAt: ${JSON.stringify(meta.runAt)},
    noframes: ${Boolean(meta.noframes)},
    run() {
${parseBody(source, file)}
    },
  },`;
  });
  const render = (hash) => `// ==UserScript==
${header.join('\n')}
// ==/UserScript==

// このファイルは build.js が作る。直接編集しない。
// 内容: ${hash}
(${runtime})([
${entries.join('\n')}
]);
`;
  // 並行する2つのPRが同じ @version になっても、この行が必ず衝突するので、作り直さずにはマージできない
  return render(crypto.createHash('sha256').update(render('')).digest('hex').slice(0, 16));
}

function main() {
  const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.user.js')).sort()
    .map((file) => ({ file, source: fs.readFileSync(path.join(DIR, file), 'utf8') }));
  const old = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  // 衝突の印が残ったまま実行されたときは、両側のうち新しい方から数える
  const version = [...old.matchAll(/^\/\/ @version\s+(\S+)/gm)].map((m) => m[1])
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).at(-1) ?? '1.0.0';
  if (build(files, version) === old) return console.log('all-scripts.user.js は最新です');
  if (process.argv.includes('--check')) {
    console.error('all-scripts.user.js が古いままです。node build.js を実行してください');
    process.exit(1);
  }
  const next = old ? version.replace(/\d+$/, (n) => Number(n) + 1) : version;
  fs.writeFileSync(OUT, build(files, next));
  console.log(`all-scripts.user.js を ${next} にしました`);
}

module.exports = { build, matchToRegExp };
if (require.main === module) main();

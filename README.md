# userscripts

Tampermonkey 用のスクリプト集。

## インストール

**[まとめスクリプトをインストール](https://raw.githubusercontent.com/hihimi/userscripts/main/all-scripts.user.js)**

これ1本で下の全部が動く。スクリプトが増えても、入れ直す必要はない。

| 中身 | 内容 | 単体で使う場合 |
| --- | --- | --- |
| 商品ページURL短縮 | Amazon（co.jp / com）と AliExpress の商品ページのURLを、再読み込みなしで短くする | [インストール](https://raw.githubusercontent.com/hihimi/userscripts/main/scripts/short-product-url.user.js) |

- 個別のオン・オフは、ページを開いて Tampermonkey のアイコンを押すと出るメニューから。再読み込みで反映される。
- 単体版を入れてあるなら、二重に動かないように単体版を Tampermonkey から削除する。

## 仕組み

- `build.js` が `scripts/*.user.js` を1本にまとめて `all-scripts.user.js` を作る。
- `main` に入ると、Tampermonkey が更新確認のときに自動で取り込む。
- 実行時にコードをダウンロードして動かす方式は、サイトのCSPに止められることがあるので使っていない。
- 全サイトで動く権限を持つので、GitHub の2段階認証を必ず有効にしておく。

## スクリプトの追加・変更

1. `scripts/名前.user.js` を足すか直す。直したときは、その `@version` も上げる。
2. `node build.js` を実行する（`all-scripts.user.js` の `@version` は自動で上がる）。
3. 上の表を直して、プルリクエストを出す。

- `@require` など、まとめ版で再現できない指定は `build.js` がエラーにする。
- 文法エラーのあるスクリプトも `build.js` がエラーにする。
- `@grant none` のスクリプトは、まとめ版ではページ側の変数が直接見えない。使うなら `@grant unsafeWindow` を付けて `unsafeWindow.変数名` と書く。使わないなら `build.js` の `SANDBOX_OK` に足す。
- `all-scripts.user.js` が衝突したら、`main` を取り込んで `node build.js` を実行し直す（衝突の印は残ったままでよい）。
- `@connect` を新しく足した更新は、Tampermonkey が確認を求めることがある。
- `GM_setValue` の保存先は全スクリプトで共有なので、キーの先頭にスクリプト名を付ける。

## テスト

```
node --test test/*.test.js
node build.js --check
```

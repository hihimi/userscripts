# userscripts

Tampermonkey 用のスクリプト集。

| スクリプト | 内容 | インストール |
| --- | --- | --- |
| 商品ページURL短縮 | Amazon（co.jp / com）と AliExpress の商品ページのURLを、再読み込みなしで短くする | [インストール](https://raw.githubusercontent.com/hihimi/userscripts/main/scripts/short-product-url.user.js) |

## 仕組み

- 初回だけ、上のリンクを開いて「インストール」を押す。
- 以後は `main` の `@version` が上がると、Tampermonkey が更新確認のときに自動で取り込む。
- スクリプトを変えるときは `@version` を必ず上げる（プルリクエストのチェックで確認する）。

## テスト

```
node --test test/*.test.js
```

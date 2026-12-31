const test = require('node:test');
const assert = require('node:assert');
const { shorten } = require('../scripts/short-product-url.user.js');

const amazon = 'https://www.amazon.co.jp/dp/B0F7JV5GP5/';
const ali = 'https://ja.aliexpress.com/item/1005007557525679.html';
const cases = [
  ['https://www.amazon.co.jp/Amazon%E3%83%99%E3%83%BC%E3%82%B7%E3%83%83%E3%82%AF-1-8m/dp/B0F7JV5GP5/?_encoding=UTF8&ref_=pd_hp_d_r_btf_dealz_dotda_c', amazon],
  ['https://www.amazon.co.jp/dp/B0F7JV5GP5', amazon],
  ['https://www.amazon.co.jp/dp/B0F7JV5GP5/ref=sr_1_1?th=1&psc=1#customerReviews', amazon],
  ['https://www.amazon.co.jp/gp/product/B0F7JV5GP5?smid=X', amazon],
  ['https://www.amazon.co.jp/gp/aw/d/B0F7JV5GP5/', amazon],
  ['https://www.amazon.co.jp/-/en/dp/B0F7JV5GP5/', amazon],
  [amazon, amazon],
  ['https://www.amazon.co.jp/s?k=/dp/B0F7JV5GP5/', null],
  ['https://www.amazon.co.jp/product-reviews/B0F7JV5GP5/', null],
  ['https://www.amazon.co.jp/gp/cart/view.html', null],
  ['https://ja.aliexpress.com/item/1005007557525679.html?pdp_ext_f=%7B%22ship_from%22%3A%22CN%22%7D&mainPicRatio=1&aecmd=true&gatewayAdapt=glo2jpn', ali],
  ['https://ja.aliexpress.com/item/some-name/1005007557525679.html', ali],
  ['https://ja.aliexpress.com/i/1005007557525679.html', ali],
  [ali, ali],
  ['https://ja.aliexpress.com/w/wholesale-mouse.html?page=2', null],
  ['https://www.aliexpress.com/p/order/index.html', null],
];
for (const [input, expected] of cases) {
  test(input, () => assert.strictEqual(shorten(input), expected));
}

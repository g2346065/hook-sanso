# HOOK散走

いつもならスルーする、ちょっとした引っかかりに、名前をつけてみる。

五感を研ぎ澄ませて、自転車で地域を散走。いいこと、わるいこと、奇妙なこと——気になったら止まって、名づけて、地図にシェアする。
名前が集まると、まだ誰も言葉にしていなかった地域の課題が見えてきます。

公開ページ：https://g2346065.github.io/hook-sanso/

## 構成
- `index.html`：トップ（コンセプト＋地図＋イベントの帯）
- `about.html`：HOOK散走とは
- `start.html`：はじめよう
- `support.html`：サポートする（応援したいお店・地域の人向け）
- `css/` `js/` `img/`：見た目・動き・画像
- `pdf/`：はじめようページの「あそびかた」のPDFと画像、その元になるページ `asobikata-a4.html`（作り直しは `tools/make-start-pdf.ps1` と `tools/make-start-png.mjs`）
- `supabase/`：データベース作成用SQLと準備手順
- `SPEC.md`：仕様書 ／ `COPY.md`：画面の文言 ／ `about_draft.md`：サイトの文章

## 技術
HTML / CSS / JavaScript（ビルド不要）、Leaflet + OpenStreetMap、Supabase、GitHub Pages

2026 HOOK散走

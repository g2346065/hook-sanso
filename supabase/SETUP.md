# Supabase の準備手順

所要時間：15分くらい。アカウント作成とキーの確認は、ご自身で行ってください。

## 1. アカウントとプロジェクトを作る
1. https://supabase.com を開き「Start your project」→ GitHub アカウントでサインイン。
2. 「New project」をクリック。
   - **Name**：`hook-sanso`（自由）
   - **Database Password**：自動生成でOK（パスワード管理アプリなどに保存。サイトでは使いません）
   - **Region**：`Northeast Asia (Tokyo)`
   - プランは **Free** のまま
3. 「Create new project」→ 1〜2分待つ。

## 2. データベースを作る
1. 左メニューの **SQL Editor** を開く。
2. このフォルダの [schema.sql](schema.sql) の中身を**全部**貼り付けて **Run**。
3. 「Success. No rows returned」と出ればOK。
4. 左メニューの **Table Editor** に `hooks` `events` `event_reports` の3つの表ができていることを確認。

## 3. 接続情報を確認する
1. 左メニュー下の **Project Settings**（歯車）→ **API Keys**（または **Data API**）を開く。
2. 次の2つを確認：
   - **Project URL**：`https://xxxxxxxx.supabase.co`
   - **公開用のキー**：`anon` `public` と書かれたキー（`eyJ...` で始まる長い文字列）、
     または **Publishable key**（`sb_publishable_...` で始まる）
3. ⚠ **`service_role` / Secret key は絶対に使わない・共有しない**でください（管理者用の鍵です）。

## 4. サイトにつなぐ
[js/config.js](../js/config.js) の2行に貼り付けて保存：
```js
export const SUPABASE_URL = "https://xxxxxxxx.supabase.co";
export const SUPABASE_ANON_KEY = "eyJ...（または sb_publishable_...）";
```
- 公開用のキーはサイトに書いても安全です（SQLで「読む」「追加する」だけを許可しているため）。
- AIに任せる場合は、URLと**公開用のキーだけ**をチャットに貼ってください。

## 5. 動作確認
- 地図左下の「デモモード」の表示が消えていれば接続成功。
- はじめは投稿が0件なので、地図は空です。試しに1件シェアしてみて、Table Editor の `hooks` に増えるか確認。

## 管理者向けメモ
- **不適切な投稿の削除**：Table Editor で該当の行を選んで削除。イベントを削除すると、その報告も一緒に消えます。
- **無料プランの注意**：1週間アクセスがないとプロジェクトが一時停止します。管理画面の「Restore」で再開できます（データは残ります）。

# サロン入口 セットアップ

ページ: `https://will358it.github.io/entry/`（main に反映されたあと）

## 1. アイデアの送り先（Google スプレッドシート + Apps Script）

1. Google スプレッドシートを新しく作る（名前の例: `アイデア箱（入口）`）。
2. 「拡張機能」→「Apps Script」を開き、下のコードを貼り付けて保存する。
3. 「デプロイ」→「新しいデプロイ」→ 種類「ウェブアプリ」。
   - 次のユーザーとして実行: **自分**
   - アクセスできるユーザー: **全員**
4. 表示された「ウェブアプリのURL」（`https://script.google.com/macros/s/…/exec`）を、ページ下の「設定」→「アイデアの送り先URL」に貼って保存する。

URL は推測できない長さで、書き込み専用（追加だけで、読み出しはできない）。URL は人に共有しない。

```js
const SHEET_NAME = 'アイデア箱';

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    const idea = String(body.idea || '').trim().slice(0, 2000);
    const id = String(body.id || '').slice(0, 40);
    if (!idea) return out_({ ok: false, error: 'empty' });

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sh = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
    if (sh.getLastRow() === 0) sh.appendRow(['日付', 'アイデア', '関連', '状態', 'ID']);

    // 同じIDの再送は追加しない（通信が切れて再送されたとき用）
    const last = sh.getLastRow();
    if (id && last > 1) {
      const from = Math.max(2, last - 99);
      const ids = sh.getRange(from, 5, last - from + 1, 1).getValues().flat();
      if (ids.indexOf(id) !== -1) return out_({ ok: true, duplicate: true });
    }

    const now = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd HH:mm');
    sh.appendRow([now, idea, '入口の画面', '未整理', id]);
    return out_({ ok: true });
  } catch (err) {
    return out_({ ok: false, error: 'bad_request' });
  }
}

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
```

## 2. タスクを追加する（朝のウィジェット）

朝のウィジェットは iPhone の Scriptable アプリで動いている。ボタンから、その「追加」を呼ぶ。
ページ下の「設定」→「タスク追加のリンク」に、次の形で入れる。

```
scriptable:///run/スクリプト名
```

スクリプト名は、Scriptable アプリに表示されている名前（拡張子なし）。
追加の入力画面を直接開く場合は、そのスクリプトが URL の引数を受けられる必要がある（別セッションの Scriptable 側の対応）。

## 3. 今日の予約を見る

Google カレンダーの今日の表示を開く（設定は不要）。予約は SALON BOARD から Google カレンダーに同期されている想定。

## 4. ホーム画面に追加

iPhone の Safari でページを開き、共有ボタン →「ホーム画面に追加」。

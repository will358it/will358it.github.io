(() => {
  'use strict';

  const KEY_IDEA_URL = 'entry.ideaUrl';
  const KEY_TASK_LINK = 'entry.taskLink';
  const KEY_QUEUE = 'entry.ideaQueue';
  const IDEA_URL_PREFIX = 'https://script.google.com/macros/s/';
  const TASK_SCHEMES = ['scriptable://', 'shortcuts://', 'x-apple-reminderkit://', 'https://'];

  const $ = id => document.getElementById(id);
  const store = {
    get(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } },
    set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } },
  };

  function readQueue() {
    try {
      const q = JSON.parse(store.get(KEY_QUEUE) || '[]');
      return Array.isArray(q) ? q.filter(i => i && typeof i.text === 'string' && typeof i.id === 'string') : [];
    } catch (e) { return []; }
  }
  function writeQueue(q) { store.set(KEY_QUEUE, JSON.stringify(q)); renderQueue(); }
  function renderQueue() { $('queue-count').textContent = String(readQueue().length); }

  function say(text) {
    const m = $('message');
    m.textContent = text || '';
    m.hidden = !text;
  }

  function isIdeaUrl(u) { return typeof u === 'string' && u.startsWith(IDEA_URL_PREFIX) && u.length < 400; }
  function isTaskLink(u) {
    return typeof u === 'string' && u.length < 400 && TASK_SCHEMES.some(s => u.toLowerCase().startsWith(s));
  }

  function showToday() {
    const d = new Date();
    const w = ['日', '月', '火', '水', '木', '金', '土'][d.getDay()];
    $('today').textContent = `${d.getMonth() + 1}月${d.getDate()}日（${w}）`;
  }

  // ---- アイデアを預ける -------------------------------------------------
  // 先に端末内の待ち行列へ入れてから送る。通信が切れても、思いつきは消えない。
  async function sendOne(item, url) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      credentials: 'omit',
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
      body: JSON.stringify({ id: item.id, idea: item.text }),
    });
    if (!res.ok) throw new Error('http ' + res.status);
    const body = await res.json();
    if (!body || body.ok !== true) throw new Error('rejected');
  }

  async function flush() {
    const url = store.get(KEY_IDEA_URL);
    const queue = readQueue();
    if (!queue.length) return { sent: 0, left: 0, reason: '' };
    if (!isIdeaUrl(url)) return { sent: 0, left: queue.length, reason: 'no-url' };
    let sent = 0;
    for (const item of queue) {
      try {
        await sendOne(item, url);
        sent += 1;
        writeQueue(readQueue().filter(i => i.id !== item.id));
      } catch (e) {
        return { sent, left: readQueue().length, reason: 'network' };
      }
    }
    return { sent, left: 0, reason: '' };
  }

  async function saveIdea() {
    const box = $('idea-text');
    const text = box.value.trim();
    if (!text) { say('アイデアを入力してください。'); box.focus(); return; }
    const item = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), text: text.slice(0, 2000) };
    writeQueue(readQueue().concat(item));
    box.value = '';
    $('idea-send').disabled = true;
    say('預けています…');
    const r = await flush();
    $('idea-send').disabled = false;
    if (r.reason === 'no-url') {
      say('この端末に保存しました。送り先がまだ未設定です。下の「設定」にURLを入れると送られます。');
      $('settings').open = true;
    } else if (r.reason === 'network') {
      say('通信できなかったため、この端末に保存しました。電波のよい所で、設定の「未送信を送る」を押してください。');
    } else {
      say('預かりました。');
      $('idea-panel').hidden = true;
    }
  }

  // ---- タスクを追加する -------------------------------------------------
  function openTask() {
    const link = store.get(KEY_TASK_LINK);
    if (!isTaskLink(link)) {
      say('タスク追加のリンクがまだ未設定です。下の「設定」に入れてください。');
      $('settings').open = true;
      return;
    }
    say('');
    location.href = link;
  }

  // ---- 設定 -------------------------------------------------------------
  function saveSettings() {
    const idea = $('set-idea').value.trim();
    const task = $('set-task').value.trim();
    if (idea && !isIdeaUrl(idea)) { say('アイデアの送り先URLは「' + IDEA_URL_PREFIX + '」で始まる必要があります。'); return; }
    if (task && !isTaskLink(task)) { say('タスク追加のリンクは scriptable:// や shortcuts:// などで始めてください。'); return; }
    store.set(KEY_IDEA_URL, idea);
    store.set(KEY_TASK_LINK, task);
    say('設定を保存しました。');
    if (idea) flush().then(r => { if (r.sent) say(`設定を保存し、未送信の${r.sent}件を送りました。`); });
  }

  function init() {
    showToday();
    $('set-idea').value = store.get(KEY_IDEA_URL);
    $('set-task').value = store.get(KEY_TASK_LINK);
    renderQueue();

    $('btn-idea').addEventListener('click', () => {
      $('idea-panel').hidden = false;
      say('');
      $('idea-text').focus();
    });
    $('idea-close').addEventListener('click', () => { $('idea-panel').hidden = true; });
    $('idea-send').addEventListener('click', saveIdea);
    $('btn-task').addEventListener('click', openTask);
    $('set-save').addEventListener('click', saveSettings);
    $('queue-flush').addEventListener('click', async () => {
      const r = await flush();
      if (r.reason === 'no-url') say('送り先URLが未設定です。');
      else if (r.reason === 'network') say('通信できませんでした。あとでもう一度お試しください。');
      else say(r.sent ? `${r.sent}件を送りました。` : '未送信はありません。');
    });

    if (store.get(KEY_IDEA_URL) && readQueue().length) flush();
  }

  init();
})();

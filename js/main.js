//追加
console.log('MAIN_JS_LOADED');

let trace = [];
let idx = 0;

function renderStep() {
  if (!trace.length) return;
  const e = trace[idx];
  const viz = document.getElementById('viz');

  const prev = idx > 0 ? (trace[idx-1].globals || {}) : {};
  const curr = e.globals || {};

  viz.innerHTML = `
    <div><b>イベント:</b> ${e.event}</div>
    <div><b>関数:</b> ${e.func_name}</div>
    <div><b>行番号:</b> ${e.line ?? '-'}</div>
    <div><b>例外:</b> ${e.exception_msg ? e.exception_msg : '-'}</div>
    <h4>グローバル変数の変化</h4>
    <div class="vars">${renderDictWithDiff(prev, curr)}</div>
  `;
}


// prev と curr はそれぞれ一つ前と今のステップの globals（あるいはローカル） 追加
function diffVars(prev = {}, curr = {}) {
  const pKeys = new Set(Object.keys(prev));
  const cKeys = new Set(Object.keys(curr));
  const added = [...cKeys].filter(k => !pKeys.has(k));
  const removed = [...pKeys].filter(k => !cKeys.has(k));
  const common = [...cKeys].filter(k => pKeys.has(k));

  const changed = common.filter(k => JSON.stringify(prev[k]) !== JSON.stringify(curr[k]));
  return { added, removed, changed };
}

function renderDictWithDiff(prev, curr) {
  const { added, removed, changed } = diffVars(prev, curr);
  const toLine = (k, v, cls) => `<div class="${cls}">${k}: ${escapeHtml(JSON.stringify(v))}</div>`;
  const lines = [];

  // 現在あるキー （新規と共通）
  for (const k of Object.keys(curr)) {
    let cls = "same";
    if (added.includes(k)) cls = "added";        // 新規（緑）
    else if (changed.includes(k)) cls = "changed"; // 値更新（黄）
    lines.push(toLine(k, curr[k], cls));
  }
  // 消えたキー
  for (const k of removed) {
    lines.push(toLine(k, prev[k], "removed"));     // 削除（赤・取り消し線など）
  }
  return lines.join("");
}




async function runCode(code) {
  const res = await fetch('/cgi-bin/web_exec.py', {
    method: 'POST',
    headers: {'Content-Type': 'application/x-www-form-urlencoded'},
    body: new URLSearchParams({ user_script: code, max_instructions: 500 })
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return await res.json();
}

document.addEventListener('DOMContentLoaded', () => {
  // 言語選択UIがある前提で取得（なければ追加してください）
  const langSel = document.getElementById('lang');
  document.getElementById('code-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = document.getElementById('code-input').value;
    const lang = langSel ? langSel.value : 'python';

    try {
      const res = await fetch('/cgi-bin/web_exec.py', {
       method: 'POST',
        headers: {'Content-Type': 'application/x-www-form-urlencoded'},
        body: new URLSearchParams({ user_script: code, max_instructions: 500, lang })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      trace = Array.isArray(json) ? json : [];
      document.getElementById('debug').textContent = JSON.stringify(json, null, 2);

      if (trace.length) {
        idx = 0;
        document.getElementById('controls').style.display = 'inline-block';
        renderStep();
      } else {
        document.getElementById('viz').textContent = 'トレースが空です。';
        document.getElementById('stdout').textContent = '';
        document.getElementById('controls').style.display = 'none';
      }
    } catch (err) {
      document.getElementById('viz').textContent = `エラー: ${err.message}`;
      document.getElementById('controls').style.display = 'none';
    }
  });

  document.getElementById('prev').addEventListener('click', () => {
    if (!trace.length) return;
    idx = Math.max(0, idx - 1);
    renderStep();
  });
  document.getElementById('next').addEventListener('click', () => {
    if (!trace.length) return;
    idx = Math.min(trace.length - 1, idx + 1);
    renderStep();
  });
});

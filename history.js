// history.js（履歴フル実装・メモ／手書き完全連動版）
console.log("[history.js] loaded");

// ===================== 設定 =====================
const KEY = "opt_codeHistory_v2"; // v2：互換性のためキーを分ける
const MAX = 50;

// ローカル保存キー（entryId 単位・hash 単位の両対応）
const NOTE_BY_ID     = "opt_note_entry_";   // + {id}
const NOTE_BY_HASH   = "opt_note_hash_";    // + {hash}
const SKETCH_BY_ID   = "opt_sketch_entry_"; // + {id}
const SKETCH_BY_HASH = "opt_sketch_hash_";  // + {hash}

// ===================== ユーティリティ =====================
function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || []; }
  catch { return []; }
}


// function save(arr) { localStorage.setItem(KEY, JSON.stringify(arr)); }
// サイズ計測
function save(arr) {
  const json = JSON.stringify(arr);

  // ★ 履歴全体サイズ（bytes）
  const bytes = new Blob([json]).size;

  console.log("[history] total size (bytes):", bytes);
  console.log("[history] entries:", arr.length);
  console.log("[history] avg per entry (bytes):", bytes / arr.length);

  localStorage.setItem(KEY, json);
}


function fmt(ts) {
  const d = new Date(ts), p = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

// コード正規化（ハッシュ安定化）
function canonicalize(code) {
  return (code || "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+$/gm, "")
    .replace(/^\s+|\s+$/g, "");
}

// 簡易ハッシュ（32bit, canonicalize 済み）
function hashOf(code, lang) {
  const s = `${lang || "python2"}|${canonicalize(code)}`;
  let h = 0;
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h) + s.charCodeAt(i) | 0;
  return String(h);
}

// エントリID
function newEntryId() {
  if (window.crypto?.randomUUID) return crypto.randomUUID();
  return "e_" + Date.now() + "_" + Math.random().toString(36).slice(2,8);
}

// ===================== 内部状態 =====================
let currentEntryId = null; // 現在表示中の履歴ID

// ===================== 履歴保存API =====================
// 置き換え：addHistoryEntry(code, lang="python2")
export function addHistoryEntry(code, lang = "python2") {
  if (!code?.trim()) return;
  let list = load();

  const h = hashOf(code, lang);

  // 連続同一はスキップ
  if (list.length && list[0].hash === h) return;

  // 既存の同hashは除去
  const existing = list.find(e => e.hash === h);
  list = list.filter(e => e.hash !== h);

  // タイトル派生 or ロック継承
  const derivedTitle = (code.split("\n").find(l => l.trim()) || "(空のコード)").trim().slice(0, 80);
  const title = (existing && existing.nameLocked) ? (existing.title || derivedTitle) : derivedTitle;

  const entry = {
    id: newEntryId(),
    hash: h,
    code,
    lang,
    title,
    ts: Date.now(),
    nameLocked: !!(existing && existing.nameLocked),
  };

  list.unshift(entry);
  if (list.length > MAX) list = list.slice(0, MAX);
  save(list);

  // 表示切替＆復元
  setCurrentEntry(entry);
}

function renameEntry(id, newTitle) {
  let list = load();
  const i = list.findIndex(e => e.id === id);
  if (i === -1) return false;

  const t = (newTitle || "").trim();
  if (!t) return false;

  list[i].title = t.slice(0, 120);
  list[i].nameLocked = true;
  save(list);
  return true;
}

// ===================== エディタ反映（環境依存） =====================
function doFill(entry) {
  const ta = document.getElementById("pyInput");
  if (ta) ta.value = entry.code;
}

// ===================== メモ（id優先→hashフォールバック） =====================
function ensureMemoModal() {
  if (document.getElementById("memoModal")) return;

  // tutor.html 側で常設しているため通常は未到達（重複生成防止）
  document.body.insertAdjacentHTML("beforeend", `
    <div id="memoModal" class="hist-modal" hidden aria-hidden="true">
      <div class="hist-dialog" role="dialog" aria-modal="true" aria-labelledby="memoTitle">
        <div class="hist-header">
          <h3 id="memoTitle">memo</h3>
          <button id="memoCloseBtn" type="button" class="hist-ghost" aria-label="閉じる">✕</button>
        </div>
        <div style="padding:10px; display:flex; flex-direction:column; gap:8px;">
          <textarea id="memoTextarea" rows="8" style="width:100%; resize:vertical;"></textarea>
          <div style="display:flex; gap:8px; justify-content:flex-end;">
            <button id="memoSaveBtn" type="button" class="hist-btn">保存</button>
          </div>
        </div>
      </div>
    </div>
  `);
  document.getElementById("memoCloseBtn").addEventListener("click", closeMemo);
  document.getElementById("memoSaveBtn").addEventListener("click", saveMemo);
  document.getElementById("memoModal").addEventListener("click",(e)=>{ if(e.target.id==="memoModal") closeMemo(); });
}

function openMemo(entry) {
  ensureMemoModal();
  window.__currentMemoEntry = { id: entry.id, hash: entry.hash };

  const byId = localStorage.getItem(NOTE_BY_ID + entry.id);
  const txt = (byId !== null) ? byId : (localStorage.getItem(NOTE_BY_HASH + entry.hash) ?? "");
  document.getElementById("memoTextarea").value = txt;

  const m = document.getElementById("memoModal");
  m.hidden = false; m.setAttribute("aria-hidden", "false");
}
function closeMemo() {
  const m = document.getElementById("memoModal");
  if (!m) return;
  m.hidden = true; m.setAttribute("aria-hidden", "true");
}
function saveMemo() {
  const cur = window.__currentMemoEntry;
  if (!cur) return closeMemo();
  const txt = document.getElementById("memoTextarea").value ?? "";
  try {
    localStorage.setItem(NOTE_BY_ID + cur.id, txt);
    localStorage.setItem(NOTE_BY_HASH + cur.hash, txt);
  } catch(e){ console.warn("メモ保存失敗", e); }
  closeMemo();
  refreshHistoryUI?.();
}

// ===================== 手書き（id優先→hashフォールバック） =====================
function ensureDrawModal() {
  if (document.getElementById("drawModal")) return;

  // tutor.html 側で常設しているため通常は未到達（重複生成防止）
  document.body.insertAdjacentHTML("beforeend", `
    <div id="drawModal" class="hist-modal" hidden aria-hidden="true">
      <div class="hist-dialog" role="dialog" aria-modal="true" aria-labelledby="drawTitle">
        <div class="hist-header">
          <h3 id="drawTitle">手書き</h3>
          <button id="drawClearBtn" type="button" class="hist-ghost">全消去</button>
          <button id="drawCloseBtn" type="button" class="hist-ghost" aria-label="閉じる">✕</button>
        </div>
        <div style="padding:10px; display:flex; flex-direction:column; gap:8px;">
          <canvas id="drawCanvas" width="640" height="400" style="width:100%; max-height:60vh; border:1px solid var(--border); background:#fff;"></canvas>
          <div style="display:flex; gap:8px; justify-content:flex-end;">
            <button id="drawSaveBtn" type="button" class="hist-btn">保存</button>
          </div>
        </div>
      </div>
    </div>
  `);
  document.getElementById("drawCloseBtn").addEventListener("click", closeSketch);
  document.getElementById("drawSaveBtn").addEventListener("click", saveSketch);
  document.getElementById("drawClearBtn").addEventListener("click", clearSketch);
  document.getElementById("drawModal").addEventListener("click",(e)=>{ if(e.target.id==="drawModal") closeSketch(); });
}

function openSketch(entry) {
  ensureDrawModal();
  window.__currentDrawEntry = { id: entry.id, hash: entry.hash };

  // canvas再バインド
  const cvsOld = document.getElementById("drawCanvas");
  const cvs = cvsOld.cloneNode(true);
  cvsOld.replaceWith(cvs);

  const ctx = cvs.getContext("2d");
  ctx.fillStyle = "#fff"; ctx.fillRect(0,0,cvs.width,cvs.height);

  const byId = localStorage.getItem(SKETCH_BY_ID + entry.id);
  const data = (byId !== null) ? byId : localStorage.getItem(SKETCH_BY_HASH + entry.hash);
  if (data) {
    const img = new Image();
    img.onload = () => ctx.drawImage(img, 0, 0, cvs.width, cvs.height);
    img.src = data;
  }

  let drawing=false, lx=0, ly=0;
  const start = (x,y)=>{ drawing=true; lx=x; ly=y; };
  const move  = (x,y)=>{ if(!drawing) return; const c=cvs.getContext("2d"); c.strokeStyle="#222"; c.lineWidth=2; c.lineCap="round"; c.beginPath(); c.moveTo(lx,ly); c.lineTo(x,y); c.stroke(); lx=x; ly=y; };
  const end   = ()=>{ drawing=false; };
  const toXY  = (e)=>{ const r=cvs.getBoundingClientRect(); const t=e.touches?.[0]; return t? {x:t.clientX-r.left, y:t.clientY-r.top}:{x:e.offsetX, y:e.offsetY}; };
  const down=(e)=>{const {x,y}=toXY(e); start(x,y);};
  const moveEv=(e)=>{const {x,y}=toXY(e); move(x,y); e.preventDefault();};

  cvs.addEventListener("mousedown",down);
  cvs.addEventListener("mousemove",moveEv);
  window.addEventListener("mouseup",end);
  cvs.addEventListener("touchstart",down,{passive:false});
  cvs.addEventListener("touchmove",moveEv,{passive:false});
  window.addEventListener("touchend",end);

  const d = document.getElementById("drawModal");
  d.hidden = false; d.setAttribute("aria-hidden", "false");
}
function closeSketch(){
  const d = document.getElementById("drawModal");
  if (!d) return;
  d.hidden = true; d.setAttribute("aria-hidden","true");
}
function clearSketch(){
  const cvs = document.getElementById("drawCanvas");
  if (!cvs) return;
  const ctx = cvs.getContext("2d");
  ctx.fillStyle = "#fff"; ctx.fillRect(0,0,cvs.width,cvs.height);
}
function saveSketch(){
  const cur = window.__currentDrawEntry;
  if (!cur) return closeSketch();
  const cvs = document.getElementById("drawCanvas");
  const maxW=800,maxH=600;
  let w=cvs.width,h=cvs.height, scale=Math.min(1, maxW/w, maxH/h);
  const tmp=document.createElement("canvas"); tmp.width=Math.round(w*scale); tmp.height=Math.round(h*scale);
  const t=tmp.getContext("2d"); t.fillStyle="#fff"; t.fillRect(0,0,tmp.width,tmp.height); t.drawImage(cvs,0,0,tmp.width,tmp.height);
  const dataUrl = tmp.toDataURL("image/jpeg",0.75);
  try {
    localStorage.setItem(SKETCH_BY_ID + cur.id, dataUrl);
    localStorage.setItem(SKETCH_BY_HASH + cur.hash, dataUrl);
  } catch(e){ console.warn("手書き保存失敗", e); }
  closeSketch();
  refreshHistoryUI?.();
}

// ===================== 履歴UI =====================
function renderList(filter = "") {
  const ul = document.getElementById("historyList"); if (!ul) return;
  const q = (filter || "").toLowerCase();
  const data = load().filter(e =>
    (e.title || "").toLowerCase().includes(q) || (e.code || "").toLowerCase().includes(q)
  );

  ul.innerHTML = "";
  if (data.length === 0) {
    const li = document.createElement("li");
    li.className = "hist-item";
    li.textContent = "（履歴はありません）";
    ul.appendChild(li);
    return;
  }

  for (const entry of data) {
    const li = document.createElement("li");
    li.className = "hist-item";
    li.innerHTML = `
      <span class="hist-title" title="${(entry.title || "").replace(/"/g,'&quot;')}">${entry.title || ""}</span>
      <span class="hist-meta">${entry.lang || ""}・${fmt(entry.ts)}</span>
      <span class="hist-actions">
        <button class="hist-btn" type="button" data-act="fill">fill</button>
        <button class="hist-btn" type="button" data-act="copy">copy</button>
        <button class="hist-btn" type="button" data-act="memo">📝</button>
        <button class="hist-btn" type="button" data-act="draw">✍</button>
        <button class="hist-btn" type="button" data-act="rename">✏️</button>
        <button class="hist-btn" type="button" data-act="del">del</button>
      </span>`;

    li.addEventListener("click", (ev) => {
      const act = ev.target?.dataset?.act;
      if (!act) { setCurrentEntry(entry); doFill(entry); return; } // 行クリック → 入力＋復元

      if (act === "fill") { setCurrentEntry(entry); doFill(entry); }
      if (act === "copy") navigator.clipboard?.writeText(entry.code || "");
      if (act === "memo") openMemo(entry);
      if (act === "draw") openSketch(entry);
      if (act === "rename") {
        const current = entry.title || "";
        const next = prompt("新しい名前を入力してください", current);
        if (next !== null) {
          if (renameEntry(entry.id, next)) renderList(q);
          else alert("空の名前は設定できません。");
        }
      }
      if (act === "del") {
        save(load().filter(e => e.id !== entry.id));
        renderList(q);
      }
      ev.stopPropagation();
    });

    ul.appendChild(li);
  }
}

function openHistory() {
  ensureMemoModal();
  ensureDrawModal();
  const m = document.getElementById("historyModal");
  m.hidden = false; m.setAttribute("aria-hidden", "false");
  renderList(); document.getElementById("historySearch")?.focus();
}
function closeHistory() {
  const m = document.getElementById("historyModal");
  m.hidden = true; m.setAttribute("aria-hidden", "true");
}

// ===================== 実行周りのUIボタン（VCR下に自動配線） =====================
function ensureRunNoteButtons() {
  // tutor.html に固定ボタンがある前提。無ければ生成
  if (!document.getElementById("runMemoBtn") || !document.getElementById("runDrawBtn")) {
    const vcr = document.getElementById("vcrControls");
    if (vcr) {
      vcr.insertAdjacentHTML("afterend", `
        <div id="runNotesControls" style="margin:8px 0; display:flex; gap:8px; justify-content:center;">
          <button id="runMemoBtn" type="button" class="hist-btn" title="この実行にメモを付ける">📝 メモ</button>
          <button id="runDrawBtn" type="button" class="hist-btn" title="この実行に手書きを付ける">✍ 手書き</button>
        </div>
      `);
    }
  }
  const memoBtn = document.getElementById("runMemoBtn");
  if (memoBtn && !memoBtn.__wired) {
    memoBtn.__wired = true;
    memoBtn.addEventListener("click", () => {
      const entry = getOrCreateEntryForCurrentRun();
      if (entry) openMemo(entry);
    });
  }
  const drawBtn = document.getElementById("runDrawBtn");
  if (drawBtn && !drawBtn.__wired) {
    drawBtn.__wired = true;
    drawBtn.addEventListener("click", () => {
      const entry = getOrCreateEntryForCurrentRun();
      if (entry) openSketch(entry);
    });
  }
}

// 実行中のコードから、対応する履歴エントリを取得（なければ作る）
function getOrCreateEntryForCurrentRun() {
  const code = document.getElementById("pyInput")?.value || "";
  const lang = "python2";
  if (!code.trim()) return null;

  addHistoryEntry(code, lang); // 内部で重複整理
  const h = hashOf(code, lang);
  const list = load();
  return list.find(e => e.hash === h) || list[0] || null;
}

// ===================== 現在エントリのセット＆ブラウザ履歴反映 =====================
function setCurrentEntry(entry) {
  currentEntryId = entry.id;

  // ブラウザ履歴（戻る・進む対応）
  const url = new URL(location.href);
  url.searchParams.set("entryId", currentEntryId);
  history.pushState({ entryId: currentEntryId }, "", url.toString());
}

// 戻る／進む
window.addEventListener("popstate", (ev) => {
  const entryId = ev.state?.entryId || new URL(location.href).searchParams.get("entryId");
  if (!entryId) return;
  const arr = load();
  const entry = arr.find(e => e.id === entryId);
  if (entry) {
    setCurrentEntry(entry);
    doFill(entry);
  }
});

// ===================== 外部公開UIバインド =====================
export function wireHistoryUI() {
  ensureRunNoteButtons();
  ensureMemoModal();
  ensureDrawModal();

  document.getElementById("memoCloseBtn")?.addEventListener("click", closeMemo);
  document.getElementById("memoSaveBtn")?.addEventListener("click", saveMemo);
  document.getElementById("memoModal")?.addEventListener("click", (e)=>{
    if(e.target.id === "memoModal") closeMemo();
  });

  document.getElementById("drawCloseBtn")?.addEventListener("click", closeSketch);
  document.getElementById("drawSaveBtn")?.addEventListener("click", saveSketch);
  document.getElementById("drawClearBtn")?.addEventListener("click", clearSketch);
  document.getElementById("drawModal")?.addEventListener("click", (e)=>{
    if(e.target.id === "drawModal") closeSketch();
  });

  document.getElementById("historyOpenBtn")?.addEventListener("click", openHistory);
  document.getElementById("historyCloseBtn")?.addEventListener("click", closeHistory);
  document.getElementById("historyModal")?.addEventListener("click", (e) => {
    if (e.target.id === "historyModal") closeHistory(); // 外側クリックで閉じる
  });
  document.getElementById("historySearch")?.addEventListener("input", (e) => renderList(e.target.value));
  document.getElementById("historyClearBtn")?.addEventListener("click", () => {
    if (confirm("履歴を全て削除しますか？")) { localStorage.removeItem(KEY); renderList(""); }
  });

  // Escで閉じる
  window.addEventListener("keydown", (e) => {
    if (!document.getElementById("historyModal")?.hidden && e.key === "Escape") closeHistory();
  });
}

export function refreshHistoryUI() {
  renderList(document.getElementById("historySearch")?.value || "");
}



// DOM 構築後に自動初期化（tutor.html 側で呼んでいるので二重でもOK）
(function initLate() {
  if (document.readyState === "loading") {
    window.addEventListener("DOMContentLoaded", () => {
      try { wireHistoryUI(); } catch(e){ console.warn(e); }
    });
  } else {
    try { wireHistoryUI(); } catch(e){ console.warn(e); }
  }
})();

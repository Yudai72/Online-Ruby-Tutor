import { addHistoryEntry, wireHistoryUI, refreshHistoryUI } from "./history.js";

window.addEventListener("DOMContentLoaded", ()=> { wireHistoryUI(); });

function afterRunHook(){
  const code = (window.editor?.getValue && window.editor.getValue())
            || document.getElementById("codeInput")?.value || "";
  const lang = (document.getElementById("langSelect")?.value) || "c";
  addHistoryEntry(code, lang);
  refreshHistoryUI();
}

// 既存の「実行」ボタンにフック
const runBtn = document.getElementById("executeBtn") || document.getElementById("visualizeBtn");
if (runBtn){
  const orig = runBtn.onclick;
  runBtn.onclick = function(ev){ try{ orig?.call(this, ev); } finally { afterRunHook(); } };
}

// これらは history.js と同じスコープ or import 前提
const NOTE_KEY_PREFIX = "opt_note_";     // opt_note_{entryId}
const SKETCH_KEY_PREFIX = "opt_sketch_"; // opt_sketch_{entryId}

const noteEl = document.getElementById('opt-note');
const sketch = document.getElementById('opt-sketch');
const ctx = sketch.getContext('2d');

function persistNoteFor(entryId) {
  if (!entryId) return;
  try {
    localStorage.setItem(NOTE_KEY_PREFIX + entryId, noteEl.value ?? "");
  } catch (e) { console.warn("メモ保存失敗", e); }
}

function restoreNoteFor(entryId) {
  if (!entryId) return;
  const v = localStorage.getItem(NOTE_KEY_PREFIX + entryId);
  noteEl.value = v ?? "";
}

let noteTimer = null;
noteEl.addEventListener('input', () => {
  if (!currentEntryId) return;
  clearTimeout(noteTimer);
  noteTimer = setTimeout(() => persistNoteFor(currentEntryId), 250);
});

// ---- 手書き（簡易版） ----
let drawing = false;
sketch.addEventListener('pointerdown', e => { drawing = true; ctx.beginPath(); ctx.moveTo(e.offsetX, e.offsetY); });
sketch.addEventListener('pointermove', e => {
  if (!drawing) return;
  ctx.lineTo(e.offsetX, e.offsetY);
  ctx.stroke();
});
function saveSketchNow() {
  if (!currentEntryId) return;
  try {
    const data = sketch.toDataURL("image/png");
    localStorage.setItem(SKETCH_KEY_PREFIX + currentEntryId, data);
  } catch (e) { console.warn("手書き保存失敗", e); }
}
['pointerup','pointerleave'].forEach(t => sketch.addEventListener(t, () => { drawing = false; saveSketchNow(); }));

function restoreSketchFor(entryId) {
  if (!entryId) return;
  const data = localStorage.getItem(SKETCH_KEY_PREFIX + entryId);
  ctx.clearRect(0,0,sketch.width,sketch.height);
  if (!data) return;
  const img = new Image();
  img.onload = () => ctx.drawImage(img, 0, 0);
  img.src = data;
}

// ページ離脱時の保険
window.addEventListener('beforeunload', () => {
  if (!currentEntryId) return;
  persistNoteFor(currentEntryId);
  saveSketchNow();
});

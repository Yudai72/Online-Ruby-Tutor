/*

Online Python Tutor
Copyright (C) 2010-2011 Philip J. Guo (philip@pgbovine.net)
https://github.com/pgbovine/OnlinePythonTutor/

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
GNU General Public License for more details.

You should have received a copy of the GNU General Public License
along with this program.  If not, see <http://www.gnu.org/licenses/>.

*/

// The Online Python Tutor front-end, which calls the cgi-bin/web_exec.py
// back-end with a string representing the user's script POST['user_script']
// and receives a complete execution trace, which it parses and displays to HTML.

// Pre-req: edu-python.js and jquery.ba-bbq.min.js should be imported BEFORE this file


function enterEditMode() {
  $.bbq.pushState({ mode: 'edit' });
}

function enterVisualizeMode(traceData) {
  curTrace = traceData; // first assign it to the global curTrace, then
                        // let jQuery BBQ take care of the rest
  $.bbq.pushState({ mode: 'visualize' });
}


$(document).ready(function() {
  eduPythonCommonInit(); // must call this first!

  $("#pyInput").tabby(); // recognize TAB and SHIFT-TAB


  // be friendly to the browser's forward and back buttons
  // thanks to http://benalman.com/projects/jquery-bbq-plugin/
  $(window).bind("hashchange", function(e) {
    appMode = $.bbq.getState("mode"); // assign this to the GLOBAL appMode

    // default mode is 'edit'
    if (appMode == undefined) {
      appMode = 'edit';
    }

    // if there's no curTrace, then default to edit mode since there's
    // nothing to visualize:
    if (!curTrace) {
      appMode = 'edit';
      $.bbq.pushState({ mode: 'edit' });
    }


    if (appMode == 'edit') {
      $("#pyInputPane").show();
      $("#pyOutputPane").hide();
    }
    else if (appMode == 'visualize') {
      $("#pyInputPane").hide();
      $("#pyOutputPane").show();

      $('#executeBtn').html("Visualize execution");
      $('#executeBtn').attr('disabled', false);


      // do this AFTER making #pyOutputPane visible, or else
      // jsPlumb connectors won't render properly
      processTrace(curTrace /* kinda dumb and redundant */, false);
    }
    else {
      assert(false);
    }
  });

  // From: http://benalman.com/projects/jquery-bbq-plugin/
  //   Since the event is only triggered when the hash changes, we need
  //   to trigger the event now, to handle the hash the page may have
  //   loaded with.
  $(window).trigger( "hashchange" );


  $("#executeBtn").attr('disabled', false);
  $("#executeBtn").click(function() {
    $('#executeBtn').html("Please wait ... processing your code");
    $('#executeBtn').attr('disabled', true);
    $("#pyOutputPane").hide();

    $.post("cgi-bin/web_exec.py",
        {
          user_script : $("#pyInput").val(),
          lang        : lang                     // ★ これを追加
        },
        function(traceData) {
          renderPyCodeOutput($("#pyInput").val());
          enterVisualizeMode(traceData);
        },
        "json");
    });


  $("#editBtn").click(function() {
    enterEditMode();
  });


  // canned examples

  $("#tutorialExampleLink").click(function() {
    $.get("example-code/py_tutorial.txt", function(dat) {$("#pyInput").val(dat);});
    return false;
  });

  $("#strtokExampleLink").click(function() {
    $.get("example-code/strtok.txt", function(dat) {$("#pyInput").val(dat);});
    return false;
  });

  $("#fibonacciExampleLink").click(function() {
    $.get("example-code/fib.txt", function(dat) {$("#pyInput").val(dat);});
    return false;
  });

  $("#memoFibExampleLink").click(function() {
    $.get("example-code/memo_fib.txt", function(dat) {$("#pyInput").val(dat);});
    return false;
  });

  $("#factExampleLink").click(function() {
    $.get("example-code/fact.txt", function(dat) {$("#pyInput").val(dat);});
    return false;
  });

  $("#filterExampleLink").click(function() {
    $.get("example-code/filter.txt", function(dat) {$("#pyInput").val(dat);});
    return false;
  });

  $("#insSortExampleLink").click(function() {
    $.get("example-code/ins_sort.txt", function(dat) {$("#pyInput").val(dat);});
    return false;
  });

  $("#aliasExampleLink").click(function() {
    $.get("example-code/aliasing.txt", function(dat) {$("#pyInput").val(dat);});
    return false;
  });

  $("#newtonExampleLink").click(function() {
    $.get("example-code/sqrt.txt", function(dat) {$("#pyInput").val(dat);});
    return false;
  });

  $("#oopSmallExampleLink").click(function() {
    $.get("example-code/oop_small.txt", function(dat) {$("#pyInput").val(dat);});
    return false;
  });

  $("#mapExampleLink").click(function() {
    $.get("example-code/map.txt", function(dat) {$("#pyInput").val(dat);});
    return false;
  });

  $("#oop1ExampleLink").click(function() {
    $.get("example-code/oop_1.txt", function(dat) {$("#pyInput").val(dat);});
    return false;
  });

  $("#oop2ExampleLink").click(function() {
    $.get("example-code/oop_2.txt", function(dat) {$("#pyInput").val(dat);});
    return false;
  });

  $("#inheritanceExampleLink").click(function() {
    $.get("example-code/oop_inherit.txt", function(dat) {$("#pyInput").val(dat);});
    return false;
  });

  $("#sumExampleLink").click(function() {
    $.get("example-code/sum.txt", function(dat) {$("#pyInput").val(dat);});
    return false;
  });

  $("#pwGcdLink").click(function() {
    $.get("example-code/wentworth_gcd.txt", function(dat) {$("#pyInput").val(dat);});
    return false;
  });

  $("#pwSumListLink").click(function() {
    $.get("example-code/wentworth_sumList.txt", function(dat) {$("#pyInput").val(dat);});
    return false;
  });

  $("#towersOfHanoiLink").click(function() {
    $.get("example-code/towers_of_hanoi.txt", function(dat) {$("#pyInput").val(dat);});
    return false;
  });

  $("#pwTryFinallyLink").click(function() {
    $.get("example-code/wentworth_try_finally.txt", function(dat) {$("#pyInput").val(dat);});
    return false;
  });


  // select an example on start-up:
  $("#aliasExampleLink").trigger('click');
});
//* === KB v4: プレイヤーを確実に動かす（数値書換えはしない）=== */
 (function(){
   var DEBUG = true;
   function log(){ if (DEBUG && window.console && console.log) try{ console.log.apply(console, arguments);}catch(_){} }

   function isTypingTarget(el){
     if (!el) return false;
     var t = el.tagName ? el.tagName.toLowerCase() : '';
     return el.isContentEditable || t==='input' || t==='textarea' || t==='select';
   }
   function inViz(){
     if (window.appMode === 'visualize') return true;
     var pane = document.getElementById('pyOutputPane');
     return !!(pane && pane.offsetParent !== null);
   }

   // クリック候補のどれか1つを押す
   function clickOne(list){
     for (var i=0;i<list.length;i++){
       var el = document.querySelector(list[i]);
       if (el){ try{ el.click(); }catch(_){} return true; }
     }
     return false;
   }
   // ラベル推測クリック
   function clickByGuess(kind){
     var dict = {
       first:['first','先頭','最初','<<','⏮','|<'],
       last: ['last','最後','>>','⏭','>|'],
       prev: ['prev','previous','前','戻る','<','‹','⟨','⏪','previous step','step back'],
       next: ['next','次','進む','>','›','⟩','⏩','next step','step forward']
     };
     var terms = dict[kind] || [];
     var nodes = document.querySelectorAll('a,button,[role="button"]');
     for (var i=0;i<nodes.length;i++){
       var el=nodes[i], txt=(el.textContent||'').trim().toLowerCase(),
           title=(el.title||'').toLowerCase(),
           aria=(el.getAttribute('aria-label')||'').toLowerCase();
       for (var j=0;j<terms.length;j++){
         var t = terms[j].toLowerCase();
         if (txt.indexOf(t)!==-1 || title.indexOf(t)!==-1 || aria.indexOf(t)!==-1){
           try{ el.click(); }catch(_){}
           return true;
         }
       }
     }
     return false;
   }

   // —— プレイヤー操作（内部API → 既知ID → ラベル推測）——
   function doPrev(){
     // 一部版に stepBack/stepForward がある
     if (window.myVisualizer && typeof myVisualizer.stepBack === 'function'){ myVisualizer.stepBack(); return true; }
     if (typeof window.stepBack === 'function'){ stepBack(); return true; }
     if (clickOne(['#jmpBack','#backButton','.js_back','.vcrControls .back'])) return true;
     return clickByGuess('prev');
   }
   function doNext(){
     if (window.myVisualizer && typeof myVisualizer.stepForward === 'function'){ myVisualizer.stepForward(); return true; }
     if (typeof window.stepForward === 'function'){ stepForward(); return true; }
     if (clickOne(['#jmpForward','#forwardButton','.js_forward','.vcrControls .forward'])) return true;
     return clickByGuess('next');
   }
   function doFirst(){
     if (window.myVisualizer && typeof myVisualizer.curInstr === 'number'){ myVisualizer.curInstr = 0; return true; }
     if (typeof window.setCurInstr === 'function'){ setCurInstr(0); return true; }
     if (clickOne(['#jmpFirst','#firstButton','.js_first','.vcrControls .first'])) return true;
     return clickByGuess('first');
   }
   function doLast(){
     var last = (window.curTrace && curTrace.length) ? (curTrace.length - 1) : null;
     if (window.myVisualizer && typeof myVisualizer.curInstr === 'number' && last!=null){ myVisualizer.curInstr = last; return true; }
     if (typeof window.setCurInstr === 'function' && last!=null){ setCurInstr(last); return true; }
     if (clickOne(['#jmpLast','#lastButton','.js_last','.vcrControls .last'])) return true;
     return clickByGuess('last');
   }

   // —— 重複/オートリピート防止（キャプチャで先取り & ロック）——
   var locked=false;
   function trap(e){ e.preventDefault(); if (e.stopImmediatePropagation) e.stopImmediatePropagation(); e.stopPropagation(); }
   function withLock(fn){ if (locked) return; locked=true; try{ fn(); } finally { setTimeout(function(){ locked=false; }, 130); } }

   // 既存の document.keydown は極力解除
   try { if (window.jQuery && jQuery(document).off)    jQuery(document).off('keydown'); } catch(_){}
   try { if (window.jQuery && jQuery(document).unbind) jQuery(document).unbind('keydown'); } catch(_){}

   function handle(e){
     var k = e.key || e.keyCode || e.which;

     // 編集：Ctrl/Cmd+Enter → 実行
     if (window.appMode === 'edit'){
       if ((e.ctrlKey||e.metaKey) && (k==='Enter'||k===13)){
         trap(e);
         var btn=document.getElementById('executeBtn'); if(btn) btn.click();
         log('[KB] run');
       }
       return;
     }

     if (!inViz() || isTypingTarget(e.target)) return;

     if (k==='ArrowLeft'  || k===37){ trap(e); withLock(doPrev);  log('[KB] prev');  return; }
     if (k==='ArrowRight' || k===39){ trap(e); withLock(doNext);  log('[KB] next');  return; }
     if (k==='ArrowUp'    || k===38){ trap(e); withLock(doFirst); log('[KB] first'); return; }
     if (k==='ArrowDown'  || k===40){ trap(e); withLock(doLast);  log('[KB] last');  return; }
     if (k===' '          || k===32){ trap(e); clickOne(['#playButton','#pauseButton','#playPauseButton',
                                                        　'.js_play','.js_pause']); log('[KB] play/pause'); return; }
     if (k==='Escape'     || k===27){ trap(e); if (typeof enterEditMode==='function') enterEditMode(); log('[KB] esc->edit'); return; }
   }

   document.addEventListener('keydown', handle, true); // キャプチャ段階で先取り
   log('[KB] bound v4');
 })();

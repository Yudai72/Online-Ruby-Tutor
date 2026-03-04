#!/usr/bin/python3
import json
import os
import cgi
import subprocess
import sys
import pg_logger  # 既存のPythonトレーサ

# 実行履歴DBへログを残すか
LOG_QUERIES = False


def web_finalizer(output_lst):
  """Pythonコードの実行結果（ステップ実行ログ）をブラウザに返す"""
  output_json = json.dumps(output_lst, ensure_ascii=False)

  # 任意: クエリログ
  if LOG_QUERIES:
    try:
      import time, db_common
      had_error = False
      if output_lst and output_lst[-1].get('event') in ['exception', 'uncaught_exception']:
        had_error = True

      user_script_logged = form.getvalue('user_script', '')
      con, cur = db_common.db_connect()
      cur.execute(
        "INSERT INTO query_log VALUES (NULL, ?, ?, ?, ?, ?)",
        (int(time.time()),
         os.environ.get("REMOTE_ADDR", "N/A"),
         os.environ.get("HTTP_USER_AGENT", "N/A"),
         user_script_logged,
         had_error)
      )
      con.commit()
      cur.close()
    except Exception:
      pass  # ログ失敗は無視

  # レスポンス
  print("Content-type: text/plain; charset=iso-8859-1\n\n")
  print(output_json)


# ====== ここからメイン処理 ======
form = cgi.FieldStorage()
user_script = form['user_script'].value if 'user_script' in form else ''
lang = form['lang'].value if 'lang' in form else 'python'

if lang == 'ruby':
  # Rubyトレーサ（ruby_logger.rb）に標準入力でコードを渡す
  try:
    rb_path = os.path.join(os.path.dirname(__file__), 'rb_logger.rb')
    proc = subprocess.run(
      ['ruby', rb_path],
      input=user_script.encode('utf-8'),
      stdout=subprocess.PIPE,
      stderr=subprocess.PIPE,
      timeout=10
    )
    # 失敗時はrb側のstderrも返しておく
    if proc.returncode != 0 and not proc.stdout:
      payload = [{'event': 'uncaught_exception',
                  'exception': proc.stderr.decode('utf-8', 'replace')}]
      output_json = json.dumps(payload, ensure_ascii=False)
    else:
      output_json = proc.stdout.decode('utf-8', 'replace')

    print("Content-type: text/plain; charset=iso-8859-1\n\n")
    print(output_json)
  except Exception as e:
    print("Content-type: text/plain; charset=iso-8859-1\n\n")
    print(json.dumps([{'event': 'uncaught_exception',
                       'exception': str(e)}], ensure_ascii=False))
else:
  # 既存のPython実行
  if 'max_instructions' in form:
    pg_logger.set_max_executed_lines(int(form['max_instructions'].value))
  pg_logger.exec_script_str(user_script, web_finalizer)

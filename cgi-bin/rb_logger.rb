#!/usr/bin/env ruby
# frozen_string_literal: true

$rbenc_heap   = {}
$rbenc_objmap = {}

require 'json'
require 'stringio'
require_relative 'rb_encoder'

MAX_EXECUTED_LINES = 3000

IGNORE_VARS = %i[
  user_code events out err orig_stdout orig_stderr
  toplevel_binding tp call_stack entry e
  last_lineno prev_stdout_len
]

def locals_hash(bind)
  h = {}
  bind.local_variables.each do |sym|
    next if IGNORE_VARS.include?(sym)
    begin
      val = bind.local_variable_get(sym)
      h[sym.to_s] = RbEncoder.encode(
        val,
        $rbenc_heap,
        $rbenc_objmap,
        ignore_id: false
      )
    rescue StandardError
      h[sym.to_s] = '(unavailable)'
    end
  end
  h
end

def toplevel_globals
  h = {}
  TOPLEVEL_BINDING.local_variables.each do |sym|
    next if IGNORE_VARS.include?(sym)
    begin
      val = TOPLEVEL_BINDING.local_variable_get(sym)
      h[sym.to_s] = RbEncoder.encode(
        val,
        $rbenc_heap,
        $rbenc_objmap,
        ignore_id: false
      )
    rescue
      h[sym.to_s] = '(unavailable)'
    end
  end
  h
end


# ========== 準備 ==========
user_code = STDIN.read

events = []

out = StringIO.new
err = StringIO.new
orig_stdout, orig_stderr = $stdout, $stderr
$stdout = out
$stderr = err

toplevel_binding = TOPLEVEL_BINDING
call_stack = []
last_lineno = nil
prev_stdout_len = 0

tp = TracePoint.new(:call, :return, :line, :raise) do |tp_ev|

  $rbenc_heap.clear
  $rbenc_objmap.clear

  next unless tp_ev.path == '<user>'

  last_lineno = tp_ev.lineno

  # --- call ---
  if tp_ev.event == :call
    call_stack << {
      name:    (tp_ev.method_id || '<module>').to_s,
      binding: tp_ev.binding
    }
  end

  ev = case tp_ev.event
       when :line   then 'step_line'
       when :call   then 'call'
       when :return then 'return'
       when :raise  then 'exception'
       else tp_ev.event.to_s
       end

  stack_locals = call_stack.reverse.map do |frame|
    [frame[:name], locals_hash(frame[:binding])]
  end

  globals = toplevel_globals

  # --- stdout 差分 ---
  current_stdout = out.string
  new_output = current_stdout[prev_stdout_len..] || ""
  prev_stdout_len = current_stdout.length

  entry = {
    'line'         => tp_ev.lineno,
    'event'        => ev,
    'func_name'    => (call_stack.last ? call_stack.last[:name] : '<module>'),
    'globals'      => globals,
    'stack_locals' => stack_locals,
    'stdout'       => new_output,
    'heap'         => Marshal.load(Marshal.dump($rbenc_heap))
  }

  if tp_ev.event == :raise
    e = tp_ev.raised_exception
    entry['exception_msg'] = "#{e.class}: #{e.message}"
  end

  events << entry

  # --- return ---
  call_stack.pop if tp_ev.event == :return

  if events.length >= MAX_EXECUTED_LINES
    events << {
      'event'         => 'instruction_limit_reached',
      'exception_msg' => "(stopped after #{MAX_EXECUTED_LINES} steps)"
    }
    tp.disable
  end
end

begin
  tp.enable
  eval(user_code, toplevel_binding, '<user>', 1)

  # --- 最終状態 ---
  if last_lineno
    final_stdout = out.string[prev_stdout_len..] || ""
    events << {
      'line'         => last_lineno,
      'event'        => 'return',
      'func_name'    => '<module>',
      'globals'      => locals_hash(toplevel_binding),
      'stack_locals' => [],
      'stdout'       => final_stdout,
      'heap'         => Marshal.load(Marshal.dump($rbenc_heap))
    }
  end

rescue Exception => e
  events << {
    'event'         => 'uncaught_exception',
    'line'          => nil,
    'func_name'     => '<module>',
    'globals'       => locals_hash(toplevel_binding),
    'stack_locals'  => [],
    'stdout'        => out.string + err.string,
    'exception_msg' => "#{e.class}: #{e.message}"
  }
ensure
  tp.disable
  $stdout = orig_stdout
  $stderr = orig_stderr
end

puts JSON.generate(events)

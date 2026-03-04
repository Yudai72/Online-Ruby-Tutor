# -*- coding: utf-8 -*-
# Online Python Tutor (Python3版に軽修正)
import re

# Key: real ID from id()
# Value: a small integer for readability
real_to_small_IDs = {}
cur_small_id = 1

typeRE = re.compile("<class '(.+)'>")

def encode(dat, ignore_id=False):
  def encode_helper(dat, compound_obj_ids):
    # プリミティブ
    if dat is None or type(dat) in (int, float, str, bool):
      return dat

    # 複合型
    my_id = id(dat)

    global cur_small_id
    if my_id not in real_to_small_IDs:
      real_to_small_IDs[my_id] = 99999 if ignore_id else cur_small_id
      cur_small_id += 1

    if my_id in compound_obj_ids:
      return ['CIRCULAR_REF', real_to_small_IDs[my_id]]

    new_compound_obj_ids = compound_obj_ids.union([my_id])
    typ = type(dat)
    my_small_id = real_to_small_IDs[my_id]

    if typ == list:
      ret = ['LIST', my_small_id]
      for e in dat:
        ret.append(encode_helper(e, new_compound_obj_ids))

    elif typ == tuple:
      ret = ['TUPLE', my_small_id]
      for e in dat:
        ret.append(encode_helper(e, new_compound_obj_ids))

    elif typ == set:
      ret = ['SET', my_small_id]
      for e in dat:
        ret.append(encode_helper(e, new_compound_obj_ids))

    elif typ == dict:
      ret = ['DICT', my_small_id]
      for (k, v) in dat.items():
        if k not in ('__module__', '__return__'):
          ret.append([encode_helper(k, new_compound_obj_ids),
                      encode_helper(v, new_compound_obj_ids)])

    elif isinstance(dat, type):
      # クラスオブジェクト
      superclass_names = [e.__name__ for e in dat.__bases__]
      ret = ['CLASS', dat.__name__, my_small_id, superclass_names]
      user_attrs = sorted([a for a in dat.__dict__
                           if a not in ('__doc__', '__module__', '__return__')])
      for attr in user_attrs:
        ret.append([encode_helper(attr, new_compound_obj_ids),
                    encode_helper(getattr(dat, attr), new_compound_obj_ids)])

    elif hasattr(dat, '__dict__'):
      # インスタンス
      ret = ['INSTANCE', dat.__class__.__name__, my_small_id]
      user_attrs = sorted([a for a in dat.__dict__
                           if a not in ('__doc__', '__module__', '__return__')])
      for attr in user_attrs:
        ret.append([encode_helper(attr, new_compound_obj_ids),
                    encode_helper(getattr(dat, attr), new_compound_obj_ids)])

    else:
      # フォールバック
      typeStr = str(typ)
      m = typeRE.match(typeStr)
      ret = [m.group(1) if m else typeStr, my_small_id, str(dat)]

    return ret

  return encode_helper(dat, set())

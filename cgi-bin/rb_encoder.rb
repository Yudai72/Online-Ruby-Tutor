# rb_encoder.rb
# frozen_string_literal: true

module RbEncoder
  module_function

  PRIMITIVES = [
    NilClass, TrueClass, FalseClass,
    Integer, Float, String, Symbol
  ].freeze

  # v      : Rubyオブジェクト
  # heap   : { small_id(Integer) => encoded_object(Array / Hashなど) }
  # objmap : { object_id(Integer) => small_id(Integer) }
  # ignore_id: true のときは heap を使わず「中身だけ」返す
  def encode(v, heap, objmap, ignore_id: false, depth: 0)
    # プリミティブはそのまま
    return encode_primitive(v) if primitive?(v)

    # 「中身だけ返す」モード
    if ignore_id
      return encode_inline(
        v, heap, objmap,
        ignore_id: true,
        depth:     depth + 1,
        small_id:  nil
      )
    end

    # ここから参照付きモード
    oid = v.__id__
    small_id = objmap[oid]
    unless small_id
      small_id = objmap.size + 1
      objmap[oid] = small_id
    end

    ref = ['REF', small_id]

    # すでに heap にあれば参照だけ
    # return ref if heap.key?(small_id)

    # 初めて見るオブジェクトなら中身を heap に格納
    heap[small_id] = encode_inline(
      v, heap, objmap,
      ignore_id: false,
      depth:     depth + 1,
      small_id:  small_id
    )
    ref
  end

  # ---- 補助関数 ----

  def primitive?(v)
    PRIMITIVES.any? { |cls| v.is_a?(cls) }
  end

  def encode_primitive(v)
    v
  end

  # 実際の「中身」のエンコード
  # list  -> ['LIST', id, elem0, elem1, ...]
  # dict  -> ['DICT', id, [k0,v0], [k1,v1], ...]
  def encode_inline(v, heap, objmap, ignore_id:, depth:, small_id:)
    case v
    when Array
      if ignore_id
        v.map { |e|
          encode(e, heap, objmap,
                 ignore_id: true,
                 depth:     depth + 1)
        }
      else
        ['LIST', small_id] + v.map { |e|
          encode(e, heap, objmap,
                 ignore_id: false,
                 depth:     depth + 1)
        }
      end

    when Hash
      if ignore_id
        h = {}
        v.each do |k, val|
          key_str = k.to_s
          h[key_str] = encode(val, heap, objmap,
                              ignore_id: true,
                              depth: depth + 1)
        end
        return h
      else
        hid = objmap[v.__id__]
        encoded = ['DICT', hid]

        v.each do |k, val|
          key_str = k.to_s  # ★キーは絶対 encode しない（文字列化のみ）

          val_enc = encode(val, heap, objmap,
                           ignore_id: false,
                           depth: depth + 1)

          # ★ここが重要：キーは値を encode したものじゃなくそのまま文字列！
          encoded << [key_str, val_enc]
        end

        return encoded
      end


    when Range
      if ignore_id
        v.to_s
      else
        ['RANGE',
         encode(v.begin, heap, objmap,
                ignore_id: false,
                depth:     depth + 1),
         encode(v.end,   heap, objmap,
                ignore_id: false,
                depth:     depth + 1),
         v.exclude_end?]
      end

    else
      if ignore_id
        v.to_s
      else
        ivars = v.instance_variables
        encoded_ivars = ivars.map do |ivar|
          val = v.instance_variable_get(ivar)
          [
            ivar.to_s,
            encode(val, heap, objmap,
                   ignore_id: false,
                   depth:     depth + 1)
          ]
        end

        [
          'INSTANCE',
          v.class.to_s,
          encoded_ivars
        ]
      end
    end
  end
end

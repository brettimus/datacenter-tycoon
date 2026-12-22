;; One byte per site in a row-major rectangular map.
;; [0, n) input scratch, [n, 2n) output, then a word-aligned FIFO of n indices.
(module
  (memory (export "memory") 1)
  (global $n (mut i32) (i32.const 0))
  (global $tail (mut i32) (i32.const 0))

  ;; Clear the input byte on first visit, so a loop cannot enqueue a tile twice.
  (func $mark (param $i i32)
    (i32.store8 (local.get $i) (i32.const 0))
    (i32.store8 (i32.add (global.get $n) (local.get $i)) (i32.const 1)))

  (func $enqueue (param $i i32)
    (i32.store (global.get $tail) (local.get $i))
    (global.set $tail (i32.add (global.get $tail) (i32.const 4))))

  (func $visit (param $i i32) (local $cell i32)
    (local.set $cell (i32.load8_u (local.get $i)))
    (if (i32.eq (local.get $cell) (i32.const 1))
      (then (call $mark (local.get $i)) (call $enqueue (local.get $i)))
      (else
        ;; A powered consumer cannot act as a wire.
        (if (i32.eq (local.get $cell) (i32.const 3))
          (then (call $mark (local.get $i)))))))

  ;; Host checks width > 0, n % width == 0, and memory capacity.
  (func (export "connect") (param $size i32) (param $width i32)
    (local $head i32) (local $i i32) (local $x i32) (local $word i64)
    (global.set $n (local.get $size))
    (memory.fill (local.get $size) (i32.const 0) (local.get $size))
    (local.set $head
      (i32.and
        (i32.add (i32.shl (local.get $size) (i32.const 1)) (i32.const 3))
        (i32.const -4)))
    (global.set $tail (local.get $head))

    ;; Start at every source. Skip eight bytes when none ends in binary 10.
    ;; Test each candidate individually to reject any unrecognized cell types.
    (block $seeded
      (loop $scan
        (br_if $seeded (i32.ge_u (local.get $i) (local.get $size)))
        (if (i32.le_u (i32.add (local.get $i) (i32.const 8)) (local.get $size))
          (then
            (local.set $word (i64.load align=1 (local.get $i)))
            (if (i64.eqz
                  (i64.and (i64.const 0x0101010101010101)
                    (i64.and (i64.shr_u (local.get $word) (i64.const 1))
                             (i64.xor (local.get $word) (i64.const -1)))))
              (then
                (local.set $i (i32.add (local.get $i) (i32.const 8)))
                (br $scan)))))
        (if (i32.eq (i32.load8_u (local.get $i)) (i32.const 2))
          (then (call $mark (local.get $i)) (call $enqueue (local.get $i))))
        (local.set $i (i32.add (local.get $i) (i32.const 1)))
        (br $scan)))

    (block $done
      (loop $flood
        (br_if $done (i32.eq (local.get $head) (global.get $tail)))
        (local.set $i (i32.load (local.get $head)))
        (local.set $head (i32.add (local.get $head) (i32.const 4)))
        (local.set $x (i32.rem_u (local.get $i) (local.get $width)))
        (if (local.get $x)
          (then (call $visit (i32.sub (local.get $i) (i32.const 1)))))
        (if (i32.lt_u (i32.add (local.get $x) (i32.const 1)) (local.get $width))
          (then (call $visit (i32.add (local.get $i) (i32.const 1)))))
        (if (i32.ge_u (local.get $i) (local.get $width))
          (then (call $visit (i32.sub (local.get $i) (local.get $width)))))
        (if (i32.lt_u (i32.add (local.get $i) (local.get $width)) (local.get $size))
          (then (call $visit (i32.add (local.get $i) (local.get $width)))))
        (br $flood)))))

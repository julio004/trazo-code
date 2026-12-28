# Trazo Code: specification, draft 0.1

**English** · [Español](ESPECIFICACION.md)

Trazo Code (Trazo from here on) is a 2D visual code made of pen strokes. Every cell of a grid holds one stroke in one of four directions: `—`, `/`, `|` or `\`. This document is enough to write a compatible encoder and reader without looking at the reference code.

The words MUST, SHOULD and MAY have the meaning given in RFC 2119. While the version is below 1.0, the format may change. This text and its Spanish version say the same; if they differ, that is a mistake, and the test vectors decide (section 9).

## 1. Principles

1. **Every mark is data and alignment.** All strokes are centred in their cell, so the reader measures how the surface is deformed at every cell.
2. **No critical points.** There are no corners, timing edges or header that stop the code from being read when covered.
3. **One gesture per cell.** There are no areas to fill and no line widths to respect.
4. **The data is inside.** A symbol does not depend on any server.
5. **It cannot be read at a glance, but it is not secret either.** Anyone with a reader can read it. To really hide the content, there is the password format (section 3.1).

## 2. Geometry

The unit is the side of a cell.

- A symbol has `W` columns and `H` rows, with `4 ≤ H ≤ W ≤ 40` and `W·H ≥ 36`. A symbol is a square (`W = H`) or a strip (`W > H`).
- Cells are numbered by rows, from the top left: `cell = y·W + x`.
- Every cell holds one centred stroke. When printed, it SHOULD be 0.80 from tip to tip and 0.32 thick, with round ends. It MAY be thinner, down to 0.20 thick, where the ink will spread, as in a tattoo. Above 0.36 thick, neighbouring strokes start to merge in blurred photos.
- The angle is measured from the horizontal, counterclockwise:

| Value | Bits (b1 b0) | Angle | Stroke |
|---|---|---|---|
| 0 | 00 | 0° | `—` |
| 1 | 01 | 45° | `/` |
| 2 | 10 | 135° | `\` |
| 3 | 11 | 90° | `\|` |

Two neighbouring directions (45° apart) differ in a single bit, so a crooked stroke spoils one bit and not two.

- There MUST be a blank margin of at least 0.5 cells all around, except in a weave.
- **Weave.** To cover a surface, the same symbol MAY repeat in straight rows and columns, without margins or frames between copies, so that the grid continues from one to the next. All copies MUST be equal and have the same orientation. A reader SHOULD support it (section 7).
- When printed, it SHOULD have a frame whose centre line runs 0.45 away from the cells, 0.22 thick, with the bottom right corner square and the other three rounded. The frame helps people recognise the code and its orientation. The reader MUST NOT depend on it.
- The ink MUST contrast with the background. It MAY be light on dark.
- Next to the symbol, outside the margin, there SHOULD be the written web address of a reader, short and long-lasting, so that someone who does not know the code can tell where to read it. It is not part of the symbol: a reader MUST NOT depend on it or take it as the content.

## 3. From text to bits

The message is a list of bits. All numbers are written most significant bit first.

The first bit is the format: `0` = compressed text, described here. If it is `1`, the next three bits give the type: `000` = text with a password (section 3.1). The other types are reserved, and a reader MUST reject them.

After the format bit comes a sequence of symbols in a canonical Huffman code. The table in annex A gives the length of each symbol. Codes are assigned like this: symbols are sorted by length and, for equal lengths, by index; the first one gets code 0; each following one gets `(previous + 1) << (length − previous length)`.

Symbols 0 to 4 are control symbols:

| Index | Name | Effect |
|---|---|---|
| 0 | END | End of the text. |
| 1 | CASE | From here on, swaps upper and lower case in text symbols. Another CASE turns it off. |
| 2 | NUM | 4 bits with `n − 4`, then `n` digits (4 to 19) in groups of three: 10 bits per group of 3, 7 per group of 2, 4 per group of 1. |
| 3 | ID | 4 bits with `n − 4`, then `n` characters (4 to 19) of 6 bits, from the alphabet `A–Z a–z 0–9 - _` in that order. |
| 4 | BYTES | 4 bits with `n − 1`, then `n` UTF-8 bytes (1 to 16). |

CASE changes every letter of each text symbol, including accented letters and ñ (`ción` becomes `CIÓN`). It does not affect NUM, ID or BYTES, and stays active after them. The other symbols emit their text in UTF-8. A character MAY be split between two BYTES blocks: the UTF-8 is validated at the end, over the complete result, and MUST be valid. In addition, the encoder MUST first normalise the text to NFC.

The encoder MAY choose any combination of symbols; it SHOULD use the shortest. After END, zeros fill the message up to the size set by section 4.

The reader MUST reject a message if the bits run out before END, if a NUM group is above its maximum (999, 99 or 9), if the UTF-8 is not valid or if the padding is not zero.

The content follows the same conventions as in QR: `https://…`, `WIFI:…`, `tel:…`, `geo:…`, vCard, and so on.

### 3.1 Text with a password

Support is optional. A reader that does not implement it SHOULD say that the code has a password. The message, of `B = K − 24` bits, is made up like this:

| Part | Bits |
|---|---|
| Format and type, `1000` | 4 |
| Salt | 64 |
| Ciphertext | `8n`, with `n = ⌊(B − 132) / 8⌋` and `n ≥ 1` |
| Authentication tag | 64 |
| Zeros | whatever remains, 0 to 7 |

- **Plaintext:** a complete message of format `0`, from its format bit to END, followed by zeros up to `8n` bits. Bits are grouped into bytes, most significant first.
- **Key:** 256 bits from PBKDF2-HMAC-SHA-256 with 600,000 iterations, over the password normalised to NFC and in UTF-8, with the 8-byte salt.
- **Encryption:** AES-256-GCM with a 12-byte initialisation vector of zeros, no additional data and a 64-bit tag.

The salt MUST come from a cryptographic generator and be new in every symbol, even if the text and the password repeat. The initialisation vector is constant because every salt gives a different key: repeating a salt with the same password breaks the encryption.

The size is chosen as in section 4, with `132 + 8·⌈length of the plaintext / 8⌉` as the length of the message. Encryption happens after the size and level are fixed, so as to fill all the bytes that fit.

If the tag does not match, the reader MUST report that the password is not correct and MUST NOT show any content.

**Limits (informative).** Anyone with a photo of the code can try passwords offline and without a limit on attempts; security depends on the password being long. The size still gives away the approximate length of the text. There is no way to recover a lost password.

## 4. Levels and size

A symbol carries `E = 2·W·H` bits. The level sets how many of them are information:

| Level | Rate | Use |
|---|---|---|
| L | 2/3 | Screens, clean labels |
| M | 1/2 | Normal printing |
| H | 1/3 | Drawing by hand, curved surfaces |
| X | 1/5 | Very bad conditions |

`K = ⌊E · rate⌋`. Of those K bits, the last 24 are the CRC and the first `K − 24` are the message with its padding.

The CRC has 24 bits: polynomial `0x864CFB`, initial value `0xB704CE`, most significant bit first, neither reflected nor inverted. It is computed over the `K − 24` bits.

**Invalid combinations.** If `K < 30` not even the empty text fits. The encoder MUST NOT use that combination and the reader skips it.

**Choosing the size.** Whoever encodes asks for a minimum level. If no other size is requested, the smallest square in which `K − 24` is at least the length of the message, including the format bit and END, SHOULD be used. In a strip with fixed `H`, the smallest `W`.

**No header.** The level and the size are not written in the symbol. The reader counts rows and columns, tries the levels and orientations, and accepts only the combination whose CRC and message are valid.

**Orientation.** The reader MUST read the symbol rotated by 0°, 90°, 180° and 270°, and SHOULD read it mirrored. Rotating it also changes the values: with 90° or 270°, 0↔3 and 1↔2 are swapped; with 180° they do not change; mirrored, 1↔2 are swapped. `W` and `H` are always those of the upright symbol.

When there is room to spare, the encoder SHOULD use the most resistant level that fits in the same size.

## 5. Error correction

A polar code is used.

**Size.** `m = ⌈log2 E⌉`. If `E ≤ (9/8)·2^(m−1)` and `K / 2^(m−1) < 9/16`, then `m` is reduced by 1. `N = 2^m`.

**Removed positions.** If `N > E`, `N − E` indices are removed, the same ones on both sides of the code: at the input they are 0 and at the output they are not transmitted. Let `rev(i)` be the number `i` with its `m` bits in reverse order.
- If `K/E ≤ 7/16` (punctured), `rev(k)` is removed for `k = 0 … N−E−1`. The reader treats them as erased.
- Otherwise (shortened), `rev(N−1−k)` is removed for the same `k`. Their value is 0 and the reader knows it.

**Information positions.** The weight of `i` is the sum of `2^(j/4)` for each bit `j` that is 1 in `i`. There are no ties, and double precision is enough to sort them. Among the positions not removed, the K with the greatest weight carry information; the others are 0. The K bits are placed in them in increasing order of position.

**Encoding.** Over the vector `x` of N bits, for `h = 1, 2, 4 … N/2`, each pair `(j, j+h)` within a block of `2h` does `x[j] = x[j] ⊕ x[j+h]`.

**Transmission.** The positions not removed, in increasing order, form the list `T`. Transmitted bit `j` is `x[T[j mod |T|]]`, for `j = 0 … E−1`.

The reader MAY use any algorithm. The reference one uses successive cancellation with a list of 8 paths and chooses with the CRC.

## 6. Placement in the grid

The E bits are spread and masked with a 32-bit unsigned xorshift generator.

- Seed: `0x54525A4F ⊕ (W·65536 + H)`.
- Each step: `x ^= x << 13; x ^= x >> 17; x ^= x << 5`, all in 32 bits. The value of the step is the resulting `x`.

**Order.** Start from `P = [0, 1, … E−1]`. For `i` from `E−1` down to `1`, take a step `r`, `j = r mod (i+1)`, and swap `P[i]` and `P[j]`.

**Mask.** Continuing with the same generator, for each position `p = 0 … E−1` take a step, and `M[p]` is its most significant bit.

Transmitted bit `j` goes to position `p = P[j]` with value `bit ⊕ M[p]`. The cell is `⌊p/2⌋`; if `p` is even it takes `b1`, and if odd, `b0`.

## 7. Reading (informative)

A method that works, and the one the reference reader uses:

1. Separate the ink from the paper with a local threshold and group the pixels into blobs.
2. Around a blob, look for pairs of symmetric neighbours: they give the two directions of the grid.
3. Move from stroke to stroke, updating those directions at every step. This follows a curved surface without a global model.
4. At each cell, fit an affine transformation to its neighbours. This fills gaps and discards intruders.
5. Measure the direction of each stroke against the local grid. If the angle is `a`, the vector `(cos 2a, sin 2a)` gives the soft values: `b1 → cos 2a + sin 2a`, `b0 → cos 2a − sin 2a` (positive means 0). A missing stroke is `(0, 0)`.
6. Undo the mask, and decode trying orientations, mirror images and levels.

**Weave.** If the grid looks the same when shifted `W` columns, and also `H` rows, it is a weave. Add up the soft values of all the copies into a single `W × H` grid, and decode it trying each of its `W·H` cells as the first one. That multiplies the attempts, so the reader SHOULD ask for more proof than the CRC: the reference reader requires 80% of the soft values, by weight, to agree with the decoded symbol.

**False reads.** Each attempt on a grid that is not a symbol is accepted by chance with a probability of about `candidates · 2^−24`, and the text must also be valid. On video, a reader SHOULD require two equal reads before acting.

**Security.** As with a QR, the content comes from an unknown source. A reader MUST show the destination and ask for confirmation before opening a link.

## 8. Drawing by hand

1. Generate the symbol at level H or X.
2. Mark a faint grid or use squared paper, with cells of 5 mm or more.
3. Make one stroke per cell, centred, about two thirds of the cell long and without touching its neighbours.
4. The frame is optional.
5. Write the address of a reader underneath (section 2).

A forgotten or crooked stroke does not prevent reading. One that touches its neighbour loses both.

## 9. Test vectors

`docs/vectores.json` is a list of objects with these fields:

- `text`: the original text.
- `level`, `width`, `height`: level, `W` and `H`.
- `message`: the bits of the message as a string of zeros and ones, from the format bit to END, without padding or CRC.
- `cells`: the values of the cells (0 to 3, section 2) as a string of digits, by rows.

Given `message`, level and size, the cells MUST match exactly. A conforming reader MUST obtain `text` from `cells`. An encoder may produce another `message` just as short for the same text. The sizes cover the three branches of section 5: repeated bits, none removed, and removed by both methods.

`docs/vectores-clave.json` has the same fields for texts with a password, plus `password`. There, `message` goes from the format to the tag, without the final zeros. Its salts are fixed only so that the test can be repeated.

## Annex A. Text table

One line per symbol: index, length of its code in bits, and the text it emits, in quotes with JSON escapes. The first five are control symbols.

```text
0 5 END
1 6 CASE
2 6 NUM
3 6 ID
4 7 BYTES
5 6 "\n"
6 5 " "
7 10 "!"
8 10 "\""
9 10 "#"
10 10 "$"
11 10 "%"
12 10 "&"
13 10 "'"
14 10 "("
15 10 ")"
16 10 "*"
17 10 "+"
18 9 ","
19 8 "-"
20 7 "."
21 7 "/"
22 8 "0"
23 7 "1"
24 6 "2"
25 7 "3"
26 7 "4"
27 8 "5"
28 8 "6"
29 8 "7"
30 8 "8"
31 8 "9"
32 8 ":"
33 10 ";"
34 10 "<"
35 9 "="
36 10 ">"
37 9 "?"
38 8 "@"
39 9 "A"
40 9 "B"
41 9 "C"
42 11 "D"
43 9 "E"
44 10 "F"
45 10 "G"
46 9 "H"
47 9 "I"
48 10 "J"
49 9 "K"
50 8 "L"
51 8 "M"
52 10 "N"
53 11 "O"
54 8 "P"
55 9 "Q"
56 9 "R"
57 9 "S"
58 9 "T"
59 10 "U"
60 11 "V"
61 10 "W"
62 9 "X"
63 10 "Y"
64 11 "Z"
65 10 "["
66 10 "\\"
67 10 "]"
68 10 "^"
69 9 "_"
70 10 "`"
71 5 "a"
72 7 "b"
73 6 "c"
74 6 "d"
75 5 "e"
76 6 "f"
77 7 "g"
78 7 "h"
79 5 "i"
80 8 "j"
81 8 "k"
82 6 "l"
83 5 "m"
84 6 "n"
85 5 "o"
86 6 "p"
87 10 "q"
88 6 "r"
89 7 "s"
90 6 "t"
91 6 "u"
92 7 "v"
93 7 "w"
94 7 "x"
95 8 "y"
96 8 "z"
97 10 "{"
98 10 "|"
99 10 "}"
100 10 "~"
101 8 "á"
102 9 "é"
103 9 "í"
104 8 "ó"
105 10 "ú"
106 10 "ü"
107 9 "ñ"
108 10 "Ñ"
109 10 "¿"
110 9 "¡"
111 7 "https://"
112 10 "http://"
113 8 "www."
114 8 ".com"
115 9 ".org"
116 10 ".net"
117 10 ".io"
118 10 ".es"
119 9 ".mx"
120 10 ".ar"
121 10 ".co"
122 10 ".app"
123 10 ".dev"
124 9 ".html"
125 11 ".pdf"
126 11 "/?"
127 10 "wa.me/"
128 9 "wifi:t:wpa;s:"
129 9 ";p:"
130 9 ";;"
131 10 "tel:+"
132 10 "mailto:"
133 9 "geo:"
134 10 "maps.app.goo.gl/"
135 10 "youtu.be/"
136 10 "instagram.com/"
137 10 "github.com/"
138 9 "gmail.com"
139 10 "id="
140 7 "th"
141 11 "he"
142 7 "in"
143 6 "er"
144 7 "an"
145 7 "re"
146 8 "on"
147 7 "st"
148 7 "en"
149 7 "es"
150 8 "de"
151 7 "ar"
152 8 "os"
153 8 "as"
154 7 "or"
155 7 "al"
156 8 "la"
157 8 "el"
158 10 "qu"
159 8 "ra"
160 8 "ci"
161 8 "co"
162 8 "te"
163 10 "do"
164 8 "to"
165 9 "ta"
166 7 "nt"
167 9 "ción"
168 10 "que"
169 14 "the"
170 8 "ing"
171 8 " de "
172 8 " la "
173 8 " el "
174 9 " en "
175 8 " y "
176 7 ", "
177 6 ". "
178 6 "a "
179 6 "e "
180 7 "o "
181 6 "s "
182 7 "n "
183 7 "r "
184 14 "facebook.com/"
185 14 "youtube.com/"
186 14 "tiktok.com/"
187 14 "linkedin.com/"
188 14 "open.spotify.com/"
189 14 "x.com/"
190 14 "t.me/"
```

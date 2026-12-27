"""Trazo Code encoder and ideal-cell decoder, written only from ESPECIFICACION.md (draft 0.1).

Bits are lists of 0/1 ints. Cells are strings of digits 0-3, row by row (spec section 2).
Standard library only, except `unseal`. The Huffman table is read from Annex A of the spec, in ../docs.
Run `python trazo.py` to check everything against vectores.json.
"""
import hashlib
import json
import re
import sys
import unicodedata
from fractions import Fraction
from pathlib import Path

DOCS = Path(__file__).resolve().parent.parent / "docs"
RATES = {"L": Fraction(2, 3), "M": Fraction(1, 2), "H": Fraction(1, 3), "X": Fraction(1, 5)}
CRC_BITS = 24
END, CASE, NUM, ID, BYTES = range(5)
ID_ALPHABET = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"


class TrazoError(ValueError):
    """The input cannot be encoded, or the cells are not a valid symbol."""


# ---------------------------------------------------------------- section 3: text <-> bits

def load_table():
    """Return (codes, texts): index -> code string, and index -> text for the text symbols."""
    spec = (DOCS / "ESPECIFICACION.md").read_text(encoding="utf-8")
    rows = re.findall(r"^(\d+) (\d+) (\S.*)$", spec.split("```text")[1].split("```")[0], re.M)
    lengths = {int(i): int(n) for i, n, _ in rows}
    texts = {int(i): json.loads(t) for i, _, t in rows if int(i) > BYTES}
    codes, code, previous = {}, -1, 0
    for i in sorted(lengths, key=lambda i: (lengths[i], i)):
        code = (code + 1) << (lengths[i] - previous) if codes else 0
        previous = lengths[i]
        codes[i] = format(code, f"0{previous}b")
    return codes, texts


CODES, TEXTS = load_table()
SYMBOLS = {code: i for i, code in CODES.items()}
# For each case state: the bytes each text symbol emits.
EMITS = [{i: t.encode() for i, t in TEXTS.items()},
         {i: t.swapcase().encode() for i, t in TEXTS.items()}]


def pack_digits(digits):
    """NUM payload: groups of three digits in 10 bits, then 7 bits for two or 4 for one."""
    groups = [digits[i:i + 3] for i in range(0, len(digits), 3)]
    return "".join(format(int(g), f"0{3 * len(g) + 1}b") for g in groups)


def text_to_bits(text):
    """Shortest message for `text`: dynamic programming over (byte offset, case state)."""
    data = unicodedata.normalize("NFC", text).encode("utf-8")
    size = len(data)
    best = [[None, None] for _ in range(size + 1)]  # each entry is the bit string so far
    best[0][0] = "0"                                # format bit: compressed text

    def offer(offset, case, bits):
        if best[offset][case] is None or len(bits) < len(best[offset][case]):
            best[offset][case] = bits

    for at in range(size + 1):
        for case in (0, 1):  # a CASE toggle may come before any symbol
            if best[at][case] is not None:
                offer(at, 1 - case, best[at][case] + CODES[CASE])
        for case in (0, 1):
            bits = best[at][case]
            if bits is None:
                continue
            for i, emitted in EMITS[case].items():
                if data.startswith(emitted, at):
                    offer(at + len(emitted), case, bits + CODES[i])
            for n in range(4, 20):
                chunk = data[at:at + n]
                if len(chunk) < n or any(c not in ID_ALPHABET for c in chunk):
                    break
                header = format(n - 4, "04b")
                if chunk.isdigit():
                    offer(at + n, case, bits + CODES[NUM] + header + pack_digits(chunk.decode()))
                payload = "".join(format(ID_ALPHABET.index(c), "06b") for c in chunk)
                offer(at + n, case, bits + CODES[ID] + header + payload)
            for n in range(1, min(16, size - at) + 1):
                payload = "".join(format(c, "08b") for c in data[at:at + n])
                offer(at + n, case, bits + CODES[BYTES] + format(n - 1, "04b") + payload)
    shortest = min((b for b in best[size] if b is not None), key=len)
    return [int(b) for b in shortest + CODES[END]]


def bits_to_text(bits):
    """Decode a message with its zero padding; raise TrazoError if anything is not valid."""
    stream, at = "".join(map(str, bits)), 0

    def take(n):
        nonlocal at
        if at + n > len(stream):
            raise TrazoError("message is cut short")
        at += n
        return stream[at - n:at]

    if take(1) != "0":
        raise TrazoError("reserved format")
    out, case = bytearray(), 0
    while True:
        code = ""
        while code not in SYMBOLS:
            code += take(1)
        symbol = SYMBOLS[code]
        if symbol == END:
            break
        if symbol == CASE:
            case = 1 - case
        elif symbol == NUM:
            left = int(take(4), 2) + 4
            while left:
                group = min(3, left)
                digits = str(int(take(3 * group + 1), 2)).zfill(group)
                if len(digits) > group:
                    raise TrazoError("digit group out of range")
                out += digits.encode()
                left -= group
        elif symbol == ID:
            out += bytes(ID_ALPHABET[int(take(6), 2)] for _ in range(int(take(4), 2) + 4))
        elif symbol == BYTES:
            out += bytes(int(take(8), 2) for _ in range(int(take(4), 2) + 1))
        else:
            out += EMITS[case][symbol]
    if "1" in stream[at:]:
        raise TrazoError("padding is not zero")
    try:
        return out.decode("utf-8")
    except UnicodeDecodeError as error:
        raise TrazoError("text is not UTF-8") from error


# ---------------------------------------------------------------- section 4: size and CRC

def info_size(width, height, level):
    """K: number of information bits, CRC included."""
    return int(2 * width * height * RATES[level])


def crc24(bits):
    crc = 0xB704CE
    for bit in bits:
        top = (crc >> 23) ^ bit
        crc = ((crc << 1) & 0xFFFFFF) ^ (0x864CFB if top else 0)
    return [(crc >> i) & 1 for i in range(23, -1, -1)]


# ---------------------------------------------------------------- section 5: polar code

def polar_layout(E, K):
    """Return (N, removed positions, are they shortened?, information positions)."""
    m = (E - 1).bit_length()  # ceil(log2 E)
    half = 1 << (m - 1)
    if m > 5 and 8 * E <= 9 * half and 16 * K < 9 * half:
        m -= 1
    N = 1 << m

    def rev(i):
        return int(format(i, f"0{m}b")[::-1], 2)

    shortened = 16 * K > 7 * E
    removed = {rev(N - 1 - k if shortened else k) for k in range(max(0, N - E))}
    weight = [sum(2 ** (j / 4) for j in range(m) if i >> j & 1) for i in range(N)]
    kept = sorted((i for i in range(N) if i not in removed), key=weight.__getitem__)
    return N, removed, shortened, sorted(kept[-K:])


def polar_encode(info, E):
    N, removed, _, positions = polar_layout(E, len(info))
    x = [0] * N
    for position, bit in zip(positions, info):
        x[position] = bit
    h = 1
    while h < N:
        for start in range(0, N, 2 * h):
            for j in range(start, start + h):
                x[j] ^= x[j + h]
        h *= 2
    kept = [i for i in range(N) if i not in removed]
    return [x[kept[j % len(kept)]] for j in range(E)]


def polar_decode(sent, K):
    """Successive cancellation on hard bits; enough for symbols without errors."""
    E = len(sent)
    N, removed, shortened, positions = polar_layout(E, K)
    # Soft values: positive means 0. Erased = 0; known zeros outweigh any sum of received bits.
    soft = [(4 * E if shortened else 0) if i in removed else 0 for i in range(N)]
    kept = [i for i in range(N) if i not in removed]
    for j, bit in enumerate(sent):
        soft[kept[j % len(kept)]] += 1 - 2 * bit
    wanted, info = set(positions), []

    def solve(values, first):
        """Decode one block; return its re-encoded bits."""
        if len(values) == 1:
            bit = int(first in wanted and values[0] < 0)
            if first in wanted:
                info.append(bit)
            return [bit]
        half = len(values) // 2
        pairs = list(zip(values[:half], values[half:]))
        left = solve([min(abs(a), abs(b)) * (1 if (a < 0) == (b < 0) else -1) for a, b in pairs], first)
        right = solve([b - a if u else b + a for (a, b), u in zip(pairs, left)], first + half)
        return [u ^ v for u, v in zip(left, right)] + right

    solve(soft, 0)
    return info


# ---------------------------------------------------------------- section 6: placement

def placement(width, height):
    """Return (P, M): position of each transmitted bit, and the mask of each position."""
    x = 0x54525A4F ^ (width * 65536 + height)

    def step():
        nonlocal x
        x ^= x << 13 & 0xFFFFFFFF
        x ^= x >> 17
        x ^= x << 5 & 0xFFFFFFFF
        return x

    E = 2 * width * height
    P = list(range(E))
    for i in range(E - 1, 0, -1):
        j = step() % (i + 1)
        P[i], P[j] = P[j], P[i]
    return P, [step() >> 31 for _ in range(E)]


# ---------------------------------------------------------------- whole symbol

def message_to_cells(message, width, height, level):
    room = info_size(width, height, level) - CRC_BITS
    if len(message) > room:
        raise TrazoError("message does not fit")
    padded = message + [0] * (room - len(message))
    P, M = placement(width, height)
    bits = [0] * len(P)
    for p, bit in zip(P, polar_encode(padded + crc24(padded), len(P))):
        bits[p] = bit ^ M[p]
    return "".join(str(2 * bits[p] + bits[p + 1]) for p in range(0, len(bits), 2))


def cells_to_text(cells, width, height):
    """Read upright, error-free cells of unknown level. Return (text, level)."""
    P, M = placement(width, height)
    bits = [int(c) >> shift & 1 for c in cells for shift in (1, 0)]
    sent = [bits[p] ^ M[p] for p in P]
    for level in RATES:
        K = info_size(width, height, level)
        if K <= CRC_BITS:
            continue
        info = polar_decode(sent, K)
        if crc24(info[:-CRC_BITS]) == info[-CRC_BITS:]:
            try:
                return bits_to_text(info[:-CRC_BITS]), level
            except TrazoError:
                pass
    raise TrazoError("no level gives a valid symbol")


def cells_to_sealed(cells, width, height):
    """Message bits of an upright, error-free password-protected symbol."""
    P, M = placement(width, height)
    bits = [int(c) >> shift & 1 for c in cells for shift in (1, 0)]
    sent = [bits[p] ^ M[p] for p in P]
    for level in RATES:
        K = info_size(width, height, level)
        if K - CRC_BITS < 140:
            continue
        info = polar_decode(sent, K)
        if crc24(info[:-CRC_BITS]) == info[-CRC_BITS:] and list(info[:4]) == [1, 0, 0, 0]:
            size = 4 + (K - CRC_BITS - 4) // 8 * 8
            if not any(info[size:-CRC_BITS]):
                return "".join(map(str, info[:size]))
    raise TrazoError("not a password-protected symbol")


def unseal(message, password):
    """Open a password-protected message. Needs the `cryptography` package."""
    from cryptography.exceptions import InvalidTag
    from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes

    size = (len(message) - 4) // 8
    if message[:4] != "1000" or size < 17 or "1" in message[4 + 8 * size:]:
        raise TrazoError("not a password-protected message")
    data = int(message[4:4 + 8 * size], 2).to_bytes(size, "big")
    salt, secret, tag = data[:8], data[8:-8], data[-8:]
    key = hashlib.pbkdf2_hmac("sha256", unicodedata.normalize("NFC", password).encode(), salt, 600_000)
    opener = Cipher(algorithms.AES(key), modes.GCM(bytes(12), tag, min_tag_length=8)).decryptor()
    try:
        plain = opener.update(secret) + opener.finalize()
    except InvalidTag:
        raise TrazoError("wrong password") from None
    return bits_to_text("".join(format(b, "08b") for b in plain))


def encode(text, level):
    """Smallest square that holds `text` at `level`, then the toughest level that still fits it.

    Return (cells, side, level used).
    """
    message = text_to_bits(text)

    def fits(side, name):
        return len(message) <= info_size(side, side, name) - CRC_BITS

    for side in range(6, 41):
        if fits(side, level):
            names = list(RATES)
            used = [name for name in names[names.index(level):] if fits(side, name)][-1]
            return message_to_cells(message, side, side, used), side, used
    raise TrazoError("text is too long")


def self_check():
    ok = True
    for v in json.loads((DOCS / "vectores.json").read_text(encoding="utf-8")):
        text, W, H = v["text"], v["width"], v["height"]
        message = [int(b) for b in v["message"]]
        same_cells = message_to_cells(message, W, H, v["level"]) == v["cells"]
        read = cells_to_text(v["cells"], W, H) == (text, v["level"])
        mine = text_to_bits(text)
        cells, side, used = encode(text, v["level"])
        round_trip = cells_to_text(cells, side, side) == (text, used)
        ok &= same_cells and read and round_trip
        print(f"{v['level']} {W:2}x{H:<2} cells={'yes' if same_cells else 'NO '} "
              f"text={'yes' if read else 'NO '} own-encoder={'yes' if round_trip else 'NO '} "
              f"bits own/vector={len(mine)}/{len(message)}{'' if mine == message else ' (differ)'} "
              f"encode()={side}x{side} {used}  {text[:40]!a}")
    for v in json.loads((DOCS / "vectores-clave.json").read_text(encoding="utf-8")):
        message = cells_to_sealed(v["cells"], v["width"], v["height"])
        try:
            opened = message == v["message"] and unseal(message, v["password"]) == v["text"]
        except ImportError:
            print("password vectors skipped: install `cryptography`")
            break
        ok &= opened
        print(f"password {v['level']} {v['width']}x{v['height']} opened={'yes' if opened else 'NO'}")
    print("ALL OK" if ok else "FAILURES")
    return ok


if __name__ == "__main__":
    sys.exit(0 if self_check() else 1)

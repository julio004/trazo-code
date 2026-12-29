# Changes

While the version is below 1.0, the format may change, and codes made with one version might not be readable with the next.

## Unreleased

- The reader accepts a code repeated without gaps, like the weave of a fabric, to cover a whole garment or wall. It adds up all the copies in the picture. Single codes do not change; earlier readers do not read a weave.
- Light strokes on a dark background are read as fast as dark ones on a light background, so they also work with the live camera. Before, the reader ran out of time in each video frame.
- The live camera gives some frames more time, so repeated codes and slow phones have a chance, and the search for the first stroke of a repeated code is several times faster.
- The site has a page for each use case, in English and Spanish: drawing by hand, fabric, damaged labels, scavenger hunts, curved surfaces and tattoos.

## 0.2.0

- npm packages: `trazo-code`, the library, now with types for TypeScript, and `trazo-code-mcp`, a server that lets AI assistants create and read codes.
- Printed and hand-drawn codes read with real phones, on paper and on skin. A measured test is still missing.
- Text table: added `facebook.com/`, `youtube.com/`, `tiktok.com/`, `linkedin.com/`, `open.spotify.com/`, `x.com/` and `t.me/`, so links to them need fewer strokes. Codes made before still read, except the few that used the piece `the` (as in "other"). Readers with the earlier table show a wrong text for codes that use the new pieces, so update them.
- Printed strokes are thicker (0.32 of a cell instead of 0.20) and the app draws codes in black instead of blue, so a code stands out more on a screen or next to a QR code. The format does not change: codes made before are read as always.
- The lab page is in English, with Spanish available.
- The site, the app and the lab open in English, and in Spanish only when the browser itself is in Spanish.

## 0.1.0 - 2026-12-27

First public draft.

- Format: strokes in four directions, four levels of error correction, polar code, 24-bit checksum, optional password.
- Specification in English and Spanish, with 24 test vectors.
- JavaScript library without dependencies: create, draw and read. Python version of the format, written only from the specification.
- App at [trazocode.com](https://trazocode.com), in English and Spanish: reads Trazo and QR codes, creates codes and works offline.
- Site with a live test, the specification and a comparison with other codes.
- Benchmarks with a simulated camera. No measured test with real phones yet.

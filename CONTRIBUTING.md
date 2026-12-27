# Contributing

Thank you for helping. You can write in English or Spanish.

## Real photos

This is what the project needs most. Codes have been read with real phones, printed and drawn by hand, but every figure so far comes from a simulator.

1. Create a code at [trazocode.com](https://trazocode.com/app/#crear), and print it or draw it with **Copy by hand**.
2. Put it on something: a bottle, a shirt, a crumpled sheet, a wall in bad light.
3. Try to read it with your phone, take a picture, and [send it](https://github.com/julio004/trazo-code/issues/new?template=photo.yml), whether or not it was read.

Issues are public. Leave out faces, addresses and private codes.

## Code

```sh
npm install
npm test
npm run web        # builds the site and the app into dist/
npx wrangler dev   # serves dist/ at http://localhost:8787
```

- The library in `src/` has no dependencies. Please keep it that way.
- A change to the reader needs figures: run `node bench/run.js --trials 30 --seed 77` before and after. It must not add false reads (`node bench/false.js`).
- Texts of the app are in `web/app/index.html` and `web/app.js`, with their Spanish version in `web/i18n.js`. Texts of the site are in `site/`, with both languages side by side. The tests fail if one is missing.

## Format

The format is a draft. A proposal to change it should say which problem it solves and what it costs in strokes. Open an issue before writing code. An accepted change updates, together:

- `docs/SPECIFICATION.md` and `docs/ESPECIFICACION.md`
- `docs/vectores.json` and `docs/vectores-clave.json`
- `src/` and `python/trazo.py`
- `CHANGELOG.md`

Another implementation, in any language, is very welcome. If something in the specification was not clear enough to write it, that is a mistake in the document: please report it.

## License

By contributing you agree that your code is under [Apache 2.0](LICENSE), and your changes to `docs/` and your photos under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

Please follow the [code of conduct](CODE_OF_CONDUCT.md).

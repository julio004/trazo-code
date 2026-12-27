# What already exists, and what gap Trazo Code fills

**English** · [Español](MERCADO.md)

Review made in December 2026 from public sources. Where I could not confirm something, it says so.

## Summary

No code I found brings the four things together: being drawn by hand, surviving deformation, carrying the data inside and correcting errors.

| Code | Drawn by hand | Survives deformation | Data inside | Corrects errors | Open |
|---|---|---|---|---|---|
| QR (Denso Wave, ISO/IEC 18004) | Very hard | Little | Yes | Yes, Reed-Solomon | Free to use if the standard is followed; the name is a trademark |
| DataGlyphs (Xerox PARC) | Not its purpose | No data | Yes | Yes, Reed-Solomon | Patents expired according to Google Patents |
| Claycode (2025) | Not mentioned | A lot | Yes | No: it detects with a CRC and can repeat the message | Source available, commercial use restricted (MIT with Commons Clause) |
| Pen code (2026) | Yes | Wavy line and strokes slanted up to about 15°; no data on bent surfaces | Yes, 5 or 8 bytes | Yes, Reed-Solomon | Yes, MIT |
| "A Hand-Drawn Barcode" (thesis, 2020) | Yes | No data | Yes, 20 bits per bar | Proposed in the thesis; its published reader does not include it | Notebooks and drawings under CC BY 4.0 |
| Artcodes and d-touch | Yes | A lot | Very little: they identify, they do not carry text | Checksum | Academic projects |
| Meshtag (2015) | Yes | No data | No: it stores a key on its server | No redundancy, according to comments | No: own app |
| DeepFormableTag (KAIST, 2021) | No, they are colour patterns | A lot | 36 bits | No | Published code |
| **Trazo Code** | **Yes** | **A lot** | **Yes, about 140 to 500 characters** | **Yes, polar code** | **Yes** |

## What I learned from each one

**QR.** It is the standard to beat for a reason Trazo cannot match today: every camera reads it. It also holds thousands of characters. Its weakness is geometric: it needs to see three corners and assumes an almost flat surface. In a Dynamsoft test with 536 images, the free libraries read between 50% and 74% (Dynamsoft sells readers, so take it with caution).

**DataGlyphs.** The closest relative. In the nineties it already encoded bits in the slant of small strokes. A Xerox patent from 1991 describes assigning the values in Gray code by angle, an idea Trazo also uses. Google Patents shows it as expired since 2011. It was meant for printing discreet backgrounds, not for a pencil or for bent surfaces.

**Claycode.** The best I found on deformation: it stores the message in which regions contain which others, something that bending does not change. In exchange, its authors acknowledge that without repeating the message it tolerates no covered part at all.

**Artcodes and d-touch.** They show that people enjoy drawing codes. They carry a short number, not a link.

**Meshtag.** It shows that people wanted a code they could draw, and also the risk of depending on a server: the certificate of its site has expired.

**Pen code.** The closest active project I found, published on 11 December 2026, two weeks before Trazo. It also uses 2-bit strokes, corrects errors and is read in the phone's browser. You draw a straight line with strokes across it: 35 for 5 characters or 51 for 8. For a short label it asks for fewer strokes than Trazo, and its author has already read it with a real phone, something Trazo has not done yet. In exchange, a link does not fit. The two projects have not been compared on the same photos.

**"A Hand-Drawn Barcode".** Master's thesis by Daniel Klöck (University of Alcalá, 2020). Each bar is a vertical line with up to 20 added strokes, one per bit, and a neural network reads it. It published hand-made drawings collected in a user study, something Trazo lacks. In its notebooks, the network gets 97.2% of the bits right on 200 test bars. This comes from the repository: I could not read the text of the thesis.

## What is new in Trazo

Encoding in the direction of a stroke is not a new idea, and neither is a hand-drawn code with error correction. What I did not find together in any other is:

- a grid without finder patterns, followed from stroke to stroke;
- no header data: size, level and orientation are deduced and confirmed with the CRC;
- soft decoding with a polar code, which makes use of how clearly each stroke is seen;
- measurements and tolerances meant for a pencil.

This is not a legal opinion. Before any commercial use, a formal search for patents and for the "Trazo Code" trademark is advisable; I have not done one.

## Sources

- [Claycode: Stylable and Deformable 2D Scannable Codes](https://arxiv.org/abs/2505.08666)
- [Claycode licence](https://github.com/marcomaida/claycode/blob/main/LICENSE)
- [Pen code](https://github.com/sparkyniner/pencode) and its [specification](https://github.com/sparkyniner/pencode/blob/main/SPEC.md)
- ["A Hand-Drawn Barcode" repository](https://github.com/dkk/Hand-Drawn-Barcode) and [thesis reference](http://dx.doi.org/10.13140/RG.2.2.27264.87046)
- [DeepFormableTag](https://arxiv.org/html/2206.08026)
- [d-touch, CHI 2009](https://eprints.soton.ac.uk/270952/1/CHI09.pdf) and [Enabling hand-crafted visual markers at scale](https://nottingham-repository.worktribe.com/output/866369/enabling-hand-crafted-visual-markers-at-scale)
- [DataGlyph on Wikipedia](https://en.wikipedia.org/wiki/DataGlyph), patents [US5245165A](https://patents.google.com/patent/US5245165A/en) and [US5221833A](https://patents.google.com/patent/US5221833A/en)
- [Discussion of Meshtag on Hacker News](https://news.ycombinator.com/item?id=9956415)
- [Dynamsoft's QR reader benchmark](https://www.dynamsoft.com/codepool/qr-code-reading-benchmark-and-comparison.html)
- [History of the QR code, Japan Patent Office](https://www.jpo.go.jp/e/news/koho/innovation/01_qrcode_e.html) and [ISO/IEC 18004:2024](https://blog.ansi.org/ansi/iso-iec-18004-2024-qr-code-bar-code-symbology/)

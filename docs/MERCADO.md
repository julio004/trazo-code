# Qué existe ya, y qué hueco llena Trazo Code

[English](MARKET.md) · **Español**

Revisión hecha en diciembre de 2026 a partir de fuentes públicas. Lo que no pude confirmar está dicho.

## Resumen

Ningún código que encontré junta las cuatro cosas: que se dibuje a mano, que aguante deformación, que lleve los datos dentro y que corrija errores.

| Código | Se dibuja a mano | Aguanta deformación | Datos dentro | Corrige errores | Abierto |
|---|---|---|---|---|---|
| QR (Denso Wave, ISO/IEC 18004) | Muy difícil | Poca | Sí | Sí, Reed-Solomon | Uso libre si se sigue la norma; el nombre es marca |
| DataGlyphs (Xerox PARC) | No era su fin | Sin datos | Sí | Sí, Reed-Solomon | Patentes vencidas según Google Patents |
| Claycode (2025) | No se menciona | Mucha | Sí | No: detecta con CRC y puede repetir el mensaje | Código visible, uso comercial restringido (MIT con Commons Clause) |
| Pen code (2026) | Sí | Línea ondulada y rayas inclinadas hasta unos 15°; sin datos en superficies dobladas | Sí, 5 u 8 bytes | Sí, Reed-Solomon | Sí, MIT |
| "A Hand-Drawn Barcode" (tesis, 2020) | Sí | Sin datos | Sí, 20 bits por barra | Propuesta en la tesis; su lector publicado no la incluye | Cuadernos y dibujos con CC BY 4.0 |
| Artcodes y d-touch | Sí | Mucha | Muy pocos: identifican, no transportan texto | Suma de control | Proyectos académicos |
| Meshtag (2015) | Sí | Sin datos | No: guarda una clave en su servidor | Sin redundancia, según comentarios | No: app propia |
| DeepFormableTag (KAIST, 2021) | No, son patrones de color | Mucha | 36 bits | No | Código publicado |
| **Trazo Code** | **Sí** | **Mucha** | **Sí, unos 140 a 500 caracteres** | **Sí, código polar** | **Sí** |

## Lo que aprendí de cada uno

**QR.** Es el estándar a batir por una razón que Trazo no puede igualar hoy: todas las cámaras lo leen. También admite miles de caracteres. Su debilidad es geométrica: necesita ver tres esquinas y supone una superficie casi plana. En una prueba de Dynamsoft con 536 imágenes, las bibliotecas libres leyeron entre el 50 % y el 74 % (es un vendedor del sector, conviene tomarlo con cautela).

**DataGlyphs.** Es el pariente más cercano. En los años noventa ya codificaba bits con la inclinación de rayitas. Una patente de Xerox de 1991 describe asignar los valores en código Gray según el ángulo, idea que Trazo también usa. Google Patents la muestra vencida desde 2011. Estaba pensado para imprimir fondos discretos, no para el lápiz ni para superficies dobladas.

**Claycode.** Es lo mejor que encontré en deformación: guarda el mensaje en qué regiones contienen a cuáles, algo que doblar no cambia. A cambio, sus autores reconocen que sin repetir el mensaje no tolera ninguna parte tapada.

**Artcodes y d-touch.** Demuestran que la gente disfruta dibujando códigos. Llevan un número corto, no un enlace.

**Meshtag.** Demuestra que se quería un código dibujable, y también el riesgo de depender de un servidor: su sitio tiene hoy el certificado caducado.

**Pen code.** Es el proyecto activo más cercano que encontré, publicado el 11 de diciembre de 2026, dos semanas antes que Trazo. También usa rayas de 2 bits, corrige errores y se lee en el navegador del celular. Se dibuja una línea recta con rayas cruzadas: 35 para 5 caracteres o 51 para 8. Para una etiqueta corta pide menos rayas que Trazo, y su autor ya lo leyó con un celular real, algo que Trazo todavía no ha hecho. A cambio, no cabe un enlace. Los dos proyectos no se han comparado con las mismas fotos.

**"A Hand-Drawn Barcode".** Tesis de máster de Daniel Klöck (Universidad de Alcalá, 2020). Cada barra es una línea vertical con hasta 20 rayas añadidas, una por bit, y la lee una red neuronal. Publicó dibujos a mano reunidos en un estudio con usuarios, algo que le falta a Trazo. En sus cuadernos, la red acierta el 97,2 % de los bits en 200 barras de prueba. Esto sale del repositorio: no pude leer el texto de la tesis.

## Qué tiene Trazo de nuevo

La idea de codificar en la dirección de un trazo no es nueva, y tampoco la de un código a mano con corrección de errores. Lo que no encontré junto en ningún otro es:

- una malla sin marcas de localización, que se sigue de trazo en trazo;
- ningún dato de cabecera: tamaño, nivel y orientación se deducen y se confirman con el CRC;
- decodificación blanda con código polar, que aprovecha cuán claro se ve cada trazo;
- medidas y tolerancias pensadas para un lápiz.

Esto no es una opinión legal. Antes de un uso comercial conviene una búsqueda formal de patentes y de la marca "Trazo Code", que no hice.

## Fuentes

- [Claycode: Stylable and Deformable 2D Scannable Codes](https://arxiv.org/abs/2505.08666)
- [Licencia de Claycode](https://github.com/marcomaida/claycode/blob/main/LICENSE)
- [Pen code](https://github.com/sparkyniner/pencode) y su [especificación](https://github.com/sparkyniner/pencode/blob/main/SPEC.md)
- [Repositorio de "A Hand-Drawn Barcode"](https://github.com/dkk/Hand-Drawn-Barcode) y [referencia de la tesis](http://dx.doi.org/10.13140/RG.2.2.27264.87046)
- [DeepFormableTag](https://arxiv.org/html/2206.08026)
- [d-touch, CHI 2009](https://eprints.soton.ac.uk/270952/1/CHI09.pdf) y [Enabling hand-crafted visual markers at scale](https://nottingham-repository.worktribe.com/output/866369/enabling-hand-crafted-visual-markers-at-scale)
- [DataGlyph en Wikipedia](https://en.wikipedia.org/wiki/DataGlyph), patentes [US5245165A](https://patents.google.com/patent/US5245165A/en) y [US5221833A](https://patents.google.com/patent/US5221833A/en)
- [Debate sobre Meshtag en Hacker News](https://news.ycombinator.com/item?id=9956415)
- [Prueba de lectores QR de Dynamsoft](https://www.dynamsoft.com/codepool/qr-code-reading-benchmark-and-comparison.html)
- [Historia del QR, Oficina de Patentes de Japón](https://www.jpo.go.jp/e/news/koho/innovation/01_qrcode_e.html) e [ISO/IEC 18004:2024](https://blog.ansi.org/ansi/iso-iec-18004-2024-qr-code-bar-code-symbology/)

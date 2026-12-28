# Trazo Code: especificación, borrador 0.1

[English](SPECIFICATION.md) · **Español**

Trazo Code (en adelante, Trazo) es un código visual 2D hecho de trazos de lápiz. Cada celda de una malla lleva un trazo en una de cuatro direcciones: `—`, `/`, `|` o `\`. Este documento basta para escribir un codificador y un lector compatibles sin mirar el código de referencia.

Las palabras DEBE, DEBERÍA y PUEDE tienen el sentido de RFC 2119. Mientras la versión sea menor que 1.0, el formato puede cambiar. Este texto y su versión en inglés dicen lo mismo; si difieren, es un error, y deciden los vectores de prueba (sección 9).

## 1. Principios

1. **Cada marca es dato y alineación.** Todos los trazos están centrados en su celda, así que el lector mide la deformación de la superficie en cada celda.
2. **Sin puntos críticos.** No hay esquinas, bordes de sincronía ni cabecera que, al taparse, impidan leer.
3. **Se dibuja con un solo gesto por celda.** No hay que rellenar áreas ni respetar grosores.
4. **Los datos van dentro.** Un símbolo no depende de ningún servidor.
5. **No es legible a simple vista, pero tampoco es secreto.** Cualquiera con un lector puede leerlo. Para ocultar el contenido de verdad está el formato con contraseña (sección 3.1).

## 2. Geometría

La unidad es el lado de una celda.

- Un símbolo tiene `W` columnas y `H` filas, con `4 ≤ H ≤ W ≤ 40` y `W·H ≥ 36`. Un símbolo es un cuadrado (`W = H`) o una tira (`W > H`).
- Las celdas se numeran por filas, desde arriba a la izquierda: `celda = y·W + x`.
- Cada celda lleva un trazo centrado. Impreso, DEBERÍA medir 0,80 de punta a punta y 0,32 de grosor, con extremos redondos. PUEDE ser más fino, hasta 0,20 de grosor, donde la tinta se vaya a ensanchar, como en un tatuaje. Por encima de 0,36 de grosor, los trazos vecinos empiezan a juntarse en fotos borrosas.
- El ángulo se mide desde la horizontal, en sentido contrario a las agujas del reloj:

| Valor | Bits (b1 b0) | Ángulo | Trazo |
|---|---|---|---|
| 0 | 00 | 0° | `—` |
| 1 | 01 | 45° | `/` |
| 2 | 10 | 135° | `\` |
| 3 | 11 | 90° | `\|` |

Dos direcciones vecinas (a 45°) difieren en un solo bit, de modo que un trazo torcido estropea un bit y no dos.

- Alrededor DEBE quedar un margen en blanco de al menos 0,5 celdas, salvo en una trama.
- **Trama.** Para cubrir una superficie, el mismo símbolo PUEDE repetirse en filas y columnas rectas, sin márgenes ni marcos entre copias, de modo que la malla siga de una a otra. Todas las copias DEBEN ser iguales y tener la misma orientación. Un lector DEBERÍA admitirla (sección 7).
- Impreso, DEBERÍA llevar un marco cuya línea central pase a 0,45 de las celdas, de 0,22 de grosor, con la esquina inferior derecha recta y las otras tres redondeadas. El marco ayuda a las personas a reconocer el código y su orientación. El lector NO DEBE depender de él.
- La tinta DEBE contrastar con el fondo. PUEDE ser clara sobre oscuro.
- Junto al símbolo, fuera del margen, DEBERÍA ir escrita la dirección web de un lector, corta y duradera, para que quien no conozca el código sepa dónde leerlo. No forma parte del símbolo: un lector NO DEBE depender de ella ni tomarla como su contenido.

## 3. De texto a bits

El mensaje es una lista de bits. Todos los números se escriben con el bit más significativo primero.

El primer bit es el formato: `0` = texto comprimido, descrito aquí. Si es `1`, los tres bits siguientes dan el tipo: `000` = texto con contraseña (sección 3.1). Los demás tipos quedan reservados, y un lector DEBE rechazarlos.

Después del bit de formato va una secuencia de símbolos con código de Huffman canónico. La tabla del anexo A da la longitud de cada símbolo. Los códigos se asignan así: se ordenan los símbolos por longitud y, a igual longitud, por índice; el primero recibe el código 0; cada siguiente recibe `(anterior + 1) << (longitud − longitud anterior)`.

Los símbolos 0 a 4 son de control:

| Índice | Nombre | Efecto |
|---|---|---|
| 0 | END | Fin del texto. |
| 1 | CASE | Desde aquí, intercambia mayúsculas y minúsculas en los símbolos de texto. Otro CASE lo desactiva. |
| 2 | NUM | 4 bits con `n − 4`, y luego `n` dígitos (4 a 19) en grupos de tres: 10 bits por grupo de 3, 7 por grupo de 2, 4 por grupo de 1. |
| 3 | ID | 4 bits con `n − 4`, y luego `n` caracteres (4 a 19) de 6 bits, del alfabeto `A–Z a–z 0–9 - _` en ese orden. |
| 4 | BYTES | 4 bits con `n − 1`, y luego `n` bytes UTF-8 (1 a 16). |

CASE cambia todas las letras de cada símbolo de texto, incluidas las acentuadas y la ñ (`ción` pasa a `CIÓN`). No afecta a NUM, ID ni BYTES, y sigue activo después de ellos. Los demás símbolos emiten su texto en UTF-8. Un carácter PUEDE quedar repartido entre dos bloques BYTES: el UTF-8 se valida al final, sobre el resultado completo, y DEBE ser válido. Además, el codificador DEBE normalizar antes el texto a NFC.

El codificador PUEDE elegir cualquier combinación de símbolos; DEBERÍA usar la más corta. Después de END se rellena con ceros hasta el tamaño que fija la sección 4.

El lector DEBE rechazar un mensaje si los bits se acaban antes de END, si un grupo de NUM vale más que su máximo (999, 99 o 9), si el UTF-8 no es válido o si el relleno no es cero.

Para el contenido se usan las mismas convenciones que en QR: `https://…`, `WIFI:…`, `tel:…`, `geo:…`, vCard, etcétera.

### 3.1 Texto con contraseña

El soporte es opcional. Un lector que no lo implemente DEBERÍA avisar de que el código tiene contraseña. El mensaje, de `B = K − 24` bits, se compone así:

| Parte | Bits |
|---|---|
| Formato y tipo, `1000` | 4 |
| Sal | 64 |
| Texto cifrado | `8n`, con `n = ⌊(B − 132) / 8⌋` y `n ≥ 1` |
| Etiqueta de autenticación | 64 |
| Ceros | los que falten, de 0 a 7 |

- **Texto en claro:** un mensaje de formato `0` completo, desde su bit de formato hasta END, seguido de ceros hasta `8n` bits. Los bits se agrupan en bytes, el más significativo primero.
- **Clave:** 256 bits de PBKDF2-HMAC-SHA-256 con 600 000 iteraciones, sobre la contraseña normalizada a NFC y en UTF-8, con la sal de 8 bytes.
- **Cifrado:** AES-256-GCM con vector inicial de 12 bytes a cero, sin datos adicionales y con etiqueta de 64 bits.

La sal DEBE salir de un generador criptográfico y ser nueva en cada símbolo, aunque se repitan el texto y la contraseña. El vector inicial es constante porque cada sal da una clave distinta: repetir una sal con la misma contraseña rompe el cifrado.

El tamaño se elige como en la sección 4, con `132 + 8·⌈longitud del texto en claro / 8⌉` como longitud del mensaje. Se cifra después de fijar tamaño y nivel, para llenar todos los bytes que caben.

Si la etiqueta no coincide, el lector DEBE informar de que la contraseña no es correcta y NO DEBE mostrar ningún contenido.

**Límites (informativo).** Quien tenga una foto del código puede probar contraseñas sin conexión y sin límite de intentos; la seguridad depende de que la contraseña sea larga. El tamaño sigue indicando la longitud aproximada del texto. No hay forma de recuperar una contraseña perdida.

## 4. Niveles y tamaño

Un símbolo lleva `E = 2·W·H` bits. El nivel fija cuántos son información:

| Nivel | Tasa | Uso |
|---|---|---|
| L | 2/3 | Pantallas, etiquetas limpias |
| M | 1/2 | Impresión normal |
| H | 1/3 | Dibujo a mano, superficies curvas |
| X | 1/5 | Condiciones muy malas |

`K = ⌊E · tasa⌋`. De esos K bits, los últimos 24 son el CRC y los `K − 24` primeros son el mensaje con su relleno.

El CRC es de 24 bits: polinomio `0x864CFB`, valor inicial `0xB704CE`, bit más significativo primero, sin reflejar ni invertir. Se calcula sobre los `K − 24` bits.

**Combinaciones no válidas.** Si `K < 30` no cabe ni el texto vacío. El codificador NO DEBE usar esa combinación y el lector la omite.

**Elección del tamaño.** Quien codifica pide un nivel mínimo. Si no se pide otro tamaño, DEBERÍA usarse el cuadrado más pequeño en el que `K − 24` sea al menos la longitud del mensaje, con el bit de formato y END incluidos. En una tira con `H` fijo, el menor `W`.

**Sin cabecera.** El nivel y el tamaño no se escriben en el símbolo. El lector cuenta filas y columnas, prueba los niveles y las orientaciones, y acepta solo la combinación cuyo CRC y cuyo mensaje son válidos.

**Orientación.** El lector DEBE leer el símbolo girado 0°, 90°, 180° y 270°, y DEBERÍA leerlo en espejo. Al girarlo cambian también los valores: con 90° o 270° se intercambian 0↔3 y 1↔2; con 180° no cambian; en espejo se intercambian 1↔2. `W` y `H` son siempre los del símbolo derecho.

Cuando sobra sitio, el codificador DEBERÍA usar el nivel más resistente que quepa en el mismo tamaño.

## 5. Corrección de errores

Se usa un código polar.

**Tamaño.** `m = ⌈log2 E⌉`. Si `E ≤ (9/8)·2^(m−1)` y `K / 2^(m−1) < 9/16`, entonces `m` se reduce en 1. `N = 2^m`.

**Posiciones retiradas.** Si `N > E`, se retiran `N − E` índices, los mismos en los dos lados del código: en la entrada valen 0 y en la salida no se transmiten. Sea `rev(i)` el número `i` con sus `m` bits en orden inverso.
- Si `K/E ≤ 7/16` (perforado), se retiran `rev(k)` para `k = 0 … N−E−1`. El lector las trata como borradas.
- En otro caso (acortado), se retiran `rev(N−1−k)` para los mismos `k`. Su valor es 0 y el lector lo sabe.

**Posiciones de información.** El peso de `i` es la suma de `2^(j/4)` para cada bit `j` que valga 1 en `i`. No hay empates, y la doble precisión basta para ordenarlos. Entre las posiciones no retiradas, las K de mayor peso llevan información; las demás valen 0. Los K bits se colocan en ellas en orden creciente de posición.

**Codificación.** Sobre el vector `x` de N bits, para `h = 1, 2, 4 … N/2`, cada par `(j, j+h)` dentro de un bloque de `2h` hace `x[j] = x[j] ⊕ x[j+h]`.

**Transmisión.** Las posiciones no retiradas, en orden creciente, forman la lista `T`. El bit transmitido `j` es `x[T[j mod |T|]]`, para `j = 0 … E−1`.

El lector PUEDE usar cualquier algoritmo. El de referencia usa cancelación sucesiva con lista de 8 caminos y elige con el CRC.

## 6. Colocación en la malla

Los E bits se reparten y se enmascaran con un generador xorshift de 32 bits sin signo.

- Semilla: `0x54525A4F ⊕ (W·65536 + H)`.
- Cada paso: `x ^= x << 13; x ^= x >> 17; x ^= x << 5`, todo a 32 bits. El valor del paso es el `x` resultante.

**Orden.** Se parte de `P = [0, 1, … E−1]`. Para `i` desde `E−1` hasta `1`, se toma un paso `r`, `j = r mod (i+1)`, y se intercambian `P[i]` y `P[j]`.

**Máscara.** Siguiendo con el mismo generador, para cada posición `p = 0 … E−1` se toma un paso y `M[p]` es su bit más significativo.

El bit transmitido `j` va a la posición `p = P[j]` con valor `bit ⊕ M[p]`. La celda es `⌊p/2⌋`; si `p` es par ocupa `b1`, y si es impar, `b0`.

## 7. Lectura (informativo)

Un método que funciona, y que es el del lector de referencia:

1. Separar la tinta del papel con un umbral local y agrupar los píxeles en manchas.
2. Alrededor de una mancha, buscar pares de vecinas simétricas: dan las dos direcciones de la malla.
3. Avanzar de trazo en trazo actualizando esas direcciones en cada paso. Así se sigue una superficie curva sin modelo global.
4. Ajustar en cada celda una transformación afín con sus vecinas. Rellena huecos y descarta intrusos.
5. Medir la dirección de cada trazo respecto de la malla local. Si el ángulo es `a`, el vector `(cos 2a, sen 2a)` da los valores blandos: `b1 → cos 2a + sen 2a`, `b0 → cos 2a − sen 2a` (positivo significa 0). Un trazo ausente vale `(0, 0)`.
6. Deshacer la máscara, y decodificar probando orientaciones, imágenes en espejo y niveles.

**Trama.** Si la malla se ve igual al desplazarla `W` columnas, y también `H` filas, es una trama. Se suman los valores blandos de todas las copias en una sola malla de `W × H`, y se decodifica probando cada una de sus `W·H` celdas como la primera. Eso multiplica los intentos, así que el lector DEBERÍA pedir más pruebas que el CRC: el de referencia exige que el 80 % de los valores blandos, por peso, coincida con el símbolo decodificado.

**Lecturas falsas.** Cada intento sobre una malla ajena acepta por azar con probabilidad de unos `candidatos · 2^−24`, y además el texto tiene que ser válido. En vídeo, un lector DEBERÍA exigir dos lecturas iguales antes de actuar.

**Seguridad.** Como con un QR, el contenido es de origen desconocido. Un lector DEBE mostrar el destino y pedir confirmación antes de abrir un enlace.

## 8. Dibujar a mano

1. Generar el símbolo con nivel H o X.
2. Marcar una cuadrícula suave o usar papel cuadriculado, con celdas de 5 mm o más.
3. Hacer un trazo por celda, centrado, de unos dos tercios de la celda y sin tocar a los vecinos.
4. El marco es opcional.
5. Escribir debajo la dirección de un lector (sección 2).

Un trazo olvidado o torcido no impide leer. Uno que toca a su vecino pierde los dos.

## 9. Vectores de prueba

`docs/vectores.json` es una lista de objetos con estos campos:

- `text`: el texto original.
- `level`, `width`, `height`: nivel, `W` y `H`.
- `message`: los bits del mensaje como cadena de ceros y unos, desde el bit de formato hasta END, sin relleno ni CRC.
- `cells`: los valores de las celdas (0 a 3, sección 2) como cadena de dígitos, por filas.

A partir de `message`, nivel y tamaño, las celdas DEBEN coincidir exactamente. Un lector conforme DEBE obtener `text` a partir de `cells`. Un codificador puede producir otro `message` igual de corto para el mismo texto. Los tamaños cubren las tres ramas de la sección 5: bits repetidos, ninguno retirado y retirados por los dos métodos.

`docs/vectores-clave.json` tiene los mismos campos para textos con contraseña, más `password`. Ahí `message` va desde el formato hasta la etiqueta, sin los ceros finales. Sus sales son fijas solo para poder repetir la prueba.

## Anexo A. Tabla de texto

Una línea por símbolo: índice, longitud de su código en bits, y texto que emite entre comillas con escapes de JSON. Los cinco primeros son de control.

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

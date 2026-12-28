/** Error correction, from least to most: L 2/3, M 1/2, H 1/3, X 1/5 of the strokes carry data. */
export type Level = 'L' | 'M' | 'H' | 'X';

export interface TrazoSymbol {
  /** Columns. */
  width: number;
  /** Rows. */
  height: number;
  /** Level used. It can be stronger than the one asked for, when there is room. */
  level: Level;
  /** One value per cell, row by row from the top left: 0 is —, 1 is /, 2 is \, 3 is |. */
  cells: Uint8Array;
}

export interface SealedSymbol extends TrazoSymbol {
  sealed: string;
}

export interface EncodeOptions {
  /** Minimum protection. Default: M. Use H for codes drawn by hand. */
  level?: Level;
  /** Fixed number of rows, for a strip. Default: a square. */
  height?: number;
}

/** Turn text into a symbol. Throws RangeError if it does not fit. */
export function encode(text: string, options?: EncodeOptions): TrazoSymbol;

export interface SVGOptions {
  /** Frame around the symbol. It helps people, readers ignore it. Default: true. */
  frame?: boolean;
  /** Colour of the strokes. Default: #000. Not escaped: do not pass text from strangers. */
  ink?: string;
  /** Colour behind them, or 'none'. Default: #fff. Not escaped: do not pass text from strangers. */
  paper?: string;
  /** Width in pixels. Default: no fixed size. */
  size?: number;
  /** Plain text under the symbol, meant for the address of a reader. It is not part of the code. */
  label?: string;
}

/** Draw a symbol as an SVG string. */
export function toSVG(symbol: TrazoSymbol, options?: SVGOptions): string;

/** Ends of every stroke, in cells, in reading order. */
export function strokes(symbol: Pick<TrazoSymbol, 'width' | 'cells'>): { x1: number; y1: number; x2: number; y2: number }[];

export interface Pixels {
  /** RGBA, or one value per pixel. */
  data: ArrayLike<number>;
  width: number;
  height: number;
}

export interface ReadOptions {
  /** Milliseconds before giving up. Default: 1500. About 120 suits live video. */
  maxTime?: number;
  /** Also look for light strokes on a dark background. Default: true. */
  light?: boolean;
}

export interface Hit {
  /** The text, or null if the code has a password. It comes from whoever made the code: treat it as untrusted. */
  text: string | null;
  /** Only in codes with a password: pass it to unseal(). */
  sealed?: string;
  level: Level;
  width: number;
  height: number;
  /** Share of the ink that agrees with the result, 0 to 1. */
  agreement: number;
  mirrored: boolean;
  /** Corners of the symbol in the image, in pixels. In a weave, those of the copy closest to the middle. */
  corners: { x: number; y: number }[];
}

/** Find and read one symbol in an image, such as the ImageData of a canvas. */
export function read(image: Pixels, options?: ReadOptions): Hit | null;

/** Like encode(), but reading the text needs the password. Every call gives a different symbol. */
export function seal(text: string, password: string, options?: EncodeOptions): Promise<SealedSymbol>;

/** Text of a code with a password, or null if the password is wrong. */
export function unseal(sealed: string, password: string): Promise<string | null>;

// Building blocks, for people who write their own reader or encoder.
export const LEVELS: Record<Level, [number, number]>;
export const ANGLES: number[];
export function textToBits(text: string): number[];
export function bitsToText(bits: ArrayLike<number>): string | null;
export function crc24(bits: ArrayLike<number>): number;
export function infoBits(cells: number, level: Level): number;
export function encodeBits(message: ArrayLike<number> & Iterable<number>, width: number, height: number, level: Level): TrazoSymbol;
export function decodeCells(z: ArrayLike<number>, width: number, height: number, listSize?: number, levels?: Level[]): Pick<Hit, 'text' | 'level' | 'agreement' | 'sealed'> | null;
export function toGray(image: Pixels): { data: Float32Array; width: number; height: number };

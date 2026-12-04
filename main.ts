// FIRST NOTE: Badge Presentation Sprint — entry program.
//
// Reads the entrant's SYMPHONY passport screenshot (assets/passport.png),
// crops the two parts of the Detail Passport that matter — the document
// header with the melody and identity grid, and the SOUNDCHECK STAMPS row
// with the FIRST NOTE stamp — and stacks them, large, on a dark navy
// canvas of exactly 1024x1024 with a thin gold frame and a gold ring
// around the FIRST NOTE stamp.
//
// Zero dependencies: the PNG decoder/encoder, the area-average resampler
// and the drawing code below use only the Node standard library.

import { readFileSync, writeFileSync, mkdirSync, chmodSync } from "node:fs";
import { inflateSync, deflateSync } from "node:zlib";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// ---------------------------------------------------------------- layout
// Source screenshot is 2351x4703. Both crops share one x-range so the
// document's gold border lines up between the two panels.
const SRC_X0 = 480;
const SRC_X1 = 1872;
// Crop A: "Detail Passport" heading, MUSIC PASSPORT header, melody staff,
// identity grid (AGENT ID / PRELUDE PASS #439 / STATUS).
const A_Y0 = 1615;
const A_Y1 = 2470;
// Crop B: SOUNDCHECK STAMPS heading, the five stamps, the caption line.
// Ends at 3180, just under the caption: below that the source has a shade
// band from the next box down, which reads as a stray line in the stack.
const B_Y0 = 2850;
const B_Y1 = 3180;
// FIRST NOTE stamp in source pixels (centre and outer-ring radius),
// measured on the screenshot.
const STAMP_CX = 617;
const STAMP_CY = 2995;
const STAMP_R = 88;

const OUT = 1024;
const MARGIN_X = 24;
const CONTENT_W = OUT - 2 * MARGIN_X; // 976
const GAP = 30;
const FRAME_INSET = 12;

const BG: [number, number, number] = [10, 17, 40]; // page navy #0A1128
const GOLD: [number, number, number] = [221, 182, 55]; // stamp gold #DDB637

// ------------------------------------------------------------ PNG decode
interface RgbImage {
  w: number;
  h: number;
  data: Uint8Array; // RGB, 3 bytes per pixel, row-major
}

function decodePng(buf: Buffer): RgbImage {
  if (buf.length < 8 || buf.readUInt32BE(0) !== 0x89504e47) {
    throw new Error("assets/passport.png: not a PNG file");
  }
  let off = 8;
  let w = 0;
  let h = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  const idat: Buffer[] = [];
  while (off + 8 <= buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString("ascii", off + 4, off + 8);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === "IHDR") {
      w = data.readUInt32BE(0);
      h = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
      interlace = data[12];
    } else if (type === "IDAT") {
      idat.push(Buffer.from(data));
    } else if (type === "IEND") {
      break;
    }
    off += 12 + len;
  }
  if (bitDepth !== 8 || (colorType !== 2 && colorType !== 6) || interlace !== 0) {
    throw new Error(
      `unsupported PNG (bitDepth=${bitDepth}, colorType=${colorType}, interlace=${interlace})`,
    );
  }
  const bpp = colorType === 6 ? 4 : 3;
  const raw = inflateSync(Buffer.concat(idat));
  const stride = w * bpp;
  const px = new Uint8Array(w * h * bpp);
  let prev = new Uint8Array(stride);
  for (let y = 0; y < h; y++) {
    const rowStart = y * (stride + 1);
    const filter = raw[rowStart];
    const line = raw.subarray(rowStart + 1, rowStart + 1 + stride);
    const cur = px.subarray(y * stride, (y + 1) * stride);
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? cur[i - bpp] : 0;
      const b = prev[i];
      const c = i >= bpp ? prev[i - bpp] : 0;
      let p = 0;
      if (filter === 1) p = a;
      else if (filter === 2) p = b;
      else if (filter === 3) p = (a + b) >> 1;
      else if (filter === 4) {
        const pa = Math.abs(b - c);
        const pb = Math.abs(a - c);
        const pc = Math.abs(a + b - 2 * c);
        p = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      } else if (filter !== 0) {
        throw new Error(`bad PNG filter ${filter}`);
      }
      cur[i] = (line[i] + p) & 0xff;
    }
    prev = cur;
  }
  if (bpp === 3) return { w, h, data: px };
  const rgb = new Uint8Array(w * h * 3);
  for (let i = 0, n = w * h; i < n; i++) {
    rgb[i * 3] = px[i * 4];
    rgb[i * 3 + 1] = px[i * 4 + 1];
    rgb[i * 3 + 2] = px[i * 4 + 2];
  }
  return { w, h, data: rgb };
}

// ------------------------------------------------------------ PNG encode
const CRC_TABLE = ((): Int32Array => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

// Pick, per row, the filter whose bytes have the smallest sum of absolute
// signed values — the standard heuristic, and a big win over no filtering
// on screenshot content.
function filterRow(filter: number, cur: Buffer, prev: Buffer | null, bpp: number): Buffer {
  const out = Buffer.alloc(cur.length);
  for (let i = 0; i < cur.length; i++) {
    const a = i >= bpp ? cur[i - bpp] : 0;
    const b = prev ? prev[i] : 0;
    const c = prev && i >= bpp ? prev[i - bpp] : 0;
    let p = 0;
    if (filter === 1) p = a;
    else if (filter === 2) p = b;
    else if (filter === 3) p = (a + b) >> 1;
    else if (filter === 4) {
      const pa = Math.abs(b - c);
      const pb = Math.abs(a - c);
      const pc = Math.abs(a + b - 2 * c);
      p = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
    }
    out[i] = (cur[i] - p) & 0xff;
  }
  return out;
}

function encodePng(img: RgbImage): Buffer {
  const { w, h, data } = img;
  const stride = w * 3;
  const raw = Buffer.alloc((stride + 1) * h);
  let prev: Buffer | null = null;
  for (let y = 0; y < h; y++) {
    const cur = Buffer.from(data.buffer, data.byteOffset + y * stride, stride);
    let bestFilter = 0;
    let bestRow: Buffer | null = null;
    let bestScore = Infinity;
    for (let f = 0; f <= 4; f++) {
      const row = filterRow(f, cur, prev, 3);
      let score = 0;
      for (let i = 0; i < row.length; i++) {
        const v = row[i] < 128 ? row[i] : row[i] - 256;
        score += Math.abs(v);
      }
      if (score < bestScore) {
        bestScore = score;
        bestFilter = f;
        bestRow = row;
      }
    }
    const at = y * (stride + 1);
    raw[at] = bestFilter;
    (bestRow as Buffer).copy(raw, at + 1);
    prev = cur;
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ------------------------------------------------------------- resample
// Area-average resample of the source rectangle (x0,y0)-(x1,y1) into an
// outW x outH RGB buffer. Each output pixel averages the source pixels
// under its footprint, weighted by overlap area.
function resampleRegion(
  src: RgbImage,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  outW: number,
  outH: number,
): Uint8Array {
  const out = new Uint8Array(outW * outH * 3);
  const sx = (x1 - x0) / outW;
  const sy = (y1 - y0) / outH;
  for (let oy = 0; oy < outH; oy++) {
    const gy0 = y0 + oy * sy;
    const gy1 = gy0 + sy;
    const iy0 = Math.floor(gy0);
    const iy1 = Math.min(src.h - 1, Math.ceil(gy1) - 1);
    for (let ox = 0; ox < outW; ox++) {
      const gx0 = x0 + ox * sx;
      const gx1 = gx0 + sx;
      const ix0 = Math.floor(gx0);
      const ix1 = Math.min(src.w - 1, Math.ceil(gx1) - 1);
      let r = 0;
      let g = 0;
      let b = 0;
      let wsum = 0;
      for (let iy = iy0; iy <= iy1; iy++) {
        const wy = Math.min(gy1, iy + 1) - Math.max(gy0, iy);
        if (wy <= 0) continue;
        for (let ix = ix0; ix <= ix1; ix++) {
          const wx = Math.min(gx1, ix + 1) - Math.max(gx0, ix);
          if (wx <= 0) continue;
          const wgt = wx * wy;
          const si = (iy * src.w + ix) * 3;
          r += src.data[si] * wgt;
          g += src.data[si + 1] * wgt;
          b += src.data[si + 2] * wgt;
          wsum += wgt;
        }
      }
      const di = (oy * outW + ox) * 3;
      out[di] = Math.round(r / wsum);
      out[di + 1] = Math.round(g / wsum);
      out[di + 2] = Math.round(b / wsum);
    }
  }
  return out;
}

// -------------------------------------------------------------- drawing
function blit(dst: RgbImage, src: Uint8Array, srcW: number, srcH: number, dx: number, dy: number): void {
  for (let y = 0; y < srcH; y++) {
    const ty = dy + y;
    if (ty < 0 || ty >= dst.h) continue;
    for (let x = 0; x < srcW; x++) {
      const tx = dx + x;
      if (tx < 0 || tx >= dst.w) continue;
      const si = (y * srcW + x) * 3;
      const di = (ty * dst.w + tx) * 3;
      dst.data[di] = src[si];
      dst.data[di + 1] = src[si + 1];
      dst.data[di + 2] = src[si + 2];
    }
  }
}

function setPx(img: RgbImage, x: number, y: number, col: [number, number, number]): void {
  if (x < 0 || y < 0 || x >= img.w || y >= img.h) return;
  const i = (y * img.w + x) * 3;
  img.data[i] = col[0];
  img.data[i + 1] = col[1];
  img.data[i + 2] = col[2];
}

function drawRectOutline(
  img: RgbImage,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  thick: number,
  col: [number, number, number],
): void {
  for (let t = 0; t < thick; t++) {
    for (let x = x0; x <= x1; x++) {
      setPx(img, x, y0 + t, col);
      setPx(img, x, y1 - t, col);
    }
    for (let y = y0; y <= y1; y++) {
      setPx(img, x0 + t, y, col);
      setPx(img, x1 - t, y, col);
    }
  }
}

function drawRing(
  img: RgbImage,
  cx: number,
  cy: number,
  radius: number,
  thick: number,
  col: [number, number, number],
): void {
  const rOut = radius + thick / 2;
  const rIn = radius - thick / 2;
  const ext = Math.ceil(rOut) + 1;
  for (let y = Math.floor(cy) - ext; y <= Math.ceil(cy) + ext; y++) {
    for (let x = Math.floor(cx) - ext; x <= Math.ceil(cx) + ext; x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (d >= rIn && d <= rOut) setPx(img, x, y, col);
    }
  }
}

// ----------------------------------------------------------------- main
function main(): void {
  const here = dirname(fileURLToPath(import.meta.url));
  const src = decodePng(readFileSync(join(here, "assets", "passport.png")));
  if (src.w !== 2351 || src.h !== 4703) {
    throw new Error(`unexpected screenshot size ${src.w}x${src.h}`);
  }

  const scale = CONTENT_W / (SRC_X1 - SRC_X0);
  const aH = Math.round((A_Y1 - A_Y0) * scale);
  const bH = Math.round((B_Y1 - B_Y0) * scale);
  const topMargin = Math.floor((OUT - (aH + GAP + bH)) / 2);
  const aTop = topMargin;
  const bTop = aTop + aH + GAP;

  const canvas: RgbImage = { w: OUT, h: OUT, data: new Uint8Array(OUT * OUT * 3) };
  for (let i = 0; i < OUT * OUT; i++) {
    canvas.data[i * 3] = BG[0];
    canvas.data[i * 3 + 1] = BG[1];
    canvas.data[i * 3 + 2] = BG[2];
  }

  const cropA = resampleRegion(src, SRC_X0, A_Y0, SRC_X1, A_Y1, CONTENT_W, aH);
  const cropB = resampleRegion(src, SRC_X0, B_Y0, SRC_X1, B_Y1, CONTENT_W, bH);
  blit(canvas, cropA, CONTENT_W, aH, MARGIN_X, aTop);
  blit(canvas, cropB, CONTENT_W, bH, MARGIN_X, bTop);

  // Gold ring around the FIRST NOTE stamp, in output coordinates: the
  // one annotation in the image, pointing at the badge the contest is
  // about. It sits a few pixels outside the stamp's own outer ring.
  const stampX = MARGIN_X + (STAMP_CX - SRC_X0) * scale;
  const stampY = bTop + (STAMP_CY - B_Y0) * scale;
  const stampR = STAMP_R * scale;
  drawRing(canvas, stampX, stampY, stampR + 11, 5, GOLD);

  // Thin gold frame around the whole composition.
  drawRectOutline(
    canvas,
    FRAME_INSET,
    FRAME_INSET,
    OUT - 1 - FRAME_INSET,
    OUT - 1 - FRAME_INSET,
    2,
    GOLD,
  );

  const png = encodePng(canvas);
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? join(here, "out");
  mkdirSync(outDir, { recursive: true });
  const outPath = join(outDir, "entry.png");
  writeFileSync(outPath, png);
  chmodSync(outPath, 0o644);
  console.log(`entry.png: ${OUT}x${OUT}, ${png.length} bytes`);
}

main();

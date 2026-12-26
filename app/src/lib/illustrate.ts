/*
 * 料理の写真を、やわらかいイラスト風の絵にする（スマホの中だけで処理し、元の写真はどこにも送らない）。
 * 手順：
 *   1. 細かい模様を2回ならして、色のかたまりにする（クワハラ・フィルター）
 *   2. 明るさを数段階にまとめて、塗り絵のような陰影にする（色味はそのまま）
 *   3. 少し明るく、温かい色に寄せる
 *   4. 明るさの変わり目に、こげ茶の細い輪郭線を引く
 *   5. 紙のようなざらつきを少し足す
 * いつも同じ手順なので、どの料理も同じ雰囲気になる。
 */

export interface Pixels {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

const LINE = [74, 52, 40]; // 輪郭線の色（こげ茶）
const LEVELS = 6; // 明るさの段階

function luma(r: number, g: number, b: number) {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

/** 合計を速く求めるための表（左上からの累積） */
function integral(src: Float32Array, w: number, h: number): Float64Array {
  const out = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      row += src[y * w + x];
      out[(y + 1) * (w + 1) + x + 1] = out[y * (w + 1) + x + 1] + row;
    }
  }
  return out;
}

function rectSum(t: Float64Array, w: number, x0: number, y0: number, x1: number, y1: number) {
  const W = w + 1;
  return t[(y1 + 1) * W + x1 + 1] - t[y0 * W + x1 + 1] - t[(y1 + 1) * W + x0] + t[y0 * W + x0];
}

/** 1. クワハラ・フィルター：周りの4つの区画のうち、いちばんむらの少ない区画の平均色にする */
function kuwahara(src: Pixels, r: number): Float32Array[] {
  const { data, width: w, height: h } = src;
  const n = w * h;
  const R = new Float32Array(n), G = new Float32Array(n), B = new Float32Array(n), L = new Float32Array(n), L2 = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    R[i] = data[i * 4];
    G[i] = data[i * 4 + 1];
    B[i] = data[i * 4 + 2];
    L[i] = luma(R[i], G[i], B[i]);
    L2[i] = L[i] * L[i];
  }
  const tR = integral(R, w, h), tG = integral(G, w, h), tB = integral(B, w, h), tL = integral(L, w, h), tL2 = integral(L2, w, h);
  const oR = new Float32Array(n), oG = new Float32Array(n), oB = new Float32Array(n);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let best = Infinity, br = 0, bg = 0, bb = 0;
      const quads = [
        [x - r, y - r, x, y],
        [x, y - r, x + r, y],
        [x - r, y, x, y + r],
        [x, y, x + r, y + r],
      ];
      for (const q of quads) {
        const x0 = Math.max(0, q[0]), y0 = Math.max(0, q[1]), x1 = Math.min(w - 1, q[2]), y1 = Math.min(h - 1, q[3]);
        const cnt = (x1 - x0 + 1) * (y1 - y0 + 1);
        const mean = rectSum(tL, w, x0, y0, x1, y1) / cnt;
        const v = rectSum(tL2, w, x0, y0, x1, y1) / cnt - mean * mean;
        if (v < best) {
          best = v;
          br = rectSum(tR, w, x0, y0, x1, y1) / cnt;
          bg = rectSum(tG, w, x0, y0, x1, y1) / cnt;
          bb = rectSum(tB, w, x0, y0, x1, y1) / cnt;
        }
      }
      const i = y * w + x;
      oR[i] = br;
      oG[i] = bg;
      oB[i] = bb;
    }
  }
  return [oR, oG, oB];
}

/** 同じ場所ならいつも同じになる、ざらつき用の値（-1〜1） */
function grain(x: number, y: number) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (((h ^ (h >>> 16)) >>> 0) / 4294967295) * 2 - 1;
}

const smoothstep = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** 写真の画素をイラスト風にする（元の配列は変えず、新しい配列を返す） */
export function illustratePixels(src: Pixels): Pixels {
  const { width: w, height: h } = src;
  const r = Math.max(2, Math.min(7, Math.round(Math.min(w, h) / 110)));
  // 2回ならして、木目などの細かい模様をやわらかい色のかたまりにする
  const [R1, G1, B1] = kuwahara(src, r);
  const once = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    once[i * 4] = R1[i];
    once[i * 4 + 1] = G1[i];
    once[i * 4 + 2] = B1[i];
    once[i * 4 + 3] = 255;
  }
  const [R, G, B] = kuwahara({ data: once, width: w, height: h }, Math.max(2, Math.round(r * 0.6)));
  const n = w * h;
  const L = new Float32Array(n);
  for (let i = 0; i < n; i++) L[i] = luma(R[i], G[i], B[i]);

  const out = new Uint8ClampedArray(n * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      // 2. 明るさを段階にまとめる（色味は保つ）
      const l = L[i];
      const lq = (Math.round((l / 255) * LEVELS) / LEVELS) * 255;
      const k = (lq * 0.6 + l * 0.4 + 12) / (l + 12);
      let cr = R[i] * k, cg = G[i] * k, cb = B[i] * k;
      // 3. 少し鮮やかに、明るく、温かく
      const m = (cr + cg + cb) / 3;
      cr = m + (cr - m) * 1.18;
      cg = m + (cg - m) * 1.18;
      cb = m + (cb - m) * 1.18;
      cr = cr * 0.86 + 34 + 6;
      cg = cg * 0.86 + 34 + 2;
      cb = cb * 0.86 + 34 - 6;
      // 4. 輪郭線（明るさの変わり目の強さ）
      const xl = Math.max(0, x - 1), xr = Math.min(w - 1, x + 1), yu = Math.max(0, y - 1), yd = Math.min(h - 1, y + 1);
      const p = (xx: number, yy: number) => L[yy * w + xx];
      const gx = p(xr, yu) + 2 * p(xr, y) + p(xr, yd) - p(xl, yu) - 2 * p(xl, y) - p(xl, yd);
      const gy = p(xl, yd) + 2 * p(x, yd) + p(xr, yd) - p(xl, yu) - 2 * p(x, yu) - p(xr, yu);
      const edge = smoothstep(95, 210, Math.hypot(gx, gy)) * 0.85;
      cr = cr * (1 - edge) + LINE[0] * edge;
      cg = cg * (1 - edge) + LINE[1] * edge;
      cb = cb * (1 - edge) + LINE[2] * edge;
      // 5. 紙のざらつき
      const g = grain(x, y) * 5;
      out[i * 4] = cr + g;
      out[i * 4 + 1] = cg + g;
      out[i * 4 + 2] = cb + g;
      out[i * 4 + 3] = 255;
    }
  }
  return { data: out, width: w, height: h };
}

/** 画像ファイルをイラスト風にして、JPEGのdata URLで返す（ブラウザ用） */
export async function illustrateImage(file: Blob, maxSize = 900): Promise<string> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, maxSize / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale);
  const h = Math.round(bmp.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  // 重い処理の前に一度画面を描き直させる（「イラストにしています…」を出すため）
  await new Promise((r) => setTimeout(r, 30));
  const img = ctx.getImageData(0, 0, w, h);
  const res = illustratePixels({ data: img.data, width: w, height: h });
  ctx.putImageData(new ImageData(res.data as Uint8ClampedArray<ArrayBuffer>, w, h), 0, 0);
  return canvas.toDataURL('image/jpeg', 0.85);
}

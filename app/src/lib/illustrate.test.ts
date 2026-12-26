import { describe, expect, it } from 'vitest';
import { illustratePixels, type Pixels } from './illustrate.ts';

// 左半分が明るい黄色、右半分が暗い赤の画像（境目に輪郭線が出るはず）
function twoTone(w = 60, h = 40): Pixels {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const left = x < w / 2;
      data.set(left ? [240, 210, 90, 255] : [120, 30, 25, 255], i);
    }
  return { data, width: w, height: h };
}

const at = (p: Pixels, x: number, y: number) => Array.from(p.data.slice((y * p.width + x) * 4, (y * p.width + x) * 4 + 4));
const lum = ([r, g, b]: number[]) => 0.299 * r + 0.587 * g + 0.114 * b;

describe('写真をイラスト風にする', () => {
  it('大きさは同じで、透けない', () => {
    const out = illustratePixels(twoTone());
    expect([out.width, out.height]).toEqual([60, 40]);
    for (let i = 3; i < out.data.length; i += 4) expect(out.data[i]).toBe(255);
  });

  it('同じ写真なら毎回同じ絵になる（雰囲気がそろう）', () => {
    expect(illustratePixels(twoTone()).data).toEqual(illustratePixels(twoTone()).data);
  });

  it('色の境目にこげ茶の輪郭線が入り、平らなところには入らない', () => {
    const out = illustratePixels(twoTone());
    const edge = lum(at(out, 30, 20));
    const flatLeft = lum(at(out, 10, 20));
    expect(edge).toBeLessThan(flatLeft - 60);
    // 平らなところは元の色味（黄色っぽい）を保つ
    const [r, g, b] = at(out, 10, 20);
    expect(r).toBeGreaterThan(b + 60);
    expect(g).toBeGreaterThan(b + 40);
  });

  it('元の画像は書き換えない', () => {
    const src = twoTone();
    const copy = new Uint8ClampedArray(src.data);
    illustratePixels(src);
    expect(src.data).toEqual(copy);
  });
});

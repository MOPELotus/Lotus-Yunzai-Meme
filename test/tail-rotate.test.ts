import { beforeAll, expect, test } from "bun:test";
import { renderExactPng, renderRgba } from "../../../packages/skia/index.ts";
import type { MemeTemplateContext } from "../builtin-template.ts";
import { readMemeImageSequence } from "../templates/animated-input.ts";
import { createTailRotateTemplate, tailRotateTemplate } from "../templates/tail-rotate.ts";

const template = createTailRotateTemplate("gpu");
const unexpectedAsset = async () => { throw new Error("The original tail must not request external artwork or fonts"); };
const context = (signal: AbortSignal): MemeTemplateContext => ({ signal, imageAsset: unexpectedAsset, fontAsset: unexpectedAsset });
let avatar: File;
let bytes: Uint8Array;
let decoded: Awaited<ReturnType<typeof readMemeImageSequence>>;

beforeAll(async () => {
  const signal = AbortSignal.timeout(30_000);
  const source = await renderExactPng(300, 180, draw => {
    draw.fillStyle = "#ed583b";
    draw.fillRect(0, 0, 300, 180);
    draw.fillStyle = "#2bbd84";
    draw.fillRect(0, 0, 60, 180);
    draw.fillStyle = "#f5cb48";
    draw.fillRect(240, 0, 60, 180);
  }, "gpu");
  expect(source.engine.renderer).toBe("GPU");
  expect(source.engine.device).not.toMatch(/llvmpipe|lavapipe|swiftshader|software/iu);
  avatar = new File([new Uint8Array(source.png)], "wide-avatar.png", { type: "image/png" });
  bytes = await template.render({ images: [avatar], texts: [], args: {} }, context(signal));
  decoded = await readMemeImageSequence(new File([new Uint8Array(bytes)], "tail.gif"), signal);
}, 30_000);

test("tail rotation keeps one-image commands and creates a bounded looping GIF", () => {
  expect(tailRotateTemplate.info).toEqual({
    key: "deekseep_rotate", keywords: ["尾巴旋转"],
    params_type: { min_images: 1, max_images: 1, min_texts: 0, max_texts: 0, args_type: null },
  });
  expect(Buffer.from(bytes.subarray(0, 6)).toString()).toBe("GIF89a");
  expect(Buffer.from(bytes).includes(Buffer.from("NETSCAPE2.0"))).toBeTrue();
  expect(bytes.byteLength).toBeLessThan(8 * 1024 * 1024);
  expect(decoded.frames).toHaveLength(36);
  expect(decoded.averageDelayMs).toBe(20);
  expect(decoded.frames.every(frame => frame.width === 320 && frame.height === 320)).toBeTrue();
});

test("tail passes behind and in front of the centered circular avatar", async () => {
  const raster = async (frame: number) => (await renderRgba(320, 320,
    draw => draw.drawImage(decoded.frames[frame]!, 0, 0), "gpu")).rgba;
  const back = await raster(0);
  const front = await raster(18);
  const pixel = (rgba: Uint8Array, x: number, y: number) => [...rgba.subarray((y * 320 + x) * 4, (y * 320 + x) * 4 + 4)];
  for (const rgba of [back, front]) {
    const center = pixel(rgba, 160, 153);
    expect(center[0]).toBeGreaterThan(210);
    expect(center[1]).toBeLessThan(120);
    expect(center[2]).toBeLessThan(100);
    expect(pixel(rgba, 0, 0)[3]).toBe(255);
  }
  const upperAvatar = pixel(back, 160, 112);
  expect(upperAvatar[0]).toBeGreaterThan(210);
  expect(upperAvatar[2]).toBeLessThan(100);
  const lowerAvatar = pixel(front, 160, 205);
  expect(lowerAvatar[2]).toBeGreaterThan(lowerAvatar[0]!);
  expect(Bun.hash(back)).not.toBe(Bun.hash(front));
});

test("tail rotation rejects invalid image or text counts before requesting artwork", async () => {
  for (const input of [
    { images: [], texts: [], args: {} },
    { images: [avatar, avatar], texts: [], args: {} },
    { images: [avatar], texts: ["caption"], args: {} },
  ]) {
    await expect(template.render(input, context(AbortSignal.timeout(1_000)))).rejects.toThrow();
  }
});

test("tail rotation observes cancellation before reading the avatar", async () => {
  const controller = new AbortController();
  controller.abort(new Error("tail render cancelled"));
  await expect(template.render({ images: [avatar], texts: [], args: {} }, context(controller.signal)))
    .rejects.toThrow("tail render cancelled");
});

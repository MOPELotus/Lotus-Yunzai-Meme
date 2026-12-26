import { expect, spyOn, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { renderExactPng, renderRgba } from "../../../packages/skia/index.ts";
import { createBundledMemeResources } from "../backend-builtin-assets.ts";
import { originalAnimationAssets } from "../backend-original-animation-assets.ts";
import { createLocalMemeBackend, matchesLocalMemeTrigger } from "../backend-lifecycle.ts";
import { memeProvider } from "../catalog-policy.ts";
import { readMemeImageSequence } from "../templates/animated-input.ts";
import { createNailoongSnowballsTemplate, nailoongSnowballSpritePath } from "../templates/nailoong-snowballs.ts";
import { createTailRotateTemplate } from "../templates/tail-rotate.ts";

test("generated sprites are bundled by digest and have an explicit local provenance", async () => {
  const { files } = await Bun.file(new URL("../resources/builtin/manifest.json", import.meta.url)).json();
  const [[path, asset]] = originalAnimationAssets;
  expect(path).toBe(`images/${nailoongSnowballSpritePath}`);
  expect(files[path]).toBe(asset.digest);
  const bytes = await createBundledMemeResources(new AbortController().signal).imageAsset(nailoongSnowballSpritePath);
  expect(bytes.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
});

test("avatar snowball follows the generated poses, then leaves the recovery frame", async () => {
  const signal = AbortSignal.timeout(30_000);
  const input = await renderExactPng(80, 60, draw => {
    draw.fillStyle = "#ff0000";
    draw.fillRect(0, 0, 40, 60);
    draw.fillStyle = "#0000ff";
    draw.fillRect(40, 0, 40, 60);
  }, "gpu");
  expect(input.engine.renderer).toBe("GPU");
  const template = createNailoongSnowballsTemplate("gpu");
  expect(template.info.params_type).toMatchObject({ min_images: 1, max_images: 1, min_texts: 0, max_texts: 0 });
  const gif = await template.render({ images: [new File([new Uint8Array(input.png)], "avatar.png")], texts: [], args: {} }, {
    signal, ...createBundledMemeResources(signal),
  });
  expect(gif.byteLength).toBeLessThan(8 * 1024 * 1024);
  const output = await readMemeImageSequence(new File([new Uint8Array(gif)], "snowball.gif"), signal);
  expect(output.frames).toHaveLength(22);
  expect(output.averageDelayMs).toBe(60);
  expect(output.frames.map(image => [image.width, image.height])).toEqual(Array(22).fill([320, 320]));
  async function pixel(frame: number, x: number, y: number) {
    const { rgba } = await renderRgba(320, 320, draw => draw.drawImage(output.frames[frame]!, 0, 0), "gpu");
    return [...rgba.subarray((y * 320 + x) * 4, (y * 320 + x) * 4 + 3)];
  }
  expect(await pixel(0, 132, 184)).toEqual([255, 0, 0]);
  expect(await pixel(0, 152, 184)).toEqual([0, 0, 255]);
  expect(await pixel(4, 49, 88)).toEqual([255, 0, 0]);
  expect(await pixel(4, 69, 88)).toEqual([0, 0, 255]);
  expect(await pixel(12, 266, 118)).toEqual([255, 0, 0]);
  expect(await pixel(17, 142, 184)).not.toEqual([255, 0, 0]);
}, 30_000);

test("invalid counts and an already aborted signal do not read artwork", async () => {
  let requests = 0;
  const signal = new AbortController().signal;
  const context = { signal, async imageAsset() { requests++; throw new Error("Unexpected asset read"); },
    async fontAsset() { throw new Error("Unexpected font read"); } };
  const template = createNailoongSnowballsTemplate("gpu");
  await expect(template.render({ images: [], texts: [], args: {} }, context)).rejects.toThrow();
  await expect(template.render({ images: [], texts: ["caption"], args: {} }, context)).rejects.toThrow();
  const aborted = new AbortController();
  aborted.abort();
  await expect(template.render({ images: [new File([], "avatar.png")], texts: [], args: {} },
    { ...context, signal: aborted.signal })).rejects.toThrow();
  expect(requests).toBe(0);
});

test("both commands generate through the existing local provider without network access", async () => {
  const config = await mkdtemp(join(tmpdir(), "lotus-meme-original-"));
  const previous = Bun.env.LOTUS_MEME_CONFIG_DIR;
  Bun.env.LOTUS_MEME_CONFIG_DIR = config;
  const backend = createLocalMemeBackend(new AbortController().signal,
    [createTailRotateTemplate("gpu"), createNailoongSnowballsTemplate("gpu")]);
  const fetched = spyOn(globalThis, "fetch").mockImplementation(Object.assign(async () => {
    throw new Error("Unexpected network request");
  }, { preconnect() {} }));
  try {
    await backend.ensure();
    const provider = memeProvider()!;
    expect(await provider.keys()).toEqual(["deekseep_rotate", "nailoong_snowballs"]);
    for (const command of ["#尾巴旋转", "#扔雪球", "#奶龙扔雪球"]) {
      expect(matchesLocalMemeTrigger(provider, command)).toBeTrue();
    }
    const { png } = await renderExactPng(20, 20, draw => {
      draw.fillStyle = "#8bbfaf";
      draw.fillRect(0, 0, 20, 20);
    }, "gpu");
    const body = new FormData();
    body.append("images", new File([new Uint8Array(png)], "avatar.png", { type: "image/png" }));
    for (const key of await provider.keys()) {
      const output = await provider.generate(key, body);
      expect(Buffer.from(output!.subarray(0, 6)).toString()).toBe("GIF89a");
      expect(output!.byteLength).toBeLessThan(8 * 1024 * 1024);
      body.append("texts", "unsupported");
      expect(await provider.generate(key, body)).toBeUndefined();
      body.delete("texts");
    }
    expect(fetched).not.toHaveBeenCalled();
  } finally {
    fetched.mockRestore();
    backend.dispose();
    if (previous === undefined) delete Bun.env.LOTUS_MEME_CONFIG_DIR;
    else Bun.env.LOTUS_MEME_CONFIG_DIR = previous;
    await rm(config, { recursive: true, force: true });
  }
});

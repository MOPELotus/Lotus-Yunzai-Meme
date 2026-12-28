import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { resolveBuiltinFontOrigin, resolveInventoriedBuiltinFontOrigin, type BuiltinAssetOrigin } from "../scripts/builtin-font-overrides.ts";
import { findAsset } from "../scripts/pack-builtin-assets.ts";

const bundled = fileURLToPath(new URL("../resources/builtin/", import.meta.url));
const cases = [
  {
    path: "fonts/NotoColorEmoji.ttf",
    previous: {
      digest: "39ee3c587e10e89669b9ff32703261d10d5f9c4dd5ad147b6b5a1c5200591817",
      source: "https://raw.githubusercontent.com/MemeCrafters/meme-generator-rs/9c0607407675a2a92d4d24b5fbbeaf0cc119db67/resources/",
      originalPath: "fonts/NotoColorEmoji.ttf",
      license: "OFL-1.1",
    },
    current: {
      digest: "15671215ab769fdc7162a045d56fd7d7e477c51b04e6b3c761d914d8fdd6cc44",
      source: "https://raw.githubusercontent.com/googlefonts/noto-emoji/e20cbc2bbec1926686be9f9bee7d1d2cfa1fea0e/",
      originalPath: "2D/fonts/NotoColorEmoji.ttf",
      license: "OFL-1.1",
    },
  },
  {
    path: "fonts/LXGWWenKaiLite-Regular.ttf",
    previous: {
      digest: "f799a538a3355877e597a0ae04050e897932c9ae7689eb9227c2953c5dd549ea",
      source: "https://raw.githubusercontent.com/lxgw/LxgwWenKai-Lite/f87f49eb22d8c87d48982c2a19414e21a0b3ce0b/",
      originalPath: "fonts/TTF/LXGWWenKaiLite-Regular.ttf",
      license: "OFL-1.1",
    },
    current: {
      digest: "15297081a7837f455e952e9ccc696f524b4f5b60e871d92bdc834f119c075803",
      source: "https://raw.githubusercontent.com/lxgw/LxgwWenKai-Lite/73d9d19833980238d3f3d26d478d7169d621a142/",
      originalPath: "fonts/TTF/LXGWWenKaiLite-Regular.ttf",
      license: "OFL-1.1",
    },
  },
] as const satisfies readonly { path: string; previous: BuiltinAssetOrigin; current: BuiltinAssetOrigin }[];

function digestPath(root: string, digest: string) {
  return join(root, digest.slice(0, 2), digest.slice(2));
}

test("pinned font origins upgrade only after the original inventory digest matches", () => {
  for (const { path, previous, current } of cases) {
    expect(resolveInventoriedBuiltinFontOrigin(path, previous.digest, previous)).toEqual({ origin: current, bundled: true });
    expect(resolveInventoriedBuiltinFontOrigin(path, current.digest, previous)).toBeUndefined();
    expect(resolveInventoriedBuiltinFontOrigin(path, previous.digest, undefined)).toBeUndefined();
    expect(resolveBuiltinFontOrigin(path, current)).toEqual({ origin: current, bundled: true });
  }
});

test("font overrides reject altered source tuples", () => {
  for (const { path, previous, current } of cases) {
    for (const origin of [previous, current]) {
      for (const change of [
        { digest: "0".repeat(64) },
        { source: "https://raw.githubusercontent.com/example/font/" + "1".repeat(40) + "/" },
        { originalPath: "fonts/Other.ttf" },
        { license: undefined },
        { distribution: "https://example.com/font.ttf" },
      ]) {
        expect(resolveBuiltinFontOrigin(path, { ...origin, ...change })).toBeUndefined();
      }
    }
  }
});

test("unrelated fonts and image assets retain their exact origins", () => {
  const origin = cases[0].previous;
  for (const path of ["fonts/Other.ttf", "images/NotoColorEmoji.ttf", "fonts/NotoSansSC-Regular.ttf"]) {
    const resolved = resolveInventoriedBuiltinFontOrigin(path, origin.digest, origin);
    expect(resolved?.origin).toBe(origin);
    expect(resolved?.bundled).toBe(false);
    expect(resolveInventoriedBuiltinFontOrigin(path, cases[0].current.digest, origin)).toBeUndefined();
  }
});

test("Fusion Pixel normalizes only the pinned release URL without enabling bundled fallback", () => {
  const previous = {
    digest: "7e93fedda2c55bb37badb2262aaf43b08e3cb5976a0e3de2d90986ce59fe902e",
    source: "https://raw.githubusercontent.com/TakWolf/fusion-pixel-font/a38a5de9cc099ce28da3cab9f9411aa83cc7a3e9/",
    originalPath: "fusion-pixel-font-12px-proportional-ttf-v2026.11.10.zip/fusion-pixel-12px-proportional-zh_hans.ttf",
    license: "OFL-1.1",
    distribution: "https://github.com/TakWolf/fusion-pixel-font/releases/download/v2026.11.10/fusion-pixel-font-12px-proportional-ttf-v2026.11.10.zip",
  } as const;
  const current = {
    ...previous,
    distribution: "https://github.com/TakWolf/fusion-pixel-font/releases/download/2026.11.10/fusion-pixel-font-12px-proportional-ttf-v2026.11.10.zip",
  };
  const path = "fonts/FusionPixel12pxSC.ttf";
  expect(resolveBuiltinFontOrigin(path, previous)).toEqual({ origin: current, bundled: false });
  expect(resolveBuiltinFontOrigin(path, current)).toEqual({ origin: current, bundled: false });
  for (const change of [
    { digest: "0".repeat(64) },
    { source: previous.source.replace("a38a5de9", "b38a5de9") },
    { originalPath: "fonts/Other.ttf" },
    { license: undefined },
    { distribution: "https://example.com/font.zip" },
  ]) {
    expect(resolveBuiltinFontOrigin(path, { ...previous, ...change })).toBeUndefined();
  }
});

test("clean output uses current bundled font bytes after a stale local hint", async () => {
  const root = await mkdtemp(join(tmpdir(), "lotus-meme-pack-fonts-"));
  try {
    const stale = join(root, "stale.ttf");
    await writeFile(stale, Buffer.from([0, 1, 0, 0, 1, 2, 3, 4]));
    for (const { path, previous, current } of cases) {
      const resolved = resolveInventoriedBuiltinFontOrigin(path, previous.digest, previous)!;
      const output = join(root, current.digest);
      const found = await findAsset(path, resolved.origin, [], output, stale, resolved.bundled);
      expect(found?.filename).toBe(digestPath(bundled, current.digest));
      const bytes = await readFile(found!.filename);
      expect(createHash("sha256").update(bytes).digest("hex")).toBe(current.digest);
      const copied = digestPath(output, current.digest);
      await mkdir(dirname(copied), { recursive: true });
      await writeFile(copied, bytes);
      expect(await findAsset(path, resolved.origin, [], output, stale, resolved.bundled)).toEqual({
        filename: copied, size: bytes.byteLength,
      });
      const unrelated = resolveBuiltinFontOrigin("fonts/Other.ttf", current)!;
      expect(await findAsset("fonts/Other.ttf", unrelated.origin, [], join(root, "unrelated"), stale, unrelated.bundled)).toBeUndefined();
    }
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("asset lookup still requires both the selected digest and a font signature", async () => {
  const root = await mkdtemp(join(tmpdir(), "lotus-meme-pack-invalid-"));
  try {
    const invalid = Buffer.from("invalid font signature");
    const digest = createHash("sha256").update(invalid).digest("hex");
    const filename = digestPath(root, digest);
    await mkdir(dirname(filename), { recursive: true });
    await writeFile(filename, invalid);
    const origin = { ...cases[0].current, digest };
    expect(await findAsset("fonts/Other.ttf", origin, [], root)).toBeUndefined();
    await writeFile(filename, Buffer.from([0, 1, 0, 0, 1, 2, 3, 4]));
    expect(await findAsset("fonts/Other.ttf", origin, [], root)).toBeUndefined();
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

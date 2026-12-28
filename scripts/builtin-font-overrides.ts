export interface BuiltinAssetOrigin {
  readonly digest: string;
  readonly source: string;
  readonly originalPath: string;
  readonly license?: "OFL-1.1";
  readonly distribution?: string;
}

interface FontOverride {
  readonly previous: BuiltinAssetOrigin;
  readonly current: BuiltinAssetOrigin;
  readonly bundled: boolean;
}

const overrides = new Map<string, FontOverride>([
  ["fonts/NotoColorEmoji.ttf", {
    bundled: true,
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
  }],
  ["fonts/LXGWWenKaiLite-Regular.ttf", {
    bundled: true,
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
  }],
  ["fonts/FusionPixel12pxSC.ttf", {
    bundled: false,
    previous: {
      digest: "7e93fedda2c55bb37badb2262aaf43b08e3cb5976a0e3de2d90986ce59fe902e",
      source: "https://raw.githubusercontent.com/TakWolf/fusion-pixel-font/a38a5de9cc099ce28da3cab9f9411aa83cc7a3e9/",
      originalPath: "fusion-pixel-font-12px-proportional-ttf-v2026.11.10.zip/fusion-pixel-12px-proportional-zh_hans.ttf",
      license: "OFL-1.1",
      distribution: "https://github.com/TakWolf/fusion-pixel-font/releases/download/v2026.11.10/fusion-pixel-font-12px-proportional-ttf-v2026.11.10.zip",
    },
    current: {
      digest: "7e93fedda2c55bb37badb2262aaf43b08e3cb5976a0e3de2d90986ce59fe902e",
      source: "https://raw.githubusercontent.com/TakWolf/fusion-pixel-font/a38a5de9cc099ce28da3cab9f9411aa83cc7a3e9/",
      originalPath: "fusion-pixel-font-12px-proportional-ttf-v2026.11.10.zip/fusion-pixel-12px-proportional-zh_hans.ttf",
      license: "OFL-1.1",
      distribution: "https://github.com/TakWolf/fusion-pixel-font/releases/download/2026.11.10/fusion-pixel-font-12px-proportional-ttf-v2026.11.10.zip",
    },
  }],
]);

function sameOrigin(left: BuiltinAssetOrigin, right: BuiltinAssetOrigin) {
  return left.digest === right.digest && left.source === right.source &&
    left.originalPath === right.originalPath && left.license === right.license &&
    left.distribution === right.distribution;
}

export function resolveBuiltinFontOrigin(path: string, origin: BuiltinAssetOrigin) {
  const override = overrides.get(path);
  if (!override) return { origin, bundled: false };
  if (!sameOrigin(origin, override.previous) && !sameOrigin(origin, override.current)) return;
  return { origin: override.current, bundled: override.bundled };
}

export function resolveInventoriedBuiltinFontOrigin(path: string, digest: string, origin: BuiltinAssetOrigin | undefined) {
  if (!origin || origin.digest !== digest) return;
  return resolveBuiltinFontOrigin(path, origin);
}

import { createTranslator } from "../../../packages/i18n/index.ts";
import messageCatalog from "../i18n/zh-CN.json";
import { loadImage, type CanvasRenderingContext2D, type Image } from "skia-canvas";
import { renderRgba } from "../../../packages/skia/index.ts";
import type { MemeTemplate } from "../builtin-template.ts";
import { readMemeFirstImage } from "./animated-input.ts";
import { encodeMemeGif } from "./gif.ts";
import { previewImage } from "./template-layout.ts";

const $t = createTranslator("meme", messageCatalog.messages);
export const nailoongSnowballSpritePath = "lotus/nailoong_snowballs/sprites.png";
const size = 320, frames = 22, delayMs = 60;
type Mode = Parameters<typeof renderRgba>[3];

function snowball(draw: CanvasRenderingContext2D, avatar: Image, x: number, y: number, radius: number, rotation: number) {
  draw.save();
  draw.translate(x, y);
  draw.rotate(rotation);
  draw.fillStyle = "#d3e7f4";
  draw.beginPath();
  draw.arc(1, 2, radius + 4, 0, 2 * Math.PI);
  draw.fill();
  draw.fillStyle = "white";
  draw.beginPath();
  draw.arc(0, 0, radius + 3, 0, 2 * Math.PI);
  draw.fill();
  draw.beginPath();
  draw.arc(0, 0, radius - 1, 0, 2 * Math.PI);
  draw.clip();
  const crop = Math.min(avatar.width, avatar.height);
  draw.imageSmoothingQuality = "high";
  draw.drawImage(avatar, (avatar.width - crop) / 2, (avatar.height - crop) / 2, crop, crop,
    -radius, -radius, radius * 2, radius * 2);
  draw.restore();
}

// Independently composed motion using a newly generated sprite sheet. The
// upstream feature names and cadence are references; no upstream PNGs are used.
export function createNailoongSnowballsTemplate(mode: Mode = "auto"): MemeTemplate {
  async function render(input: Parameters<MemeTemplate["render"]>[0], context: Parameters<MemeTemplate["render"]>[1]) {
    if (input.images.length !== 1 || input.texts.length) throw new Error($t("templates.fixed-avatar-animation.text_455cc162ff"));
    const { signal } = context;
    signal.throwIfAborted();
    const [avatar, sprites] = await Promise.all([
      readMemeFirstImage(input.images[0]!, signal),
      context.imageAsset(nailoongSnowballSpritePath).then(loadImage),
    ]);
    if (sprites.width % 2 || sprites.height % 2) {
      throw new Error($t("templates.fixed-avatar-animation.text_bc92350be8", { key: "nailoong_snowballs" }));
    }
    const cellWidth = sprites.width / 2, cellHeight = sprites.height / 2;
    const rendered = [];
    for (let frame = 0; frame < frames; frame++) {
      signal.throwIfAborted();
      const { rgba } = await renderRgba(size, size, draw => {
        const background = draw.createLinearGradient(0, 0, 0, size);
        background.addColorStop(0, "#cae9f9");
        background.addColorStop(1, "#f5fbff");
        draw.fillStyle = background;
        draw.fillRect(0, 0, size, size);
        draw.fillStyle = "#e4f3fc";
        draw.beginPath();
        draw.ellipse(245, 280, 210, 45, 0, 0, Math.PI * 2);
        draw.fill();
        draw.fillStyle = "white";
        draw.beginPath();
        draw.ellipse(65, 304, 220, 40, 0, 0, Math.PI * 2);
        draw.fill();
        for (let particle = 0; particle < 18; particle++) {
          const x = (particle * 71 + 19) % size;
          const y = (particle * 47 + frame * (particle % 3 + 1)) % 285;
          draw.beginPath();
          draw.arc(x, y, 1 + particle % 2, 0, Math.PI * 2);
          draw.fill();
        }
        const pose = frame < 4 ? 0 : frame < 8 ? 1 : frame < 17 ? 2 : 3;
        const lean = frame >= 8 && frame < 13 ? Math.sin((frame - 8) * Math.PI / 5) * 6 : 0;
        draw.imageSmoothingQuality = "high";
        draw.drawImage(sprites, pose % 2 * cellWidth, Math.floor(pose / 2) * cellHeight,
          cellWidth, cellHeight, -8 + lean, 27, 265, 265);
        if (frame < 4) {
          snowball(draw, avatar, 142, 184 - frame * 2, 23, 0);
        } else if (frame < 8) {
          snowball(draw, avatar, 59 - (frame - 4) * 2, 88 - (frame - 4) * 3, 23, -0.2);
        } else if (frame < 17) {
          const progress = (frame - 8) / 8;
          const x = 214 + progress * 125, y = 133 - 80 * progress + 100 * progress ** 2;
          draw.strokeStyle = "#ffffffb0";
          draw.lineWidth = 3;
          for (let trail = 1; trail <= 3; trail++) {
            draw.beginPath();
            draw.moveTo(x - 30 - trail * 6, y - 8 + trail * 7);
            draw.lineTo(x - 13 - trail * 6, y - 8 + trail * 7);
            draw.stroke();
          }
          snowball(draw, avatar, x, y, 23 + progress * 4, progress * 2.5);
        } else {
          const progress = (frame - 17) / 5;
          draw.fillStyle = "white";
          for (let particle = 0; particle < 12; particle++) {
            const angle = particle * Math.PI / 6;
            draw.beginPath();
            draw.arc(310 + Math.cos(angle) * progress * 65,
              150 + Math.sin(angle) * progress * 65 + progress * 25,
              Math.max(1, 6 - progress * 5), 0, Math.PI * 2);
            draw.fill();
          }
        }
      }, mode);
      rendered.push({ rgba, delayMs });
    }
    return encodeMemeGif(size, size, rendered, signal);
  }
  return {
    info: {
      key: "nailoong_snowballs", keywords: ["扔雪球", "奶龙扔雪球"],
      params_type: { min_images: 1, max_images: 1, min_texts: 0, max_texts: 0, args_type: null },
    },
    render,
    async preview(context) {
      return render({ images: [await previewImage(context.signal)], texts: [], args: {} }, context);
    },
  };
}

export const nailoongSnowballsTemplate = createNailoongSnowballsTemplate();

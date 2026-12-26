import { createTranslator as createTextTranslator } from "../../../packages/i18n/index.ts";
import { renderRgba } from "../../../packages/skia/index.ts";
import type { CanvasRenderingContext2D, Image } from "skia-canvas";
import type { MemeTemplate } from "../builtin-template.ts";
import messageCatalog from "../i18n/zh-CN.json";
import { readMemeFirstImage } from "./animated-input.ts";
import { encodeMemeGif } from "./gif.ts";
import { previewImage } from "./template-layout.ts";

const $t = createTextTranslator("meme", messageCatalog.messages);
type RenderMode = Parameters<typeof renderRgba>[3];
const size = 320;
const centerX = 160;
const centerY = 153;
const avatarRadius = 69;
const frameCount = 36;
const delayMs = 20;

function tailOutline(draw: CanvasRenderingContext2D) {
  draw.beginPath();
  draw.moveTo(-58, 18);
  draw.bezierCurveTo(-31, 24, -38, -22, -10, -30);
  draw.bezierCurveTo(17, -43, 45, -26, 62, -4);
  draw.lineTo(49, -7);
  draw.lineTo(59, 7);
  draw.lineTo(43, 4);
  draw.bezierCurveTo(39, 21, 18, 37, -6, 32);
  draw.bezierCurveTo(-30, 29, -36, 12, -58, 18);
  draw.closePath();
}

function paintTail(draw: CanvasRenderingContext2D, angle: number) {
  const depth = Math.sin(angle);
  const scale = 0.91 + depth * 0.09;
  draw.save();
  draw.translate(centerX + 96 * Math.cos(angle), centerY + 55 * depth);
  draw.rotate(Math.atan2(55 * Math.cos(angle), -96 * depth) + 0.08 * Math.sin(2 * angle));
  draw.scale(scale, scale);
  const body = draw.createLinearGradient(-30, -35, 20, 35);
  body.addColorStop(0, "#7ebdf4");
  body.addColorStop(0.48, "#4a91db");
  body.addColorStop(1, "#2867ab");
  tailOutline(draw);
  draw.fillStyle = body;
  draw.shadowColor = "#203e6540";
  draw.shadowBlur = 7;
  draw.shadowOffsetY = 4;
  draw.fill();
  draw.shadowColor = "transparent";
  draw.shadowBlur = 0;
  draw.shadowOffsetY = 0;
  draw.save();
  draw.clip();
  draw.beginPath();
  draw.moveTo(13, -40);
  draw.lineTo(26, -22);
  draw.lineTo(17, -14);
  draw.lineTo(29, -7);
  draw.lineTo(20, 3);
  draw.lineTo(31, 12);
  draw.lineTo(23, 23);
  draw.lineTo(31, 40);
  draw.lineTo(80, 40);
  draw.lineTo(80, -40);
  draw.closePath();
  draw.fillStyle = "#f3faff";
  draw.fill();
  draw.beginPath();
  draw.moveTo(-43, 18);
  draw.bezierCurveTo(-20, 22, -18, 9, -7, 5);
  draw.moveTo(-29, -9);
  draw.bezierCurveTo(-14, -24, -5, -24, 7, -24);
  draw.lineWidth = 2;
  draw.lineCap = "round";
  draw.strokeStyle = "#c8e7ff99";
  draw.stroke();
  draw.restore();
  tailOutline(draw);
  draw.strokeStyle = "#24568e";
  draw.lineWidth = 2;
  draw.lineJoin = "round";
  draw.stroke();
  draw.restore();
}

function paintAvatar(draw: CanvasRenderingContext2D, avatar: Image) {
  draw.save();
  draw.beginPath();
  draw.arc(centerX, centerY, avatarRadius + 7, 0, Math.PI * 2);
  draw.fillStyle = "#fff";
  draw.shadowColor = "#264f7733";
  draw.shadowBlur = 13;
  draw.shadowOffsetY = 5;
  draw.fill();
  draw.shadowColor = "transparent";
  draw.beginPath();
  draw.arc(centerX, centerY, avatarRadius, 0, Math.PI * 2);
  draw.clip();
  const crop = Math.min(avatar.width, avatar.height);
  draw.imageSmoothingQuality = "high";
  draw.drawImage(avatar, (avatar.width - crop) / 2, (avatar.height - crop) / 2, crop, crop,
    centerX - avatarRadius, centerY - avatarRadius, avatarRadius * 2, avatarRadius * 2);
  draw.restore();
}

export function createTailRotateTemplate(mode: RenderMode = "auto"): MemeTemplate {
  const template: MemeTemplate = {
    info: {
      key: "deekseep_rotate",
      keywords: ["尾巴旋转"],
      params_type: { min_images: 1, max_images: 1, min_texts: 0, max_texts: 0, args_type: null },
    },
    async render({ images, texts }, { signal }) {
      signal.throwIfAborted();
      if (images.length !== 1 || texts.length !== 0) {
        throw new Error($t("templates.anyliew-avatar-scenes.text_1873817cf3"));
      }
      const avatar = await readMemeFirstImage(images[0]!, signal);
      const frames = [];
      for (let index = 0; index < frameCount; index++) {
        signal.throwIfAborted();
        const angle = index * Math.PI * 2 / frameCount - Math.PI / 2;
        const { rgba } = await renderRgba(size, size, draw => {
          draw.fillStyle = "#edf6fc";
          draw.fillRect(0, 0, size, size);
          draw.beginPath();
          draw.ellipse(centerX, centerY, 96, 55, 0, 0, Math.PI * 2);
          draw.setLineDash([3, 8]);
          draw.strokeStyle = "#b8d5eb";
          draw.lineWidth = 2;
          draw.stroke();
          draw.setLineDash([]);
          if (Math.sin(angle) < 0) paintTail(draw, angle);
          paintAvatar(draw, avatar);
          if (Math.sin(angle) >= 0) paintTail(draw, angle);
        }, mode);
        signal.throwIfAborted();
        frames.push({ rgba, delayMs });
      }
      return encodeMemeGif(size, size, frames, signal);
    },
    async preview(context) {
      return template.render({ images: [await previewImage(context.signal)], texts: [], args: {} }, context);
    },
  };
  return template;
}

export const tailRotateTemplate = createTailRotateTemplate();

import { DecorFilterMode } from '../types/game';

export interface DecorFilterOption {
  id: DecorFilterMode;
  label: string;
  shortDesc: string;
}

export const DECOR_FILTER_OPTIONS: DecorFilterOption[] = [
  {
    id: 'none',
    label: 'Original',
    shortDesc: 'Sin filtro adicional',
  },
  {
    id: 'blur',
    label: '1. Desenfoque suave',
    shortDesc: 'Fondo ligeramente difuminado y suave',
  },
  {
    id: 'tint',
    label: '2. Tinte del nivel',
    shortDesc: 'Integrado con el color del cielo',
  },
  {
    id: 'sketch',
    label: '3. Estilo lápiz / cuaderno',
    shortDesc: 'Tono gris-sepia: solo lo interactivo tiene color',
  },
  {
    id: 'pixel',
    label: '4. Pixel Art retro (8-bit)',
    shortDesc: 'Bloques de píxeles estilo videojuego clásico',
  },
  {
    id: 'diorama3d',
    label: '5. Cartón / Diorama 3D',
    shortDesc: 'Grosor 3D extruido con borde recortado tipo Paper Mario',
  },
  {
    id: 'clay3d',
    label: '6. Relieve / Plastilina 3D',
    shortDesc: 'Volumen redondeado con luz superior y sombra inferior',
  },
  {
    id: 'anaglyph3d',
    label: '7. 3D Anaglifo (rojo/azul)',
    shortDesc: 'Efecto 3D retro con canales rojo y cian separados',
  },
];

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

function makeTintedSilhouette(
  source: HTMLImageElement | HTMLCanvasElement,
  w: number,
  h: number,
  color: string
): HTMLCanvasElement {
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  ctx.drawImage(source, 0, 0, w, h);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w, h);
  return c;
}

/**
 * Pre-renders a decorative sprite onto an offscreen canvas with the selected
 * visual filter so the 60fps canvas loop can draw it with zero per-frame filter overhead.
 */
export function buildFilteredDecorCanvas(
  img: HTMLImageElement,
  mode: DecorFilterMode,
  level: 1 | 2
): HTMLCanvasElement {
  const w = Math.max(1, img.naturalWidth);
  const h = Math.max(1, img.naturalHeight);
  const maxDim = Math.max(w, h);

  if (mode === 'none') {
    const pad = 4;
    const canvas = makeCanvas(w + pad * 2, h + pad * 2);
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.drawImage(img, pad, pad, w, h);
    return canvas;
  }

  if (mode === 'blur') {
    const pad = 14;
    const canvas = makeCanvas(w + pad * 2, h + pad * 2);
    const ctx = canvas.getContext('2d');
    if (!ctx) return canvas;
    const blurPx = Math.max(2, Math.round(Math.min(w, h) * 0.012));
    ctx.save();
    ctx.filter = `blur(${Math.min(5, blurPx)}px) saturate(70%) brightness(1.05)`;
    ctx.globalAlpha = 0.84;
    ctx.drawImage(img, pad, pad, w, h);
    ctx.restore();
    return canvas;
  }

  if (mode === 'tint') {
    const pad = 4;
    const canvas = makeCanvas(w + pad * 2, h + pad * 2);
    const ctx = canvas.getContext('2d');
    if (!ctx) return canvas;
    ctx.save();
    ctx.filter = 'saturate(52%) contrast(86%) brightness(1.08)';
    ctx.drawImage(img, pad, pad, w, h);
    ctx.restore();

    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle =
      level === 2 ? 'rgba(165, 180, 252, 0.48)' : 'rgba(125, 211, 252, 0.44)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
    return canvas;
  }

  if (mode === 'sketch') {
    const pad = 4;
    const canvas = makeCanvas(w + pad * 2, h + pad * 2);
    const ctx = canvas.getContext('2d');
    if (!ctx) return canvas;
    ctx.save();
    ctx.filter = 'grayscale(94%) sepia(26%) contrast(80%) brightness(1.14)';
    ctx.globalAlpha = 0.78;
    ctx.drawImage(img, pad, pad, w, h);
    ctx.restore();
    return canvas;
  }

  if (mode === 'pixel') {
    // Downscale to crisp 8-bit grid (~26px longest side) then nearest-neighbor upscale
    const gridLong = 26;
    const tinyW = Math.max(8, Math.round((w / maxDim) * gridLong));
    const tinyH = Math.max(8, Math.round((h / maxDim) * gridLong));
    const tiny = makeCanvas(tinyW, tinyH);
    const tCtx = tiny.getContext('2d');
    if (tCtx) {
      tCtx.imageSmoothingEnabled = true;
      tCtx.drawImage(img, 0, 0, tinyW, tinyH);
      // Quantize colors & snap alpha for authentic crisp pixel-art edges
      const imgData = tCtx.getImageData(0, 0, tinyW, tinyH);
      const data = imgData.data;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 96) {
          data[i + 3] = 0;
        } else {
          data[i] = Math.round(data[i] / 36) * 36;
          data[i + 1] = Math.round(data[i + 1] / 36) * 36;
          data[i + 2] = Math.round(data[i + 2] / 36) * 36;
          data[i + 3] = 240;
        }
      }
      tCtx.putImageData(imgData, 0, 0);
    }

    const scaleUp = Math.max(6, Math.round(240 / gridLong));
    const outW = tinyW * scaleUp;
    const outH = tinyH * scaleUp;
    const canvas = makeCanvas(outW, outH);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(tiny, 0, 0, outW, outH);
    }
    return canvas;
  }

  if (mode === 'diorama3d') {
    // Paper-Mario style thick cardboard cutout with 3D diagonal extrusion & white sticker edge
    const scale = maxDim > 260 ? 260 / maxDim : 1;
    const sw = Math.max(1, Math.round(w * scale));
    const sh = Math.max(1, Math.round(h * scale));
    const border = Math.max(4, Math.round(Math.max(sw, sh) * 0.025));
    const depthSteps = 11;
    const stepX = 1.35;
    const stepY = 1.05;
    const padLeft = border + 6;
    const padTop = border + 6;
    const padRight = border + Math.ceil(depthSteps * stepX) + 14;
    const padBottom = border + Math.ceil(depthSteps * stepY) + 14;

    // 1. Build crisp white cutout sticker base
    const stickerW = sw + border * 2;
    const stickerH = sh + border * 2;
    const whiteSil = makeTintedSilhouette(img, sw, sh, '#FFFFFF');
    const stickerBase = makeCanvas(stickerW, stickerH);
    const sCtx = stickerBase.getContext('2d');
    if (sCtx) {
      const dirs = [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
        [-0.75, -0.75],
        [0.75, -0.75],
        [-0.75, 0.75],
        [0.75, 0.75],
      ];
      for (const [dx, dy] of dirs) {
        sCtx.drawImage(whiteSil, border + dx * border, border + dy * border);
      }
      sCtx.drawImage(whiteSil, border, border);
    }

    const sideDark = makeTintedSilhouette(
      stickerBase,
      stickerW,
      stickerH,
      level === 2 ? '#312E81' : '#475569'
    );
    const sideMid = makeTintedSilhouette(
      stickerBase,
      stickerW,
      stickerH,
      level === 2 ? '#4338CA' : '#64748B'
    );

    const canvas = makeCanvas(sw + padLeft + padRight, sh + padTop + padBottom);
    const ctx = canvas.getContext('2d');
    if (!ctx) return canvas;

    // 2. Soft floor/back cast shadow behind extruded standee
    ctx.save();
    ctx.shadowColor = 'rgba(15, 23, 42, 0.35)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetX = 6;
    ctx.shadowOffsetY = 8;
    ctx.drawImage(
      sideDark,
      padLeft - border + depthSteps * stepX,
      padTop - border + depthSteps * stepY
    );
    ctx.restore();

    // 3. Stack 3D extrusion layers from back to front
    for (let i = depthSteps; i >= 1; i--) {
      const layerImg = i > depthSteps * 0.5 ? sideDark : sideMid;
      ctx.drawImage(layerImg, padLeft - border + i * stepX, padTop - border + i * stepY);
    }

    // 4. White front cutout edge + original artwork on top
    ctx.drawImage(stickerBase, padLeft - border, padTop - border);
    ctx.drawImage(img, padLeft, padTop, sw, sh);
    return canvas;
  }

  if (mode === 'clay3d') {
    // Soft puffy 3D foam/clay bevel with top-left specular highlight & bottom-right shadow curvature
    const scale = maxDim > 260 ? 260 / maxDim : 1;
    const sw = Math.max(1, Math.round(w * scale));
    const sh = Math.max(1, Math.round(h * scale));
    const pad = 16;
    const bevelOffset = Math.max(4, Math.round(Math.min(sw, sh) * 0.032));

    const canvas = makeCanvas(sw + pad * 2, sh + pad * 2);
    const ctx = canvas.getContext('2d');
    if (!ctx) return canvas;

    // Outer 3D drop shadow
    ctx.save();
    ctx.shadowColor = 'rgba(15, 23, 42, 0.38)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetX = 6;
    ctx.shadowOffsetY = 8;
    ctx.drawImage(img, pad, pad, sw, sh);
    ctx.restore();

    // Inner bevel layer (clipped strictly inside the sprite alpha)
    const bevelCanvas = makeCanvas(sw, sh);
    const bCtx = bevelCanvas.getContext('2d');
    if (bCtx) {
      bCtx.drawImage(img, 0, 0, sw, sh);

      // Top-left bright puffy highlight rim
      const hiMask = makeTintedSilhouette(img, sw, sh, '#FFFFFF');
      const hiRim = makeCanvas(sw, sh);
      const hrCtx = hiRim.getContext('2d');
      if (hrCtx) {
        hrCtx.drawImage(hiMask, 0, 0);
        hrCtx.globalCompositeOperation = 'destination-out';
        hrCtx.drawImage(hiMask, bevelOffset, bevelOffset);
      }

      // Bottom-right deep sculpted shadow rim
      const shMask = makeTintedSilhouette(img, sw, sh, '#0F172A');
      const shRim = makeCanvas(sw, sh);
      const srCtx = shRim.getContext('2d');
      if (srCtx) {
        srCtx.drawImage(shMask, 0, 0);
        srCtx.globalCompositeOperation = 'destination-out';
        srCtx.drawImage(shMask, -bevelOffset, -bevelOffset);
      }

      bCtx.save();
      bCtx.globalCompositeOperation = 'source-atop';
      bCtx.filter = 'blur(3px)';
      bCtx.globalAlpha = 0.68;
      bCtx.drawImage(hiRim, 0, 0);
      bCtx.globalAlpha = 0.46;
      bCtx.drawImage(shRim, 0, 0);

      // Gentle glossy diagonal sheen across upper surface
      const sheen = bCtx.createLinearGradient(0, 0, sw * 0.85, sh * 0.85);
      sheen.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
      sheen.addColorStop(0.45, 'rgba(255, 255, 255, 0)');
      sheen.addColorStop(1, 'rgba(15, 23, 42, 0.16)');
      bCtx.filter = 'none';
      bCtx.globalAlpha = 1;
      bCtx.fillStyle = sheen;
      bCtx.fillRect(0, 0, sw, sh);
      bCtx.restore();
    }

    ctx.drawImage(bevelCanvas, pad, pad);
    return canvas;
  }

  // 'anaglyph3d': classic red/cyan stereoscopic 3D separation
  const scale = maxDim > 260 ? 260 / maxDim : 1;
  const sw = Math.max(1, Math.round(w * scale));
  const sh = Math.max(1, Math.round(h * scale));
  const shiftX = Math.max(5, Math.round(sw * 0.036));
  const padX = shiftX + 6;
  const padY = 6;

  const base = makeCanvas(sw, sh);
  const baseCtx = base.getContext('2d');
  const redCanvas = makeCanvas(sw, sh);
  const cyanCanvas = makeCanvas(sw, sh);

  if (baseCtx) {
    baseCtx.drawImage(img, 0, 0, sw, sh);
    const src = baseCtx.getImageData(0, 0, sw, sh);
    const rCtx = redCanvas.getContext('2d');
    const cCtx = cyanCanvas.getContext('2d');
    if (rCtx && cCtx) {
      const rData = rCtx.createImageData(sw, sh);
      const cData = cCtx.createImageData(sw, sh);
      const s = src.data;
      const rd = rData.data;
      const cd = cData.data;
      for (let i = 0; i < s.length; i += 4) {
        const a = s[i + 3];
        if (a === 0) continue;
        // Red left ghost
        rd[i] = Math.min(255, Math.round(s[i] * 0.55 + 115));
        rd[i + 1] = Math.round(s[i + 1] * 0.22);
        rd[i + 2] = Math.round(s[i + 2] * 0.28);
        rd[i + 3] = Math.round(a * 0.72);
        // Cyan right ghost
        cd[i] = Math.round(s[i] * 0.16);
        cd[i + 1] = Math.min(255, Math.round(s[i + 1] * 0.65 + 95));
        cd[i + 2] = Math.min(255, Math.round(s[i + 2] * 0.65 + 110));
        cd[i + 3] = Math.round(a * 0.72);
      }
      rCtx.putImageData(rData, 0, 0);
      cCtx.putImageData(cData, 0, 0);
    }
  }

  const canvas = makeCanvas(sw + padX * 2, sh + padY * 2);
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.drawImage(redCanvas, padX - shiftX, padY);
  ctx.drawImage(cyanCanvas, padX + shiftX, padY);
  ctx.save();
  ctx.globalAlpha = 0.74;
  ctx.filter = 'saturate(82%) contrast(95%)';
  ctx.drawImage(img, padX, padY, sw, sh);
  ctx.restore();
  return canvas;
}


// Textures for the bouncing cube and loader/slicer for the user-provided Lost Boy spritesheet.

export type CubeTexturePack = 'mix' | 'lostboy' | 'apps' | 'custom';

export interface FaceDesign {
  topBanner: string;
  title: string;
  subtitle: string;
  cta: string;
  bgTop: string;
  bgBottom: string;
  accent: string;
  icon: 'play' | 'bolt' | 'smile' | 'music' | 'chip' | 'star' | 'alert';
}

export const CUBE_PACK_LABELS: Record<CubeTexturePack, string> = {
  mix: '2012 Apps',
  lostboy: 'Lost Boy Port',
  apps: 'Free Extras',
  custom: 'Custom Text',
};

const PACK_DESIGNS: Record<Exclude<CubeTexturePack, 'custom'>, FaceDesign[]> = {
  mix: [
    {
      topBanner: 'PORT 2012',
      title: 'LOST BOY',
      subtitle: 'ANDROID APK',
      cta: 'PLAY NOW',
      bgTop: '#2f2f38',
      bgBottom: '#0b0b0f',
      accent: '#e0e0e0',
      icon: 'play',
    },
    {
      topBanner: 'PLUGIN',
      title: 'FLASH 10.1',
      subtitle: 'MEDIA PLAYER',
      cta: 'GET NOW',
      bgTop: '#1d66cc',
      bgBottom: '#062059',
      accent: '#ffffff',
      icon: 'bolt',
    },
    {
      topBanner: 'FREE PACK',
      title: '999+',
      subtitle: 'SMILEYS',
      cta: 'DOWNLOAD',
      bgTop: '#f5a600',
      bgBottom: '#8c4b00',
      accent: '#ffffff',
      icon: 'smile',
    },
    {
      topBanner: 'TOP APP',
      title: 'MP3 FREE',
      subtitle: 'DOWNLOADER',
      cta: 'OPEN APK',
      bgTop: '#2ea822',
      bgBottom: '#0b4705',
      accent: '#ffea00',
      icon: 'music',
    },
    {
      topBanner: 'SPEED UP',
      title: 'FREE RAM',
      subtitle: 'BOOSTER',
      cta: 'TAP HERE',
      bgTop: '#e85d00',
      bgBottom: '#6b2200',
      accent: '#ffff8d',
      icon: 'chip',
    },
    {
      topBanner: '3D ENGINE',
      title: 'MAZE 3D',
      subtitle: 'ANDROID PORT',
      cta: 'LAUNCH',
      bgTop: '#6c22b8',
      bgBottom: '#26064a',
      accent: '#80f5ff',
      icon: 'star',
    },
  ],
  lostboy: [
    {
      topBanner: 'BUILD 0.4',
      title: 'LOST BOY',
      subtitle: 'PORT v1.0',
      cta: 'ENTER',
      bgTop: '#333333',
      bgBottom: '#080808',
      accent: '#d9d9d9',
      icon: 'play',
    },
    {
      topBanner: 'MISSING',
      title: 'WALL_04',
      subtitle: 'BMP TEXTURE',
      cta: 'LOAD',
      bgTop: '#4a1b1b',
      bgBottom: '#140505',
      accent: '#ffbd4a',
      icon: 'alert',
    },
    {
      topBanner: 'ARCHIVE',
      title: 'MEDIAFIRE',
      subtitle: 'MIRROR APK',
      cta: 'GET FILE',
      bgTop: '#1d4d80',
      bgBottom: '#071629',
      accent: '#ffffff',
      icon: 'chip',
    },
    {
      topBanner: 'AUDIO',
      title: 'MUSICBOX',
      subtitle: 'LOOP.WAV',
      cta: 'PLAY',
      bgTop: '#3a3228',
      bgBottom: '#120f0b',
      accent: '#ffd266',
      icon: 'music',
    },
    {
      topBanner: 'FOG MODE',
      title: 'LOST 3D',
      subtitle: 'ANDROID APK',
      cta: 'START',
      bgTop: '#243628',
      bgBottom: '#09100b',
      accent: '#a8d5a2',
      icon: 'star',
    },
    {
      topBanner: 'MAP FILE',
      title: 'ROOM_01',
      subtitle: 'MAZE.DAT',
      cta: 'OPEN',
      bgTop: '#2c2438',
      bgBottom: '#0b0810',
      accent: '#e0d4f7',
      icon: 'bolt',
    },
  ],
  apps: [
    {
      topBanner: 'FREE!',
      title: 'RINGTONE',
      subtitle: 'PACK 2012',
      cta: 'SAVE ALL',
      bgTop: '#e53935',
      bgBottom: '#6e0b09',
      accent: '#ffea00',
      icon: 'music',
    },
    {
      topBanner: 'BONUS',
      title: 'SMILEY',
      subtitle: 'KEYBOARD',
      cta: 'ADD FREE',
      bgTop: '#ffb300',
      bgBottom: '#8f5200',
      accent: '#111111',
      icon: 'smile',
    },
    {
      topBanner: 'UTILITY',
      title: 'BATTERY',
      subtitle: 'DOCTOR 1.0',
      cta: 'RUN NOW',
      bgTop: '#43a047',
      bgBottom: '#134717',
      accent: '#ffffff',
      icon: 'bolt',
    },
    {
      topBanner: 'SYSTEM',
      title: 'TASK',
      subtitle: 'KILLER 2.1',
      cta: 'BOOST!',
      bgTop: '#1e88e5',
      bgBottom: '#08325e',
      accent: '#ffea00',
      icon: 'chip',
    },
    {
      topBanner: 'THEME',
      title: 'LIVE 3D',
      subtitle: 'WALLPAPER',
      cta: 'APPLY',
      bgTop: '#8e24aa',
      bgBottom: '#350842',
      accent: '#80f5ff',
      icon: 'star',
    },
    {
      topBanner: 'RUNNER',
      title: 'MAZE 3D',
      subtitle: 'LITE APK',
      cta: 'PLAY',
      bgTop: '#f4511e',
      bgBottom: '#6b1903',
      accent: '#ffea00',
      icon: 'play',
    },
  ],
};

function drawIcon(ctx: CanvasRenderingContext2D, icon: FaceDesign['icon'], cx: number, cy: number, color: string) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 2;

  switch (icon) {
    case 'play':
      ctx.beginPath();
      ctx.moveTo(-10, -13);
      ctx.lineTo(13, 0);
      ctx.lineTo(-10, 13);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'smile':
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.fillStyle = '#ffeb3b';
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#000';
      ctx.fillRect(-5, -5, 3, 3);
      ctx.fillRect(2, -5, 3, 3);
      ctx.beginPath();
      ctx.arc(0, 1, 7, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
      break;
    case 'bolt':
      ctx.beginPath();
      ctx.moveTo(2, -13);
      ctx.lineTo(-8, 1);
      ctx.lineTo(0, 1);
      ctx.lineTo(-3, 13);
      ctx.lineTo(8, -2);
      ctx.lineTo(1, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'music':
      ctx.fillRect(-3, -11, 4, 17);
      ctx.fillRect(-3, -11, 12, 4);
      ctx.fillRect(5, -9, 4, 14);
      ctx.beginPath();
      ctx.arc(-4, 7, 4, 0, Math.PI * 2);
      ctx.arc(5, 5, 4, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'chip':
      ctx.fillRect(-9, -9, 18, 18);
      ctx.strokeRect(-9, -9, 18, 18);
      ctx.fillStyle = '#111';
      ctx.fillRect(-4, -4, 8, 8);
      for (let i = -6; i <= 6; i += 6) {
        ctx.fillStyle = color;
        ctx.fillRect(i - 1, -13, 2, 4);
        ctx.fillRect(i - 1, 9, 2, 4);
        ctx.fillRect(-13, i - 1, 4, 2);
        ctx.fillRect(9, i - 1, 4, 2);
      }
      break;
    case 'alert':
      ctx.beginPath();
      ctx.moveTo(0, -13);
      ctx.lineTo(13, 11);
      ctx.lineTo(-13, 11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#000';
      ctx.fillRect(-1.5, -5, 3, 9);
      ctx.fillRect(-1.5, 6, 3, 3);
      break;
    case 'star':
    default:
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 13 : 5;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
  }
  ctx.restore();
}

export function buildCubeFaceCanvases(pack: CubeTexturePack, customText = ''): HTMLCanvasElement[] {
  if (typeof document === 'undefined') return [];

  let designs: FaceDesign[];
  if (pack === 'custom') {
    const clean = (customText.trim() || 'LOST BOY').toUpperCase();
    const parts = clean.split(/\s+/);
    const title = parts.slice(0, 1).join('') || clean;
    const subtitle = parts.slice(1).join(' ') || 'APK PORT';
    const colors = [
      { bgTop: '#333338', bgBottom: '#0b0b0f', accent: '#ffffff', icon: 'play' as const, banner: 'PORT 2012' },
      { bgTop: '#1d66cc', bgBottom: '#062059', accent: '#ffffff', icon: 'bolt' as const, banner: 'UPDATE' },
      { bgTop: '#2ea822', bgBottom: '#0b4705', accent: '#ffea00', icon: 'star' as const, banner: 'FREE APK' },
      { bgTop: '#f5a600', bgBottom: '#8c4b00', accent: '#111111', icon: 'smile' as const, banner: 'ANDROID' },
      { bgTop: '#6c22b8', bgBottom: '#26064a', accent: '#80f5ff', icon: 'music' as const, banner: 'INSTALL' },
      { bgTop: '#e85d00', bgBottom: '#6b2200', accent: '#ffff8d', icon: 'chip' as const, banner: 'TAP NOW' },
    ];
    designs = colors.map((c) => ({
      topBanner: c.banner,
      title,
      subtitle,
      cta: 'GET APP',
      bgTop: c.bgTop,
      bgBottom: c.bgBottom,
      accent: c.accent,
      icon: c.icon,
    }));
  } else {
    designs = PACK_DESIGNS[pack];
  }

  return designs.map((d) => {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return canvas;

    const grad = ctx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0, d.bgTop);
    grad.addColorStop(1, d.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.fillRect(0, 0, size, 18);
    ctx.font = 'bold 10px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = d.accent;
    ctx.fillText(d.topBanner.slice(0, 14), size / 2, 9);

    drawIcon(ctx, d.icon, size / 2, 40, d.accent);

    ctx.font = 'bold 19px "Arial Black", Arial, sans-serif';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#000000';
    ctx.strokeText(d.title.slice(0, 10).toUpperCase(), size / 2, 71, size - 10);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(d.title.slice(0, 10).toUpperCase(), size / 2, 71, size - 10);

    ctx.font = 'bold 12px Arial, sans-serif';
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#000000';
    ctx.strokeText(d.subtitle.slice(0, 14).toUpperCase(), size / 2, 90, size - 10);
    ctx.fillStyle = d.accent;
    ctx.fillText(d.subtitle.slice(0, 14).toUpperCase(), size / 2, 90, size - 10);

    ctx.fillStyle = '#ffbe0b';
    ctx.fillRect(14, 102, size - 28, 18);
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2;
    ctx.strokeRect(14, 102, size - 28, 18);
    ctx.font = 'bold 10px Arial, sans-serif';
    ctx.fillStyle = '#000000';
    ctx.fillText(d.cta.slice(0, 12).toUpperCase(), size / 2, 111);

    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, size - 2, size - 2);

    return canvas;
  });
}

// Loads /assets/aistudio/Lostboy_texture_13_d7ed17bb.webp (1000x2000 atlas, 13 frames arranged
// in 3 columns x 5 rows, ~258px stride) and slices every frame into a crisp 256x256
// power-of-two canvas for WebGL 1.0 bilinear filtering (gl.LINEAR).
// Frame 0: normal wall | Frame 1: floor | Frame 2: ceiling | Frames 3..12: dead ends
export const LOSTBOY_SPRITESHEET_URL = '/assets/aistudio/Lostboy_texture_13_d7ed17bb.webp';

export interface LostBoyTextureSet {
  wall: HTMLCanvasElement;
  floor: HTMLCanvasElement;
  ceiling: HTMLCanvasElement;
  deadEnds: HTMLCanvasElement[];
}

const FRAME_COORDS: [number, number][] = [
  [0, 0], // 0: normal wall
  [1, 0], // 1: floor
  [2, 0], // 2: ceiling
  [0, 1], // 3: dead end 1
  [1, 1], // 4: dead end 2
  [2, 1], // 5: dead end 3
  [0, 2], // 6: dead end 4
  [1, 2], // 7: dead end 5
  [2, 2], // 8: dead end 6
  [0, 3], // 9: dead end 7
  [1, 3], // 10: dead end 8
  [2, 3], // 11: dead end 9
  [0, 4], // 12: dead end 10
];

export function loadLostBoySpritesheet(): Promise<LostBoyTextureSet> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const tileStep = 258; // Measured pixel stride across the 1000x2000 atlas
      const pad = 2; // Tiny inset avoids WebP edge bleed between adjacent tiles
      const outSize = 256; // Power-of-two for WebGL 1.0 bilinear filtering

      const slice = (col: number, row: number): HTMLCanvasElement => {
        const c = document.createElement('canvas');
        c.width = outSize;
        c.height = outSize;
        const ctx = c.getContext('2d');
        if (ctx) {
          const sx = col * tileStep + pad;
          const sy = row * tileStep + pad;
          const sw = tileStep - pad * 2;
          const sh = Math.min(tileStep - pad * 2, img.naturalHeight - sy);
          ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outSize, outSize);
        }
        return c;
      };

      const frames = FRAME_COORDS.map(([col, row]) => slice(col, row));
      resolve({
        wall: frames[0],
        floor: frames[1],
        ceiling: frames[2],
        deadEnds: frames.slice(3),
      });
    };
    img.onerror = () => reject(new Error('Failed to load Lost Boy spritesheet'));
    img.src = LOSTBOY_SPRITESHEET_URL;
  });
}

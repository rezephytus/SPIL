import { ThemeSettings } from '../types/spil';

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  if (isNaN(num)) {
    return { r: 53, g: 178, b: 239 }; // #35B2EF fallback
  }
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function rgbToHsl(
  r: number,
  g: number,
  b: number
): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }

  return { h, s, l };
}

function hslToRgb(
  h: number,
  s: number,
  l: number
): { r: number; g: number; b: number } {
  if (s === 0) {
    const v = Math.round(l * 255);
    return { r: v, g: v, b: v };
  }
  const hue2rgb = (p: number, q: number, t: number): number => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return {
    r: Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
    g: Math.round(hue2rgb(p, q, h) * 255),
    b: Math.round(hue2rgb(p, q, h - 1 / 3) * 255),
  };
}

function rgbToCss({ r, g, b }: { r: number; g: number; b: number }): string {
  return `rgb(${r}, ${g}, ${b})`;
}

function getRelativeLuminance(r: number, g: number, b: number): number {
  const [rs, gs, bs] = [r, g, b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

export function getReadableForeground(
  hexOrRgb: string,
  preferWhiteOnStandard = false
): string {
  const match = hexOrRgb.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/i);
  const { r, g, b } = match
    ? {
        r: Number(match[1]),
        g: Number(match[2]),
        b: Number(match[3]),
      }
    : hexToRgb(hexOrRgb);
  const lum = getRelativeLuminance(r, g, b);
  if (preferWhiteOnStandard) {
    // Light Theme: white foreground on blue (#35B2EF) and standard saturated accents;
    // only switch to dark slate for ultra-pale/pastel colors
    return lum > 0.65 ? '#0f172a' : '#ffffff';
  }
  // Dark Theme: normal luminance contrast (#0f172a on bright #35B2EF, white on deep accents)
  return lum > 0.35 ? '#0f172a' : '#ffffff';
}

function lightenHex(hex: string, factor = 0.22): string {
  const { r, g, b } = hexToRgb(hex);
  const lr = Math.min(255, Math.round(r + (255 - r) * factor));
  const lg = Math.min(255, Math.round(g + (255 - g) * factor));
  const lb = Math.min(255, Math.round(b + (255 - b) * factor));
  return `rgb(${lr}, ${lg}, ${lb})`;
}

function tuneLightModeAccent(hex: string): {
  accentCss: string;
  accentRgb: { r: number; g: number; b: number };
  accentTextCss: string;
} {
  const baseRgb = hexToRgb(hex);
  const baseLum = getRelativeLuminance(baseRgb.r, baseRgb.g, baseRgb.b);
  const { h, s, l } = rgbToHsl(baseRgb.r, baseRgb.g, baseRgb.b);

  // Keep Light Theme accent vivid & visible against pure white surfaces
  let accentRgb = baseRgb;
  if (baseLum > 0.5) {
    let targetL = l;
    const boostedS = s > 0.08 ? Math.min(0.95, s * 1.06) : s;
    for (let i = 0; i < 16; i++) {
      targetL = Math.max(0.22, targetL - 0.025);
      const candidate = hslToRgb(h, boostedS, targetL);
      if (getRelativeLuminance(candidate.r, candidate.g, candidate.b) <= 0.45) {
        accentRgb = candidate;
        break;
      }
    }
  }

  // Ensure accessible WCAG contrast (>= 4.5:1) for accent text/icons on white surfaces
  let textRgb = baseRgb;
  let textLum = baseLum;
  let textL = l;
  const textS = s > 0.08 ? Math.min(0.96, s * 1.08) : s;
  for (let i = 0; i < 24 && textLum > 0.095; i++) {
    textL = Math.max(0.14, textL - 0.03);
    textRgb = hslToRgb(h, textS, textL);
    textLum = getRelativeLuminance(textRgb.r, textRgb.g, textRgb.b);
  }

  return {
    accentCss: rgbToCss(accentRgb),
    accentRgb,
    accentTextCss: rgbToCss(textRgb),
  };
}

export function applyThemeVariables(
  settings: ThemeSettings,
  isDark: boolean
): void {
  const root = document.documentElement;
  root.style.colorScheme = isDark ? 'dark' : 'light';
  const { r, g, b } = hexToRgb(settings.accentColor);
  const lum = getRelativeLuminance(r, g, b);

  if (isDark) {
    root.style.setProperty('--spil-accent', settings.accentColor);
    root.style.setProperty(
      '--spil-accent-fg',
      getReadableForeground(settings.accentColor, false)
    );
    root.style.setProperty(
      '--spil-accent-soft',
      `rgba(${r}, ${g}, ${b}, 0.16)`
    );
    root.style.setProperty(
      '--spil-accent-glow',
      `rgba(${r}, ${g}, ${b}, 0.22)`
    );
    root.style.setProperty(
      '--spil-accent-text',
      lum < 0.22 ? lightenHex(settings.accentColor, 0.4) : settings.accentColor
    );
  } else {
    const tuned = tuneLightModeAccent(settings.accentColor);
    root.style.setProperty('--spil-accent', tuned.accentCss);
    root.style.setProperty(
      '--spil-accent-fg',
      getReadableForeground(tuned.accentCss, true)
    );
    root.style.setProperty(
      '--spil-accent-soft',
      `rgba(${tuned.accentRgb.r}, ${tuned.accentRgb.g}, ${tuned.accentRgb.b}, 0.14)`
    );
    root.style.setProperty(
      '--spil-accent-glow',
      `rgba(${tuned.accentRgb.r}, ${tuned.accentRgb.g}, ${tuned.accentRgb.b}, 0.22)`
    );
    root.style.setProperty('--spil-accent-text', tuned.accentTextCss);
  }

  root.style.setProperty('--spil-blur', `${settings.glassBlur}px`);

  if (settings.glassOpacity === 'transparent') {
    root.style.setProperty(
      '--spil-glass-bg',
      isDark ? 'rgba(19, 33, 61, 0.62)' : 'rgba(255, 255, 255, 0.8)'
    );
    root.style.setProperty(
      '--spil-glass-bar-bg',
      isDark ? 'rgba(17, 30, 56, 0.72)' : 'rgba(255, 255, 255, 0.88)'
    );
    root.style.setProperty(
      '--spil-glass-modal-bg',
      isDark ? 'rgba(16, 28, 52, 0.86)' : 'rgba(255, 255, 255, 0.94)'
    );
    root.style.setProperty(
      '--spil-glass-tile-bg',
      isDark ? 'rgba(26, 44, 78, 0.72)' : 'rgba(255, 255, 255, 0.74)'
    );
    return;
  }

  const alphaMap = {
    transparent: 0,
    balanced: isDark ? 0.74 : 0.88,
    frosted: isDark ? 0.86 : 0.96,
  } as const;

  const alpha = alphaMap[settings.glassOpacity];
  const barAlpha = isDark
    ? Math.min(0.92, alpha + 0.06)
    : Math.min(0.98, alpha + 0.04);
  const modalAlpha = isDark
    ? Math.min(0.95, alpha + 0.1)
    : Math.min(0.99, alpha + 0.06);

  if (isDark) {
    root.style.setProperty(
      '--spil-glass-bg',
      `rgba(19, 33, 61, ${alpha})`
    );
    root.style.setProperty(
      '--spil-glass-bar-bg',
      `rgba(17, 30, 56, ${barAlpha})`
    );
    root.style.setProperty(
      '--spil-glass-modal-bg',
      `rgba(16, 28, 52, ${modalAlpha})`
    );
    root.style.setProperty(
      '--spil-glass-tile-bg',
      `rgba(26, 44, 78, ${Math.min(0.92, alpha + 0.08)})`
    );
  } else {
    root.style.setProperty(
      '--spil-glass-bg',
      `rgba(255, 255, 255, ${alpha})`
    );
    root.style.setProperty(
      '--spil-glass-bar-bg',
      `rgba(255, 255, 255, ${barAlpha})`
    );
    root.style.setProperty(
      '--spil-glass-modal-bg',
      `rgba(255, 255, 255, ${modalAlpha})`
    );
    root.style.setProperty(
      '--spil-glass-tile-bg',
      `rgba(255, 255, 255, ${Math.max(0.75, alpha - 0.04)})`
    );
  }
}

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

function getRelativeLuminance(r: number, g: number, b: number): number {
  const [rs, gs, bs] = [r, g, b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

export function getReadableForeground(hex: string): string {
  const { r, g, b } = hexToRgb(hex);
  const lum = getRelativeLuminance(r, g, b);
  // Dark slate when accent is bright (like #35B2EF), white when dark
  return lum > 0.32 ? '#0f172a' : '#ffffff';
}

function darkenHex(hex: string, factor = 0.28): string {
  const { r, g, b } = hexToRgb(hex);
  const dr = Math.max(0, Math.round(r * (1 - factor)));
  const dg = Math.max(0, Math.round(g * (1 - factor)));
  const db = Math.max(0, Math.round(b * (1 - factor)));
  return `rgb(${dr}, ${dg}, ${db})`;
}

function lightenHex(hex: string, factor = 0.22): string {
  const { r, g, b } = hexToRgb(hex);
  const lr = Math.min(255, Math.round(r + (255 - r) * factor));
  const lg = Math.min(255, Math.round(g + (255 - g) * factor));
  const lb = Math.min(255, Math.round(b + (255 - b) * factor));
  return `rgb(${lr}, ${lg}, ${lb})`;
}

export function applyThemeVariables(
  settings: ThemeSettings,
  isDark: boolean
): void {
  const root = document.documentElement;
  const { r, g, b } = hexToRgb(settings.accentColor);
  const lum = getRelativeLuminance(r, g, b);

  root.style.setProperty('--spil-accent', settings.accentColor);
  root.style.setProperty(
    '--spil-accent-fg',
    getReadableForeground(settings.accentColor)
  );
  root.style.setProperty('--spil-accent-soft', `rgba(${r}, ${g}, ${b}, 0.16)`);
  root.style.setProperty('--spil-accent-glow', `rgba(${r}, ${g}, ${b}, 0.22)`);

  // Ensure accessible accent text on light & dark glass surfaces
  if (isDark) {
    root.style.setProperty(
      '--spil-accent-text',
      lum < 0.22 ? lightenHex(settings.accentColor, 0.4) : settings.accentColor
    );
  } else {
    root.style.setProperty(
      '--spil-accent-text',
      lum > 0.3 ? darkenHex(settings.accentColor, 0.35) : settings.accentColor
    );
  }

  root.style.setProperty('--spil-blur', `${settings.glassBlur}px`);

  if (settings.glassOpacity === 'transparent') {
    root.style.setProperty(
      '--spil-glass-bg',
      isDark ? 'rgba(2, 6, 23, 0.58)' : 'rgba(15, 23, 42, 0.16)'
    );
    root.style.setProperty(
      '--spil-glass-bar-bg',
      isDark ? 'rgba(2, 6, 23, 0.65)' : 'rgba(15, 23, 42, 0.2)'
    );
    root.style.setProperty(
      '--spil-glass-modal-bg',
      isDark ? 'rgba(2, 6, 23, 0.8)' : 'rgba(15, 23, 42, 0.3)'
    );
    root.style.setProperty(
      '--spil-glass-tile-bg',
      isDark ? 'rgba(15, 23, 42, 0.68)' : 'rgba(15, 23, 42, 0.13)'
    );
    return;
  }

  const alphaMap = {
    transparent: 0,
    balanced: isDark ? 0.72 : 0.24,
    frosted: isDark ? 0.85 : 0.34,
  } as const;

  const alpha = alphaMap[settings.glassOpacity];
  const barAlpha = Math.min(0.9, alpha + (isDark ? 0.06 : 0.04));
  const modalAlpha = isDark
    ? Math.min(0.94, alpha + 0.12)
    : Math.min(0.46, alpha + 0.1);

  if (isDark) {
    root.style.setProperty(
      '--spil-glass-bg',
      `rgba(2, 6, 23, ${alpha})`
    );
    root.style.setProperty(
      '--spil-glass-bar-bg',
      `rgba(2, 6, 23, ${barAlpha})`
    );
    root.style.setProperty(
      '--spil-glass-modal-bg',
      `rgba(2, 6, 23, ${modalAlpha})`
    );
    root.style.setProperty(
      '--spil-glass-tile-bg',
      `rgba(15, 23, 42, ${Math.min(0.9, alpha + 0.08)})`
    );
  } else {
    root.style.setProperty(
      '--spil-glass-bg',
      `rgba(15, 23, 42, ${alpha})`
    );
    root.style.setProperty(
      '--spil-glass-bar-bg',
      `rgba(15, 23, 42, ${barAlpha})`
    );
    root.style.setProperty(
      '--spil-glass-modal-bg',
      `rgba(15, 23, 42, ${modalAlpha})`
    );
    root.style.setProperty(
      '--spil-glass-tile-bg',
      `rgba(15, 23, 42, ${Math.max(0.1, alpha - 0.03)})`
    );
  }
}

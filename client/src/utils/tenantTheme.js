export const DEFAULT_SHALAONE_THEME = {
  presetKey: 'shalaone-classic',
  primaryColor: '#1A365D',
  accentColor: '#D97706',
  surfaceTint: '#F8FAFC',
  headerStyle: 'solid',
  allowSchoolAdminThemeEdit: false,
};

export const THEME_PRESETS = [
  {
    key: 'shalaone-classic',
    name: 'ShalaOne Navy & Gold',
    primaryColor: '#1A365D',
    accentColor: '#D97706',
    surfaceTint: '#F8FAFC',
    recommended: 'Default ShalaOne Standard',
  },
  {
    key: 'emerald-heritage',
    name: 'Emerald & Warm Amber',
    primaryColor: '#065F46',
    accentColor: '#D97706',
    surfaceTint: '#F6FAF8',
    recommended: 'Heritage & Eco-Campus',
  },
  {
    key: 'royal-maroon',
    name: 'Royal Maroon & Gold',
    primaryColor: '#7F1D1D',
    accentColor: '#B45309',
    surfaceTint: '#FDF8F8',
    recommended: 'Traditional Trust & Convent',
  },
  {
    key: 'sapphire-coral',
    name: 'Sapphire Blue & Coral',
    primaryColor: '#1E3A8A',
    accentColor: '#EA580C',
    surfaceTint: '#F8FAFC',
    recommended: 'CBSE / ICSE English Medium',
  },
  {
    key: 'indigo-teal',
    name: 'Deep Indigo & Teal',
    primaryColor: '#312E81',
    accentColor: '#0D9488',
    surfaceTint: '#F8FAFC',
    recommended: 'STEM & Digital Academies',
  },
  {
    key: 'saffron-charcoal',
    name: 'Charcoal & Saffron',
    primaryColor: '#1E293B',
    accentColor: '#C2410C',
    surfaceTint: '#FAF9F6',
    recommended: 'Cultural & Vidya Institutions',
  },
  {
    key: 'forest-lime',
    name: 'Botanical Green & Gold',
    primaryColor: '#14532D',
    accentColor: '#CA8A04',
    surfaceTint: '#F7FBF8',
    recommended: 'Residential & Rural Campus',
  },
  {
    key: 'plum-rose',
    name: 'Imperial Plum & Rose',
    primaryColor: '#581C87',
    accentColor: '#BE185D',
    surfaceTint: '#FAF7FC',
    recommended: 'Pre-Primary & Academies',
  },
  {
    key: 'oxford-crimson',
    name: 'Oxford Blue & Crimson',
    primaryColor: '#0F172A',
    accentColor: '#DC2626',
    surfaceTint: '#F8FAFC',
    recommended: 'Senior Secondary & PU',
  },
  {
    key: 'peacock-ochre',
    name: 'Peacock Teal & Ochre',
    primaryColor: '#115E59',
    accentColor: '#D97706',
    surfaceTint: '#F6FAFA',
    recommended: 'Karnataka State & Bilingual',
  },
];

export function normalizeHex(hex, fallback = '#1A365D') {
  if (!hex || typeof hex !== 'string') return fallback;
  const cleaned = hex.replace('#', '').trim();
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((c) => c + c)
          .join('')
      : cleaned;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return fallback;
  return `#${full.toUpperCase()}`;
}

export function hexToRgb(hex, fallback = { r: 26, g: 54, b: 93 }) {
  const safe = normalizeHex(hex, '');
  if (!safe) return fallback;
  const num = parseInt(safe.slice(1), 16);
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

export function getContrastText(hex) {
  const { r, g, b } = hexToRgb(hex);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? '#0F172A' : '#FFFFFF';
}

function relativeLuminance(hex) {
  const { r, g, b } = hexToRgb(hex);
  const chan = [r, g, b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * chan[0] + 0.7152 * chan[1] + 0.0722 * chan[2];
}

export function getContrastRatio(hexA, hexB) {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

export function darkenHex(hex, amount = 0.2) {
  const { r, g, b } = hexToRgb(hex);
  const toHex = (v) => Math.max(0, Math.round(v * (1 - amount))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export function lightenRgbTuple({ r, g, b }, factor = 0.2) {
  return [
    Math.min(255, Math.round(r + (255 - r) * factor)),
    Math.min(255, Math.round(g + (255 - g) * factor)),
    Math.min(255, Math.round(b + (255 - b) * factor)),
  ];
}

export function darkenRgbTuple({ r, g, b }, factor = 0.72) {
  return [Math.round(r * factor), Math.round(g * factor), Math.round(b * factor)];
}

export function applyTenantTheme(themeInput = {}) {
  if (typeof document === 'undefined') return;
  const theme = {
    ...DEFAULT_SHALAONE_THEME,
    ...(themeInput || {}),
  };

  const primary = normalizeHex(theme.primaryColor, DEFAULT_SHALAONE_THEME.primaryColor);
  const accent = normalizeHex(theme.accentColor, DEFAULT_SHALAONE_THEME.accentColor);
  const surface = normalizeHex(theme.surfaceTint, DEFAULT_SHALAONE_THEME.surfaceTint);

  const pRgb = hexToRgb(primary, { r: 26, g: 54, b: 93 });
  const pDark = darkenRgbTuple(pRgb, 0.72);
  const pLight = lightenRgbTuple(pRgb, 0.2);

  const aRgb = hexToRgb(accent, { r: 217, g: 119, b: 6 });
  const aLight = lightenRgbTuple(aRgb, 0.2);

  const root = document.documentElement;
  root.style.setProperty('--brand-primary', primary);
  root.style.setProperty('--brand-primary-dark', darkenHex(primary, 0.22));
  root.style.setProperty('--brand-primary-light', `rgba(${pRgb.r}, ${pRgb.g}, ${pRgb.b}, 0.09)`);
  root.style.setProperty('--brand-on-primary', getContrastText(primary));

  root.style.setProperty('--brand-accent', accent);
  root.style.setProperty('--brand-accent-dark', darkenHex(accent, 0.16));
  root.style.setProperty('--brand-accent-light', `rgba(${aRgb.r}, ${aRgb.g}, ${aRgb.b}, 0.12)`);
  root.style.setProperty('--brand-on-accent', getContrastText(accent));

  root.style.setProperty('--brand-surface', surface);
  root.style.setProperty('--brand-header-style', theme.headerStyle || 'solid');

  // Space-separated RGB channels for Tailwind opacity utilities (bg-brand-navy/90, etc.)
  root.style.setProperty('--brand-primary-rgb', `${pRgb.r} ${pRgb.g} ${pRgb.b}`);
  root.style.setProperty('--brand-primary-dark-rgb', pDark.join(' '));
  root.style.setProperty('--brand-primary-light-rgb', pLight.join(' '));
  root.style.setProperty('--brand-accent-rgb', `${aRgb.r} ${aRgb.g} ${aRgb.b}`);
  root.style.setProperty('--brand-accent-light-rgb', aLight.join(' '));

  // Update mobile PWA status bar color dynamically
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', primary);
  }
}

export function resetToDefaultTheme() {
  applyTenantTheme(DEFAULT_SHALAONE_THEME);
}

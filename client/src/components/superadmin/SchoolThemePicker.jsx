import React, { useState } from 'react';
import {
  Check,
  Wand2,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  Palette,
} from 'lucide-react';
import {
  THEME_PRESETS,
  DEFAULT_SHALAONE_THEME,
  normalizeHex,
  getContrastText,
  getContrastRatio,
  darkenHex,
} from '../../utils/tenantTheme';

function rgbToHex(r, g, b) {
  const toH = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${toH(r)}${toH(g)}${toH(b)}`.toUpperCase();
}

function colorDistance(a, b) {
  return Math.sqrt((a.r - b.r) ** 2 + (a.g - b.g) ** 2 + (a.b - b.b) ** 2);
}

/**
 * Client-side HTML5 Canvas dominant color extractor for school logos.
 */
function extractColorsFromImage(imageUrl) {
  return new Promise((resolve, reject) => {
    if (!imageUrl) return reject(new Error('No school logo URL provided.'));
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const size = 64;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        const buckets = new Map();
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];
          if (a < 180) continue;
          // Skip near-white, near-black, and low-saturation grays
          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          if (max > 235 && min > 215) continue;
          if (max < 20) continue;
          const sat = max === 0 ? 0 : (max - min) / max;
          if (sat < 0.22) continue;

          // Quantize to 24-step buckets
          const qr = Math.round(r / 24) * 24;
          const qg = Math.round(g / 24) * 24;
          const qb = Math.round(b / 24) * 24;
          const key = `${qr},${qg},${qb}`;
          const prev = buckets.get(key) || { r: qr, g: qg, b: qb, count: 0 };
          prev.count += 1;
          buckets.set(key, prev);
        }

        const sorted = Array.from(buckets.values()).sort((a, b) => b.count - a.count);
        if (sorted.length === 0) {
          return reject(new Error('Could not detect vibrant colors in this logo.'));
        }

        // Prefer a deeper color as primary and a distinct secondary color as accent
        const primary = sorted[0];
        let accent = sorted.find((c) => colorDistance(c, primary) > 85) || sorted[1] || primary;

        // If primary is very bright and accent is darker, swap so primary is rich for headers
        const pLum = (0.299 * primary.r + 0.587 * primary.g + 0.114 * primary.b) / 255;
        const aLum = (0.299 * accent.r + 0.587 * accent.g + 0.114 * accent.b) / 255;
        const finalPrimary = pLum > 0.65 && aLum < 0.55 ? accent : primary;
        const finalAccent = finalPrimary === accent ? primary : accent;

        resolve({
          primaryColor: rgbToHex(finalPrimary.r, finalPrimary.g, finalPrimary.b),
          accentColor:
            colorDistance(finalPrimary, finalAccent) < 40
              ? '#D97706'
              : rgbToHex(finalAccent.r, finalAccent.g, finalAccent.b),
        });
      } catch {
        reject(new Error('Cross-origin logo could not be sampled. Enter hex colors manually.'));
      }
    };
    img.onerror = () => reject(new Error('Failed to load logo image for color extraction.'));
    img.src = imageUrl;
  });
}

export default function SchoolThemePicker({
  value = DEFAULT_SHALAONE_THEME,
  onChange,
  logoUrl = '/images/logo.jpg',
  schoolName = 'ShalaOne Demo School',
  regNo = 'CBSE • ESTD. 2026',
  showDelegationToggle = true,
}) {
  const theme = { ...DEFAULT_SHALAONE_THEME, ...(value || {}) };
  const [extracting, setExtracting] = useState(false);
  const [extractMsg, setExtractMsg] = useState('');

  const updateTheme = (patch) => {
    onChange({ ...theme, ...patch });
  };

  const handleSelectPreset = (preset) => {
    setExtractMsg('');
    onChange({
      ...theme,
      presetKey: preset.key,
      primaryColor: preset.primaryColor,
      accentColor: preset.accentColor,
      surfaceTint: preset.surfaceTint,
    });
  };

  const handleAutoPick = async () => {
    setExtracting(true);
    setExtractMsg('');
    try {
      const { primaryColor, accentColor } = await extractColorsFromImage(logoUrl);
      onChange({
        ...theme,
        presetKey: 'custom',
        primaryColor,
        accentColor,
      });
      setExtractMsg(`Extracted ${primaryColor} & ${accentColor} from logo!`);
    } catch (err) {
      setExtractMsg(err.message || 'Could not extract colors.');
    } finally {
      setExtracting(false);
    }
  };

  const primary = normalizeHex(theme.primaryColor, '#1A365D');
  const primaryDark = darkenHex(primary, 0.22);
  const accent = normalizeHex(theme.accentColor, '#D97706');
  const onPrimary = getContrastText(primary);
  const onAccent = getContrastText(accent);
  const primaryContrast = getContrastRatio(primary, onPrimary);
  const contrastPassed = primaryContrast >= 4.5;

  const headerBgStyle =
    theme.headerStyle === 'gradient'
      ? { background: `linear-gradient(135deg, ${primaryDark}, ${primary})`, color: onPrimary }
      : theme.headerStyle === 'clean-white'
        ? { backgroundColor: '#FFFFFF', color: primary, borderBottom: `3px solid ${primary}` }
        : { backgroundColor: primary, color: onPrimary };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 bg-slate-50/70 p-4 rounded-2xl border border-slate-200">
      {/* Left Column: Presets, Custom Pickers & Header Style */}
      <div className="lg:col-span-7 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Palette className="w-4 h-4 text-[#D97706]" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              1. Curated Institutional Presets (10)
            </h4>
          </div>
          <button
            type="button"
            onClick={() => handleSelectPreset(THEME_PRESETS[0])}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset Default</span>
          </button>
        </div>

        {/* 10 Presets Grid */}
        <div className="grid grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
          {THEME_PRESETS.map((preset) => {
            const isActive =
              theme.presetKey === preset.key ||
              (primary === preset.primaryColor && accent === preset.accentColor);
            return (
              <button
                key={preset.key}
                type="button"
                onClick={() => handleSelectPreset(preset)}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  isActive
                    ? 'bg-emerald-50/70 border-emerald-500 ring-1 ring-emerald-500/40 shadow-2xs'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-bold text-slate-800 truncate">{preset.name}</span>
                  {isActive && <Check className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />}
                </div>
                <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                  {preset.primaryColor} / {preset.accentColor}
                </div>
                <div className="flex items-center gap-1.5 mt-1.5">
                  <span
                    className="w-4 h-4 rounded-full border border-slate-300"
                    style={{ backgroundColor: preset.primaryColor }}
                  />
                  <span
                    className="w-4 h-4 rounded-full border border-slate-300"
                    style={{ backgroundColor: preset.accentColor }}
                  />
                  {isActive && (
                    <span className="text-[10px] font-semibold text-emerald-700 ml-auto">
                      Active
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Custom Color Pickers + Auto-Pick from Logo */}
        <div className="space-y-2.5 pt-2 border-t border-slate-200">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              2. Custom Colors &amp; Branding
            </h4>
            <button
              type="button"
              onClick={handleAutoPick}
              disabled={extracting}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white hover:bg-amber-50 border border-slate-300 hover:border-[#D97706] text-[11px] font-semibold text-slate-700 transition cursor-pointer"
            >
              <Wand2 className="w-3.5 h-3.5 text-[#D97706]" />
              <span>{extracting ? 'Sampling Logo...' : 'Auto-Pick from School Logo'}</span>
            </button>
          </div>
          {extractMsg && (
            <p className="text-[11px] text-slate-600 bg-white px-2.5 py-1 rounded border border-slate-200">
              {extractMsg}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Primary Brand Color
              </label>
              <div className="flex items-center gap-2 bg-white px-2.5 py-1.5 rounded-xl border border-slate-200">
                <input
                  type="color"
                  value={primary}
                  onChange={(e) =>
                    updateTheme({ presetKey: 'custom', primaryColor: e.target.value.toUpperCase() })
                  }
                  className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent"
                />
                <input
                  type="text"
                  value={theme.primaryColor || ''}
                  onChange={(e) =>
                    updateTheme({ presetKey: 'custom', primaryColor: e.target.value.toUpperCase() })
                  }
                  placeholder="#1A365D"
                  className="w-full text-xs font-mono text-slate-800 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Accent CTA Color
              </label>
              <div className="flex items-center gap-2 bg-white px-2.5 py-1.5 rounded-xl border border-slate-200">
                <input
                  type="color"
                  value={accent}
                  onChange={(e) =>
                    updateTheme({ presetKey: 'custom', accentColor: e.target.value.toUpperCase() })
                  }
                  className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent"
                />
                <input
                  type="text"
                  value={theme.accentColor || ''}
                  onChange={(e) =>
                    updateTheme({ presetKey: 'custom', accentColor: e.target.value.toUpperCase() })
                  }
                  placeholder="#D97706"
                  className="w-full text-xs font-mono text-slate-800 focus:outline-none"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Header Style & Delegation Toggle */}
        <div className="space-y-3 pt-2 border-t border-slate-200">
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
              3. Header &amp; Navigation Style
            </h4>
            <div className="grid grid-cols-3 gap-1.5 bg-white p-1 rounded-xl border border-slate-200">
              {[
                { id: 'solid', label: 'Solid Brand' },
                { id: 'gradient', label: 'Deep Gradient' },
                { id: 'clean-white', label: 'Clean White' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateTheme({ headerStyle: opt.id })}
                  className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                    theme.headerStyle === opt.id
                      ? 'text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                  style={
                    theme.headerStyle === opt.id
                      ? { backgroundColor: primary, color: onPrimary }
                      : undefined
                  }
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {showDelegationToggle && (
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={Boolean(theme.allowSchoolAdminThemeEdit)}
                onChange={(e) => updateTheme({ allowSchoolAdminThemeEdit: e.target.checked })}
                className="w-4 h-4 rounded border-slate-300"
              />
              <span>Allow School Admin to customize theme in School Settings</span>
            </label>
          )}
        </div>
      </div>

      {/* Right Column: Live Multi-Surface Preview */}
      <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-3.5 space-y-3.5 flex flex-col justify-between">
        <div className="space-y-3">
          <div>
            <h4 className="text-xs font-bold text-slate-800">Live Multi-Surface Preview</h4>
            <p className="text-[10.5px] text-slate-500">
              Instant preview across desktop web, mobile PWA, and official printouts
            </p>
          </div>

          {/* 1. Desktop Website Header Preview */}
          <div>
            <span className="text-[10px] font-semibold text-slate-500 block mb-1">
              Desktop Website Header
            </span>
            <div className="rounded-lg overflow-hidden border border-slate-200 shadow-xs">
              <div className="bg-slate-100 px-2 py-1 flex items-center gap-1 border-b border-slate-200">
                <span className="w-2 h-2 rounded-full bg-rose-400" />
                <span className="w-2 h-2 rounded-full bg-amber-400" />
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
              </div>
              <div
                className="px-3 py-2.5 flex items-center justify-between gap-2"
                style={headerBgStyle}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <img
                    src={logoUrl || '/images/logo.jpg'}
                    alt="Crest"
                    className="w-7 h-7 rounded-full object-contain bg-white p-0.5 border flex-shrink-0"
                    style={{ borderColor: accent }}
                    onError={(e) => {
                      e.currentTarget.src = '/images/logo.jpg';
                    }}
                  />
                  <div className="text-[10.5px] font-serif font-bold leading-tight truncate">
                    {schoolName || 'School Name'}
                  </div>
                </div>
                <span
                  className="px-2 py-1 rounded text-[9px] font-bold whitespace-nowrap flex-shrink-0"
                  style={{ backgroundColor: accent, color: onAccent }}
                >
                  Admissions 2026–27 →
                </span>
              </div>
            </div>
          </div>

          {/* 2. Mobile PWA + Official Print Header Side-by-Side */}
          <div className="grid grid-cols-12 gap-2.5">
            {/* Mobile PWA Preview */}
            <div className="col-span-5">
              <span className="text-[10px] font-semibold text-slate-500 block mb-1">
                Mobile PWA
              </span>
              <div className="rounded-2xl border-2 border-slate-800 bg-slate-900 p-1 shadow-sm">
                <div className="rounded-xl overflow-hidden bg-slate-50">
                  <div
                    className="px-2 py-1.5 text-[8.5px] font-bold truncate"
                    style={{ backgroundColor: primary, color: onPrimary }}
                  >
                    ShalaOne PWA
                  </div>
                  <div className="p-1.5 space-y-1.5">
                    <div className="grid grid-cols-2 gap-1 text-[8px] font-semibold text-center text-slate-700">
                      <div className="bg-white rounded p-1 border border-slate-200">Fees</div>
                      <div className="bg-white rounded p-1 border border-slate-200">Homework</div>
                    </div>
                    <div
                      className="text-center py-1 rounded text-[8px] font-bold"
                      style={{ backgroundColor: accent, color: onAccent }}
                    >
                      Portal Login
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Official Receipt & Timetable Header */}
            <div className="col-span-7">
              <span className="text-[10px] font-semibold text-slate-500 block mb-1">
                Receipt &amp; Timetable Header
              </span>
              <div className="rounded-lg border border-slate-200 overflow-hidden bg-white shadow-xs">
                <div
                  className="px-2.5 py-2 flex items-center gap-2"
                  style={{
                    backgroundColor: primary,
                    color: onPrimary,
                    borderBottom: `2px solid ${accent}`,
                  }}
                >
                  <img
                    src={logoUrl || '/images/logo.jpg'}
                    alt="Seal"
                    className="w-6 h-6 rounded-full bg-white p-0.5 object-contain flex-shrink-0"
                    onError={(e) => {
                      e.currentTarget.src = '/images/logo.jpg';
                    }}
                  />
                  <div className="min-w-0">
                    <div className="text-[9.5px] font-serif font-bold truncate">
                      {schoolName || 'School Name'}
                    </div>
                    <div className="text-[8px] opacity-80 truncate">{regNo}</div>
                  </div>
                </div>
                <div className="p-2 space-y-1.5">
                  <div className="h-1.5 w-3/4 rounded bg-slate-200" />
                  <div className="h-1.5 w-1/2 rounded bg-slate-100" />
                  <div className="h-1.5 w-2/3 rounded bg-slate-100" />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* WCAG Contrast Indicator */}
        <div
          className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border ${
            contrastPassed
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
              : 'bg-amber-50 text-amber-800 border-amber-200'
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            {contrastPassed ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5" />
            )}
            <span>
              {contrastPassed
                ? `WCAG AA Contrast Passed (${primaryContrast}:1)`
                : `Low Contrast (${primaryContrast}:1) — auto text: ${onPrimary}`}
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}

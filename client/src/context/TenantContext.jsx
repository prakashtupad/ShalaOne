import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { readTenantCache, writeTenantCache } from '../utils/tenantCache';

const TenantContext = createContext(null);

// Install a lightweight same-origin fetch interceptor so all /api/v1/* calls
// automatically carry the active tenant slug in `x-school-slug` and never
// serve stale cross-school browser-cached responses.
if (typeof window !== 'undefined' && !window.__SHALAONE_FETCH_PATCHED__) {
  window.__SHALAONE_FETCH_PATCHED__ = true;
  const originalFetch = window.fetch.bind(window);
  window.fetch = (input, init = {}) => {
    const url = typeof input === 'string' ? input : input?.url || '';
    if (url.startsWith('/api/')) {
      const pathMatch = window.location.pathname.match(/^\/s\/([^/?#]+)/);
      const activeSlug = (pathMatch && decodeURIComponent(pathMatch[1])) || window.__SHALAONE_ACTIVE_SLUG__;
      const headers = new Headers(init.headers || (typeof input !== 'string' ? input.headers : undefined));
      if (activeSlug && !headers.has('x-school-slug')) {
        headers.set('x-school-slug', activeSlug);
      }
      const method = (init.method || (typeof input !== 'string' && input.method) || 'GET').toUpperCase();
      const nextInit = { ...init, headers };
      if (method === 'GET' && !nextInit.cache) {
        nextInit.cache = 'no-store';
      }
      return originalFetch(input, nextInit);
    }
    return originalFetch(input, init);
  };
}

export const DEFAULT_TENANT_FALLBACK = {
  _id: '672700000000000000000101',
  slug: 'kes-khanatti',
  schoolCode: 'KES_KHANATTI',
  name: 'Shri Siddharoodha English Medium School',
  nameKn: 'ಶ್ರೀ ಸಿದ್ಧಾರೂಢ ಆಂಗ್ಲ ಮಾಧ್ಯಮ ಶಾಲೆ',
  societyName: "Khanatti Education Society's",
  regNo: 'DRBG/SOR/1243',
  estdYear: '2025',
  tagline: 'Inspiring with Values & Quality Education',
  taglineKn: 'ಮೌಲ್ಯಗಳು ಮತ್ತು ಗುಣಮಟ್ಟದ ಶಿಕ್ಷಣದೊಂದಿಗೆ ಪ್ರೇರಣೆ',
  address: 'Khanatti, Taluk: Mudalgi, District: Belagavi, Karnataka - 591312',
  district: 'Belagavi',
  phone: '+91 77957 70785',
  whatsappNumber: '917795770785',
  email: 'kes2026@gmail.com',
  status: 'active',
  theme: {
    primaryColor: '#1A365D',
    accentColor: '#D97706',
  },
  branding: {
    logoUrl: '/images/logo.jpg',
    sealUrl: '/images/logo.jpg',
    signatoryName: 'Mahesh Tuppad',
    signatoryTitle: 'CHAIRMAN / AUTHORIZED SIGNATORY',
    signatureSvgOrUrl: '',
  },
  cmsContent: {
    academicYear: '2026-2027',
    admissionsOpen: true,
    admissionClassesText: 'Nursery | LKG | UKG & Primary',
    announcementText: 'Admissions Open for 2026–27 Academic Year',
    announcementTextKn: '2026–27 ನೇ ಶೈಕ್ಷಣಿಕ ವರ್ಷದ ಪ್ರವೇಶಾತಿಗಳು ಪ್ರಾರಂಭವಾಗಿವೆ',
    heroSlides: [],
    aboutUs: {},
    leadership: [],
    galleryImages: [],
    feeHeads: [],
  },
  siteSettings: {
    enableBirthdayTicker: true,
    enableBirthdayCampusCard: true,
    customBirthdayWishTemplate: 'Wishing you joy, good health, and academic excellence! 🎂✨',
  },
};

function hexToRgbTuple(hex, fallback = [26, 54, 93]) {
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
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

function darkenRgb([r, g, b], factor = 0.7) {
  return [Math.round(r * factor), Math.round(g * factor), Math.round(b * factor)];
}

function lightenRgb([r, g, b], factor = 0.18) {
  return [
    Math.min(255, Math.round(r + (255 - r) * factor)),
    Math.min(255, Math.round(g + (255 - g) * factor)),
    Math.min(255, Math.round(b + (255 - b) * factor)),
  ];
}

export function applyTenantTheme(theme = {}) {
  if (typeof document === 'undefined') return;
  const primary = theme.primaryColor || '#1A365D';
  const accent = theme.accentColor || '#D97706';

  const pRgb = hexToRgbTuple(primary, [26, 54, 93]);
  const pDark = darkenRgb(pRgb, 0.7);
  const pLight = lightenRgb(pRgb, 0.2);

  const aRgb = hexToRgbTuple(accent, [217, 119, 6]);
  const aLight = lightenRgb(aRgb, 0.2);

  const rootStyle = document.documentElement.style;
  rootStyle.setProperty('--brand-primary', primary);
  rootStyle.setProperty('--brand-accent', accent);
  rootStyle.setProperty('--brand-primary-rgb', pRgb.join(' '));
  rootStyle.setProperty('--brand-primary-dark-rgb', pDark.join(' '));
  rootStyle.setProperty('--brand-primary-light-rgb', pLight.join(' '));
  rootStyle.setProperty('--brand-accent-rgb', aRgb.join(' '));
  rootStyle.setProperty('--brand-accent-light-rgb', aLight.join(' '));
}

export function TenantProvider({ children, overrideSlug }) {
  const params = useParams();
  const slug = overrideSlug || params.schoolSlug || params.slug || 'kes-khanatti';

  // Synchronously set active slug BEFORE child components mount & fire useEffect fetches
  if (typeof window !== 'undefined') {
    window.__SHALAONE_ACTIVE_SLUG__ = slug;
  }

  const [school, setSchool] = useState(() => {
    const cached = readTenantCache(slug, 'tenant');
    if (cached && cached.slug === slug) {
      applyTenantTheme(cached.theme);
      return cached;
    }
    return {
      ...DEFAULT_TENANT_FALLBACK,
      slug,
    };
  });
  const [loading, setLoading] = useState(() => !readTenantCache(slug, 'tenant'));
  const [error, setError] = useState('');

  const fetchTenant = useCallback(async () => {
    const cached = readTenantCache(slug, 'tenant');
    if (cached && cached.slug === slug) {
      setSchool(cached);
      applyTenantTheme(cached.theme);
      setLoading(false);
    } else {
      setLoading(true);
    }
    setError('');
    try {
      const res = await fetch(`/api/public/s/${encodeURIComponent(slug)}`);
      const json = await res.json();
      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.message || 'School portal not found.');
      }
      setSchool(json.data);
      writeTenantCache(slug, 'tenant', json.data);
      applyTenantTheme(json.data.theme);
      try {
        localStorage.setItem('shalaone_last_school', slug);
      } catch {
        // Ignore storage errors
      }
      if (typeof document !== 'undefined') {
        document.title = `${json.data.name} | ShalaOne`;
      }
    } catch (err) {
      setError(err.message || 'Failed to load school portal.');
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.__SHALAONE_ACTIVE_SLUG__ = slug;
    }
    fetchTenant();
    return () => {
      if (typeof window !== 'undefined' && window.__SHALAONE_ACTIVE_SLUG__ === slug) {
        delete window.__SHALAONE_ACTIVE_SLUG__;
      }
    };
  }, [slug, fetchTenant]);

  const apiBase = `/api/v1/s/${slug}/erp`;
  const publicApiBase = `/api/public/s/${slug}`;

  return (
    <TenantContext.Provider
      value={{
        slug,
        school,
        setSchool,
        loading,
        error,
        refreshTenant: fetchTenant,
        apiBase,
        publicApiBase,
      }}
    >
      {children}
    </TenantContext.Provider>
  );
}

export function useTenant() {
  const ctx = useContext(TenantContext);
  if (!ctx) {
    return {
      slug: 'kes-khanatti',
      school: DEFAULT_TENANT_FALLBACK,
      setSchool: () => {},
      loading: false,
      error: '',
      refreshTenant: () => {},
      apiBase: '/api/v1/s/kes-khanatti/erp',
      publicApiBase: '/api/public/s/kes-khanatti',
    };
  }
  return ctx;
}

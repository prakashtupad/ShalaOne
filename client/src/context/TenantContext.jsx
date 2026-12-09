import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import {
  readTenantCache,
  writeTenantCache,
} from '../utils/tenantCache';
import { applyTenantTheme, resetToDefaultTheme } from '../utils/tenantTheme';

export { applyTenantTheme, resetToDefaultTheme };

const TenantContext = createContext(null);

// Optional standalone API host (e.g. https://shalaone-api.onrender.com) to bypass Vercel Origin Transfer.
// Strips any trailing slashes or trailing `/api` so `/api/...` paths never double-prefix.
const RAW_API_BASE = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
const API_BASE = RAW_API_BASE.replace(/\/api$/i, '');

// Install a lightweight fetch interceptor so all /api/* calls automatically:
// 1) route directly to VITE_API_URL when configured (0 bytes of Vercel Fast Origin Transfer)
// 2) carry the active tenant slug in `x-school-slug`
// 3) bypass stale browser caches on authenticated / dynamic ERP requests
if (typeof window !== 'undefined' && !window.__SHALAONE_FETCH_PATCHED__) {
  window.__SHALAONE_FETCH_PATCHED__ = true;
  const originalFetch = window.fetch.bind(window);
  window.fetch = (input, init = {}) => {
    const url = typeof input === 'string' ? input : input?.url || '';
    if (url.startsWith('/api/')) {
      const pathMatch = window.location.pathname.match(/^\/(?:school|s)\/([^/?#]+)/);
      const activeSlug = (pathMatch && decodeURIComponent(pathMatch[1])) || window.__SHALAONE_ACTIVE_SLUG__;
      const headers = new Headers(init.headers || (typeof input !== 'string' ? input.headers : undefined));
      if (activeSlug && !headers.has('x-school-slug')) {
        headers.set('x-school-slug', activeSlug);
      }
      const method = (init.method || (typeof input !== 'string' && input.method) || 'GET').toUpperCase();
      const nextInit = { ...init, headers };
      const isPublicContent = url.startsWith('/api/v1/content') && !headers.has('Authorization');
      if (method === 'GET' && !nextInit.cache && !isPublicContent) {
        nextInit.cache = 'no-store';
      }
      const targetUrl = API_BASE ? `${API_BASE}${url}` : url;
      const nextInput = typeof input === 'string' ? targetUrl : new Request(targetUrl, input);
      return originalFetch(nextInput, nextInit);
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

  const fetchTenant = useCallback(async (forceRefresh = false) => {
    const cached = readTenantCache(slug, 'tenant');
    if (cached && cached.slug === slug) {
      setSchool(cached);
      applyTenantTheme(cached.theme);
      setLoading(false);
      if (typeof document !== 'undefined') {
        document.title = `${cached.name} | ShalaOne`;
      }
    } else {
      setLoading(true);
    }
    setError('');
    try {
      const url = forceRefresh
        ? `/api/public/s/${encodeURIComponent(slug)}?_t=${Date.now()}`
        : `/api/public/s/${encodeURIComponent(slug)}`;
      const res = await fetch(url, { cache: 'no-store' });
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

  const refreshTenant = useCallback(() => fetchTenant(true), [fetchTenant]);

  // Keep CSS variables synced whenever school.theme updates from any source
  useEffect(() => {
    if (school?.theme) {
      applyTenantTheme(school.theme);
    }
  }, [
    school?.theme?.primaryColor,
    school?.theme?.accentColor,
    school?.theme?.surfaceTint,
    school?.theme?.headerStyle,
  ]);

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
        refreshTenant,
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

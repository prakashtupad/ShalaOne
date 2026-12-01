import React, { useState, useEffect } from 'react';
import {
  Palette,
  Building2,
  Award,
  Layers,
  Save,
  CheckCircle2,
  AlertCircle,
  SlidersHorizontal,
  Upload,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTenant, applyTenantTheme } from '../../context/TenantContext';
import { writeTenantCache } from '../../utils/tenantCache';
import OfficialDigitalSignature from '../common/OfficialDigitalSignature';
import WebsiteContentDesk from './WebsiteContentDesk';

const HEADER_TAB_OPTIONS = [
  { id: 'home', label: 'Home', desc: 'Top navigation Home link' },
  { id: 'about', label: 'About Us', desc: 'About section & nav tab' },
  { id: 'leadership', label: 'Our Leadership', desc: 'Founder / Chairman messages' },
  { id: 'admissions', label: 'Admissions', desc: 'Admissions callout & tab' },
  { id: 'campusLife', label: 'Campus Life', desc: 'Campus gallery & birthday corner' },
  { id: 'news', label: 'News & Events', desc: 'Notices & circulars section' },
  { id: 'contact', label: 'Contact Us', desc: 'Address, map & office hours' },
];

const DEFAULT_HEADER_TABS = {
  home: true,
  about: true,
  leadership: true,
  admissions: true,
  campusLife: true,
  news: true,
  contact: true,
};

export default function SchoolCmsEditor() {
  const { token } = useAuth();
  const { slug, school, setSchool, refreshTenant } = useTenant();

  // Default to the full visual WebsiteContentDesk (Hero, About, Campus Life, Leadership, Birthday Widgets)
  const [mode, setMode] = useState('sections'); // 'sections' | 'branding'
  const [saving, setSaving] = useState(false);
  const [savingTabs, setSavingTabs] = useState(false);
  const [tabNotice, setTabNotice] = useState('');
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });

  const [headerTabs, setHeaderTabs] = useState(() => ({
    ...DEFAULT_HEADER_TABS,
    ...(school?.cmsContent?.headerTabs || {}),
  }));

  const [form, setForm] = useState({
    name: school?.name || '',
    nameKn: school?.nameKn || '',
    societyName: school?.societyName || '',
    regNo: school?.regNo || '',
    estdYear: school?.estdYear || '2025',
    tagline: school?.tagline || '',
    taglineKn: school?.taglineKn || '',
    address: school?.address || '',
    district: school?.district || '',
    phone: school?.phone || '',
    whatsappNumber: school?.whatsappNumber || '',
    email: school?.email || '',
    theme: {
      primaryColor: school?.theme?.primaryColor || '#1A365D',
      accentColor: school?.theme?.accentColor || '#D97706',
    },
    branding: {
      logoUrl: school?.branding?.logoUrl || '/images/logo.jpg',
      sealUrl: school?.branding?.sealUrl || '/images/logo.jpg',
      portalLabel: school?.branding?.portalLabel || '',
      portalLabelKn: school?.branding?.portalLabelKn || '',
      signatoryName: school?.branding?.signatoryName || 'Authorized Signatory',
      signatoryTitle: school?.branding?.signatoryTitle || 'CHAIRMAN / PRINCIPAL',
    },
  });

  useEffect(() => {
    if (!school) return;
    setForm({
      name: school.name || '',
      nameKn: school.nameKn || '',
      societyName: school.societyName || '',
      regNo: school.regNo || '',
      estdYear: school.estdYear || '2025',
      tagline: school.tagline || '',
      taglineKn: school.taglineKn || '',
      address: school.address || '',
      district: school.district || '',
      phone: school.phone || '',
      whatsappNumber: school.whatsappNumber || '',
      email: school.email || '',
      theme: {
        primaryColor: school.theme?.primaryColor || '#1A365D',
        accentColor: school.theme?.accentColor || '#D97706',
      },
      branding: {
        logoUrl: school.branding?.logoUrl || '/images/logo.jpg',
        sealUrl: school.branding?.sealUrl || '/images/logo.jpg',
        portalLabel: school.branding?.portalLabel || '',
        portalLabelKn: school.branding?.portalLabelKn || '',
        signatoryName: school.branding?.signatoryName || 'Authorized Signatory',
        signatoryTitle: school.branding?.signatoryTitle || 'CHAIRMAN / PRINCIPAL',
      },
    });
    setHeaderTabs({
      ...DEFAULT_HEADER_TABS,
      ...(school.cmsContent?.headerTabs || {}),
    });
  }, [school]);

  useEffect(() => {
    setStatusMsg({ type: '', text: '' });
  }, [slug]);

  const handleToggleHeaderTab = async (tabId) => {
    const nextTabs = { ...headerTabs, [tabId]: !headerTabs[tabId] };
    setHeaderTabs(nextTabs);
    setSavingTabs(true);
    setTabNotice('');
    try {
      const res = await fetch(`/api/v1/s/${encodeURIComponent(slug)}/erp/cms`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          cmsContent: {
            ...(school?.cmsContent || {}),
            headerTabs: nextTabs,
          },
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to update header tabs.');
      }
      setSchool(json.data);
      writeTenantCache(slug, 'tenant', json.data);
      setTabNotice('Header tabs updated!');
      setTimeout(() => setTabNotice(''), 2500);
    } catch (err) {
      setHeaderTabs(headerTabs);
      setTabNotice(err.message || 'Could not save tab change.');
    } finally {
      setSavingTabs(false);
    }
  };

  const handleSaveBranding = async (e) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg({ type: '', text: '' });

    try {
      const res = await fetch(`/api/v1/s/${encodeURIComponent(slug)}/erp/cms`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to save branding settings.');
      }
      setSchool(json.data);
      writeTenantCache(slug, 'tenant', json.data);
      applyTenantTheme(json.data.theme);
      setStatusMsg({
        type: 'success',
        text: 'School identity, theme palette & official seal updated successfully!',
      });
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top CMS Mode Switcher */}
      <div className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-2xl border border-slate-200 shadow-xs w-fit">
        <button
          type="button"
          onClick={() => setMode('sections')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
            mode === 'sections'
              ? 'bg-brand-navy text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Layers className="w-4 h-4 text-brand-gold" />
          <span>Website Content, Images &amp; Widgets</span>
        </button>
        <button
          type="button"
          onClick={() => setMode('branding')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
            mode === 'branding'
              ? 'bg-brand-navy text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Palette className="w-4 h-4 text-brand-gold" />
          <span>School Identity, Theme &amp; Official Seal</span>
        </button>
      </div>

      {/* TAB 1: Header Tabs Visibility + Full Visual WebsiteContentDesk */}
      {mode === 'sections' && (
        <div className="space-y-5">
          {/* Header Navigation & Section Visibility Config */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center flex-shrink-0">
                  <SlidersHorizontal className="w-4 h-4 text-[#D97706]" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-brand-navy">
                    Header Navigation Tabs &amp; Website Sections
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Check or uncheck tabs to show or hide them in your school website header, footer, and homepage (e.g., uncheck <strong>Our Leadership</strong> to hide it).
                  </p>
                </div>
              </div>
              {(savingTabs || tabNotice) && (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {savingTabs ? 'Saving...' : tabNotice}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2.5">
              {HEADER_TAB_OPTIONS.map((tab) => {
                const enabled = headerTabs[tab.id] !== false;
                return (
                  <label
                    key={tab.id}
                    className={`flex items-start gap-2 p-2.5 rounded-xl border text-left cursor-pointer transition-all select-none ${
                      enabled
                        ? 'bg-slate-50/90 border-brand-navy/25 text-brand-navy shadow-2xs'
                        : 'bg-slate-50/40 border-slate-200 text-slate-400 opacity-75'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={enabled}
                      disabled={savingTabs}
                      onChange={() => handleToggleHeaderTab(tab.id)}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-navy focus:ring-brand-gold cursor-pointer"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold leading-tight truncate">{tab.label}</div>
                      <div className="text-[10px] text-slate-500 leading-tight mt-0.5 line-clamp-2">
                        {tab.desc}
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          <WebsiteContentDesk key={slug} />
        </div>
      )}

      {/* TAB 2: School Identity, Theme Palette & Digital Seal */}
      {mode === 'branding' && (
        <form onSubmit={handleSaveBranding} className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <div>
              <h2 className="font-serif text-xl font-bold text-brand-navy">
                School Identity, Theme &amp; Official Seal
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Configure school contact details, WhatsApp enquiry number, brand colors, and receipt/ID card seal for <strong>/school/{slug}</strong>.
              </p>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-brand-navy hover:bg-brand-navyDark disabled:opacity-60 text-white text-sm font-semibold shadow-sm transition-colors"
            >
              <Save className="w-4 h-4 text-brand-gold" />
              <span>{saving ? 'Saving...' : 'Save Branding'}</span>
            </button>
          </div>

          {statusMsg.text && (
            <div
              className={`p-4 rounded-xl border text-sm flex items-center gap-2.5 ${
                statusMsg.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              {statusMsg.type === 'success' ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
              ) : (
                <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
              )}
              <span>{statusMsg.text}</span>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-6">
            <div>
              <h3 className="text-sm font-bold text-brand-navy flex items-center gap-2 mb-3">
                <Building2 className="w-4 h-4 text-brand-gold" />
                General &amp; Contact Information
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    School Name (English)
                  </label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    School Name (ಕನ್ನಡ)
                  </label>
                  <input
                    type="text"
                    value={form.nameKn}
                    onChange={(e) => setForm((p) => ({ ...p, nameKn: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Society / Trust Name
                  </label>
                  <input
                    type="text"
                    value={form.societyName}
                    onChange={(e) => setForm((p) => ({ ...p, societyName: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    District / City
                  </label>
                  <input
                    type="text"
                    value={form.district}
                    onChange={(e) => setForm((p) => ({ ...p, district: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Official Phone
                  </label>
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    WhatsApp Enquiry Number (digits, e.g. 917795770785)
                  </label>
                  <input
                    type="text"
                    value={form.whatsappNumber}
                    onChange={(e) => setForm((p) => ({ ...p, whatsappNumber: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Registration Number
                  </label>
                  <input
                    type="text"
                    value={form.regNo}
                    onChange={(e) => setForm((p) => ({ ...p, regNo: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Official Email
                  </label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Full Campus Address
                  </label>
                  <input
                    type="text"
                    value={form.address}
                    onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4 border-t border-slate-100">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <h3 className="text-sm font-bold text-brand-navy">Brand Theme Palette</h3>
                <div className="flex items-center gap-6">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Primary Color
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={/^#[0-9a-fA-F]{6}$/.test(form.theme.primaryColor) ? form.theme.primaryColor : '#1A365D'}
                        onChange={(e) => {
                          const nextTheme = { ...form.theme, primaryColor: e.target.value };
                          setForm((p) => ({ ...p, theme: nextTheme }));
                          applyTenantTheme({ ...(school?.theme || {}), ...nextTheme });
                        }}
                        className="w-10 h-10 rounded border border-slate-300 cursor-pointer"
                      />
                      <input
                        type="text"
                        value={form.theme.primaryColor}
                        onChange={(e) => {
                          const val = e.target.value.trim();
                          const nextTheme = { ...form.theme, primaryColor: val };
                          setForm((p) => ({ ...p, theme: nextTheme }));
                          if (/^#[0-9a-fA-F]{6}$/.test(val)) {
                            applyTenantTheme({ ...(school?.theme || {}), ...nextTheme });
                          }
                        }}
                        placeholder="#1A365D"
                        className="w-24 px-2 py-1.5 text-xs font-mono rounded-lg border border-slate-300 bg-white"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Accent Color
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={/^#[0-9a-fA-F]{6}$/.test(form.theme.accentColor) ? form.theme.accentColor : '#D97706'}
                        onChange={(e) => {
                          const nextTheme = { ...form.theme, accentColor: e.target.value };
                          setForm((p) => ({ ...p, theme: nextTheme }));
                          applyTenantTheme({ ...(school?.theme || {}), ...nextTheme });
                        }}
                        className="w-10 h-10 rounded border border-slate-300 cursor-pointer"
                      />
                      <input
                        type="text"
                        value={form.theme.accentColor}
                        onChange={(e) => {
                          const val = e.target.value.trim();
                          const nextTheme = { ...form.theme, accentColor: val };
                          setForm((p) => ({ ...p, theme: nextTheme }));
                          if (/^#[0-9a-fA-F]{6}$/.test(val)) {
                            applyTenantTheme({ ...(school?.theme || {}), ...nextTheme });
                          }
                        }}
                        placeholder="#D97706"
                        className="w-24 px-2 py-1.5 text-xs font-mono rounded-lg border border-slate-300 bg-white"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <h3 className="text-sm font-bold text-brand-navy flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-brand-gold" />
                  School Logo, Portal Header Text &amp; Official Seal
                </h3>
                <div className="grid grid-cols-1 gap-3">
                  {/* School Logo Preview + Upload + URL */}
                  <div className="flex items-center gap-3 p-2.5 rounded-xl bg-white border border-slate-200">
                    <img
                      src={form.branding.logoUrl || '/images/logo.jpg'}
                      alt="School Logo Preview"
                      className="w-12 h-12 rounded-full object-contain border-2 border-brand-gold bg-white p-0.5 flex-shrink-0"
                    />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-brand-navy hover:bg-brand-navyDark text-white text-[11px] font-semibold cursor-pointer transition">
                          <Upload className="w-3.5 h-3.5 text-brand-gold" />
                          <span>Upload Logo</span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              const reader = new FileReader();
                              reader.onload = () => {
                                const img = new Image();
                                img.onload = () => {
                                  const maxDim = 320;
                                  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
                                  const canvas = document.createElement('canvas');
                                  canvas.width = Math.round(img.width * scale);
                                  canvas.height = Math.round(img.height * scale);
                                  const ctx = canvas.getContext('2d');
                                  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                                  const dataUrl = canvas.toDataURL('image/webp', 0.88);
                                  setForm((p) => ({
                                    ...p,
                                    branding: { ...p.branding, logoUrl: dataUrl, sealUrl: dataUrl },
                                  }));
                                };
                                img.src = reader.result;
                              };
                              reader.readAsDataURL(file);
                              e.target.value = '';
                            }}
                          />
                        </label>
                        <span className="text-[10px] text-slate-500">PNG / JPG / WebP</span>
                      </div>
                      <input
                        type="text"
                        value={form.branding.logoUrl}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            branding: { ...p.branding, logoUrl: e.target.value },
                          }))
                        }
                        placeholder="School Crest Logo URL (/images/logo.jpg)"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-slate-50"
                      />
                    </div>
                  </div>

                  {/* Portal Header Top Label (EN & KN) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Portal Header Text (English)
                      </label>
                      <input
                        type="text"
                        value={form.branding.portalLabel}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            branding: { ...p.branding, portalLabel: e.target.value },
                          }))
                        }
                        placeholder="e.g. Staff & ERP Portal"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Portal Header Text (ಕನ್ನಡ)
                      </label>
                      <input
                        type="text"
                        value={form.branding.portalLabelKn}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            branding: { ...p.branding, portalLabelKn: e.target.value },
                          }))
                        }
                        placeholder="ಉದಾ: ಸಿಬ್ಬಂದಿ ಮತ್ತು ERP ಪೋರ್ಟಲ್"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Authorized Signatory Name
                      </label>
                      <input
                        type="text"
                        value={form.branding.signatoryName}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            branding: { ...p.branding, signatoryName: e.target.value },
                          }))
                        }
                        placeholder="Authorized Signatory Name"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Signatory Title
                      </label>
                      <input
                        type="text"
                        value={form.branding.signatoryTitle}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            branding: { ...p.branding, signatoryTitle: e.target.value },
                          }))
                        }
                        placeholder="Signatory Title (e.g. CHAIRMAN / PRINCIPAL)"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-dashed border-slate-300 bg-white">
              <div className="text-xs font-semibold text-slate-500 mb-2">
                Live Fee Receipt &amp; Marks Card Signature Preview:
              </div>
              <OfficialDigitalSignature
                schoolOverride={{
                  ...school,
                  ...form,
                }}
              />
            </div>
          </div>
        </form>
      )}
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import {
  Palette,
  Building2,
  Award,
  Layers,
  Save,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTenant, applyTenantTheme } from '../../context/TenantContext';
import OfficialDigitalSignature from '../common/OfficialDigitalSignature';
import WebsiteContentDesk from './WebsiteContentDesk';

export default function SchoolCmsEditor() {
  const { token } = useAuth();
  const { slug, school, setSchool, refreshTenant } = useTenant();

  // Default to the full visual WebsiteContentDesk (Hero, About, Campus Life, Leadership, Birthday Widgets)
  const [mode, setMode] = useState('sections'); // 'sections' | 'branding'
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });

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
        signatoryName: school.branding?.signatoryName || 'Authorized Signatory',
        signatoryTitle: school.branding?.signatoryTitle || 'CHAIRMAN / PRINCIPAL',
      },
    });
    setStatusMsg({ type: '', text: '' });
  }, [school]);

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
      applyTenantTheme(json.data.theme);
      refreshTenant();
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

      {/* TAB 1: Full Visual WebsiteContentDesk (Hero Carousel, About Us, Campus Life, Leadership, Birthday Widgets) */}
      {mode === 'sections' && <WebsiteContentDesk key={slug} />}

      {/* TAB 2: School Identity, Theme Palette & Digital Seal */}
      {mode === 'branding' && (
        <form onSubmit={handleSaveBranding} className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <div>
              <h2 className="font-serif text-xl font-bold text-brand-navy">
                School Identity, Theme &amp; Official Seal
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Configure school contact details, WhatsApp enquiry number, brand colors, and receipt/ID card seal for <strong>/s/{slug}</strong>.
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
                        value={form.theme.primaryColor}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            theme: { ...p.theme, primaryColor: e.target.value },
                          }))
                        }
                        className="w-10 h-10 rounded border border-slate-300 cursor-pointer"
                      />
                      <span className="text-xs font-mono">{form.theme.primaryColor}</span>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Accent Color
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={form.theme.accentColor}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            theme: { ...p.theme, accentColor: e.target.value },
                          }))
                        }
                        className="w-10 h-10 rounded border border-slate-300 cursor-pointer"
                      />
                      <span className="text-xs font-mono">{form.theme.accentColor}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <h3 className="text-sm font-bold text-brand-navy flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-brand-gold" />
                  Official Digital Seal &amp; Signatory
                </h3>
                <div className="grid grid-cols-1 gap-2.5">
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
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                  />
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

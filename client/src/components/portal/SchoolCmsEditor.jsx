import React, { useState, useEffect } from 'react';
import {
  Palette,
  Building2,
  Award,
  Image as ImageIcon,
  Save,
  CheckCircle2,
  AlertCircle,
  Plus,
  Trash2,
  Globe,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTenant, applyTenantTheme } from '../../context/TenantContext';
import OfficialDigitalSignature from '../common/OfficialDigitalSignature';

export default function SchoolCmsEditor() {
  const { token } = useAuth();
  const { slug, school, setSchool, refreshTenant } = useTenant();

  const [activeTab, setActiveTab] = useState('general');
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
    cmsContent: {
      academicYear: school?.cmsContent?.academicYear || '2026-2027',
      admissionsOpen: school?.cmsContent?.admissionsOpen ?? true,
      admissionClassesText: school?.cmsContent?.admissionClassesText || 'Nursery | LKG | UKG & Primary',
      announcementText: school?.cmsContent?.announcementText || '',
      announcementTextKn: school?.cmsContent?.announcementTextKn || '',
      heroSlides: school?.cmsContent?.heroSlides || [],
      aboutUs: school?.cmsContent?.aboutUs || {},
      leadership: school?.cmsContent?.leadership || [],
      galleryImages: school?.cmsContent?.galleryImages || [],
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
      cmsContent: {
        academicYear: school.cmsContent?.academicYear || '2026-2027',
        admissionsOpen: school.cmsContent?.admissionsOpen ?? true,
        admissionClassesText: school.cmsContent?.admissionClassesText || 'Nursery | LKG | UKG & Primary',
        announcementText: school.cmsContent?.announcementText || '',
        announcementTextKn: school.cmsContent?.announcementTextKn || '',
        heroSlides: school.cmsContent?.heroSlides || [],
        aboutUs: school.cmsContent?.aboutUs || {},
        leadership: school.cmsContent?.leadership || [],
        galleryImages: school.cmsContent?.galleryImages || [],
      },
    });
  }, [school]);

  const handleSave = async (e) => {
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
        throw new Error(json.message || 'Failed to save CMS settings.');
      }
      setSchool(json.data);
      applyTenantTheme(json.data.theme);
      refreshTenant();
      setStatusMsg({
        type: 'success',
        text: 'Website, theme palette & official seal settings saved successfully!',
      });
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const TABS = [
    { id: 'general', label: 'General & Contact', icon: Building2 },
    { id: 'theme', label: 'Theme & Official Seal', icon: Palette },
    { id: 'hero', label: 'Hero & About Us', icon: Globe },
    { id: 'media', label: 'Leadership & Gallery', icon: ImageIcon },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <h2 className="font-serif text-xl font-bold text-brand-navy">
            Website &amp; Branding CMS
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Customize your school’s public website (`/s/{slug}`), theme colors, and official receipt seal.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-brand-navy hover:bg-brand-navyDark disabled:opacity-60 text-white text-sm font-semibold shadow-sm transition-colors"
        >
          <Save className="w-4 h-4 text-brand-gold" />
          <span>{saving ? 'Saving...' : 'Save All Changes'}</span>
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

      {/* Tab Bar */}
      <div className="flex flex-wrap gap-2">
        {TABS.map((tb) => {
          const Icon = tb.icon;
          const active = activeTab === tb.id;
          return (
            <button
              key={tb.id}
              type="button"
              onClick={() => setActiveTab(tb.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
                active
                  ? 'bg-brand-navy text-white shadow-sm'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tb.label}</span>
            </button>
          );
        })}
      </div>

      <form onSubmit={handleSave} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6">
        {activeTab === 'general' && (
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
                Established Year
              </label>
              <input
                type="text"
                value={form.estdYear}
                onChange={(e) => setForm((p) => ({ ...p, estdYear: e.target.value }))}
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
        )}

        {activeTab === 'theme' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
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
        )}

        {activeTab === 'hero' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Top Announcement Banner (English)
                </label>
                <input
                  type="text"
                  value={form.cmsContent.announcementText || ''}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      cmsContent: { ...p.cmsContent, announcementText: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Top Announcement Banner (ಕನ್ನಡ)
                </label>
                <input
                  type="text"
                  value={form.cmsContent.announcementTextKn || ''}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      cmsContent: { ...p.cmsContent, announcementTextKn: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-brand-navy">Hero Carousel Slides</h3>
                <button
                  type="button"
                  onClick={() =>
                    setForm((p) => ({
                      ...p,
                      cmsContent: {
                        ...p.cmsContent,
                        heroSlides: [
                          ...(p.cmsContent.heroSlides || []),
                          {
                            subtitleEn: 'WELCOME',
                            titleEn: `${form.name} — Quality Education`,
                            descriptionEn: 'Admissions open for the new academic session.',
                            imageUrl: '/images/governance-campus.jpg',
                            primaryButtonText: 'Enquire Now',
                            primaryButtonLink: '#enquiry',
                          },
                        ],
                      },
                    }))
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-brand-navy"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Slide
                </button>
              </div>
              {(form.cmsContent.heroSlides || []).map((slide, idx) => (
                <div key={idx} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-600">Slide #{idx + 1}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setForm((p) => ({
                          ...p,
                          cmsContent: {
                            ...p.cmsContent,
                            heroSlides: p.cmsContent.heroSlides.filter((_, i) => i !== idx),
                          },
                        }))
                      }
                      className="text-red-500 hover:text-red-700 text-xs inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Remove
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={slide.titleEn || ''}
                      onChange={(e) => {
                        const next = [...form.cmsContent.heroSlides];
                        next[idx] = { ...next[idx], titleEn: e.target.value };
                        setForm((p) => ({ ...p, cmsContent: { ...p.cmsContent, heroSlides: next } }));
                      }}
                      placeholder="Slide Title (English)"
                      className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                    />
                    <input
                      type="text"
                      value={slide.imageUrl || ''}
                      onChange={(e) => {
                        const next = [...form.cmsContent.heroSlides];
                        next[idx] = { ...next[idx], imageUrl: e.target.value };
                        setForm((p) => ({ ...p, cmsContent: { ...p.cmsContent, heroSlides: next } }));
                      }}
                      placeholder="Image URL"
                      className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={slide.descriptionEn || ''}
                    onChange={(e) => {
                      const next = [...form.cmsContent.heroSlides];
                      next[idx] = { ...next[idx], descriptionEn: e.target.value };
                      setForm((p) => ({ ...p, cmsContent: { ...p.cmsContent, heroSlides: next } }));
                    }}
                    placeholder="Slide Description"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'media' && (
          <div className="space-y-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-brand-navy">Leadership Profiles</h3>
                <button
                  type="button"
                  onClick={() =>
                    setForm((p) => ({
                      ...p,
                      cmsContent: {
                        ...p.cmsContent,
                        leadership: [
                          ...(p.cmsContent.leadership || []),
                          {
                            name: 'Principal Name',
                            role: 'Principal',
                            qualification: form.name,
                            message: 'Committed to nurturing young minds.',
                            photoUrl: '/images/logo.jpg',
                          },
                        ],
                      },
                    }))
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-brand-navy"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Leader
                </button>
              </div>
              {(form.cmsContent.leadership || []).map((leader, idx) => (
                <div key={idx} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={leader.name || ''}
                      onChange={(e) => {
                        const next = [...form.cmsContent.leadership];
                        next[idx] = { ...next[idx], name: e.target.value };
                        setForm((p) => ({ ...p, cmsContent: { ...p.cmsContent, leadership: next } }));
                      }}
                      placeholder="Leader Name"
                      className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                    />
                    <input
                      type="text"
                      value={leader.role || ''}
                      onChange={(e) => {
                        const next = [...form.cmsContent.leadership];
                        next[idx] = { ...next[idx], role: e.target.value };
                        setForm((p) => ({ ...p, cmsContent: { ...p.cmsContent, leadership: next } }));
                      }}
                      placeholder="Role (Founder / Chairman / Principal)"
                      className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                    />
                    <input
                      type="text"
                      value={leader.photoUrl || ''}
                      onChange={(e) => {
                        const next = [...form.cmsContent.leadership];
                        next[idx] = { ...next[idx], photoUrl: e.target.value };
                        setForm((p) => ({ ...p, cmsContent: { ...p.cmsContent, leadership: next } }));
                      }}
                      placeholder="Photo URL"
                      className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={leader.message || ''}
                    onChange={(e) => {
                      const next = [...form.cmsContent.leadership];
                      next[idx] = { ...next[idx], message: e.target.value };
                      setForm((p) => ({ ...p, cmsContent: { ...p.cmsContent, leadership: next } }));
                    }}
                    placeholder="Leadership Message"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </form>
    </div>
  );
}

import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Building2,
  Plus,
  ExternalLink,
  LogOut,
  ShieldCheck,
  Users,
  GraduationCap,
  MessageSquare,
  CheckCircle2,
  PauseCircle,
  X,
  Sparkles,
  AlertCircle,
  Home,
  Palette,
  Save,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { resetToDefaultTheme, DEFAULT_SHALAONE_THEME } from '../../utils/tenantTheme';
import { writeTenantCache } from '../../utils/tenantCache';
import SchoolThemePicker from '../../components/superadmin/SchoolThemePicker';
import BackToTopButton from '../../components/BackToTopButton';

const INITIAL_WIZARD_FORM = {
  name: '',
  nameKn: '',
  societyName: '',
  regNo: '',
  estdYear: '2026',
  district: '',
  address: '',
  slug: '',
  schoolCode: '',
  phone: '',
  whatsappNumber: '',
  email: '',
  theme: { ...DEFAULT_SHALAONE_THEME },
  logoUrl: '/images/logo.jpg',
  signatoryName: 'Principal / Authorized Signatory',
  signatoryTitle: 'PRINCIPAL / AUTHORIZED SIGNATORY',
  adminFullName: '',
  adminEmail: '',
  adminPassword: '',
  cloneDefaultTemplate: true,
};

function slugify(val) {
  return String(val || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export default function SuperAdminDesk() {
  const navigate = useNavigate();
  const { user, token, logout } = useAuth();
  const [schools, setSchools] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [form, setForm] = useState(INITIAL_WIZARD_FORM);
  const [slugEditedManually, setSlugEditedManually] = useState(false);
  const [creating, setCreating] = useState(false);
  const [modalError, setModalError] = useState('');
  const [successBanner, setSuccessBanner] = useState('');

  // Edit School & Brand Theme Modal State
  const [editingSchool, setEditingSchool] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState('');

  const fetchSchools = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/super-admin/schools', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to load schools.');
      }
      setSchools(json.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    resetToDefaultTheme();
    document.title = 'Super Admin Console | ShalaOne';
    fetchSchools();
  }, [fetchSchools]);

  const handleOpenEditModal = (s) => {
    setEditError('');
    setEditingSchool(s);
    setEditForm({
      name: s.name || '',
      nameKn: s.nameKn || '',
      societyName: s.societyName || '',
      regNo: s.regNo || '',
      estdYear: s.estdYear || '2026',
      district: s.district || '',
      address: s.address || '',
      phone: s.phone || '',
      whatsappNumber: s.whatsappNumber || '',
      email: s.email || '',
      logoUrl: s.branding?.logoUrl || '/images/logo.jpg',
      theme: {
        ...DEFAULT_SHALAONE_THEME,
        ...(s.theme || {}),
      },
    });
  };

  const handleSaveEditSchool = async (e) => {
    e.preventDefault();
    if (!editingSchool || !editForm) return;
    setEditError('');
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/super-admin/schools/${editingSchool._id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(editForm),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to update school.');
      }
      if (json.data?.slug) {
        writeTenantCache(json.data.slug, 'tenant', json.data);
      }
      setSuccessBanner(`Updated "${json.data.name}" brand theme & settings.`);
      setEditingSchool(null);
      setEditForm(null);
      fetchSchools();
    } catch (err) {
      setEditError(err.message);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleNameChange = (val) => {
    setForm((prev) => {
      const nextSlug = slugEditedManually ? prev.slug : slugify(val);
      return {
        ...prev,
        name: val,
        slug: nextSlug,
        schoolCode: nextSlug ? nextSlug.replace(/-/g, '_').toUpperCase() : '',
      };
    });
  };

  const handleCreateSchool = async (e) => {
    e.preventDefault();
    setModalError('');
    setCreating(true);
    try {
      const res = await fetch('/api/super-admin/schools', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to onboard school.');
      }

      setSuccessBanner(
        `Onboarded "${json.school.name}" at /school/${json.school.slug} (Admin: ${json.adminUser?.email})`
      );
      setShowAddModal(false);
      setForm(INITIAL_WIZARD_FORM);
      setSlugEditedManually(false);
      fetchSchools();
    } catch (err) {
      setModalError(err.message);
    } finally {
      setCreating(false);
    }
  };

  const handleToggleStatus = async (school) => {
    const nextStatus = school.status === 'active' ? 'suspended' : 'active';
    try {
      const res = await fetch(`/api/super-admin/schools/${school._id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setSchools((prev) =>
          prev.map((s) => (s._id === school._id ? { ...s, status: nextStatus } : s))
        );
      }
    } catch {
      // Ignore transient error
    }
  };

  const totals = schools.reduce(
    (acc, s) => {
      acc.schools += 1;
      if (s.status === 'active') acc.active += 1;
      acc.students += s.stats?.studentCount || 0;
      acc.enquiries += s.stats?.enquiryCount || 0;
      return acc;
    },
    { schools: 0, active: 0, students: 0, enquiries: 0 }
  );

  return (
    <div className="min-h-screen bg-[#F3F6FB] text-slate-800 pb-20 md:pb-0">
      {/* Top Bar (Matches ShalaOne Main Landing Page Header) */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-lg border-b border-slate-200/80 pt-[env(safe-area-inset-top)]">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 h-14 sm:h-[68px] flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2.5 min-w-0">
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl border border-slate-200/90 shadow-xs bg-white overflow-hidden flex-shrink-0 flex items-center justify-center">
              <img
                src="/images/shalaone-logo.jpg"
                alt="ShalaOne Logo"
                className="w-full h-full object-cover scale-[1.32]"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-serif font-bold text-base sm:text-xl text-[#1A365D] tracking-tight leading-none">
                  ShalaOne
                </span>
                <span className="text-[11px] sm:text-xs font-bold text-[#D97706] bg-amber-50 border border-amber-200/80 px-2 py-0.5 rounded-full leading-none">
                  ಶಾಲಾ ಒನ್
                </span>
              </div>
              <p className="text-[10px] sm:text-[11px] text-slate-500 font-medium truncate mt-0.5">
                One App for the Entire School
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-2.5 flex-shrink-0">
            <Link
              to="/"
              className="text-xs font-semibold text-slate-600 hover:text-[#1A365D] hidden sm:inline"
            >
              View Directory
            </Link>
            <button
              type="button"
              onClick={() => {
                logout();
                navigate('/');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-xs transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {successBanner && (
          <div className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
              <span>{successBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setSuccessBanner('')}
              className="text-emerald-700 hover:text-emerald-900"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
              <span>TOTAL SCHOOLS</span>
              <Building2 className="w-4 h-4 text-[#1A365D]" />
            </div>
            <div className="text-3xl font-bold text-[#1A365D] mt-2">{totals.schools}</div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
              <span>ACTIVE TENANTS</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-3xl font-bold text-emerald-700 mt-2">{totals.active}</div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
              <span>TOTAL STUDENTS</span>
              <GraduationCap className="w-4 h-4 text-[#D97706]" />
            </div>
            <div className="text-3xl font-bold text-[#1A365D] mt-2">{totals.students}</div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
              <span>ADMISSION ENQUIRIES</span>
              <MessageSquare className="w-4 h-4 text-sky-600" />
            </div>
            <div className="text-3xl font-bold text-[#1A365D] mt-2">{totals.enquiries}</div>
          </div>
        </div>

        {/* Schools List Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="font-serif text-xl font-bold text-[#1A365D]">
              Onboarded School Tenants
            </h2>
            <p className="text-xs text-slate-500">
              Each tenant has isolated Students, Fees, Attendance, Notices, and CMS branding.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#D97706] hover:bg-amber-700 text-white text-sm font-semibold shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Add New School</span>
          </button>
        </div>

        {error && (
          <div className="mb-5 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
            {error}
          </div>
        )}

        {/* Schools Table */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          {loading ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Loading onboarded schools...
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-3.5 px-4">School</th>
                    <th className="py-3.5 px-4">Slug / Code</th>
                    <th className="py-3.5 px-4">Theme</th>
                    <th className="py-3.5 px-4">Metrics</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {schools.map((s) => (
                    <tr key={s._id} className="hover:bg-slate-50/80">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={s.branding?.logoUrl || '/images/logo.jpg'}
                            alt={s.name}
                            className="w-10 h-10 rounded-lg object-cover border border-slate-200"
                            onError={(e) => {
                              e.currentTarget.src = '/images/logo.jpg';
                            }}
                          />
                          <div>
                            <div className="font-semibold text-[#1A365D]">{s.name}</div>
                            <div className="text-xs text-slate-500">
                              {s.district || 'Karnataka'} • {s.phone}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-mono text-xs text-slate-700">/school/{s.slug}</div>
                        <div className="text-[11px] font-semibold text-slate-500">{s.schoolCode}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="w-5 h-5 rounded-full border border-slate-200"
                            style={{ backgroundColor: s.theme?.primaryColor || '#1A365D' }}
                            title="Primary"
                          />
                          <span
                            className="w-5 h-5 rounded-full border border-slate-200"
                            style={{ backgroundColor: s.theme?.accentColor || '#D97706' }}
                            title="Accent"
                          />
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600">
                        <div>{s.stats?.studentCount || 0} Students</div>
                        <div>{s.stats?.staffCount || 0} Staff • {s.stats?.enquiryCount || 0} Enquiries</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
                            s.status === 'active'
                              ? 'bg-emerald-50 text-emerald-700'
                              : s.status === 'trial'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-red-50 text-red-700'
                          }`}
                        >
                          {s.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(s)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-xs font-semibold text-amber-900 cursor-pointer"
                        >
                          <Palette className="w-3.5 h-3.5 text-[#D97706]" />
                          <span>Edit Theme</span>
                        </button>
                        <Link
                          to={`/school/${s.slug}`}
                          target="_blank"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-[#1A365D]"
                        >
                          <span>Launch</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                        {s.slug !== 'kes-khanatti' && (
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(s)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700"
                          >
                            {s.status === 'active' ? (
                              <>
                                <PauseCircle className="w-3.5 h-3.5 text-amber-600" />
                                Suspend
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                Activate
                              </>
                            )}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      {/* + Add New School Wizard Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-4xl w-full max-h-[92vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white z-10">
              <div className="flex items-center gap-2.5">
                <Building2 className="w-5 h-5 text-[#D97706]" />
                <h3 className="font-serif font-bold text-lg text-[#1A365D]">
                  Onboard New School Tenant
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSchool} className="p-6 space-y-5">
              {modalError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  <span>{modalError}</span>
                </div>
              )}

              {/* Clone Toggle */}
              <label className="flex items-start gap-3 p-3.5 rounded-xl bg-amber-50 border border-amber-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.cloneDefaultTemplate}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, cloneDefaultTemplate: e.target.checked }))
                  }
                  className="mt-1 w-4 h-4 accent-[#1A365D]"
                />
                <div>
                  <div className="text-sm font-bold text-[#1A365D] flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[#D97706]" />
                    Clone Default KES Website &amp; ERP Template
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Deep-clones hero slides, About Us, Leadership placeholders, Campus Life gallery, and Fee Heads so the new school is ready in 1 click.
                  </p>
                </div>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    School Name (English) *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    placeholder="e.g. Vidya Niketan Public School"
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
                    placeholder="ಉದಾ: ವಿದ್ಯಾನಿಕೇತನ ಪಬ್ಲಿಕ್ ಶಾಲೆ"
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
                    placeholder="e.g. Gokak Education Trust"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    District / City *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.district}
                    onChange={(e) => setForm((p) => ({ ...p, district: e.target.value }))}
                    placeholder="e.g. Gokak, Belagavi"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    URL Slug (/school/slug) *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.slug}
                    onChange={(e) => {
                      setSlugEditedManually(true);
                      setForm((p) => ({ ...p, slug: slugify(e.target.value) }));
                    }}
                    placeholder="vidya-niketan-gokak"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    School Code *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.schoolCode}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, schoolCode: e.target.value.toUpperCase() }))
                    }
                    placeholder="VIDYA_NIKETAN"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Official Phone *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.phone}
                    onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="+91 98765 43210"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    WhatsApp Number (for wa.me)
                  </label>
                  <input
                    type="text"
                    value={form.whatsappNumber}
                    onChange={(e) => setForm((p) => ({ ...p, whatsappNumber: e.target.value }))}
                    placeholder="919876543210"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              {/* Brand & Website Theme Picker */}
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      School Logo URL
                    </label>
                    <input
                      type="text"
                      value={form.logoUrl}
                      onChange={(e) => setForm((p) => ({ ...p, logoUrl: e.target.value }))}
                      placeholder="/images/logo.jpg"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Authorized Signatory Name
                    </label>
                    <input
                      type="text"
                      value={form.signatoryName}
                      onChange={(e) => setForm((p) => ({ ...p, signatoryName: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                </div>

                <SchoolThemePicker
                  value={form.theme}
                  onChange={(nextTheme) => setForm((p) => ({ ...p, theme: nextTheme }))}
                  logoUrl={form.logoUrl}
                  schoolName={form.name || 'New School Name'}
                  regNo={form.regNo || `ESTD. ${form.estdYear || '2026'}`}
                />
              </div>

              {/* Initial School Admin Credentials */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-[#1A365D] flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-[#D97706]" />
                  Initial School Admin Login
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    value={form.adminFullName}
                    onChange={(e) => setForm((p) => ({ ...p, adminFullName: e.target.value }))}
                    placeholder="Admin Full Name"
                    className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  />
                  <input
                    type="email"
                    required
                    value={form.adminEmail}
                    onChange={(e) => setForm((p) => ({ ...p, adminEmail: e.target.value }))}
                    placeholder="admin@school.com *"
                    className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  />
                  <input
                    type="password"
                    required
                    value={form.adminPassword}
                    onChange={(e) => setForm((p) => ({ ...p, adminPassword: e.target.value }))}
                    placeholder="Initial Password *"
                    className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-5 py-2.5 rounded-xl bg-[#1A365D] hover:bg-[#0F2342] disabled:opacity-60 text-white text-sm font-semibold shadow-sm"
                >
                  {creating ? 'Provisioning Tenant...' : 'Create School & Admin'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit School & Brand Theme Modal */}
      {editingSchool && editForm && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-4xl w-full max-h-[92vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white z-10">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={editForm.logoUrl || '/images/logo.jpg'}
                  alt={editForm.name}
                  className="w-10 h-10 rounded-full object-contain border border-slate-200 bg-white p-0.5 flex-shrink-0"
                />
                <div className="min-w-0">
                  <h3 className="font-serif font-bold text-lg text-[#1A365D] truncate">
                    Edit School &amp; Brand Theme
                  </h3>
                  <p className="text-xs text-slate-500 truncate">
                    {editingSchool.name} • Tenant ID: <span className="font-mono">{editingSchool.slug}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingSchool(null);
                  setEditForm(null);
                }}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditSchool} className="p-6 space-y-5">
              {editError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{editError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    School Name (English) *
                  </label>
                  <input
                    type="text"
                    required
                    value={editForm.name}
                    onChange={(e) => setEditForm((p) => ({ ...p, name: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    School Name (Kannada)
                  </label>
                  <input
                    type="text"
                    value={editForm.nameKn}
                    onChange={(e) => setEditForm((p) => ({ ...p, nameKn: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Society / Trust Name
                  </label>
                  <input
                    type="text"
                    value={editForm.societyName}
                    onChange={(e) => setEditForm((p) => ({ ...p, societyName: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Phone / Office Number
                  </label>
                  <input
                    type="text"
                    value={editForm.phone}
                    onChange={(e) => setEditForm((p) => ({ ...p, phone: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <SchoolThemePicker
                value={editForm.theme}
                onChange={(nextTheme) => setEditForm((p) => ({ ...p, theme: nextTheme }))}
                logoUrl={editForm.logoUrl}
                schoolName={editForm.name}
                regNo={editForm.regNo || `ESTD. ${editForm.estdYear || '2026'}`}
              />

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    setEditingSchool(null);
                    setEditForm(null);
                  }}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#D97706] hover:bg-amber-700 disabled:opacity-60 text-white text-sm font-semibold shadow-sm cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{savingEdit ? 'Saving...' : 'Save School & Theme'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <BackToTopButton />

      {/* Mobile PWA Bottom Navigation Bar */}
      <nav
        aria-label="Super Admin Mobile Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgba(15,23,42,0.06)]"
      >
        <div className="grid grid-cols-4 h-16 text-[10.5px] font-semibold">
          <Link
            to="/"
            className="flex flex-col items-center justify-center gap-1 text-slate-500 hover:text-[#1A365D]"
          >
            <Home className="w-5 h-5" />
            <span>Home</span>
            <span className="w-1.5 h-1.5 rounded-full bg-transparent" />
          </Link>
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex flex-col items-center justify-center gap-1 text-[#1A365D] font-bold"
          >
            <Building2 className="w-5 h-5 text-[#D97706]" />
            <span>Schools</span>
            <span className="w-1.5 h-1.5 rounded-full bg-[#D97706]" />
          </button>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="flex flex-col items-center justify-center gap-1 text-slate-500 hover:text-[#1A365D]"
          >
            <Plus className="w-5 h-5" />
            <span>Add School</span>
            <span className="w-1.5 h-1.5 rounded-full bg-transparent" />
          </button>
          <button
            type="button"
            onClick={() => {
              logout();
              navigate('/');
            }}
            className="flex flex-col items-center justify-center gap-1 text-rose-600 hover:text-rose-700"
          >
            <LogOut className="w-5 h-5" />
            <span>Logout</span>
            <span className="w-1.5 h-1.5 rounded-full bg-transparent" />
          </button>
        </div>
      </nav>
    </div>
  );
}

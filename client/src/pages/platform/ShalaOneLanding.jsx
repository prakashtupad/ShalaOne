import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  ShieldCheck,
  ArrowRight,
  Globe,
  Smartphone,
  MapPin,
  Sparkles,
  CheckCircle2,
  Receipt,
  BookOpen,
  Building2,
  ChevronRight,
  Lock,
  Layers,
  Home,
} from 'lucide-react';
import { resetToDefaultTheme } from '../../utils/tenantTheme';
import { useLanguage } from '../../context/LanguageContext';
import LanguageToggle from '../../components/LanguageToggle';
import BackToTopButton from '../../components/BackToTopButton';

const PLATFORM_MODULES = [
  {
    title: 'Bilingual Website',
    titleKn: 'ದ್ವಿಭಾಷಾ ವೆಬ್‌ಸೈಟ್',
    shortDesc: 'EN | ಕನ್ನಡ CMS, notices, gallery, dynamic announcements & WhatsApp enquiry.',
    shortDescKn: 'EN | ಕನ್ನಡ CMS, ಸೂಚನೆಗಳು, ಗ್ಯಾಲರಿ, ಪ್ರಕಟಣೆಗಳು ಮತ್ತು WhatsApp ವಿಚಾರಣೆ.',
    badge: 'Live CMS',
    badgeKn: 'ಲೈವ್ CMS',
    badgeStyle: 'bg-sky-100/80 text-sky-700',
    icon: Globe,
    iconBg: 'bg-sky-50 text-sky-600 border-sky-100',
  },
  {
    title: 'Fee & Receipt ERP',
    titleKn: 'ಶುಲ್ಕ ಮತ್ತು ರಸೀದಿ ERP',
    shortDesc: 'Tuition & van ledger, digital receipts with authorized seal & signature.',
    shortDescKn: 'ಬೋಧನಾ ಮತ್ತು ವಾಹನ ಶುಲ್ಕ ಖಾತೆ, ಅಧಿಕೃತ ಮುದ್ರೆ ಮತ್ತು ಸಹಿಯೊಂದಿಗೆ ಡಿಜಿಟಲ್ ರಸೀದಿ.',
    badge: 'Automated',
    badgeKn: 'ಸ್ವಯಂಚಾಲಿತ',
    badgeStyle: 'bg-amber-100/80 text-amber-800',
    icon: Receipt,
    iconBg: 'bg-amber-50 text-[#D97706] border-amber-100',
  },
  {
    title: 'Parent & Sibling PWA',
    titleKn: 'ಪೋಷಕರ ಮತ್ತು ವಿದ್ಯಾರ್ಥಿ ಆ್ಯಪ್',
    shortDesc: 'Multi-child switcher, homework diary, live van tracking & push alerts.',
    shortDescKn: 'ಬಹು-ಮಕ್ಕಳ ಆಯ್ಕೆ, ಮನೆಕೆಲಸ ಡೈರಿ, ಶಾಲಾ ವಾಹನ ಮಾಹಿತಿ ಮತ್ತು ಸೂಚನೆಗಳು.',
    badge: 'Installable PWA',
    badgeKn: 'ಮೊಬೈಲ್ ಆ್ಯಪ್',
    badgeStyle: 'bg-indigo-100/80 text-indigo-700',
    icon: Smartphone,
    iconBg: 'bg-indigo-50 text-[#1A365D] border-indigo-100',
  },
  {
    title: 'Teacher Classroom App',
    titleKn: 'ಶಿಕ್ಷಕರ ತರಗತಿ ಆ್ಯಪ್',
    shortDesc: '1-tap attendance, homework, exam marks & class notices.',
    shortDescKn: '1-ಟ್ಯಾಪ್ ಹಾಜರಾತಿ, ಮನೆಕೆಲಸ, ಪರೀಕ್ಷಾ ಅಂಕಗಳು ಮತ್ತು ತರಗತಿ ಸೂಚನೆಗಳು.',
    badge: 'Mobile-First',
    badgeKn: 'ಮೊಬೈಲ್ ಸ್ನೇಹಿ',
    badgeStyle: 'bg-emerald-100/80 text-emerald-700',
    icon: BookOpen,
    iconBg: 'bg-emerald-50 text-emerald-600 border-emerald-100',
  },
];

export default function ShalaOneLanding() {
  const navigate = useNavigate();
  const { language } = useLanguage();
  const isKn = language === 'kn';
  const [schools, setSchools] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSlug, setSelectedSlug] = useState('');
  const [activeBottomTab, setActiveBottomTab] = useState('home');

  const lastSchoolSlug = useMemo(() => {
    try {
      return localStorage.getItem('shalaone_last_school') || '';
    } catch {
      return '';
    }
  }, []);

  useEffect(() => {
    resetToDefaultTheme();
    document.title = 'ShalaOne (ಶಾಲಾ ಒನ್) — One App for the Entire School';

    fetch('/api/public/schools')
      .then((r) => r.json())
      .then((json) => {
        if (json?.success && Array.isArray(json.data)) {
          setSchools(json.data);
          if (json.data.length > 0) {
            const preferred =
              json.data.find((s) => s.slug === lastSchoolSlug) || json.data[0];
            setSelectedSlug(preferred.slug);
          }
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [lastSchoolSlug]);

  const filteredSchools = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return schools;
    return schools.filter(
      (s) =>
        s.name?.toLowerCase().includes(q) ||
        s.nameKn?.toLowerCase().includes(q) ||
        s.district?.toLowerCase().includes(q) ||
        s.societyName?.toLowerCase().includes(q) ||
        s.schoolCode?.toLowerCase().includes(q) ||
        s.slug?.toLowerCase().includes(q)
    );
  }, [schools, searchQuery]);

  const isSearching = searchQuery.trim().length > 0;
  const displayedSchools = useMemo(
    () => (isSearching ? filteredSchools : filteredSchools.slice(0, 3)),
    [isSearching, filteredSchools]
  );

  const activeSchool = useMemo(() => {
    if (filteredSchools.length === 0) return null;
    return filteredSchools.find((s) => s.slug === selectedSlug) || filteredSchools[0];
  }, [filteredSchools, selectedSlug]);

  const handleOpenSchool = (slug, pathSuffix = '') => {
    if (!slug) return;
    try {
      localStorage.setItem('shalaone_last_school', slug);
    } catch {
      // Ignore storage errors
    }
    navigate(`/school/${slug}${pathSuffix}`);
  };

  return (
    <div className="min-h-screen bg-[#F3F6FB] text-slate-800 flex flex-col pb-16 md:pb-0 selection:bg-amber-100 selection:text-[#1A365D]">
      {/* Sticky Modern SaaS & PWA Header */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-lg border-b border-slate-200/80 pt-[env(safe-area-inset-top)]">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 h-14 sm:h-[68px] flex items-center justify-between gap-3">
          {/* Logo + ShalaOne (ಶಾಲಾ ಒನ್) Text */}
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
                {isKn ? 'ಸಂಪೂರ್ಣ ಶಾಲೆಗಾಗಿ ಒಂದೇ ಆ್ಯಪ್' : 'One App for the Entire School'}
              </p>
            </div>
          </Link>

          {/* Desktop Center Nav */}
          <nav className="hidden lg:flex items-center gap-7 text-xs font-semibold text-slate-600">
            <a href="#directory" className="hover:text-[#1A365D] transition-colors">
              {isKn ? 'ಶಾಲೆಗಳ ಪಟ್ಟಿ' : 'Schools Directory'}
            </a>
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <LanguageToggle compact />
            <Link
              to="/super-admin/login"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[#1A365D] text-xs font-semibold shadow-xs transition-colors"
            >
              <ShieldCheck className="w-4 h-4 text-[#D97706]" />
              <span className="hidden sm:inline">{isKn ? 'ಸೂಪರ್ ಅಡ್ಮಿನ್' : 'Super Admin'}</span>
              <span className="sm:hidden">{isKn ? 'ಅಡ್ಮಿನ್' : 'Admin'}</span>
            </Link>
            <Link
              to="/super-admin/login"
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D97706] hover:bg-amber-700 text-white text-xs font-semibold shadow-sm transition-colors"
            >
              <span>{isKn ? 'ಶಾಲೆ ನೋಂದಣಿ' : 'Onboard School'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-grow">
        {/* Hero Container Card */}
        <section className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-3 sm:pt-6 pb-6">
          <div className="relative rounded-2xl sm:rounded-3xl overflow-hidden bg-gradient-to-br from-[#0B1E3B] via-[#173561] to-[#5D3D13] text-white shadow-xl border border-white/10">
            <div className="absolute inset-0 opacity-15 pointer-events-none bg-[radial-gradient(#F59E0B_1px,transparent_1px)] [background-size:20px_20px]" />

            <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-6 p-4 sm:p-8 lg:p-10 items-center">
              {/* Left Column: Headline + Elevated School Selector Card */}
              <div className="lg:col-span-7 space-y-4 sm:space-y-5">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-amber-400/30 text-amber-300 text-[10px] sm:text-xs font-bold tracking-wider uppercase">
                  <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                  <span>
                    {isKn
                      ? 'ವೆಬ್‌ಸೈಟ್ + ERP + ಪೋಷಕರ ಮತ್ತು ಶಿಕ್ಷಕರ ಆ್ಯಪ್'
                      : 'Website + ERP + Parent & Teacher PWA'}
                  </span>
                </div>

                <div>
                  <h1 className="font-serif text-xl sm:text-4xl lg:text-[40px] font-bold tracking-tight leading-snug sm:leading-[1.15]">
                    {isKn
                      ? 'ಸಂಪೂರ್ಣ ಶಾಲಾ ವ್ಯವಸ್ಥೆಗೆ ಒಂದೇ ಡಿಜಿಟಲ್ ಆ್ಯಪ್'
                      : 'One App for the Entire School Ecosystem'}
                  </h1>
                  <p className="mt-1.5 sm:mt-2.5 text-xs sm:text-base text-slate-200 max-w-xl leading-relaxed">
                    {isKn
                      ? 'ನಿಮ್ಮ ದ್ವಿಭಾಷಾ ಶಾಲಾ ವೆಬ್‌ಸೈಟ್ (EN | ಕನ್ನಡ), ಡಿಜಿಟಲ್ ಮುದ್ರೆಯೊಂದಿಗೆ ಶುಲ್ಕ ಮತ್ತು ಪ್ರವೇಶ ERP ಹಾಗೂ ಮೊಬೈಲ್ ಆ್ಯಪ್ ಅನ್ನು 60 ಸೆಕೆಂಡುಗಳಲ್ಲಿ ಪ್ರಾರಂಭಿಸಿ.'
                      : 'Launch your bilingual school website (EN | ಕನ್ನಡ), fee & admission ERP with digital seal, and mobile PWA in 60 seconds.'}
                  </p>
                </div>

                {/* Elevated White "Select Your School Portal" Card */}
                <div className="bg-white text-slate-800 rounded-2xl shadow-xl border border-slate-200/90 p-3.5 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="font-bold text-sm sm:text-base text-[#1A365D]">
                        {isKn ? 'ನಿಮ್ಮ ಶಾಲಾ ಪೋರ್ಟಲ್ ಆಯ್ಕೆಮಾಡಿ' : 'Select Your School Portal'}
                      </h2>
                      <p className="text-[10.5px] sm:text-xs text-slate-500">
                        {isKn
                          ? 'ವೆಬ್‌ಸೈಟ್, ERP ಮತ್ತು ಪೋಷಕರ ಆ್ಯಪ್ ತೆರೆಯಲು ಶಾಲೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ'
                          : 'Tap a school to open its website, ERP & parent app'}
                      </p>
                    </div>
                    <span className="text-[10.5px] font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex-shrink-0">
                      {loading ? '...' : isKn ? `${schools.length} ಸಕ್ರಿಯ` : `${schools.length} Live`}
                    </span>
                  </div>

                  {/* Search Input */}
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="school-portal-search"
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={
                        isKn
                          ? 'ಶಾಲೆಯ ಹೆಸರು, ಜಿಲ್ಲೆ ಅಥವಾ ಕೋಡ್ ಹುಡುಕಿ...'
                          : 'Search school name, ಕನ್ನಡ, district, or code...'
                      }
                      className="w-full pl-9 pr-3.5 py-2 sm:py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#1A365D] transition-colors"
                    />
                  </div>

                  {/* Selectable School List (max 3 shown by default; search to find more) */}
                  <div className="shalaone-dropdown-menu max-h-60 overflow-y-auto overscroll-contain divide-y divide-slate-100 border border-slate-100 rounded-xl">
                    {loading ? (
                      <div className="p-4 text-center text-xs text-slate-500">
                        {isKn ? 'ನೋಂದಾಯಿತ ಶಾಲೆಗಳನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ...' : 'Loading registered schools...'}
                      </div>
                    ) : displayedSchools.length === 0 ? (
                      <div className="p-4 text-center text-xs text-slate-500">
                        {isKn
                          ? `“${searchQuery}” ಗೆ ಯಾವುದೇ ಶಾಲೆಗಳು ಕಂಡುಬಂದಿಲ್ಲ.`
                          : `No schools match “${searchQuery}”.`}
                      </div>
                    ) : (
                      displayedSchools.map((s) => {
                        const isSelected = activeSchool?.slug === s.slug;
                        return (
                          <button
                            key={s._id || s.slug}
                            type="button"
                            onClick={() => setSelectedSlug(s.slug)}
                            onDoubleClick={() => handleOpenSchool(s.slug)}
                            className={`w-full px-3 py-2.5 flex items-center justify-between gap-2.5 text-left transition-colors ${
                              isSelected
                                ? 'bg-amber-50/90 border-l-4 border-l-[#D97706]'
                                : 'hover:bg-slate-50'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <img
                                src={s.branding?.logoUrl || '/images/logo.jpg'}
                                alt={s.name}
                                className="w-9 h-9 rounded-full object-cover border border-slate-200 bg-white flex-shrink-0"
                                onError={(e) => {
                                  e.currentTarget.src = '/images/logo.jpg';
                                }}
                              />
                              <div className="min-w-0">
                                <div className="font-semibold text-xs sm:text-sm text-[#1A365D] truncate">
                                  {isKn && s.nameKn ? s.nameKn : s.name}
                                </div>
                                <div className="text-[10.5px] text-slate-500 truncate">
                                  {s.district || 'Belagavi'} • {s.schoolCode}
                                </div>
                              </div>
                            </div>
                            <span
                              className={`w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 ${
                                isSelected
                                  ? 'bg-[#D97706] text-white'
                                  : 'border border-slate-300 bg-white'
                              }`}
                            >
                              {isSelected && <CheckCircle2 className="w-3.5 h-3.5" />}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>

                  {/* Search hint when more than 3 schools exist */}
                  {!isSearching && schools.length > 3 && (
                    <p className="text-[11px] text-slate-500 text-center">
                      {isKn
                        ? `ಒಟ್ಟು ${schools.length} ಶಾಲೆಗಳಲ್ಲಿ ಮೊದಲ 3 ತೋರಿಸಲಾಗುತ್ತಿದೆ — ಉಳಿದ ಶಾಲೆಗಳಿಗೆ ಹುಡುಕಿ.`
                        : `Showing top 3 of ${schools.length} schools — type in the search box to find more.`}
                    </p>
                  )}

                  {/* Dual Action Row (Disabled when no matching school) */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <button
                      type="button"
                      disabled={!activeSchool}
                      onClick={() => handleOpenSchool(activeSchool?.slug)}
                      className="sm:col-span-8 py-2.5 sm:py-3 px-4 rounded-xl bg-[#D97706] hover:bg-amber-700 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-[#D97706] text-white font-semibold text-xs sm:text-sm shadow-md inline-flex items-center justify-center gap-1.5 transition-all active:scale-[0.99]"
                    >
                      <span>{isKn ? 'ಶಾಲಾ ವೆಬ್‌ಸೈಟ್ ತೆರೆಯಿರಿ' : 'Open School Website'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={!activeSchool}
                      onClick={() => handleOpenSchool(activeSchool?.slug, '/portal/login')}
                      className="sm:col-span-4 py-2.5 sm:py-3 px-3 rounded-xl bg-[#1A365D] hover:bg-[#0F2342] disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-[#1A365D] text-white font-semibold text-xs sm:text-sm shadow-sm inline-flex items-center justify-center gap-1.5 transition-all"
                    >
                      <Lock className="w-3.5 h-3.5 text-amber-300" />
                      <span>{isKn ? 'ಪೋರ್ಟಲ್ ಲಾಗಿನ್' : 'Portal Login'}</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Right Column: Live Desktop + Mobile PWA Preview Mockup (Desktop/Tablet) */}
              <div className="hidden lg:block lg:col-span-5 relative">
                <div className="relative mx-auto max-w-md">
                  <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden text-slate-800">
                    <div className="bg-slate-100 px-3 py-2 flex items-center gap-1.5 border-b border-slate-200">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                      <span className="ml-2 text-[10px] font-mono text-slate-500 truncate">
                        shalaone.app/school/{activeSchool?.slug || 'kes-khanatti'}
                      </span>
                    </div>
                    <div className="p-3 bg-white flex items-center justify-between border-b border-slate-100">
                      <div className="flex items-center gap-2 min-w-0">
                        <img
                          src={activeSchool?.branding?.logoUrl || '/images/logo.jpg'}
                          alt="School Crest"
                          className="w-7 h-7 rounded-full object-cover border border-[#D97706]"
                        />
                        <div className="min-w-0">
                          <div className="text-[11px] font-bold text-[#1A365D] truncate">
                            {activeSchool?.name || 'Shri Siddharoodha EMS'}
                          </div>
                          <div className="text-[9px] text-slate-500">
                            {activeSchool?.district || 'Khanatti, Belagavi'}
                          </div>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-[#D97706] text-white text-[9px] font-bold">
                        EN | ಕನ್ನಡ
                      </span>
                    </div>
                    <div className="relative h-44 bg-gradient-to-r from-[#1A365D] to-[#2B5088] p-4 flex flex-col justify-center">
                      <span className="text-[9px] uppercase tracking-wider text-amber-300 font-bold">
                        Admissions Open 2026–27
                      </span>
                      <div className="font-serif text-lg font-bold text-white leading-snug mt-1 max-w-[190px]">
                        Quality English Medium Education
                      </div>
                      <span className="mt-3 inline-flex w-fit px-2.5 py-1 rounded-lg bg-[#D97706] text-white text-[10px] font-semibold">
                        Enquire Now →
                      </span>
                    </div>
                  </div>

                  {/* Overlapping Mobile PWA Phone Card */}
                  <div className="w-48 bg-slate-900 rounded-[26px] p-2 shadow-2xl border-2 border-slate-700 absolute -bottom-6 -right-3">
                    <div className="bg-white rounded-[20px] overflow-hidden text-slate-800">
                      <div className="bg-[#1A365D] text-white px-3 py-2.5 flex items-center gap-2">
                        <div className="w-6 h-6 rounded-md bg-white overflow-hidden flex-shrink-0">
                          <img
                            src="/images/shalaone-logo.jpg"
                            alt="ShalaOne"
                            className="w-full h-full object-cover scale-[1.32]"
                          />
                        </div>
                        <div>
                          <div className="text-[10px] font-bold leading-none">
                            ShalaOne (ಶಾಲಾ ಒನ್)
                          </div>
                          <div className="text-[8px] text-amber-300 mt-0.5">
                            Parent &amp; Teacher PWA
                          </div>
                        </div>
                      </div>
                      <div className="p-2.5 space-y-2">
                        <div className="grid grid-cols-2 gap-1.5 text-[9px] font-semibold text-center">
                          <div className="p-2 rounded-lg bg-slate-50 border border-slate-100 text-[#1A365D]">
                            Fee Receipt
                          </div>
                          <div className="p-2 rounded-lg bg-slate-50 border border-slate-100 text-[#1A365D]">
                            School Van
                          </div>
                          <div className="p-2 rounded-lg bg-slate-50 border border-slate-100 text-[#1A365D]">
                            Homework
                          </div>
                          <div className="p-2 rounded-lg bg-slate-50 border border-slate-100 text-[#1A365D]">
                            Report Card
                          </div>
                        </div>
                        <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                          <div className="text-[8.5px] leading-tight">
                            <div className="font-bold text-emerald-800">Fee Paid &amp; Verified</div>
                            <div className="text-emerald-700">Official Seal &amp; Signature</div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Compact 2x2 Bento Grid on Mobile / 4-Col on Desktop */}
        <section id="modules" className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pb-7">
          <div className="flex items-center justify-between mb-3 px-0.5">
            <h2 className="font-serif text-base sm:text-xl font-bold text-[#1A365D]">
              {isKn ? 'ಪ್ಲಾಟ್‌ಫಾರ್ಮ್ ವೈಶಿಷ್ಟ್ಯಗಳು' : 'Platform Capabilities'}
            </h2>
            <span className="text-[11px] font-semibold text-slate-500">
              {isKn ? 'ಮೊಬೈಲ್ ಆ್ಯಪ್ ಮತ್ತು ಡೆಸ್ಕ್‌ಟಾಪ್ ಸಿದ್ಧ' : 'PWA & Desktop Ready'}
            </span>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {PLATFORM_MODULES.map((mod) => {
              const Icon = mod.icon;
              return (
                <div
                  key={mod.title}
                  className="bg-white rounded-2xl border border-slate-200/80 p-3.5 sm:p-5 shadow-[0_2px_12px_rgba(15,23,42,0.04)] hover:shadow-md transition-all flex flex-col justify-between"
                >
                  <div>
                    <div
                      className={`w-10 h-10 rounded-xl border flex items-center justify-center mb-3 ${mod.iconBg}`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="font-bold text-[13px] sm:text-sm text-[#1A365D] leading-snug">
                      {isKn ? mod.titleKn : mod.title}
                    </h3>
                    <p className="text-[11px] sm:text-xs text-slate-600 mt-1.5 leading-relaxed">
                      {isKn ? mod.shortDescKn : mod.shortDesc}
                    </p>
                  </div>
                  <div className="mt-3.5">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold ${mod.badgeStyle}`}
                    >
                      {isKn ? mod.badgeKn : mod.badge}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Active School Portals Directory */}
        <section id="directory" className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pb-10">
          <div className="flex items-center justify-between mb-3 px-0.5">
            <div>
              <h2 className="font-serif text-base sm:text-xl font-bold text-[#1A365D]">
                {isKn ? 'ನೋಂದಾಯಿತ ಶಾಲಾ ಪೋರ್ಟಲ್‌ಗಳು' : 'Registered School Portals'}
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-500">
                {isKn
                  ? 'ಪ್ರತಿ ಶಾಲೆಗೂ ತನ್ನದೇ ಆದ ಪ್ರತ್ಯೇಕ ವೆಬ್‌ಸೈಟ್, ERP ಮತ್ತು ಮೊಬೈಲ್ ಆ್ಯಪ್ ಇದೆ'
                  : 'Each school has its own isolated website, ERP, and mobile app'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
            {schools.map((s) => (
              <div
                key={s._id || s.slug}
                className="bg-white rounded-2xl border border-slate-200/90 shadow-xs hover:shadow-md transition-all p-4 sm:p-5 flex flex-col justify-between"
              >
                <div className="flex items-start gap-3">
                  <img
                    src={s.branding?.logoUrl || '/images/logo.jpg'}
                    alt={s.name}
                    className="w-12 h-12 rounded-xl object-cover border border-slate-200 flex-shrink-0 bg-white"
                    onError={(e) => {
                      e.currentTarget.src = '/images/logo.jpg';
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    {s.societyName && (
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[#D97706] truncate">
                        {s.societyName}
                      </p>
                    )}
                    <h3 className="font-serif font-bold text-sm sm:text-base text-[#1A365D] leading-snug">
                      {isKn && s.nameKn ? s.nameKn : s.name}
                    </h3>
                    {isKn ? (
                      <p className="text-xs text-slate-600 mt-0.5 truncate">{s.name}</p>
                    ) : (
                      s.nameKn && (
                        <p className="text-xs text-slate-600 mt-0.5 truncate">{s.nameKn}</p>
                      )
                    )}
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10.5px] text-slate-600">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100">
                        <MapPin className="w-3 h-3 text-[#D97706]" />
                        {s.district || 'Karnataka'}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold">
                        {s.schoolCode}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpenSchool(s.slug)}
                    className="py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-[#1A365D] inline-flex items-center justify-center gap-1 transition-colors"
                  >
                    <span>{isKn ? 'ವೆಬ್‌ಸೈಟ್' : 'Website'}</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                  <Link
                    to={`/school/${s.slug}/portal/login`}
                    className="py-2 px-3 rounded-xl bg-[#1A365D] hover:bg-[#0F2342] text-xs font-semibold text-white inline-flex items-center justify-center gap-1 transition-colors"
                  >
                    <Lock className="w-3 h-3 text-amber-300" />
                    <span>{isKn ? 'ಪೋರ್ಟಲ್ ಲಾಗಿನ್' : 'Portal Login'}</span>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* Desktop Footer */}
      <footer className="hidden md:block bg-[#0B1E3B] text-slate-300 py-6 border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg border border-[#D97706]/50 bg-white overflow-hidden flex-shrink-0">
              <img
                src="/images/shalaone-logo.jpg"
                alt="ShalaOne Logo"
                className="w-full h-full object-cover scale-[1.32]"
              />
            </div>
            <div>
              <div className="text-sm font-serif font-bold text-white">
                ShalaOne <span className="text-amber-400 text-xs">(ಶಾಲಾ ಒನ್)</span>
              </div>
              <div className="text-[10.5px] text-slate-400">
                {isKn ? 'ಸಂಪೂರ್ಣ ಶಾಲೆಗಾಗಿ ಒಂದೇ ಆ್ಯಪ್' : 'One App for the Entire School'}
              </div>
            </div>
          </div>

          <div className="text-[11px] text-slate-400">
            © {new Date().getFullYear()} ShalaOne SaaS •{' '}
            {isKn ? 'ಮಲ್ಟಿ-ಟೆನೆಂಟ್ ಶಾಲಾ ಆಪರೇಟಿಂಗ್ ಸಿಸ್ಟಮ್' : 'Multi-Tenant School Operating System'}
          </div>
        </div>
      </footer>

      {/* Floating Back to Top Button */}
      <BackToTopButton />

      {/* Mobile PWA 4-Tab Bottom Navigation Bar */}
      <nav
        aria-label="ShalaOne Mobile Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgba(15,23,42,0.06)]"
      >
        <div className="grid grid-cols-4 h-16 text-[10.5px] font-semibold">
          <button
            type="button"
            onClick={() => {
              setActiveBottomTab('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`flex flex-col items-center justify-center gap-1 transition-colors ${
              activeBottomTab === 'home'
                ? 'text-[#1A365D] font-bold'
                : 'text-slate-500 hover:text-[#1A365D]'
            }`}
          >
            <Home
              className={`w-5 h-5 ${
                activeBottomTab === 'home' ? 'fill-[#1A365D] text-[#1A365D]' : ''
              }`}
            />
            <span>{isKn ? 'ಮುಖಪುಟ' : 'Home'}</span>
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                activeBottomTab === 'home' ? 'bg-[#D97706]' : 'bg-transparent'
              }`}
            />
          </button>

          <a
            href="#directory"
            onClick={() => setActiveBottomTab('schools')}
            className={`flex flex-col items-center justify-center gap-1 transition-colors ${
              activeBottomTab === 'schools'
                ? 'text-[#1A365D] font-bold'
                : 'text-slate-500 hover:text-[#1A365D]'
            }`}
          >
            <Building2 className="w-5 h-5" />
            <span>{isKn ? 'ಶಾಲೆಗಳು' : 'Schools'}</span>
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                activeBottomTab === 'schools' ? 'bg-[#D97706]' : 'bg-transparent'
              }`}
            />
          </a>

          <a
            href="#modules"
            onClick={() => setActiveBottomTab('features')}
            className={`flex flex-col items-center justify-center gap-1 transition-colors ${
              activeBottomTab === 'features'
                ? 'text-[#1A365D] font-bold'
                : 'text-slate-500 hover:text-[#1A365D]'
            }`}
          >
            <Layers className="w-5 h-5" />
            <span>{isKn ? 'ವೈಶಿಷ್ಟ್ಯಗಳು' : 'Features'}</span>
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                activeBottomTab === 'features' ? 'bg-[#D97706]' : 'bg-transparent'
              }`}
            />
          </a>

          <Link
            to="/super-admin/login"
            className="flex flex-col items-center justify-center gap-1 text-slate-500 hover:text-[#1A365D] transition-colors"
          >
            <ShieldCheck className="w-5 h-5" />
            <span>{isKn ? 'ಸೂಪರ್ ಅಡ್ಮಿನ್' : 'Super Admin'}</span>
            <span className="w-1.5 h-1.5 rounded-full bg-transparent" />
          </Link>
        </div>
      </nav>
    </div>
  );
}

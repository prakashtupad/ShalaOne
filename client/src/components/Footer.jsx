import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { SCHOOL_INFO } from '../constants/schoolData';
import { useLanguage } from '../context/LanguageContext';
import { useTenant } from '../context/TenantContext';

export default function Footer() {
  const { t, language } = useLanguage();
  const { slug, school } = useTenant();
  const location = useLocation();
  const portalLoginTo = location.pathname.startsWith('/s/')
    ? `/s/${slug}/portal/login`
    : '/portal/login';
  const isKes = !slug || slug === 'kes-khanatti';
  const phoneDisplay = school?.phone || SCHOOL_INFO.phoneDisplay;
  const phoneDigits = String(phoneDisplay).replace(/[^0-9+]/g, '');
  const phoneHref = phoneDigits ? `tel:${phoneDigits}` : SCHOOL_INFO.phoneHref;
  const email = school?.email || SCHOOL_INFO.email;
  const officeHours =
    school?.cmsContent?.officeHours ||
    (slug === 'shri-shrinivas-mudalgi'
      ? 'Mon–Sat: 9:45 AM – 4:30 PM'
      : SCHOOL_INFO.officeHours);
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-brand-navyDark text-slate-300 text-xs py-10 border-t border-brand-gold/30">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-8 border-b border-slate-700">
          {/* School summary */}
          <div className="md:col-span-5 space-y-3">
            <div className="flex items-center gap-2.5">
              <img
                src={school?.branding?.logoUrl || SCHOOL_INFO.logoUrl}
                alt={`${school?.name || 'School'} Logo`}
                className="w-10 h-10 rounded-full object-contain border border-brand-gold shadow-sm flex-shrink-0 bg-white p-0.5"
              />
              <div>
                <span className="block text-[10px] text-slate-400 uppercase font-semibold">
                  {school?.societyName || t('common.societyName')} {school?.regNo ? `(${school.regNo})` : `(${SCHOOL_INFO.registrationNo})`}
                </span>
                <h4 className="font-bold text-sm text-white font-serif">
                  {language === 'kn' && school?.nameKn ? school.nameKn : school?.name || t('common.schoolName')}
                </h4>
              </div>
            </div>
            <p className="text-brand-goldSoft font-medium text-xs">
              🌱 {school?.tagline || SCHOOL_INFO.tagline}
            </p>
            <p className="text-slate-400 text-xs leading-relaxed max-w-sm">
              Dedicated to providing character-building, value-based English medium education (
              {school?.cmsContent?.admissionClassesText || `${SCHOOL_INFO.prePrimaryGrades} & Primary`}) in {school?.district || 'Khanatti, Mudalgi Taluk'}.
            </p>
            <div className="text-[11px] text-slate-400">
              {school?.address || 'Village Khanatti, Mudalgi Taluk, Belagavi District, Karnataka - 591312'}
            </div>
          </div>

          {/* Quick Links */}
          <div className="md:col-span-3 space-y-2">
            <h5 className="text-white font-bold text-xs uppercase tracking-wider mb-2">
              {t('footer.quickLinks')}
            </h5>
            <ul className="space-y-1.5">
              <li>
                <a href="#home" className="hover:text-brand-gold transition">
                  {t('nav.home')}
                </a>
              </li>
              <li>
                <a href="#about" className="hover:text-brand-gold transition">
                  {t('nav.about')}
                </a>
              </li>
              <li>
                <a href="#leadership" className="hover:text-brand-gold transition">
                  {t('nav.leadership')}
                </a>
              </li>
              <li>
                <a href="#admissions" className="hover:text-brand-gold transition">
                  {t('nav.admissions')}
                </a>
              </li>
              <li>
                <a href="#campus-life" className="hover:text-brand-gold transition">
                  {t('nav.campusLife')}
                </a>
              </li>
              <li>
                <a href="#news" className="hover:text-brand-gold transition">
                  {t('nav.news')}
                </a>
              </li>
              <li>
                <a href="#contact" className="hover:text-brand-gold transition">
                  {t('nav.contact')}
                </a>
              </li>
              <li className="pt-1">
                <Link
                  to={portalLoginTo}
                  className="inline-flex items-center gap-1.5 text-brand-goldSoft hover:text-brand-gold font-semibold transition"
                >
                  <span>🔒 {t('nav.portalLogin')}</span>
                </Link>
              </li>
            </ul>
          </div>

          {/* Verified Contacts in footer */}
          <div className="md:col-span-4 space-y-2">
            <h5 className="text-white font-bold text-xs uppercase tracking-wider mb-2">
              {t('footer.contactInfo')}
            </h5>
            <p className="text-xs text-slate-300">
              Phone:{' '}
              <a
                href={phoneHref}
                className="placeholder-badge hover:border-white transition"
              >
                {phoneDisplay}
              </a>
            </p>
            <p className="text-xs text-slate-300">
              Email:{' '}
              <a
                href={`mailto:${email}`}
                className="placeholder-badge hover:border-white transition"
              >
                {email}
              </a>
            </p>
            {isKes && (
              <>
                <p className="text-xs text-slate-300">
                  Instagram:{' '}
                  <a
                    href={SCHOOL_INFO.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="placeholder-badge hover:border-white transition"
                  >
                    {SCHOOL_INFO.instagramHandle}
                  </a>
                </p>
                <p className="text-xs text-slate-300">
                  Facebook:{' '}
                  <a
                    href={SCHOOL_INFO.facebookUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="placeholder-badge hover:border-white transition"
                  >
                    Khanatti Education Society
                  </a>
                </p>
              </>
            )}
            <p className="text-xs text-slate-300">
              Office Hours: <span className="placeholder-badge">{officeHours}</span>
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-2">
              <a
                href="#enquiry"
                className="inline-block bg-brand-gold hover:bg-brand-goldLight text-brand-navyDark font-bold px-3 py-1.5 rounded text-xs transition"
              >
                Enquire About Admission
              </a>
              {isKes && (
                <>
                  <a
                    href={SCHOOL_INFO.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 bg-white/10 hover:bg-white/20 text-white font-semibold px-2.5 py-1.5 rounded text-xs border border-white/20 transition"
                  >
                    <span>Instagram</span>
                  </a>
                  <a
                    href={SCHOOL_INFO.facebookUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 bg-white/10 hover:bg-white/20 text-white font-semibold px-2.5 py-1.5 rounded text-xs border border-white/20 transition"
                  >
                    <span>Facebook</span>
                  </a>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Copyright & Note */}
        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between text-[11px] text-slate-400 gap-2 text-center sm:text-left">
          <div>
            © <span id="currentYear">{currentYear}</span> {school?.societyName || "Khanatti Education Society’s"} {school?.name || 'Shri Siddharoodha English Medium School'} ({school?.regNo || SCHOOL_INFO.registrationNo}). All rights reserved.
          </div>
          <div className="flex items-center gap-3">
            <Link to="/" className="text-amber-300 hover:text-amber-200 transition">
              Powered by ShalaOne
            </Link>
            <span className="text-slate-600">•</span>
            <Link to={portalLoginTo} className="text-slate-400 hover:text-brand-gold transition underline underline-offset-2">
              Staff Login
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

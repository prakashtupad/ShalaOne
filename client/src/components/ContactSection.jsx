import React from 'react';
import { SCHOOL_INFO } from '../constants/schoolData';
import { useLanguage } from '../context/LanguageContext';
import { useTenant } from '../context/TenantContext';

export default function ContactSection() {
  const { t } = useLanguage();
  const { slug, school } = useTenant();

  const isKes = !slug || slug === 'kes-khanatti';
  const societyName = school?.societyName || "Khanatti Education Society’s";
  const schoolName = school?.name || 'Shri Siddharoodha English Medium School';
  const regNo = school?.regNo || SCHOOL_INFO.registrationNo;
  const address =
    school?.address ||
    'Khanatti Village, Mudalgi Taluk, Belagavi District, Karnataka - 591312';
  const district = school?.district || 'Khanatti, Mudalgi Taluk';
  const phoneDisplay = school?.phone || SCHOOL_INFO.phoneDisplay;
  const phoneDigits = String(phoneDisplay).replace(/[^0-9+]/g, '');
  const phoneHref = phoneDigits ? `tel:${phoneDigits}` : SCHOOL_INFO.phoneHref;
  const waDigits = String(school?.whatsappNumber || phoneDisplay).replace(/[^0-9]/g, '');
  const whatsappHref = waDigits
    ? `https://wa.me/${waDigits.length === 10 ? `91${waDigits}` : waDigits}`
    : SCHOOL_INFO.whatsappHref;
  const email = school?.email || SCHOOL_INFO.email;
  const officeHours =
    school?.cmsContent?.officeHours ||
    (slug === 'shri-shrinivas-mudalgi'
      ? 'Mon–Sat: 9:45 AM – 4:30 PM'
      : SCHOOL_INFO.officeHours);
  const mapQuery = encodeURIComponent(
    isKes
      ? 'Khanatti,Mudalagi,Belagavi,Karnataka'
      : `${schoolName}, ${address}`
  );
  const mapEmbedUrl = `https://www.google.com/maps?q=${mapQuery}&output=embed`;
  const mapExternalUrl = isKes
    ? SCHOOL_INFO.mapQueryUrl
    : `https://www.google.com/maps/search/?api=1&query=${mapQuery}`;

  return (
    <section id="contact" className="py-12 sm:py-16 bg-brand-cream">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="text-center max-w-xl mx-auto mb-10">
          <span className="text-xs font-semibold text-brand-gold uppercase tracking-wider">
            {t('contact.badge')}
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold font-serif text-brand-navy mt-1">
            {t('contact.heading')}
          </h2>
          <p className="text-sm text-slate-600 mt-2">
            {t('contact.subheading')}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Contact Card */}
          <div className="bg-white rounded-xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <h3 className="font-serif font-bold text-lg text-brand-navy">
                School Office Information
              </h3>
              <span className="text-[11px] font-mono font-semibold text-brand-navy bg-slate-100 px-2.5 py-0.5 rounded border border-slate-200">
                {regNo}
              </span>
            </div>

            <div className="flex items-start gap-3">
              <span className="p-2 rounded bg-slate-100 text-brand-navy font-bold text-sm">📍</span>
              <div>
                <strong className="text-xs uppercase text-slate-500 tracking-wider block">
                  Postal Address
                </strong>
                <p className="text-sm text-slate-700 font-medium">
                  {societyName}
                  <br />
                  {schoolName}
                </p>
                <p className="text-xs text-slate-500 font-mono mt-1">
                  {address}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <span className="p-2 rounded bg-slate-100 text-brand-navy font-bold text-sm">📞</span>
              <div>
                <strong className="text-xs uppercase text-slate-500 tracking-wider block">
                  Phone &amp; WhatsApp Contacts
                </strong>
                <div className="flex flex-wrap items-center gap-2 mt-1">
                  <a
                    href={phoneHref}
                    className="placeholder-badge hover:border-brand-navy transition"
                  >
                    {phoneDisplay}
                  </a>
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-300 text-xs font-semibold hover:bg-emerald-100 transition"
                  >
                    <span>Chat on WhatsApp</span>
                  </a>
                </div>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <span className="p-2 rounded bg-slate-100 text-brand-navy font-bold text-sm">✉️</span>
              <div>
                <strong className="text-xs uppercase text-slate-500 tracking-wider block">
                  Email Address
                </strong>
                <p className="text-sm text-slate-700 font-mono mt-1">
                  <a
                    href={`mailto:${email}`}
                    className="placeholder-badge hover:border-brand-navy transition"
                  >
                    {email}
                  </a>
                </p>
              </div>
            </div>

            {isKes && (
              <div className="flex items-start gap-3">
                <span className="p-2 rounded bg-slate-100 text-brand-navy font-bold text-sm">🌐</span>
                <div>
                  <strong className="text-xs uppercase text-slate-500 tracking-wider block">
                    Official Social Media
                  </strong>
                  <div className="flex flex-wrap items-center gap-2 mt-1">
                    <a
                      href={SCHOOL_INFO.instagramUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="placeholder-badge hover:border-brand-navy transition"
                    >
                      Instagram: {SCHOOL_INFO.instagramHandle}
                    </a>
                    <a
                      href={SCHOOL_INFO.facebookUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="placeholder-badge hover:border-brand-navy transition"
                    >
                      Facebook: Khanatti Education Society
                    </a>
                  </div>
                </div>
              </div>
            )}

            <div className="flex items-start gap-3">
              <span className="p-2 rounded bg-slate-100 text-brand-navy font-bold text-sm">⏰</span>
              <div>
                <strong className="text-xs uppercase text-slate-500 tracking-wider block">
                  Office Hours
                </strong>
                <p className="text-sm text-slate-700 font-mono mt-1">
                  <span className="placeholder-badge">{officeHours}</span>
                </p>
              </div>
            </div>
          </div>

          {/* Map Link Card */}
          <div className="bg-white rounded-xl p-6 sm:p-8 border border-slate-200 shadow-sm flex flex-col justify-between">
            <div>
              <h3 className="font-serif font-bold text-lg text-brand-navy border-b border-slate-100 pb-3 mb-4">
                Location &amp; Map
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 mb-4">
                {schoolName} is located at {address}. Parents and visitors are
                requested to check office timings prior to in-person campus visits.
              </p>

              {/* Embedded Google Map */}
              <div className="w-full aspect-[16/9] bg-slate-100 rounded-lg border border-slate-300 overflow-hidden relative">
                <iframe
                  title={`${schoolName} Location Map`}
                  src={mapEmbedUrl}
                  className="w-full h-full border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3">
              <span className="text-xs text-slate-500 font-mono">
                Location: <span className="placeholder-badge">{district}</span>
              </span>
              <a
                href={mapExternalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-bold text-brand-navy hover:text-brand-gold inline-flex items-center gap-1 transition"
              >
                <span>Open in Maps</span>
                <svg
                  className="w-3.5 h-3.5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                  />
                </svg>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

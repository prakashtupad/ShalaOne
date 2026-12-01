import React, { useState, useEffect } from 'react';
import { SCHOOL_INFO } from '../constants/schoolData';
import { useLanguage } from '../context/LanguageContext';
import { useTenant } from '../context/TenantContext';
import {
  readTenantCache,
  readTenantCacheAsync,
  writeTenantCache,
  isTenantCacheFresh,
} from '../utils/tenantCache';

const DEFAULT_ABOUT_CONTENT = {
  subtitle: 'Welcome to Our School',
  title: 'Khanatti Education Society’s Shri Siddharoodha English Medium School',
  description:
    'Established under the patronage of Khanatti Education Society in Khanatti, our institution is committed to bringing accessible, disciplined, and nurturing English medium education to children of the local community.',
  secondaryDescription:
    'Our campus provides an atmosphere of mutual respect, cultural grounding, and moral integrity inspired by the teachings of Sadguru Shri Siddharoodha Swamiji.',
  imageUrl: '/images/governance-campus.jpg?v=2',
  caption: 'Shri Siddharoodha English Medium School Campus & Assembly Ground',
  pillar1Title: 'Our Approved Vision',
  pillar1Description:
    'To empower every child with foundational literacy, communicative confidence, and character to grow into responsible citizens.',
  pillar2Title: 'Our Learning Approach',
  pillar2Description:
    'Child-centric teaching, interactive language development, continuous assessment, and close collaboration with parents.',
  governanceTitle: 'Khanatti Education Society Governance',
  governanceSubtitle:
    'Management, Head of School & Faculty details available upon confirmation.',
};

export default function AboutSection() {
  const { language, t, tContent } = useLanguage();
  const { slug } = useTenant();
  const isKes = !slug || slug === 'kes-khanatti';
  const [about, setAbout] = useState(() => {
    const cached = readTenantCache(slug, 'about_us');
    return cached && cached.title ? cached : null;
  });

  useEffect(() => {
    let active = true;
    const fetchRemote = () => {
      const headers = slug ? { 'x-school-slug': slug } : {};
      const qs = slug ? `section=about_us&school=${encodeURIComponent(slug)}` : 'section=about_us';
      fetch(`/api/v1/content?${qs}`, { headers })
        .then((res) => res.json())
        .then((data) => {
          const items = data.data || data.items || [];
          if (active && data && data.success !== false && items.length > 0) {
            const merged = { ...DEFAULT_ABOUT_CONTENT, ...items[0] };
            setAbout(merged);
            writeTenantCache(slug, 'about_us', merged);
          } else if (active && isKes) {
            setAbout(DEFAULT_ABOUT_CONTENT);
          }
        })
        .catch(() => {
          if (active && isKes) setAbout(DEFAULT_ABOUT_CONTENT);
        });
    };

    const syncCached = readTenantCache(slug, 'about_us');
    if (syncCached && syncCached.title) {
      setAbout(syncCached);
      if (isTenantCacheFresh(slug, 'about_us')) {
        return () => { active = false; };
      }
      fetchRemote();
    } else {
      setAbout(null);
      readTenantCacheAsync(slug, 'about_us').then((idbCached) => {
        if (!active) return;
        if (idbCached && idbCached.title) {
          setAbout(idbCached);
          if (isTenantCacheFresh(slug, 'about_us')) return;
        }
        fetchRemote();
      });
    }

    return () => {
      active = false;
    };
  }, [slug, isKes]);

  if (!about) {
    return (
      <section id="about" className="py-12 sm:py-16 bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-4">
            <div className="inline-flex items-center gap-1.5 text-brand-gold font-semibold text-xs tracking-wider uppercase">
              <span className="w-2 h-2 rounded-full bg-brand-gold" />
              WELCOME TO OUR SCHOOL
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold font-serif text-brand-navy leading-tight">
              About Our Institution
            </h2>
            <div className="space-y-2.5">
              <div className="h-4 w-full rounded bg-slate-100 animate-pulse" />
              <div className="h-4 w-11/12 rounded bg-slate-100 animate-pulse" />
              <div className="h-4 w-4/5 rounded bg-slate-100 animate-pulse" />
            </div>
          </div>
          <div className="lg:col-span-5">
            <div className="w-full aspect-[4/3] rounded-xl bg-slate-100 border border-slate-200 animate-pulse" />
          </div>
        </div>
      </section>
    );
  }

  return (
    <section id="about" className="py-12 sm:py-16 bg-white border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Introduction */}
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-1.5 text-brand-gold font-semibold text-xs tracking-wider uppercase mb-2">
              <span className="w-2 h-2 rounded-full bg-brand-gold" />
              {language === 'kn' && !about.subtitleKn
                ? t('about.badge')
                : tContent(about, 'subtitle') || t('about.badge')}
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold font-serif text-brand-navy leading-tight mb-4">
              {language === 'kn' && !about.titleKn
                ? t('about.heading')
                : tContent(about, 'title') || t('about.heading')}
            </h2>
            <p className="text-slate-600 leading-relaxed text-sm sm:text-base mb-4">
              {language === 'kn' && !about.descriptionKn
                ? t('about.intro1')
                : tContent(about, 'description') || t('about.intro1')}
            </p>
            {(about.secondaryDescription ?? DEFAULT_ABOUT_CONTENT.secondaryDescription) && (
              <p className="text-slate-600 leading-relaxed text-sm sm:text-base mb-6">
                {language === 'kn'
                  ? t('about.intro2')
                  : about.secondaryDescription || t('about.intro2')}
              </p>
            )}

            {/* Verified Pillars */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-100">
                <div className="w-8 h-8 rounded bg-brand-navy/10 text-brand-navy flex items-center justify-center mb-2 font-bold">
                  1
                </div>
                <h3 className="font-bold text-slate-800 text-sm mb-1">
                  {language === 'kn'
                    ? t('about.visionTitle')
                    : about.pillar1Title || t('about.visionTitle')}
                </h3>
                <p className="text-xs text-slate-600 leading-normal">
                  {language === 'kn'
                    ? t('about.visionDesc')
                    : about.pillar1Description || t('about.visionDesc')}
                </p>
              </div>

              <div className="p-4 rounded-lg bg-slate-50 border border-slate-100">
                <div className="w-8 h-8 rounded bg-brand-gold/20 text-brand-gold flex items-center justify-center mb-2 font-bold">
                  2
                </div>
                <h3 className="font-bold text-slate-800 text-sm mb-1">
                  {language === 'kn'
                    ? t('about.approachTitle')
                    : about.pillar2Title || t('about.approachTitle')}
                </h3>
                <p className="text-xs text-slate-600 leading-normal">
                  {language === 'kn'
                    ? t('about.approachDesc')
                    : about.pillar2Description || t('about.approachDesc')}
                </p>
              </div>
            </div>
          </div>

          {/* Right: Society Governance & Authentic School Campus Card */}
          <div className="lg:col-span-5">
            <div className="bg-brand-cream border-2 border-dashed border-slate-300 rounded-xl p-6 text-center">
              <div className="w-full aspect-[4/3] bg-white rounded-lg border border-slate-200 overflow-hidden mb-4 shadow-inner relative group">
                <img
                  src={about.imageUrl || DEFAULT_ABOUT_CONTENT.imageUrl}
                  alt={about.caption || 'Khanatti Education Society School Campus'}
                  className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute bottom-0 inset-x-0 bg-brand-navyDark/85 text-white text-[11px] py-1.5 px-3 font-medium">
                  {language === 'kn'
                    ? t('about.campusCaption')
                    : about.caption || t('about.campusCaption')}
                </div>
              </div>
              <h3 className="font-bold text-slate-800 text-sm mb-1">
                {language === 'kn'
                  ? t('about.governanceTitle')
                  : about.governanceTitle || t('about.governanceTitle')}
              </h3>
              <p className="text-xs font-mono font-semibold text-brand-navy mb-2">
                {SCHOOL_INFO.registrationNo}
              </p>
              <p className="text-xs text-slate-500 mb-3">
                {language === 'kn'
                  ? t('about.governanceSubtitle')
                  : about.governanceSubtitle || t('about.governanceSubtitle')}
              </p>
              <div className="inline-block px-3 py-1 bg-white rounded border border-slate-200 text-xs text-slate-600 font-mono">
                {t('about.affiliation')}{' '}
                <span className="placeholder-badge">{t('about.boardName')}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

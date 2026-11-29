import React, { useState, useEffect, useMemo } from 'react';
import { Calendar, Coffee, Printer } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTenant } from '../../context/TenantContext';
import { useLanguage } from '../../context/LanguageContext';
import PrintableTimetableSheet from './PrintableTimetableSheet';

const DAYS = [
  { en: 'Monday', kn: 'ಸೋಮವಾರ', short: 'Mon' },
  { en: 'Tuesday', kn: 'ಮಂಗಳವಾರ', short: 'Tue' },
  { en: 'Wednesday', kn: 'ಬುಧವಾರ', short: 'Wed' },
  { en: 'Thursday', kn: 'ಗುರುವಾರ', short: 'Thu' },
  { en: 'Friday', kn: 'ಶುಕ್ರವಾರ', short: 'Fri' },
  { en: 'Saturday', kn: 'ಶನಿವಾರ', short: 'Sat' },
];

const SUBJECT_PALETTES = [
  'bg-sky-50/90 border-l-4 border-l-sky-500 border border-sky-100 text-sky-950',
  'bg-indigo-50/90 border-l-4 border-l-indigo-500 border border-indigo-100 text-indigo-950',
  'bg-amber-50/90 border-l-4 border-l-amber-500 border border-amber-100 text-amber-950',
  'bg-emerald-50/90 border-l-4 border-l-emerald-500 border border-emerald-100 text-emerald-950',
  'bg-purple-50/90 border-l-4 border-l-purple-500 border border-purple-100 text-purple-950',
  'bg-rose-50/90 border-l-4 border-l-rose-500 border border-rose-100 text-rose-950',
  'bg-teal-50/90 border-l-4 border-l-teal-500 border border-teal-100 text-teal-950',
];

function getSubjectCardStyle(subject = '') {
  const s = String(subject).toLowerCase();
  if (s.includes('math')) return SUBJECT_PALETTES[0];
  if (s.includes('eng')) return SUBJECT_PALETTES[1];
  if (s.includes('kan')) return SUBJECT_PALETTES[2];
  if (s.includes('sci') || s.includes('evs')) return SUBJECT_PALETTES[3];
  if (s.includes('soc') || s.includes('hist') || s.includes('geo')) return SUBJECT_PALETTES[4];
  if (s.includes('art') || s.includes('hin')) return SUBJECT_PALETTES[5];
  if (s.includes('p.e') || s.includes('sport') || s.includes('comp')) return SUBJECT_PALETTES[6];
  let hash = 0;
  for (let i = 0; i < s.length; i += 1) {
    hash = (hash * 31 + s.charCodeAt(i)) % SUBJECT_PALETTES.length;
  }
  return SUBJECT_PALETTES[Math.abs(hash) % SUBJECT_PALETTES.length];
}

export default function StudentTimetableTab({ student }) {
  const { token } = useAuth();
  const { slug } = useTenant();
  const { language } = useLanguage();

  const [periods, setPeriods] = useState([]);
  const [schedule, setSchedule] = useState([]);
  const [resolvedSection, setResolvedSection] = useState(student?.section || 'N/A');
  const [loading, setLoading] = useState(true);
  const [mobileDay, setMobileDay] = useState('Monday');
  const [showPrint, setShowPrint] = useState(false);

  const className = student?.grade || 'Grade 1';
  const section = student?.section || 'N/A';

  useEffect(() => {
    if (!token || !className) return;
    let cancelled = false;
    setLoading(true);
    const qs = new URLSearchParams({
      academicYear: '2026-27',
      className,
      section,
    });
    fetch(`/api/v1/s/${encodeURIComponent(slug || 'kes-khanatti')}/timetables?${qs.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((json) => {
        if (!cancelled && json?.success && json.data) {
          setPeriods(json.data.periods || []);
          setSchedule(json.data.schedule || []);
          setResolvedSection(json.data.section || section);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, slug, className, section]);

  const cellMap = useMemo(() => {
    const map = new Map();
    for (const c of schedule) {
      map.set(`${c.day}_${c.periodNumber}`, c);
    }
    return map;
  }, [schedule]);

  const hasAnyAssignment = schedule.length > 0;

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-brand-gold" />
            <h2 className="font-serif text-lg sm:text-xl font-bold text-brand-navy">
              {language === 'kn' ? 'ತರಗತಿ ವೇಳಾಪಟ್ಟಿ' : 'Class Academic Timetable'}
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {student?.studentName} • {className}
            {resolvedSection && resolvedSection !== 'N/A' ? ` (Section ${resolvedSection})` : ''}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowPrint(true)}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-navy hover:bg-brand-navyDark text-white text-xs font-semibold shadow-sm"
        >
          <Printer className="w-4 h-4 text-brand-gold" />
          <span>Print / PDF</span>
        </button>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          Loading class timetable...
        </div>
      ) : !hasAnyAssignment ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
          Timetable for <strong>{className}</strong> has not been published yet.
        </div>
      ) : (
        <>
          {/* Desktop Weekly Grid */}
          <div className="hidden md:block bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-center">
                <thead>
                  <tr className="bg-brand-navy text-white text-xs uppercase tracking-wider">
                    <th className="py-3 px-3 w-36 border-r border-white/10">Period / Time</th>
                    {DAYS.map((d) => (
                      <th key={d.en} className="py-3 px-2 border-r border-white/10 last:border-r-0">
                        {language === 'kn' ? d.kn : d.en}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {periods.map((p) => {
                    if (p.isBreak) {
                      return (
                        <tr key={p.periodNumber} className="bg-amber-50/90 text-amber-900">
                          <td className="py-2.5 px-3 font-bold border-r border-amber-200/70">
                            <div className="flex items-center justify-center gap-1">
                              <Coffee className="w-3.5 h-3.5 text-amber-700" />
                              <span>{p.label}</span>
                            </div>
                            <div className="text-[10px] font-normal text-amber-700">
                              {p.startTime} – {p.endTime}
                            </div>
                          </td>
                          <td colSpan={6} className="py-2.5 px-3 font-bold tracking-wider uppercase text-[11px]">
                            ⏳ {p.label.toUpperCase()} ({p.startTime} – {p.endTime}) • Refreshment Interval
                          </td>
                        </tr>
                      );
                    }
                    return (
                      <tr key={p.periodNumber}>
                        <td className="py-3 px-3 bg-slate-50 border-r border-slate-200 font-semibold text-brand-navy">
                          <div>{p.label}</div>
                          <div className="text-[10.5px] font-normal text-slate-500 mt-0.5">
                            {p.startTime} – {p.endTime}
                          </div>
                        </td>
                        {DAYS.map((d) => {
                          const cell = cellMap.get(`${d.en}_${p.periodNumber}`);
                          const hasContent = cell && (cell.subject || cell.teacherName);
                          return (
                            <td key={d.en} className="p-2 border-r border-slate-200 last:border-r-0 align-middle">
                              {hasContent ? (
                                <div
                                  className={`p-2.5 rounded-xl text-left space-y-0.5 shadow-2xs ${getSubjectCardStyle(
                                    cell.subject
                                  )}`}
                                >
                                  <div className="font-bold text-[12px] truncate">
                                    {language === 'kn' && cell.subjectKn
                                      ? cell.subjectKn
                                      : cell.subject}
                                  </div>
                                  {cell.teacherName && (
                                    <div className="text-[10.5px] opacity-85 truncate">
                                      {cell.teacherName}
                                    </div>
                                  )}
                                  {cell.roomNo && (
                                    <div className="text-[10px] font-semibold opacity-75">
                                      Room {cell.roomNo}
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <span className="text-slate-300 text-[11px]">—</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Day-Tab Card View */}
          <div className="md:hidden space-y-3">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {DAYS.map((d) => (
                <button
                  key={d.en}
                  type="button"
                  onClick={() => setMobileDay(d.en)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold flex-shrink-0 transition-colors ${
                    mobileDay === d.en
                      ? 'bg-brand-navy text-white shadow-sm'
                      : 'bg-white border border-slate-200 text-slate-600'
                  }`}
                >
                  {language === 'kn' ? d.kn : d.short}
                </button>
              ))}
            </div>
            <div className="space-y-2.5">
              {periods.map((p) => {
                if (p.isBreak) {
                  return (
                    <div
                      key={p.periodNumber}
                      className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between text-xs font-bold text-amber-900"
                    >
                      <span>⏳ {p.label}</span>
                      <span>
                        {p.startTime} – {p.endTime}
                      </span>
                    </div>
                  );
                }
                const cell = cellMap.get(`${mobileDay}_${p.periodNumber}`);
                return (
                  <div
                    key={p.periodNumber}
                    className={`rounded-xl p-3.5 shadow-xs ${
                      cell && (cell.subject || cell.teacherName)
                        ? getSubjectCardStyle(cell.subject)
                        : 'bg-white border border-slate-200'
                    }`}
                  >
                    <div className="text-[10.5px] font-semibold opacity-75">
                      {p.label} • {p.startTime} – {p.endTime}
                    </div>
                    {cell && (cell.subject || cell.teacherName) ? (
                      <>
                        <div className="font-bold text-sm mt-0.5">
                          {language === 'kn' && cell.subjectKn ? cell.subjectKn : cell.subject}
                        </div>
                        <div className="text-xs opacity-85">
                          {cell.teacherName}
                          {cell.roomNo ? ` • Room ${cell.roomNo}` : ''}
                        </div>
                      </>
                    ) : (
                      <div className="text-xs text-slate-400 mt-0.5">Free Period</div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}

      <PrintableTimetableSheet
        isOpen={showPrint}
        onClose={() => setShowPrint(false)}
        title={`${className}${resolvedSection && resolvedSection !== 'N/A' ? ` — Section ${resolvedSection}` : ''} Weekly Timetable`}
        subtitle={`Student: ${student?.studentName || ''}`}
        academicYear="2026-27"
        periods={periods}
        schedule={schedule}
        mode="class"
      />
    </div>
  );
}

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Calendar,
  Clock,
  Printer,
  Save,
  Plus,
  Trash2,
  Copy,
  AlertTriangle,
  CheckCircle2,
  UserCheck,
  Edit3,
  X,
  ArrowUp,
  ArrowDown,
  Coffee,
  BookOpen,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTenant } from '../../context/TenantContext';
import { useLanguage } from '../../context/LanguageContext';
import PrintableTimetableSheet from '../../components/portal/PrintableTimetableSheet';

const DAYS = [
  { en: 'Monday', kn: 'ಸೋಮವಾರ', short: 'Mon' },
  { en: 'Tuesday', kn: 'ಮಂಗಳವಾರ', short: 'Tue' },
  { en: 'Wednesday', kn: 'ಬುಧವಾರ', short: 'Wed' },
  { en: 'Thursday', kn: 'ಗುರುವಾರ', short: 'Thu' },
  { en: 'Friday', kn: 'ಶುಕ್ರವಾರ', short: 'Fri' },
  { en: 'Saturday', kn: 'ಶನಿವಾರ', short: 'Sat' },
];

const CLASS_OPTIONS = [
  'Nursery',
  'LKG',
  'UKG',
  'Grade 1',
  'Grade 2',
  'Grade 3',
  'Grade 4',
  'Grade 5',
  'Grade 6',
  'Grade 7',
  'Grade 8',
  'Grade 9',
  'Grade 10',
];

const SECTION_OPTIONS = ['N/A', 'A', 'B', 'C'];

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

export default function TimetableManager() {
  const { user, token } = useAuth();
  const { slug } = useTenant();
  const { language } = useLanguage();

  const isAdmin = ['admin', 'school_admin', 'super_admin'].includes(user?.role);

  const [viewMode, setViewMode] = useState(isAdmin ? 'class' : 'my_schedule');
  const [academicYear, setAcademicYear] = useState('2026-27');
  const [className, setClassName] = useState('Grade 1');
  const [section, setSection] = useState('N/A');
  const [mobileDay, setMobileDay] = useState('Monday');

  const [periods, setPeriods] = useState([]);
  const [schedule, setSchedule] = useState([]);
  const [allowClassTeacherEdit, setAllowClassTeacherEdit] = useState(false);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusBanner, setStatusBanner] = useState({ type: '', text: '', conflicts: [] });

  // Teacher Master / My Schedule state
  const [teachersList, setTeachersList] = useState([]);
  const [selectedTeacherId, setSelectedTeacherId] = useState(user?._id || '');
  const [teacherAssignments, setTeacherAssignments] = useState([]);

  // Slot Editor Modal state
  const [slotModal, setSlotModal] = useState(null); // { day, period }
  const [slotForm, setSlotForm] = useState({
    subject: '',
    subjectKn: '',
    teacherId: '',
    teacherName: '',
    roomNo: '',
    notes: '',
  });
  const [teacherAvailability, setTeacherAvailability] = useState([]);
  const [loadingAvail, setLoadingAvail] = useState(false);

  // Bell Timings Modal state
  const [showBellModal, setShowBellModal] = useState(false);
  const [draftPeriods, setDraftPeriods] = useState([]);

  // Clone Modal state
  const [showCloneModal, setShowCloneModal] = useState(false);
  const [cloneTarget, setCloneTarget] = useState({
    targetClassName: 'Grade 1',
    targetSection: 'B',
    periodsOnly: false,
  });

  // Print Modal state
  const [showPrintModal, setShowPrintModal] = useState(false);

  const timetableApiBase = `/api/v1/s/${encodeURIComponent(slug || 'kes-khanatti')}/timetables`;

  const canEditCurrentClass = isAdmin || allowClassTeacherEdit;

  const fetchClassTimetable = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setStatusBanner({ type: '', text: '', conflicts: [] });
    try {
      const qs = new URLSearchParams({ academicYear, className, section });
      const res = await fetch(`${timetableApiBase}?${qs.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (res.ok && json.success && json.data) {
        setPeriods(json.data.periods || []);
        setSchedule(json.data.schedule || []);
        setAllowClassTeacherEdit(Boolean(json.data.allowClassTeacherEdit));
      }
    } catch {
      // Ignore transient error
    } finally {
      setLoading(false);
    }
  }, [token, timetableApiBase, academicYear, className, section]);

  const fetchTeachersDirectory = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(
        `/api/v1/s/${encodeURIComponent(slug || 'kes-khanatti')}/erp/auth/users`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const json = await res.json();
      if (res.ok && json.success && Array.isArray(json.data)) {
        setTeachersList(json.data);
        if (!selectedTeacherId && json.data.length > 0) {
          setSelectedTeacherId(json.data[0]._id);
        }
      }
    } catch {
      // Ignore for teacher role if restricted
    }
  }, [token, slug, selectedTeacherId]);

  const fetchTeacherSchedule = useCallback(
    async (tid) => {
      if (!token || !tid) return;
      setLoading(true);
      try {
        const res = await fetch(
          `${timetableApiBase}/teacher/${encodeURIComponent(tid)}?academicYear=${encodeURIComponent(academicYear)}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        const json = await res.json();
        if (res.ok && json.success) {
          setTeacherAssignments(json.data || []);
        }
      } catch {
        // Ignore
      } finally {
        setLoading(false);
      }
    },
    [token, timetableApiBase, academicYear]
  );

  useEffect(() => {
    fetchClassTimetable();
  }, [fetchClassTimetable]);

  useEffect(() => {
    if (isAdmin) {
      fetchTeachersDirectory();
    }
  }, [isAdmin, fetchTeachersDirectory]);

  useEffect(() => {
    if (viewMode === 'my_schedule' && user?._id) {
      fetchTeacherSchedule(user._id);
    } else if (viewMode === 'teacher_master' && selectedTeacherId) {
      fetchTeacherSchedule(selectedTeacherId);
    }
  }, [viewMode, user?._id, selectedTeacherId, fetchTeacherSchedule]);

  const cellMap = useMemo(() => {
    const map = new Map();
    for (const c of schedule) {
      map.set(`${c.day}_${c.periodNumber}`, c);
    }
    return map;
  }, [schedule]);

  const openSlotEditor = async (day, period) => {
    if (!canEditCurrentClass || period.isBreak) return;
    const existing = cellMap.get(`${day}_${period.periodNumber}`) || {};
    setSlotForm({
      subject: existing.subject || '',
      subjectKn: existing.subjectKn || '',
      teacherId: existing.teacherId ? String(existing.teacherId) : '',
      teacherName: existing.teacherName || '',
      roomNo: existing.roomNo || '',
      notes: existing.notes || '',
    });
    setSlotModal({ day, period });
    setLoadingAvail(true);
    try {
      const qs = new URLSearchParams({
        academicYear,
        day,
        startTime: period.startTime,
        endTime: period.endTime,
        excludeClassName: className,
        excludeSection: section,
      });
      const res = await fetch(`${timetableApiBase}/teachers-availability?${qs.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setTeacherAvailability(json.data || []);
      }
    } catch {
      setTeacherAvailability([]);
    } finally {
      setLoadingAvail(false);
    }
  };

  const applySlotChange = (e) => {
    e.preventDefault();
    if (!slotModal) return;
    const { day, period } = slotModal;
    const chosenTeacher = teacherAvailability.find(
      (t) => String(t.teacherId) === String(slotForm.teacherId)
    );
    const nextCell = {
      day,
      periodNumber: period.periodNumber,
      subject: slotForm.subject.trim(),
      subjectKn: slotForm.subjectKn.trim(),
      teacherId: slotForm.teacherId || null,
      teacherName: chosenTeacher?.fullName || slotForm.teacherName || '',
      roomNo: slotForm.roomNo.trim(),
      notes: slotForm.notes.trim(),
    };

    setSchedule((prev) => {
      const filtered = prev.filter(
        (c) => !(c.day === day && Number(c.periodNumber) === Number(period.periodNumber))
      );
      if (!nextCell.subject && !nextCell.teacherId && !nextCell.roomNo) {
        return filtered;
      }
      return [...filtered, nextCell];
    });
    setSlotModal(null);
  };

  const clearSlot = () => {
    if (!slotModal) return;
    const { day, period } = slotModal;
    setSchedule((prev) =>
      prev.filter(
        (c) => !(c.day === day && Number(c.periodNumber) === Number(period.periodNumber))
      )
    );
    setSlotModal(null);
  };

  const handleSaveTimetable = async () => {
    setSaving(true);
    setStatusBanner({ type: '', text: '', conflicts: [] });
    try {
      const res = await fetch(timetableApiBase, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          academicYear,
          className,
          section,
          allowClassTeacherEdit,
          periods,
          schedule,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setStatusBanner({
          type: 'error',
          text: json.message || 'Failed to save timetable.',
          conflicts: json.conflicts || [],
        });
        return;
      }
      setStatusBanner({
        type: 'success',
        text: json.message || 'Timetable saved successfully!',
        conflicts: [],
      });
    } catch (err) {
      setStatusBanner({ type: 'error', text: err.message, conflicts: [] });
    } finally {
      setSaving(false);
    }
  };

  const handleCloneSubmit = async (e) => {
    e.preventDefault();
    setStatusBanner({ type: '', text: '', conflicts: [] });
    try {
      const res = await fetch(`${timetableApiBase}/clone`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          academicYear,
          sourceClassName: className,
          sourceSection: section,
          targetClassName: cloneTarget.targetClassName,
          targetSection: cloneTarget.targetSection,
          periodsOnly: cloneTarget.periodsOnly,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setStatusBanner({
          type: 'error',
          text: json.message || 'Clone failed.',
          conflicts: json.conflicts || [],
        });
        setShowCloneModal(false);
        return;
      }
      setShowCloneModal(false);
      setStatusBanner({
        type: 'success',
        text: `Cloned to ${cloneTarget.targetClassName} - Sec ${cloneTarget.targetSection}!`,
        conflicts: [],
      });
    } catch (err) {
      setStatusBanner({ type: 'error', text: err.message, conflicts: [] });
    }
  };

  const openBellModal = () => {
    setDraftPeriods(periods.map((p) => ({ ...p })));
    setShowBellModal(true);
  };

  const saveBellTimings = () => {
    const renumbered = draftPeriods.map((p, i) => ({
      ...p,
      periodNumber: i + 1,
    }));
    setPeriods(renumbered);
    setShowBellModal(false);
  };

  const activeTeacherObj = useMemo(() => {
    if (viewMode === 'my_schedule') return user;
    return teachersList.find((t) => String(t._id) === String(selectedTeacherId)) || null;
  }, [viewMode, user, teachersList, selectedTeacherId]);

  const selectedSlotTeacherStatus = useMemo(
    () =>
      teacherAvailability.find(
        (t) => String(t.teacherId) === String(slotForm.teacherId)
      ),
    [teacherAvailability, slotForm.teacherId]
  );

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-brand-gold" />
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-brand-navy">
              {language === 'kn' ? 'ಶಾಲಾ ವೇಳಾಪಟ್ಟಿ (Timetable)' : 'Academic Timetable Manager'}
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {language === 'kn'
              ? 'ತರಗತಿ-ವಾರು ವೇಳಾಪಟ್ಟಿ, ಶಿಕ್ಷಕರ ಸಮಯ ಸಂಘರ್ಷ ತಪಾಸಣೆ ಮತ್ತು A4 ಮುದ್ರಣ'
              : 'Weekly class grid, real-time teacher clash detection & official A4 PDF print'}
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="flex flex-wrap items-center gap-2">
          {!isAdmin && (
            <button
              type="button"
              onClick={() => setViewMode('my_schedule')}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                viewMode === 'my_schedule'
                  ? 'bg-brand-navy text-white shadow-sm'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {language === 'kn' ? 'ನನ್ನ ಬೋಧನಾ ವೇಳಾಪಟ್ಟಿ' : 'My Teaching Timetable'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setViewMode('class')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
              viewMode === 'class'
                ? 'bg-brand-navy text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {language === 'kn' ? 'ತರಗತಿ ವೇಳಾಪಟ್ಟಿ' : 'Class Timetable'}
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setViewMode('teacher_master')}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                viewMode === 'teacher_master'
                  ? 'bg-brand-navy text-white shadow-sm'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {language === 'kn' ? 'ಶಿಕ್ಷಕರ ಮಾಸ್ಟರ್ ವೇಳಾಪಟ್ಟಿ' : 'Teacher Master Schedule'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowPrintModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-gold hover:bg-amber-700 text-white text-xs font-semibold shadow-sm"
          >
            <Printer className="w-4 h-4" />
            <span>Print / PDF</span>
          </button>
        </div>
      </div>

      {/* Status / Conflict Banner */}
      {statusBanner.text && (
        <div
          className={`p-4 rounded-xl border text-xs sm:text-sm space-y-1.5 ${
            statusBanner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2 font-semibold">
            {statusBanner.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-rose-600 flex-shrink-0" />
            )}
            <span>{statusBanner.text}</span>
          </div>
          {statusBanner.conflicts?.length > 1 && (
            <ul className="list-disc pl-7 text-xs space-y-0.5">
              {statusBanner.conflicts.slice(1).map((c, idx) => (
                <li key={idx}>{c.message}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* CLASS TIMETABLE VIEW */}
      {viewMode === 'class' && (
        <>
          {/* Filter & Action Toolbar */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm font-semibold text-brand-navy bg-slate-50"
              >
                {CLASS_OPTIONS.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls}
                  </option>
                ))}
              </select>
              <select
                value={section}
                onChange={(e) => setSection(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm font-semibold text-brand-navy bg-slate-50"
              >
                {SECTION_OPTIONS.map((sec) => (
                  <option key={sec} value={sec}>
                    {sec === 'N/A' ? 'Section: N/A' : `Section ${sec}`}
                  </option>
                ))}
              </select>
              <select
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm font-semibold text-slate-700 bg-slate-50"
              >
                <option value="2026-27">AY 2026-27</option>
                <option value="2025-26">AY 2025-26</option>
              </select>
            </div>

            {canEditCurrentClass && (
              <div className="flex flex-wrap items-center gap-2">
                {isAdmin && (
                  <>
                    <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={allowClassTeacherEdit}
                        onChange={(e) => setAllowClassTeacherEdit(e.target.checked)}
                        className="accent-brand-navy"
                      />
                      <span>Allow Teacher Edit</span>
                    </label>
                    <button
                      type="button"
                      onClick={openBellModal}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-brand-navy"
                    >
                      <Clock className="w-3.5 h-3.5 text-brand-gold" />
                      <span>Customize Bell Timings</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowCloneModal(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-brand-navy"
                    >
                      <Copy className="w-3.5 h-3.5 text-brand-gold" />
                      <span>Clone Section</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={handleSaveTimetable}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-navy hover:bg-brand-navyDark disabled:opacity-60 text-white text-xs font-semibold shadow-sm"
                >
                  <Save className="w-3.5 h-3.5 text-brand-gold" />
                  <span>{saving ? 'Saving...' : 'Save Timetable'}</span>
                </button>
              </div>
            )}
          </div>

          {/* Desktop Weekly Grid */}
          <div className="hidden md:block bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            {loading ? (
              <div className="p-10 text-center text-sm text-slate-500">Loading timetable...</div>
            ) : (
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
                        <tr key={p.periodNumber} className="hover:bg-slate-50/40">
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
                              <td
                                key={d.en}
                                onClick={() => openSlotEditor(d.en, p)}
                                className={`p-2 border-r border-slate-200 last:border-r-0 align-middle transition-colors ${
                                  canEditCurrentClass
                                    ? 'cursor-pointer hover:bg-amber-50/60'
                                    : ''
                                }`}
                              >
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
                                ) : canEditCurrentClass ? (
                                  <div className="py-3 px-2 rounded-xl border border-dashed border-amber-300 bg-amber-50/40 text-amber-700 font-semibold text-[11px] hover:bg-amber-50 transition-colors">
                                    + Assign Period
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
            )}
          </div>

          {/* Mobile Day-Tab Card View (< 768px) */}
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
                      <span className="inline-flex items-center gap-1.5">
                        <Coffee className="w-4 h-4 text-amber-700" />
                        {p.label}
                      </span>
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
                    onClick={() => openSlotEditor(mobileDay, p)}
                    className={`bg-white rounded-xl border border-slate-200 p-3.5 shadow-xs flex items-center justify-between gap-3 ${
                      canEditCurrentClass ? 'active:bg-amber-50/70 cursor-pointer' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-[10.5px] font-semibold text-slate-500">
                        {p.label} • {p.startTime} – {p.endTime}
                      </div>
                      {cell && (cell.subject || cell.teacherName) ? (
                        <>
                          <div className="font-bold text-sm text-brand-navy mt-0.5">
                            {language === 'kn' && cell.subjectKn ? cell.subjectKn : cell.subject}
                          </div>
                          <div className="text-xs text-slate-600">
                            {cell.teacherName}
                            {cell.roomNo ? ` • Room ${cell.roomNo}` : ''}
                          </div>
                        </>
                      ) : (
                        <div className="text-xs text-slate-400 mt-0.5">
                          {canEditCurrentClass ? 'Tap to assign subject & teacher' : 'Free Period'}
                        </div>
                      )}
                    </div>
                    {canEditCurrentClass && (
                      <Edit3 className="w-4 h-4 text-brand-gold flex-shrink-0" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}

      {/* TEACHER SCHEDULE VIEW (My Teaching Timetable OR Admin Teacher Master Schedule) */}
      {(viewMode === 'my_schedule' || viewMode === 'teacher_master') && (
        <div className="space-y-4">
          {viewMode === 'teacher_master' && isAdmin && (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center gap-3">
              <UserCheck className="w-5 h-5 text-brand-gold" />
              <span className="text-xs font-bold text-brand-navy uppercase tracking-wider">
                Select Teacher:
              </span>
              <select
                value={selectedTeacherId}
                onChange={(e) => setSelectedTeacherId(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-brand-navy bg-slate-50 min-w-[240px]"
              >
                {teachersList.map((t) => (
                  <option key={t._id} value={t._id}>
                    {t.fullName} ({t.role})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-serif font-bold text-base sm:text-lg text-brand-navy">
                  {activeTeacherObj?.fullName || 'Teacher'} — Weekly Teaching Schedule
                </h3>
                <p className="text-xs text-slate-500">
                  {teacherAssignments.length} assigned periods across classes (AY {academicYear})
                </p>
              </div>
            </div>

            {teacherAssignments.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                No periods assigned yet for {academicYear}.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {DAYS.map((d) => {
                  const dayItems = teacherAssignments.filter((a) => a.day === d.en);
                  return (
                    <div key={d.en} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
                      <div className="font-bold text-xs uppercase tracking-wider text-brand-navy pb-2 mb-2 border-b border-slate-200 flex items-center justify-between">
                        <span>{language === 'kn' ? d.kn : d.en}</span>
                        <span className="text-[10px] text-slate-500">{dayItems.length} periods</span>
                      </div>
                      {dayItems.length === 0 ? (
                        <div className="text-xs text-slate-400 py-2">No classes scheduled</div>
                      ) : (
                        <div className="space-y-2">
                          {dayItems.map((item, i) => (
                            <div
                              key={i}
                              className="p-2.5 rounded-lg bg-white border border-slate-200/80 text-xs"
                            >
                              <div className="flex items-center justify-between font-bold text-brand-navy">
                                <span>
                                  {item.className}-{item.section}
                                </span>
                                <span className="text-[10px] font-mono text-amber-700">
                                  {item.startTime}–{item.endTime}
                                </span>
                              </div>
                              <div className="text-slate-700 font-semibold mt-0.5">
                                {item.subject}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SLOT EDITOR MODAL (with Live Teacher Availability Badges) */}
      {slotModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div>
                <h3 className="font-serif font-bold text-base text-brand-navy">
                  Assign Period Slot
                </h3>
                <p className="text-xs text-slate-500">
                  {slotModal.day} • {slotModal.period.label} ({slotModal.period.startTime}–{slotModal.period.endTime})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSlotModal(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={applySlotChange} className="p-5 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Subject (English) *
                  </label>
                  <input
                    type="text"
                    required
                    value={slotForm.subject}
                    onChange={(e) => setSlotForm((p) => ({ ...p, subject: e.target.value }))}
                    placeholder="e.g. Mathematics"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Subject (ಕನ್ನಡ)
                  </label>
                  <input
                    type="text"
                    value={slotForm.subjectKn}
                    onChange={(e) => setSlotForm((p) => ({ ...p, subjectKn: e.target.value }))}
                    placeholder="ಉದಾ: ಗಣಿತ"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Assign Teacher (Live Availability)
                </label>
                {loadingAvail ? (
                  <div className="text-xs text-slate-500 py-2">Checking teacher availability...</div>
                ) : (
                  <select
                    value={slotForm.teacherId}
                    onChange={(e) => setSlotForm((p) => ({ ...p, teacherId: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="">-- Unassigned / Self Study --</option>
                    {teacherAvailability.map((t) => (
                      <option key={t.teacherId} value={t.teacherId}>
                        {t.fullName} —{' '}
                        {t.status === 'busy'
                          ? `Busy in ${t.busyIn} (${t.busyTime})`
                          : 'Available'}
                      </option>
                    ))}
                  </select>
                )}

                {selectedSlotTeacherStatus && (
                  <div className="mt-2">
                    {selectedSlotTeacherStatus.status === 'busy' ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-semibold">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Busy in {selectedSlotTeacherStatus.busyIn} ({selectedSlotTeacherStatus.busyTime})
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Available for this slot
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Room / Lab No
                  </label>
                  <input
                    type="text"
                    value={slotForm.roomNo}
                    onChange={(e) => setSlotForm((p) => ({ ...p, roomNo: e.target.value }))}
                    placeholder="e.g. Room 102"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Notes
                  </label>
                  <input
                    type="text"
                    value={slotForm.notes}
                    onChange={(e) => setSlotForm((p) => ({ ...p, notes: e.target.value }))}
                    placeholder="Optional"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={clearSlot}
                  className="px-3 py-2 rounded-xl text-rose-600 hover:bg-rose-50 text-xs font-semibold"
                >
                  Clear Slot
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSlotModal(null)}
                    className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-brand-navy text-white text-xs font-semibold"
                  >
                    Apply Slot
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CUSTOMIZE BELL TIMINGS MODAL */}
      {showBellModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full max-h-[88vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h3 className="font-serif font-bold text-base text-brand-navy">
                Customize Bell Timings ({className} - Sec {section})
              </h3>
              <button
                type="button"
                onClick={() => setShowBellModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-2.5">
              {draftPeriods.map((p, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 gap-2 items-center p-2.5 rounded-xl bg-slate-50 border border-slate-200"
                >
                  <input
                    type="text"
                    value={p.label}
                    onChange={(e) => {
                      const next = [...draftPeriods];
                      next[idx] = { ...next[idx], label: e.target.value };
                      setDraftPeriods(next);
                    }}
                    className="col-span-4 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                  />
                  <input
                    type="time"
                    value={p.startTime}
                    onChange={(e) => {
                      const next = [...draftPeriods];
                      next[idx] = { ...next[idx], startTime: e.target.value };
                      setDraftPeriods(next);
                    }}
                    className="col-span-3 px-2 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                  />
                  <input
                    type="time"
                    value={p.endTime}
                    onChange={(e) => {
                      const next = [...draftPeriods];
                      next[idx] = { ...next[idx], endTime: e.target.value };
                      setDraftPeriods(next);
                    }}
                    className="col-span-3 px-2 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                  />
                  <div className="col-span-2 flex items-center justify-end gap-1">
                    <label className="text-[10px] font-semibold flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={p.isBreak}
                        onChange={(e) => {
                          const next = [...draftPeriods];
                          next[idx] = { ...next[idx], isBreak: e.target.checked };
                          setDraftPeriods(next);
                        }}
                      />
                      Break
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setDraftPeriods((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  setDraftPeriods((prev) => [
                    ...prev,
                    {
                      periodNumber: prev.length + 1,
                      label: `Period ${prev.length + 1}`,
                      startTime: '15:00',
                      endTime: '15:45',
                      isBreak: false,
                    },
                  ])
                }
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-brand-navy"
              >
                <Plus className="w-3.5 h-3.5" /> Add Period / Break Row
              </button>
            </div>
            <div className="px-5 py-3.5 border-t border-slate-200 flex justify-end gap-2 bg-slate-50">
              <button
                type="button"
                onClick={() => setShowBellModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveBellTimings}
                className="px-4 py-2 rounded-xl bg-brand-navy text-white text-xs font-semibold"
              >
                Apply Timings
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CLONE SECTION MODAL */}
      {showCloneModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-sm w-full overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h3 className="font-serif font-bold text-base text-brand-navy">
                Clone from {className} - Sec {section}
              </h3>
              <button
                type="button"
                onClick={() => setShowCloneModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCloneSubmit} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Target Class
                </label>
                <select
                  value={cloneTarget.targetClassName}
                  onChange={(e) =>
                    setCloneTarget((p) => ({ ...p, targetClassName: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                >
                  {CLASS_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Target Section
                </label>
                <select
                  value={cloneTarget.targetSection}
                  onChange={(e) =>
                    setCloneTarget((p) => ({ ...p, targetSection: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                >
                  {SECTION_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s === 'N/A' ? 'Section: N/A' : `Section ${s}`}
                    </option>
                  ))}
                </select>
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={cloneTarget.periodsOnly}
                  onChange={(e) =>
                    setCloneTarget((p) => ({ ...p, periodsOnly: e.target.checked }))
                  }
                />
                <span>Clone Bell Timings Only (recommended to avoid teacher clashes)</span>
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCloneModal(false)}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-brand-navy text-white text-xs font-semibold"
                >
                  Clone Timetable
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PRINTABLE A4 LANDSCAPE MODAL */}
      <PrintableTimetableSheet
        isOpen={showPrintModal}
        onClose={() => setShowPrintModal(false)}
        title={
          viewMode === 'class'
            ? `${className}${section && section !== 'N/A' ? ` — Section ${section}` : ''} Weekly Timetable`
            : `${activeTeacherObj?.fullName || 'Teacher'} — Teaching Timetable`
        }
        subtitle={
          viewMode === 'class'
            ? `Class Schedule (${className}${section && section !== 'N/A' ? `-${section}` : ''})`
            : `Faculty Schedule`
        }
        academicYear={academicYear}
        periods={periods}
        schedule={schedule}
        mode={viewMode === 'class' ? 'class' : 'teacher'}
        teacherAssignments={teacherAssignments}
      />
    </div>
  );
}

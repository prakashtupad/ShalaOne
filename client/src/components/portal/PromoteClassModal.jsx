import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  ArrowRight,
  GraduationCap,
  CheckCircle2,
  Lock,
  AlertCircle,
  IndianRupee,
  Loader2,
  ShieldCheck,
  Users,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import ScrollableSelect from '../common/ScrollableSelect';

const ALL_GRADES = [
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

const NEXT_GRADE_MAP = {
  Nursery: 'LKG',
  LKG: 'UKG',
  UKG: 'Grade 1',
  'Grade 1': 'Grade 2',
  'Grade 2': 'Grade 3',
  'Grade 3': 'Grade 4',
  'Grade 4': 'Grade 5',
  'Grade 5': 'Grade 6',
  'Grade 6': 'Grade 7',
  'Grade 7': 'Grade 8',
  'Grade 8': 'Grade 9',
  'Grade 9': 'Grade 10',
  'Grade 10': 'GRADUATED',
};

const ACADEMIC_YEARS = ['2025-2026', '2026-2027', '2027-2028', '2028-2029'];

function getNextAcademicYear(year = '2026-2027') {
  const start = parseInt(String(year).slice(0, 4), 10) || 2026;
  return `${start + 1}-${start + 2}`;
}

export default function PromoteClassModal({
  isOpen,
  onClose,
  defaultFromYear = '2026-2027',
  defaultFromGrade = 'Nursery',
  onPromotionComplete,
  onRecordPayment,
}) {
  const { token } = useAuth();
  const { language } = useLanguage();
  const isKn = language === 'kn';

  const [fromYear, setFromYear] = useState(defaultFromYear);
  const [toYear, setToYear] = useState(() => getNextAcademicYear(defaultFromYear));
  const [fromGrade, setFromGrade] = useState(
    ALL_GRADES.includes(defaultFromGrade) ? defaultFromGrade : 'Nursery'
  );
  const [fromSection, setFromSection] = useState('All');
  const [toGrade, setToGrade] = useState(
    NEXT_GRADE_MAP[ALL_GRADES.includes(defaultFromGrade) ? defaultFromGrade : 'Nursery'] || 'LKG'
  );
  const [toSection, setToSection] = useState('');
  const [newTotalFee, setNewTotalFee] = useState('15000');

  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [actionsMap, setActionsMap] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!isOpen) return;
    setFromYear(defaultFromYear);
    setToYear(getNextAcademicYear(defaultFromYear));
    const safeGrade = ALL_GRADES.includes(defaultFromGrade) ? defaultFromGrade : 'Nursery';
    setFromGrade(safeGrade);
    setToGrade(NEXT_GRADE_MAP[safeGrade] || 'LKG');
    setError('');
    setResult(null);
  }, [isOpen, defaultFromYear, defaultFromGrade]);

  // Auto-suggest next grade whenever fromGrade changes
  useEffect(() => {
    const suggested = NEXT_GRADE_MAP[fromGrade] || 'LKG';
    setToGrade(suggested);
  }, [fromGrade]);

  // Fetch class students for (fromYear, fromGrade, fromSection)
  const loadClassStudents = async () => {
    if (!token || !isOpen) return;
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      params.set('academicYear', fromYear);
      params.set('grade', fromGrade);
      if (fromSection !== 'All') params.set('section', fromSection);
      params.set('all', 'true');
      params.set('limit', '500');

      const res = await fetch(`/api/v1/students?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to load students for promotion.');
      }
      const list = data.students || data.data || [];
      setStudents(list);

      // Default actions: Cleared students -> PROMOTE (or GRADUATE if Grade 10), Pending students -> SKIP (locked)
      const isFinalGrade = fromGrade === 'Grade 10' || toGrade === 'GRADUATED';
      const initialActions = {};
      for (const st of list) {
        const total = Number(st.feeDetails?.admissionFeeAmount || 0);
        const paid = Number(st.feeDetails?.amountPaid || 0);
        const isWaived = st.feeDetails?.paymentStatus === 'Waived / Free Ship';
        const due = isWaived
          ? 0
          : Math.max(
              0,
              st.feeDetails?.balanceDue !== undefined ? Number(st.feeDetails.balanceDue) : total - paid
            );
        initialActions[st._id] = due === 0 ? (isFinalGrade ? 'GRADUATE' : 'PROMOTE') : 'SKIP';
      }
      setActionsMap(initialActions);
    } catch (err) {
      setError(err.message);
      setStudents([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadClassStudents();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, fromYear, fromGrade, fromSection]);

  const enrichedStudents = useMemo(() => {
    return students.map((st) => {
      const total = Number(st.feeDetails?.admissionFeeAmount || 0);
      const paid = Number(st.feeDetails?.amountPaid || 0);
      const isWaived = st.feeDetails?.paymentStatus === 'Waived / Free Ship';
      const pendingDue = isWaived
        ? 0
        : Math.max(
            0,
            st.feeDetails?.balanceDue !== undefined ? Number(st.feeDetails.balanceDue) : total - paid
          );
      return {
        ...st,
        _totalFee: total,
        _paidAmount: paid,
        _pendingDue: pendingDue,
        _isCleared: pendingDue === 0,
      };
    });
  }, [students]);

  const counts = useMemo(() => {
    let cleared = 0;
    let pending = 0;
    let selectedPromote = 0;
    let selectedOther = 0;
    for (const st of enrichedStudents) {
      if (st._isCleared) cleared++;
      else pending++;
      const act = actionsMap[st._id] || 'SKIP';
      if (act === 'PROMOTE') selectedPromote++;
      else if (act !== 'SKIP') selectedOther++;
    }
    return { cleared, pending, selectedPromote, selectedOther };
  }, [enrichedStudents, actionsMap]);

  const handleSubmitPromotion = async () => {
    setError('');
    setResult(null);

    const payloadActions = enrichedStudents
      .map((st) => ({
        studentId: st._id,
        action: actionsMap[st._id] || 'SKIP',
      }))
      .filter((a) => a.action !== 'SKIP');

    if (payloadActions.length === 0) {
      setError('Select at least one eligible student to Promote, Retain, Graduate, or Issue TC.');
      return;
    }

    const parsedFee = Number(newTotalFee);
    if (Number.isNaN(parsedFee) || parsedFee < 0) {
      setError('Please enter a valid Annual Tuition Fee (₹) for the new academic year.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/v1/students/promote', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          fromYear,
          toYear,
          toGrade: toGrade === 'GRADUATED' ? fromGrade : toGrade,
          toSection: toSection.trim() || undefined,
          newTotalFee: parsedFee,
          studentActions: payloadActions,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to process class promotion.');
      }
      setResult(data);
      if (typeof onPromotionComplete === 'function') {
        onPromotionComplete(data, toYear);
      }
      loadClassStudents();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-[95] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden my-auto">
        {/* Top Modal Header */}
        <div className="bg-brand-navy text-white px-5 py-4 flex items-center justify-between gap-3 border-b border-brand-gold/30 flex-shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/10 border border-brand-gold/40 flex items-center justify-center flex-shrink-0">
              <GraduationCap className="w-5 h-5 text-brand-gold" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-serif font-bold truncate">
                {isKn ? 'ವರ್ಗ ಬಡ್ತಿ — ಶುಲ್ಕ ಪಾವತಿ ಪರಿಶೀಲನೆ' : 'Promote Class — Fee-Cleared Bulk Promotion'}
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-300 truncate">
                Zero carry-forward • Only fee-cleared students promote; past receipts stay archived in session history
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
          {/* Step 1: Source & Target Session Config */}
          <div className="bg-slate-50 rounded-xl border border-slate-200 p-3.5 sm:p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-brand-navy flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-brand-gold" />
                Step 1: Source &amp; Target Academic Session
              </h3>
              <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                Clean Ledger (Zero Arrears)
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
              <div>
                <label className="block text-[10.5px] font-bold text-slate-600 uppercase mb-1">
                  {isKn ? 'ಪ್ರಸ್ತುತ ವರ್ಷ' : 'From Year'}
                </label>
                <ScrollableSelect
                  aria-label="From Year"
                  value={fromYear}
                  onChange={(e) => {
                    setFromYear(e.target.value);
                    setToYear(getNextAcademicYear(e.target.value));
                  }}
                  options={ACADEMIC_YEARS.slice(0, 3).map((y) => ({ value: y, label: y }))}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800"
                />
              </div>

              <div>
                <label className="block text-[10.5px] font-bold text-slate-600 uppercase mb-1">
                  From Class
                </label>
                <ScrollableSelect
                  aria-label="From Class"
                  value={fromGrade}
                  onChange={(e) => setFromGrade(e.target.value)}
                  options={ALL_GRADES.map((g) => ({ value: g, label: g }))}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800"
                />
              </div>

              <div>
                <label className="block text-[10.5px] font-bold text-slate-600 uppercase mb-1">
                  From Sec
                </label>
                <ScrollableSelect
                  aria-label="From Section"
                  value={fromSection}
                  onChange={(e) => setFromSection(e.target.value)}
                  options={['All', 'A', 'B', 'C', 'N/A'].map((s) => ({ value: s, label: s }))}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800"
                />
              </div>

              <div>
                <label className="block text-[10.5px] font-bold text-slate-600 uppercase mb-1">
                  {isKn ? 'ಮುಂದಿನ ವರ್ಷ' : 'To Year'}
                </label>
                <ScrollableSelect
                  aria-label="To Year"
                  value={toYear}
                  onChange={(e) => setToYear(e.target.value)}
                  options={ACADEMIC_YEARS.filter((y) => y !== fromYear).map((y) => ({ value: y, label: y }))}
                  className="w-full px-2.5 py-2 rounded-lg border border-emerald-300 bg-emerald-50/40 text-xs font-bold text-brand-navy"
                />
              </div>

              <div>
                <label className="block text-[10.5px] font-bold text-slate-600 uppercase mb-1">
                  To Class
                </label>
                <ScrollableSelect
                  aria-label="To Class"
                  value={toGrade}
                  onChange={(e) => setToGrade(e.target.value)}
                  options={[
                    ...ALL_GRADES.map((g) => ({ value: g, label: g })),
                    { value: 'GRADUATED', label: 'Graduated (Alumni)' },
                  ]}
                  className="w-full px-2.5 py-2 rounded-lg border border-emerald-300 bg-emerald-50/40 text-xs font-bold text-brand-navy"
                />
              </div>

              <div>
                <label className="block text-[10.5px] font-bold text-slate-600 uppercase mb-1">
                  {toYear} Fee (₹)
                </label>
                <div className="relative">
                  <IndianRupee className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
                  <input
                    type="number"
                    min="0"
                    value={newTotalFee}
                    onChange={(e) => setNewTotalFee(e.target.value)}
                    placeholder="15000"
                    className="w-full pl-6 pr-2 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-800"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Alerts / Feedback */}
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {result && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>{result.message}</span>
              </div>
              {result.blockedPendingCount > 0 && (
                <div className="text-amber-800 text-[11px] pt-1">
                  Blocked due to pending dues:{' '}
                  {result.blockedStudents
                    .map((b) => `${b.studentName} (Due ₹${Number(b.pendingDue).toLocaleString('en-IN')})`)
                    .join(', ')}
                </div>
              )}
            </div>
          )}

          {/* Step 2: Student Eligibility & Clearance List */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-brand-navy flex items-center gap-1.5">
                <Users className="w-4 h-4 text-brand-gold" />
                Step 2: Fee-Clearance Gate ({fromGrade} • {fromYear})
              </h3>
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {isKn ? 'ಶುಲ್ಕ ಪಾವತಿಸಲಾಗಿದೆ' : 'Fee Cleared'}: {counts.cleared}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                  {isKn ? 'ಬಾಕಿ ಶುಲ್ಕ' : 'Pending Fee (Locked)'}: {counts.pending}
                </span>
                <button
                  type="button"
                  onClick={loadClassStudents}
                  className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
                  title="Refresh student fee status"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            {loading ? (
              <div className="py-10 text-center text-slate-500 text-xs flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-brand-navy" />
                Loading students in {fromGrade} ({fromYear})...
              </div>
            ) : enrichedStudents.length === 0 ? (
              <div className="py-10 text-center bg-slate-50 rounded-xl border border-dashed border-slate-300 text-slate-500 text-xs">
                No active students found in <strong>{fromGrade}</strong> for academic year{' '}
                <strong>{fromYear}</strong>.
              </div>
            ) : (
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="overflow-x-auto max-h-[340px]">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 text-slate-600 uppercase text-[10.5px] sticky top-0 z-10">
                      <tr>
                        <th className="px-3 py-2.5">Student</th>
                        <th className="px-3 py-2.5">{fromYear} Fee Status</th>
                        <th className="px-3 py-2.5 text-right">Promotion Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {enrichedStudents.map((st) => {
                        const currentAction = actionsMap[st._id] || 'SKIP';
                        return (
                          <tr
                            key={st._id}
                            className={
                              st._isCleared
                                ? 'bg-white hover:bg-slate-50/70'
                                : 'bg-amber-50/40 hover:bg-amber-50/70'
                            }
                          >
                            <td className="px-3 py-2.5">
                              <div className="font-bold text-slate-800">{st.studentName}</div>
                              <div className="text-[11px] text-slate-500">
                                {st.admissionNumber} • {st.grade}
                                {st.section && st.section !== 'N/A' ? ` (${st.section})` : ''}
                              </div>
                            </td>
                            <td className="px-3 py-2.5">
                              {st._isCleared ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold text-[11px]">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  {isKn ? 'ಶುಲ್ಕ ಪಾವತಿಸಲಾಗಿದೆ ✓' : 'Fee Cleared ✓'} (₹
                                  {st._paidAmount.toLocaleString('en-IN')})
                                </span>
                              ) : (
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200 font-semibold text-[11px]">
                                    <Lock className="w-3 h-3" />
                                    {isKn
                                      ? `ಬಾಕಿ ₹${st._pendingDue.toLocaleString('en-IN')} ಪಾವತಿಸಿ`
                                      : `Clear ₹${st._pendingDue.toLocaleString('en-IN')} Due to Promote`}
                                  </span>
                                  {typeof onRecordPayment === 'function' && (
                                    <button
                                      type="button"
                                      onClick={() => onRecordPayment(st)}
                                      className="text-[11px] font-bold text-brand-navy underline hover:text-brand-gold cursor-pointer"
                                    >
                                      Record Payment
                                    </button>
                                  )}
                                </div>
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-right">
                              <select
                                value={currentAction}
                                onChange={(e) =>
                                  setActionsMap((prev) => ({
                                    ...prev,
                                    [st._id]: e.target.value,
                                  }))
                                }
                                className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                                  currentAction === 'PROMOTE'
                                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                    : currentAction === 'SKIP'
                                      ? 'border-slate-200 bg-white text-slate-500'
                                      : 'border-amber-300 bg-amber-50 text-amber-900'
                                }`}
                              >
                                <option value="PROMOTE" disabled={!st._isCleared || toGrade === 'GRADUATED'}>
                                  {st._isCleared
                                    ? `Promote → ${toGrade}`
                                    : `🔒 Promote Locked (Pending Due)`}
                                </option>
                                <option value="RETAIN">Retain in {fromGrade} ({toYear})</option>
                                <option value="GRADUATE">Mark Graduated (Alumni)</option>
                                <option value="TC_ISSUED">Mark TC Issued</option>
                                <option value="SKIP">Skip for Now</option>
                              </select>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 flex-shrink-0">
          <div className="text-xs text-slate-600">
            Selected: <strong className="text-emerald-700">{counts.selectedPromote} Promote</strong>
            {counts.selectedOther > 0 && (
              <>
                {' '}
                • <strong className="text-amber-700">{counts.selectedOther} Retain/Exit</strong>
              </>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-100 cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              disabled={submitting || (counts.selectedPromote === 0 && counts.selectedOther === 0)}
              onClick={handleSubmitPromotion}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-brand-navy hover:bg-brand-navyDark disabled:opacity-50 text-white text-xs font-bold shadow-sm transition cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Processing...</span>
                </>
              ) : (
                <>
                  <span>
                    {isKn ? 'ವರ್ಗ ಬಡ್ತಿ ದೃಢೀಕರಿಸಿ' : `Confirm Promotion (${fromYear} → ${toYear})`}
                  </span>
                  <ArrowRight className="w-4 h-4 text-brand-gold" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

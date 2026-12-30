import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Printer,
  MessageCircle,
  X,
  CheckCircle2,
  Download,
  Copy,
  Award,
  FileSpreadsheet,
  AlertCircle,
} from 'lucide-react';
import { SCHOOL_INFO } from '../../constants/schoolData';
import { useTenant } from '../../context/TenantContext';
import { useLanguage } from '../../context/LanguageContext';
import { generateProgressReportImage } from '../../utils/progressReportImageGenerator';
import OfficialDigitalSignature, {
  getOfficialDigitalSignatureHtml,
} from '../common/OfficialDigitalSignature';
import ScrollableSelect from '../common/ScrollableSelect';

const EXAM_TERMS = [
  'FA-1',
  'FA-2',
  'Mid-Term (SA-1)',
  'FA-3',
  'FA-4',
  'Annual Exam (SA-2)',
];

function computeLetterGrade(pct) {
  if (pct >= 90) return 'A+';
  if (pct >= 80) return 'A';
  if (pct >= 70) return 'B+';
  if (pct >= 60) return 'B';
  if (pct >= 50) return 'C';
  if (pct >= 35) return 'D';
  return 'E';
}

export default function PrintableReportCardModal({ student, onClose, onEditMarks }) {
  const { school } = useTenant();
  const { language } = useLanguage();

  const examResults = useMemo(
    () => (Array.isArray(student?.examResults) ? student.examResults : []),
    [student]
  );

  const [selectedTerm, setSelectedTerm] = useState(() => {
    if (examResults.length > 0) {
      return examResults[examResults.length - 1]?.term || 'FA-1';
    }
    return 'FA-1';
  });
  const [sharingImage, setSharingImage] = useState(false);
  const [generatedImg, setGeneratedImg] = useState(null);
  const [shareFeedback, setShareFeedback] = useState('');

  useEffect(() => {
    if (examResults.length > 0) {
      const hasCurrent = examResults.some((r) => r.term === selectedTerm);
      if (!hasCurrent) {
        setSelectedTerm(examResults[examResults.length - 1]?.term || 'FA-1');
      }
    }
  }, [examResults, selectedTerm]);

  useEffect(() => {
    setGeneratedImg(null);
    setShareFeedback('');
  }, [selectedTerm, student?._id]);

  // Pre-generate the Report Card PNG in the background so iOS Safari (iPhone)
  // can open WhatsApp or invoke navigator.share synchronously within the user tap gesture.
  useEffect(() => {
    let cancelled = false;
    const currentResult = examResults.find((r) => r.term === selectedTerm) || null;
    const currentSubjects = Array.isArray(currentResult?.subjects) ? currentResult.subjects : [];
    if (!student || currentSubjects.length === 0) return undefined;

    const timer = setTimeout(async () => {
      try {
        const imgData = await buildImagePayload();
        if (!cancelled) {
          setGeneratedImg(imgData);
        }
      } catch {
        // Silent background pre-generation failure; will retry on click
      }
    }, 60);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [selectedTerm, student?._id, examResults]);

  if (!student) return null;

  const activeResult = examResults.find((r) => r.term === selectedTerm) || null;
  const subjects = Array.isArray(activeResult?.subjects) ? activeResult.subjects : [];
  const hasMarks = subjects.length > 0;

  const totalMaxMarks = subjects.reduce((sum, s) => sum + (Number(s.maxMarks) || 100), 0);
  const totalObtainedMarks = subjects.reduce((sum, s) => sum + (Number(s.marksObtained) || 0), 0);
  const overallPercentage =
    totalMaxMarks > 0 ? Number(((totalObtainedMarks / totalMaxMarks) * 100).toFixed(1)) : 0;
  const overallGrade = totalMaxMarks > 0 ? computeLetterGrade(overallPercentage) : '—';
  const attendancePercentage = activeResult?.attendancePercentage ?? 100;
  const teacherRemarks =
    activeResult?.classTeacherRemarks ||
    'Consistent academic progress and active classroom participation.';

  const schoolLogoUrl = school?.branding?.logoUrl || SCHOOL_INFO.logoUrl || '/images/logo.jpg';
  const societyName = (school?.societyName || "KHANATTI EDUCATION SOCIETY'S").toUpperCase();
  const schoolName = (school?.name || 'SHRI SIDDHAROODHA ENGLISH MEDIUM SCHOOL').toUpperCase();
  const schoolAddressLine = `${school?.address || 'Khanatti, Mudalgi Taluk, Belagavi Dist - 591312'}${school?.regNo ? ` | Reg: ${school.regNo}` : ''}`;
  const schoolContactLine = `Phone: ${school?.phone || '+91 77957 70785'}${school?.email ? ` • Email: ${school.email}` : ''}`;
  const schoolWatermark = (school?.schoolCode || 'KES KHANATTI').replace(/_/g, ' ').toUpperCase();

  const academicYear = activeResult?.academicYear || student.academicYear || '2026-2027';
  const normSec = String(student.section || '').trim().toUpperCase();
  const hasValidSection =
    normSec && normSec !== 'N/A' && normSec !== 'NOT APPLICABLE' && normSec !== 'NONE';
  const gradeAndSectionLabel = hasValidSection
    ? `${student.grade || '—'} (Sec ${student.section})`
    : `${student.grade || '—'}`;

  const fatherName = student.father?.name || student.fatherName || '—';
  const motherName =
    student.mother?.name && String(student.mother.name) !== 'true'
      ? student.mother.name
      : student.motherName && String(student.motherName) !== 'true'
        ? student.motherName
        : '—';
  const village =
    student.residentialAddress?.villageOrTown || student.residentialVillage || 'Khanatti';
  const rawPhone = String(
    student.whatsappNumber ||
      student.primaryPhone ||
      student.father?.mobile ||
      student.father?.mobileNumber ||
      student.mother?.mobile ||
      student.parentPhone ||
      ''
  ).replace(/\D/g, '');
  const clean10Phone =
    rawPhone.length === 12 && rawPhone.startsWith('91')
      ? rawPhone.slice(2)
      : rawPhone.length === 11 && rawPhone.startsWith('0')
        ? rawPhone.slice(1)
        : rawPhone;

  const publishedDateObj = activeResult?.publishedAt
    ? new Date(activeResult.publishedAt)
    : new Date();
  const formattedDate = publishedDateObj.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const buildImagePayload = async () =>
    generateProgressReportImage({
      student,
      school,
      selectedTerm,
      academicYear,
      formattedDate,
      gradeAndSectionLabel,
      fatherName,
      motherName,
      village,
      attendancePercentage,
      subjects,
      totalMaxMarks,
      totalObtainedMarks,
      overallPercentage,
      overallGrade,
      teacherRemarks,
    });

  const triggerDownload = (dataUrl, fileName) => {
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const buildWhatsAppMessage = () => {
    const activeSchoolName = school?.name || 'Shri Siddharoodha English Medium School, Khanatti';
    const activeSchoolNameKn = school?.nameKn || 'ಶ್ರೀ ಸಿದ್ಧಾರೂಢ ಆಂಗ್ಲ ಮಾಧ್ಯಮ ಶಾಲೆ, ಖಾನಟ್ಟಿ';
    const activeHelpline = school?.phone || '+91 77957 70785';
    const portalUrl = `https://shalaone.in/school/${school?.slug || 'kes-khanatti'}`;

    const subjectLines = subjects.map((sub) => {
      const max = Number(sub.maxMarks) || 100;
      const obt = Number(sub.marksObtained) || 0;
      const pct = max > 0 ? Math.round((obt / max) * 100) : 0;
      const gr = sub.grade || computeLetterGrade(pct);
      return `• ${sub.subjectName}: *${obt} / ${max}* (${gr})`;
    });

    if (language === 'kn') {
      return [
        `ನಮಸ್ಕಾರ ${fatherName} ಅವರಿಗೆ,`,
        '',
        `*${activeSchoolNameKn}* — ಅಧಿಕೃತ ಪ್ರಗತಿ ಪತ್ರ (Report Card)`,
        '',
        `• *ವಿದ್ಯಾರ್ಥಿ:* ${student.studentName}`,
        `• *ದಾಖಲಾತಿ ಸಂಖ್ಯೆ:* ${student.admissionNumber || '—'}`,
        `• *ತರಗತಿ:* ${gradeAndSectionLabel} | *ಶೈಕ್ಷಣಿಕ ವರ್ಷ:* ${academicYear}`,
        `• *ಪರೀಕ್ಷೆ:* *${selectedTerm}*`,
        '',
        `*ವಿಷಯವಾರು ಅಂಕಗಳು:*`,
        ...subjectLines,
        '',
        `• *ಒಟ್ಟು ಅಂಕಗಳು:* *${totalObtainedMarks} / ${totalMaxMarks}*`,
        `• *ಶೇಕಡಾವಾರು:* *${overallPercentage}%* | *ಗ್ರೇಡ್:* *${overallGrade}*`,
        `• *ಹಾಜರಾತಿ:* ${attendancePercentage}%`,
        `• *ಶಿಕ್ಷಕರ ಟಿಪ್ಪಣಿ:* ${teacherRemarks}`,
        '',
        `ಪೋಷಕರ ಪೋರ್ಟಲ್‌ನಲ್ಲಿ ಡಿಜಿಟಲ್ ಅಂಕಪಟ್ಟಿ ನೋಡಿ:`,
        `🔗 ${portalUrl}`,
        `ಕಚೇರಿ ಸಹಾಯವಾಣಿ: ${activeHelpline}`,
      ].join('\n');
    }

    return [
      `Namaste ${fatherName},`,
      '',
      `*${activeSchoolName}* — Official Progress Report Card`,
      '',
      `• *Student:* ${student.studentName}`,
      `• *Admission No:* ${student.admissionNumber || '—'}`,
      `• *Class:* ${gradeAndSectionLabel} | *AY:* ${academicYear}`,
      `• *Examination:* *${selectedTerm}*`,
      '',
      `*Subject-Wise Marks:*`,
      ...subjectLines,
      '',
      `• *Grand Total:* *${totalObtainedMarks} / ${totalMaxMarks}*`,
      `• *Percentage:* *${overallPercentage}%* | *Grade:* *${overallGrade}*`,
      `• *Attendance:* ${attendancePercentage}%`,
      `• *Teacher Remarks:* ${teacherRemarks}`,
      '',
      `View & download anytime on the Parent Portal:`,
      `🔗 ${portalUrl}`,
      `Office Helpline: ${activeHelpline}`,
    ].join('\n');
  };

  const directParentWhatsAppUrl =
    clean10Phone.length === 10
      ? `https://wa.me/91${clean10Phone}?text=${encodeURIComponent(buildWhatsAppMessage())}`
      : `https://wa.me/?text=${encodeURIComponent(buildWhatsAppMessage())}`;

  const handleDownloadPng = async () => {
    setSharingImage(true);
    try {
      const imgData = await buildImagePayload();
      setGeneratedImg(imgData);
      triggerDownload(imgData.dataUrl, imgData.fileName);
      setShareFeedback(`Report Card PNG "${imgData.fileName}" downloaded!`);
    } finally {
      setSharingImage(false);
    }
  };

  const handleCopyPng = async (imgToCopy) => {
    const targetImg = imgToCopy || generatedImg || (await buildImagePayload());
    setGeneratedImg(targetImg);
    if (
      targetImg?.blob &&
      navigator.clipboard &&
      typeof window.ClipboardItem !== 'undefined'
    ) {
      await navigator.clipboard.write([
        new window.ClipboardItem({ 'image/png': targetImg.blob }),
      ]);
      setShareFeedback(
        'Report Card image copied to clipboard! Press Ctrl + V in WhatsApp to paste the image.'
      );
      return true;
    }
    return false;
  };

  const canNativeShareFile = Boolean(
    typeof navigator !== 'undefined' &&
      generatedImg?.file &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [generatedImg.file] })
  );

  const handleNativeSharePng = async () => {
    if (!generatedImg?.file || typeof navigator.share !== 'function') return;
    try {
      await navigator.share({
        files: [generatedImg.file],
        title: `Progress Report Card - ${student.studentName} (${selectedTerm})`,
      });
    } catch (err) {
      if (err?.name !== 'AbortError') {
        triggerDownload(generatedImg.dataUrl, generatedImg.fileName);
      }
    }
  };

  const handleShareToWhatsApp = async () => {
    setSharingImage(true);
    setShareFeedback('');

    const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
    const isIOS =
      /iPhone|iPad|iPod/i.test(ua) ||
      (typeof navigator !== 'undefined' &&
        navigator.platform === 'MacIntel' &&
        navigator.maxTouchPoints > 1);

    // IMPORTANT FOR iOS SAFARI (iPhone):
    // Open the parent's WhatsApp URL synchronously inside the tap handler BEFORE any `await`,
    // otherwise Safari's popup/gesture blocker silently drops `window.open` and `navigator.share`.
    const openedWin = window.open(directParentWhatsAppUrl, '_blank', 'noopener,noreferrer');

    try {
      const imgData = generatedImg || (await buildImagePayload());
      if (!generatedImg) {
        setGeneratedImg(imgData);
      }

      let copied = false;
      try {
        copied = await handleCopyPng(imgData);
      } catch {
        copied = false;
      }

      // On Desktop / Android, also download the PNG automatically.
      // On iOS Safari, skip auto-download during WhatsApp launch so Safari's download prompt
      // doesn't interrupt switching to WhatsApp; user can tap "Share PNG Image" or "Download Image".
      if (!isIOS) {
        triggerDownload(imgData.dataUrl, imgData.fileName);
      }

      if (isIOS) {
        setShareFeedback(
          openedWin
            ? `Opened Parent's WhatsApp! You can also tap "Share PNG Image" below to send or save the Report Card image.`
            : `Report Card ready! Tap "Open Parent's WhatsApp" below to message the parent directly, or "Share PNG Image" to send the PNG.`
        );
      } else {
        setShareFeedback(
          copied
            ? `Opened Parent's WhatsApp! Report Card PNG is copied to clipboard & saved as "${imgData.fileName}" — press Ctrl + V in WhatsApp to attach the image too.`
            : `Opened Parent's WhatsApp & downloaded "${imgData.fileName}" — attach the downloaded PNG image in the chat!`
        );
      }
    } catch (err) {
      if (err?.name !== 'AbortError') {
        console.error('Error generating report card image:', err);
      }
      setShareFeedback(
        `Tap "Open Parent's WhatsApp" below to send the Report Card directly to the parent.`
      );
    } finally {
      setSharingImage(false);
    }
  };

  const handlePrintReportCard = () => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const logoSrc =
      schoolLogoUrl.startsWith('http') || schoolLogoUrl.startsWith('data:')
        ? schoolLogoUrl
        : `${origin}${schoolLogoUrl}`;

    const printWin = window.open('', '_blank', 'width=940,height=840');
    if (!printWin) {
      window.print();
      return;
    }

    const rowsHtml =
      subjects.length > 0
        ? subjects
            .map((sub, idx) => {
              const max = Number(sub.maxMarks) || 100;
              const obt = Number(sub.marksObtained) || 0;
              const pct = max > 0 ? Math.round((obt / max) * 100) : 0;
              const grade = sub.grade || computeLetterGrade(pct);
              return `
                <tr>
                  <td style="text-align:center;">${idx + 1}</td>
                  <td><strong>${sub.subjectName}</strong></td>
                  <td style="text-align:center;font-family:monospace;">${max}</td>
                  <td style="text-align:center;font-family:monospace;font-weight:bold;">${obt}</td>
                  <td style="text-align:center;font-family:monospace;font-weight:bold;color:#1A365D;">${grade}</td>
                  <td style="font-size:10.5px;color:#475569;">${sub.remarks || (pct >= 35 ? 'Pass' : 'Needs Focus')}</td>
                </tr>
              `;
            })
            .join('')
        : `<tr><td colspan="6" style="text-align:center;padding:18px;color:#64748b;">No marks entered for ${selectedTerm} yet.</td></tr>`;

    printWin.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Progress Report Card - ${student.studentName} (${selectedTerm})</title>
          <style>
            @page { size: A4 portrait; margin: 10mm 12mm; }
            * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
            body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; margin: 0; padding: 0; background: #fff; }
            .card { position: relative; border: 2px solid #1A365D; border-radius: 10px; padding: 18px 20px; overflow: hidden; }
            .watermark { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-family: Georgia, serif; font-size: 56px; font-weight: bold; letter-spacing: 6px; color: rgba(26,54,93,0.045); pointer-events: none; z-index: 0; }
            .z1 { position: relative; z-index: 1; }
            .header { display: flex; align-items: center; justify-content: space-between; gap: 12px; border-bottom: 2px solid #1A365D; padding-bottom: 10px; margin-bottom: 12px; }
            .logo { width: 62px; height: 62px; border-radius: 50%; object-fit: contain; border: 2px solid #D97706; padding: 2px; background: #fff; }
            .titles { flex: 1; text-align: center; }
            .society { font-size: 10px; font-weight: bold; letter-spacing: 1px; color: #475569; text-transform: uppercase; }
            .school { font-family: Georgia, serif; font-size: 17px; font-weight: bold; color: #1A365D; margin: 2px 0; }
            .sub { font-size: 10.5px; color: #334155; }
            .badge { display: inline-block; background: #1A365D; color: #fff; font-size: 9.5px; font-weight: bold; padding: 4px 9px; border-radius: 5px; letter-spacing: 0.6px; }
            .meta { display: flex; justify-content: space-between; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 7px 12px; font-size: 11.5px; margin-bottom: 12px; }
            .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 18px; font-size: 11.5px; margin-bottom: 12px; }
            .lbl { color: #64748b; }
            table { width: 100%; border-collapse: collapse; font-size: 11.5px; margin-bottom: 12px; }
            th { background: #f1f5f9; color: #1e293b; border: 1px solid #94a3b8; padding: 6px 8px; text-align: left; }
            td { border: 1px solid #94a3b8; padding: 6px 8px; }
            .tot td { background: #f8fafc; font-weight: bold; }
            .remarks { background: #fffbeb; border: 1px solid #fde68a; border-radius: 6px; padding: 8px 12px; font-size: 11.5px; margin-bottom: 24px; }
            .sigs { display: flex; justify-content: space-between; align-items: flex-end; padding-top: 16px; font-size: 11px; font-weight: bold; color: #334155; }
            .sig-box { border-top: 1px dashed #475569; padding-top: 5px; min-width: 190px; text-align: center; }
          </style>
        </head>
        <body>
          <div class="card">
            <div class="watermark">${schoolWatermark}</div>
            <div class="header z1">
              <img class="logo" src="${logoSrc}" alt="School Logo" />
              <div class="titles">
                <div class="society">${societyName}</div>
                <div class="school">${schoolName}</div>
                <div class="sub">${schoolAddressLine}</div>
                <div class="sub">${schoolContactLine}</div>
              </div>
              <div style="text-align:right;">
                <span class="badge">PROGRESS REPORT CARD</span>
                <div style="font-size:10px;color:#475569;margin-top:5px;">Date: <strong>${formattedDate}</strong></div>
              </div>
            </div>

            <div class="meta z1">
              <div>Examination: <strong style="color:#b45309;">${selectedTerm}</strong></div>
              <div>Admission No: <strong>${student.admissionNumber || '—'}</strong></div>
              <div>Academic Year: <strong>${academicYear}</strong></div>
            </div>

            <div class="grid z1">
              <div><span class="lbl">Student Name:</span> <strong>${student.studentName || '—'}</strong></div>
              <div><span class="lbl">Class / Grade:</span> <strong>${gradeAndSectionLabel}</strong></div>
              <div><span class="lbl">Father / Guardian:</span> <strong>${fatherName}</strong></div>
              <div><span class="lbl">Mother's Name:</span> <strong>${motherName}</strong></div>
              <div><span class="lbl">Village / Town:</span> <strong>${village}</strong></div>
              <div><span class="lbl">Attendance:</span> <strong>${attendancePercentage}%</strong></div>
            </div>

            <table class="z1">
              <thead>
                <tr>
                  <th style="width:40px;text-align:center;">#</th>
                  <th>Subject</th>
                  <th style="width:85px;text-align:center;">Max Marks</th>
                  <th style="width:95px;text-align:center;">Obtained</th>
                  <th style="width:70px;text-align:center;">Grade</th>
                  <th style="width:140px;">Remarks</th>
                </tr>
              </thead>
              <tbody>
                ${rowsHtml}
                ${
                  hasMarks
                    ? `<tr class="tot">
                        <td colspan="2" style="text-align:right;">GRAND TOTAL &amp; OVERALL RESULT:</td>
                        <td style="text-align:center;font-family:monospace;">${totalMaxMarks}</td>
                        <td style="text-align:center;font-family:monospace;color:#065f46;font-size:13px;">${totalObtainedMarks}</td>
                        <td style="text-align:center;font-family:monospace;color:#1A365D;font-size:13px;">${overallGrade}</td>
                        <td style="color:#065f46;">${overallPercentage}% (${overallPercentage >= 35 ? 'PASS' : 'NEEDS IMPROVEMENT'})</td>
                      </tr>`
                    : ''
                }
              </tbody>
            </table>

            <div class="remarks z1">
              <strong>Class Teacher's Remarks:</strong> ${teacherRemarks}
            </div>

            <div class="sigs z1">
              <div class="sig-box">Parent / Guardian Signature</div>
              <div class="sig-box">Class Teacher Signature</div>
              <div style="text-align:center;">
                ${getOfficialDigitalSignatureHtml(logoSrc, { compact: true })}
                <div class="sig-box" style="color:#1A365D;">Principal / Headmaster Seal &amp; Signature</div>
              </div>
            </div>
          </div>

          <script>
            (function() {
              var printed = false;
              function triggerPrint() { if (printed) return; printed = true; window.focus(); window.print(); }
              var imgs = Array.prototype.slice.call(document.images);
              if (imgs.length === 0) window.onload = triggerPrint;
              else {
                var loaded = 0;
                function check() { loaded++; if (loaded >= imgs.length) setTimeout(triggerPrint, 120); }
                imgs.forEach(function(img) {
                  if (img.complete) check();
                  else { img.addEventListener('load', check); img.addEventListener('error', check); }
                });
                setTimeout(triggerPrint, 900);
              }
            })();
          </script>
        </body>
      </html>
    `);
    printWin.document.close();
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-[9999] overflow-y-auto bg-slate-900/80 backdrop-blur-xs p-3 sm:p-6 flex flex-col items-center"
      role="dialog"
      aria-modal="true"
      aria-label="Official Progress Report Card"
    >
      {/* Top Action Bar — Exact same executive header layout as Official Fee Receipt */}
      <div className="print:hidden w-full max-w-4xl bg-white rounded-xl shadow-lg p-4 mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-slate-200">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-mono font-bold text-xs">
              {student.admissionNumber || 'REPORT'} • {selectedTerm}
            </span>
            <h3 className="font-serif font-bold text-brand-navy text-base sm:text-lg">
              Official Progress Report Card
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2 mt-1">
            <p className="text-xs text-slate-500">
              Formatted for single A4 sheet printing • <strong>{student.studentName}</strong> ({gradeAndSectionLabel})
            </p>
            <ScrollableSelect
              aria-label="Select Exam Term"
              value={selectedTerm}
              onChange={(e) => setSelectedTerm(e.target.value)}
              options={EXAM_TERMS.map((term) => {
                const published = examResults.some((r) => r.term === term && r.subjects?.length > 0);
                return {
                  value: term,
                  label: published ? `${term} ✓` : term,
                };
              })}
              className="px-2.5 py-1 rounded-lg border border-amber-300 bg-amber-50/70 text-[11px] font-bold text-brand-navy min-w-[130px]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!hasMarks}
            onClick={handlePrintReportCard}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-brand-navy hover:bg-brand-navyDark disabled:opacity-50 text-white font-bold rounded-lg text-xs shadow-sm transition cursor-pointer"
          >
            <Printer className="w-4 h-4 text-brand-gold" />
            <span>Print Report Card (A4)</span>
          </button>

          <button
            type="button"
            disabled={!hasMarks || sharingImage}
            onClick={handleShareToWhatsApp}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold rounded-lg text-xs shadow-sm transition cursor-pointer"
          >
            <MessageCircle className="w-4 h-4" />
            <span>
              {sharingImage ? 'Generating Report Card...' : 'Share Report Card Image on WhatsApp'}
            </span>
          </button>

          <button
            type="button"
            disabled={!hasMarks || sharingImage}
            onClick={handleDownloadPng}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-brand-navy font-bold rounded-lg text-xs border border-slate-300 transition cursor-pointer"
            title="Download High-Resolution Report Card PNG Image"
          >
            <Download className="w-3.5 h-3.5 text-brand-gold" />
            <span>Download Image</span>
          </button>

          {typeof onEditMarks === 'function' && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onEditMarks(student);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 font-bold rounded-lg text-xs transition cursor-pointer"
            >
              <Award className="w-3.5 h-3.5 text-brand-gold" />
              <span>Edit Marks</span>
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg text-xs transition cursor-pointer"
            aria-label="Close report card modal"
          >
            <X className="w-3.5 h-3.5" />
            <span>Close</span>
          </button>
        </div>
      </div>

      {/* WhatsApp Share Helper Banner */}
      {shareFeedback && (
        <div className="w-full max-w-4xl mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs flex flex-wrap items-center justify-between gap-2 shadow-sm">
          <div className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            <span>{shareFeedback}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {canNativeShareFile && (
              <button
                type="button"
                onClick={handleNativeSharePng}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[11px] cursor-pointer"
              >
                <Download className="w-3 h-3" />
                <span>Share PNG Image</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => handleCopyPng()}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-emerald-300 text-emerald-800 font-bold text-[11px] hover:bg-emerald-100 cursor-pointer"
            >
              <Copy className="w-3 h-3" />
              <span>Copy Image</span>
            </button>
            <a
              href={directParentWhatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#16A34A] hover:bg-green-700 text-white font-bold text-[11px]"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Open Parent&apos;s WhatsApp</span>
            </a>
          </div>
        </div>
      )}

      {/* Visual Official Progress Report Card */}
      <div className="w-full max-w-4xl bg-white rounded-2xl shadow-2xl p-4 sm:p-6">
        {!hasMarks ? (
          <div className="py-12 px-6 text-center space-y-3 border-2 border-dashed border-slate-200 rounded-xl">
            <AlertCircle className="w-10 h-10 text-amber-500 mx-auto" />
            <h3 className="text-base font-bold text-brand-navy">
              No marks published for {selectedTerm} yet
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Enter marks for <strong>{student.studentName}</strong> first (or switch the term
              dropdown above to a published exam) to print, download, or share the Report Card on
              WhatsApp.
            </p>
            {typeof onEditMarks === 'function' && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEditMarks(student);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand-navy hover:bg-brand-navyDark text-white text-xs font-bold cursor-pointer"
              >
                <Award className="w-4 h-4 text-brand-gold" />
                <span>Enter / Publish Marks Now</span>
              </button>
            )}
          </div>
        ) : (
          <div className="border-2 border-brand-navy p-4 sm:p-6 rounded-xl bg-white text-slate-900 relative overflow-hidden">
            {/* Watermark */}
            <div className="pointer-events-none select-none absolute inset-0 flex items-center justify-center opacity-[0.04] font-serif text-4xl sm:text-6xl font-bold tracking-widest text-brand-navy">
              {schoolWatermark}
            </div>

            {/* Header */}
            <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b-2 border-brand-navy pb-3 mb-3">
              <div className="flex items-center gap-3">
                <img
                  src={schoolLogoUrl}
                  alt="School Logo"
                  className="w-14 h-14 rounded-full object-contain border-2 border-brand-gold bg-white p-0.5 flex-shrink-0"
                />
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    {societyName}
                  </div>
                  <h3 className="text-base sm:text-lg font-serif font-bold text-brand-navy leading-tight">
                    {schoolName}
                  </h3>
                  <div className="text-[11px] text-slate-600">{schoolAddressLine}</div>
                  <div className="text-[10.5px] text-slate-500">{schoolContactLine}</div>
                </div>
              </div>
              <div className="sm:text-right flex-shrink-0">
                <span className="inline-block px-2.5 py-1 rounded bg-brand-navy text-white text-[10px] font-bold uppercase tracking-wider">
                  Progress Report Card
                </span>
                <div className="text-[11px] text-slate-500 mt-1">
                  Date: <strong className="text-slate-800">{formattedDate}</strong>
                </div>
              </div>
            </div>

            {/* Meta Bar */}
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs mb-3">
              <div>
                Examination: <strong className="text-brand-gold">{selectedTerm}</strong>
              </div>
              <div>
                Admission No: <strong className="font-mono">{student.admissionNumber || '—'}</strong>
              </div>
              <div>
                Academic Year: <strong>{academicYear}</strong>
              </div>
            </div>

            {/* Student Info Grid */}
            <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs mb-4">
              <div>
                <span className="text-slate-500">Student Name:</span>{' '}
                <strong className="text-slate-900">{student.studentName}</strong>
              </div>
              <div>
                <span className="text-slate-500">Class / Grade:</span>{' '}
                <strong className="text-slate-900">{gradeAndSectionLabel}</strong>
              </div>
              <div>
                <span className="text-slate-500">Father / Guardian:</span>{' '}
                <strong className="text-slate-900">{fatherName}</strong>
              </div>
              <div>
                <span className="text-slate-500">Mother&apos;s Name:</span>{' '}
                <strong className="text-slate-900">{motherName}</strong>
              </div>
              <div>
                <span className="text-slate-500">Village / Town:</span>{' '}
                <strong className="text-slate-900">{village}</strong>
              </div>
              <div>
                <span className="text-slate-500">Attendance:</span>{' '}
                <strong className="text-emerald-700">{attendancePercentage}%</strong>
              </div>
            </div>

            {/* Subject Marks Table */}
            <div className="relative z-10 overflow-x-auto mb-3">
              <table className="w-full text-xs border-collapse border border-slate-300">
                <thead>
                  <tr className="bg-slate-100 text-slate-800">
                    <th className="border border-slate-300 p-2 text-center w-10">#</th>
                    <th className="border border-slate-300 p-2 text-left">Subject</th>
                    <th className="border border-slate-300 p-2 text-center w-24">Max Marks</th>
                    <th className="border border-slate-300 p-2 text-center w-24">Obtained</th>
                    <th className="border border-slate-300 p-2 text-center w-20">Grade</th>
                    <th className="border border-slate-300 p-2 text-left w-36">Remarks</th>
                  </tr>
                </thead>
                <tbody>
                  {subjects.map((sub, idx) => {
                    const max = Number(sub.maxMarks) || 100;
                    const obt = Number(sub.marksObtained) || 0;
                    const pct = max > 0 ? Math.round((obt / max) * 100) : 0;
                    const grade = sub.grade || computeLetterGrade(pct);
                    return (
                      <tr key={`${sub.subjectName}-${idx}`}>
                        <td className="border border-slate-300 p-2 text-center">{idx + 1}</td>
                        <td className="border border-slate-300 p-2 font-semibold text-slate-800">
                          {sub.subjectName}
                        </td>
                        <td className="border border-slate-300 p-2 text-center font-mono">
                          {max}
                        </td>
                        <td className="border border-slate-300 p-2 text-center font-mono font-bold text-slate-900">
                          {obt}
                        </td>
                        <td className="border border-slate-300 p-2 text-center font-mono font-bold text-brand-navy">
                          {grade}
                        </td>
                        <td className="border border-slate-300 p-2 text-[11px] text-slate-600">
                          {sub.remarks || (pct >= 35 ? 'Pass' : 'Needs Focus')}
                        </td>
                      </tr>
                    );
                  })}
                  <tr className="bg-slate-50 font-bold">
                    <td colSpan={2} className="border border-slate-300 p-2 text-right uppercase">
                      Grand Total &amp; Result:
                    </td>
                    <td className="border border-slate-300 p-2 text-center font-mono">
                      {totalMaxMarks}
                    </td>
                    <td className="border border-slate-300 p-2 text-center font-mono text-emerald-700 text-sm">
                      {totalObtainedMarks}
                    </td>
                    <td className="border border-slate-300 p-2 text-center font-mono text-brand-navy text-sm">
                      {overallGrade}
                    </td>
                    <td className="border border-slate-300 p-2 text-emerald-700">
                      {overallPercentage}% ({overallPercentage >= 35 ? 'PASS' : 'NEEDS FOCUS'})
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Remarks */}
            <div className="relative z-10 bg-amber-50/80 border border-amber-200 rounded-lg px-3 py-2 text-xs mb-5">
              <span className="font-bold text-slate-700">Class Teacher&apos;s Remarks: </span>
              <span className="text-slate-700">{teacherRemarks}</span>
            </div>

            {/* Signatures */}
            <div className="relative z-10 flex flex-wrap items-end justify-between gap-4 pt-3 text-xs font-semibold text-slate-700">
              <div className="border-t border-dashed border-slate-400 pt-1.5 min-w-[160px] text-center">
                Parent / Guardian Signature
              </div>
              <div className="border-t border-dashed border-slate-400 pt-1.5 min-w-[160px] text-center">
                Class Teacher Signature
              </div>
              <div className="text-center">
                <OfficialDigitalSignature compact />
                <div className="border-t border-dashed border-slate-400 pt-1.5 min-w-[200px] text-brand-navy">
                  Principal / Headmaster Seal &amp; Signature
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(modalContent, document.body)
    : modalContent;
}

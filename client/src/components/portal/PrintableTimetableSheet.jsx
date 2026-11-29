import React from 'react';
import { createPortal } from 'react-dom';
import { Printer, Download, X } from 'lucide-react';
import { useTenant } from '../../context/TenantContext';
import { useLanguage } from '../../context/LanguageContext';
import { SCHOOL_INFO } from '../../constants/schoolData';
import OfficialDigitalSignature, {
  getOfficialDigitalSignatureHtml,
} from '../common/OfficialDigitalSignature';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default function PrintableTimetableSheet({
  isOpen,
  onClose,
  title,
  subtitle,
  academicYear = '2026-27',
  periods = [],
  schedule = [],
  mode = 'class', // 'class' | 'teacher'
  teacherAssignments = [],
}) {
  const { school } = useTenant();
  const { language } = useLanguage();

  if (!isOpen) return null;

  const schoolLogoUrl = school?.branding?.logoUrl || SCHOOL_INFO.logoUrl || '/images/logo.jpg';
  const societyName = (school?.societyName || "KHANATTI EDUCATION SOCIETY'S").toUpperCase();
  const schoolName = school?.name || 'Shri Siddharoodha English Medium School';
  const schoolNameKn = school?.nameKn || '';
  const schoolAddress = school?.address || 'Khanatti, Mudalgi Taluk, Belagavi Dist - 591312';
  const regNo = school?.regNo || SCHOOL_INFO.registrationNo;
  const phone = school?.phone || SCHOOL_INFO.phoneDisplay;
  const primaryColor = school?.theme?.primaryColor || '#1A365D';

  const cellMap = new Map();
  if (mode === 'class') {
    for (const c of schedule || []) {
      cellMap.set(`${c.day}_${c.periodNumber}`, c);
    }
  }

  const handlePrintLandscape = () => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const logoSrc = schoolLogoUrl.startsWith('http')
      ? schoolLogoUrl
      : `${origin}${schoolLogoUrl}`;

    const printWin = window.open('', '_blank', 'width=1120,height=780');
    if (!printWin) {
      window.print();
      return;
    }

    const rowsHtml =
      mode === 'class'
        ? (periods || [])
            .map((p) => {
              if (p.isBreak) {
                return `
                  <tr class="break-row">
                    <td class="time-col"><strong>${p.label}</strong><br/><span>${p.startTime} – ${p.endTime}</span></td>
                    <td colspan="6" class="break-cell">${p.label.toUpperCase()} (${p.startTime} – ${p.endTime})</td>
                  </tr>
                `;
              }
              const tds = DAYS.map((day) => {
                const cell = cellMap.get(`${day}_${p.periodNumber}`);
                if (!cell || (!cell.subject && !cell.teacherName)) {
                  return '<td class="empty-cell">—</td>';
                }
                const subj =
                  language === 'kn' && cell.subjectKn
                    ? `${cell.subjectKn} (${cell.subject})`
                    : cell.subject || '—';
                return `
                  <td>
                    <div class="subj">${subj}</div>
                    ${cell.teacherName ? `<div class="meta">${cell.teacherName}</div>` : ''}
                    ${cell.roomNo ? `<div class="room">Room: ${cell.roomNo}</div>` : ''}
                  </td>
                `;
              }).join('');
              return `
                <tr>
                  <td class="time-col"><strong>${p.label}</strong><br/><span>${p.startTime} – ${p.endTime}</span></td>
                  ${tds}
                </tr>
              `;
            })
            .join('')
        : (() => {
            // Group teacher assignments by startTime-endTime
            const timeSlots = Array.from(
              new Set((teacherAssignments || []).map((a) => `${a.startTime}–${a.endTime}`))
            ).sort();
            return timeSlots
              .map((slot) => {
                const tds = DAYS.map((day) => {
                  const found = (teacherAssignments || []).find(
                    (a) => a.day === day && `${a.startTime}–${a.endTime}` === slot
                  );
                  if (!found) return '<td class="empty-cell">—</td>';
                  return `
                    <td>
                      <div class="subj">${found.className}-${found.section}</div>
                      <div class="meta">${found.subject}</div>
                      ${found.roomNo ? `<div class="room">Room: ${found.roomNo}</div>` : ''}
                    </td>
                  `;
                }).join('');
                return `
                  <tr>
                    <td class="time-col"><strong>${slot}</strong></td>
                    ${tds}
                  </tr>
                `;
              })
              .join('');
          })();

    const sigHtml = getOfficialDigitalSignatureHtml(logoSrc, { compact: true });

    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${title} — ${schoolName}</title>
  <style>
    @page { size: A4 landscape; margin: 10mm; }
    * { box-sizing: border-box; font-family: Arial, Helvetica, sans-serif; }
    body { margin: 0; color: #0f172a; background: #fff; }
    .sheet { border: 2px solid ${primaryColor}; border-radius: 10px; padding: 14px 16px; }
    .header { display: flex; align-items: center; justify-content: space-between; border-bottom: 2px solid ${primaryColor}; padding-bottom: 10px; margin-bottom: 10px; }
    .logo { width: 58px; height: 58px; border-radius: 50%; object-fit: contain; border: 2px solid #D97706; padding: 2px; }
    .titles { text-align: center; flex: 1; padding: 0 12px; }
    .society { font-size: 9px; font-weight: 700; letter-spacing: 1px; color: #64748b; }
    .school { font-size: 16px; font-weight: 800; color: ${primaryColor}; margin: 2px 0; }
    .school-kn { font-size: 12px; font-weight: 700; color: #334155; }
    .sub { font-size: 9.5px; color: #475569; margin-top: 2px; }
    .meta-bar { display: flex; justify-content: space-between; align-items: center; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 6px 12px; margin-bottom: 10px; font-size: 11px; }
    table { width: 100%; border-collapse: collapse; table-layout: fixed; }
    th, td { border: 1px solid #cbd5e1; padding: 6px; text-align: center; vertical-align: middle; font-size: 10px; }
    th { background: ${primaryColor}; color: #fff; font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.5px; }
    .time-col { width: 115px; background: #f8fafc; color: ${primaryColor}; font-size: 9.5px; }
    .time-col span { color: #64748b; font-size: 8.5px; }
    .break-row td { background: #fef3c7; color: #92400e; font-weight: 700; font-size: 9.5px; }
    .subj { font-weight: 700; color: ${primaryColor}; font-size: 10.5px; }
    .meta { color: #475569; font-size: 9px; margin-top: 2px; }
    .room { color: #b45309; font-size: 8.5px; font-weight: 600; margin-top: 1px; }
    .empty-cell { color: #cbd5e1; }
    .footer { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 14px; padding-top: 8px; }
    .note { font-size: 9px; color: #64748b; }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <img class="logo" src="${logoSrc}" alt="School Logo" />
      <div class="titles">
        <div class="society">${societyName}</div>
        <div class="school">${schoolName.toUpperCase()}</div>
        ${schoolNameKn ? `<div class="school-kn">${schoolNameKn}</div>` : ''}
        <div class="sub">${schoolAddress} ${regNo ? `| Reg: ${regNo}` : ''} | Phone: ${phone}</div>
      </div>
      <div style="text-align:right;font-size:10px;">
        <div style="background:${primaryColor};color:#fff;padding:3px 8px;border-radius:4px;font-weight:700;">ACADEMIC TIMETABLE</div>
        <div style="margin-top:4px;">AY: <strong>${academicYear}</strong></div>
      </div>
    </div>

    <div class="meta-bar">
      <div><strong>${title}</strong></div>
      <div>${subtitle || ''}</div>
      <div>Printed: ${new Date().toLocaleDateString('en-IN')}</div>
    </div>

    <table>
      <thead>
        <tr>
          <th class="time-col">Period / Time</th>
          ${DAYS.map((d) => `<th>${d}</th>`).join('')}
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>

    <div class="footer">
      <div class="note">Official Academic Timetable • Generated by ShalaOne (ಶಾಲಾ ಒನ್)</div>
      <div>${sigHtml}</div>
    </div>
  </div>
  <script>window.onload = function() { window.print(); };</script>
</body>
</html>`;

    printWin.document.open();
    printWin.document.write(html);
    printWin.document.close();
  };

  return createPortal(
    <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-6xl w-full max-h-[92vh] flex flex-col overflow-hidden">
        {/* Modal Toolbar */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50">
          <div>
            <h3 className="font-serif font-bold text-base sm:text-lg text-brand-navy">
              Official A4 Timetable Print &amp; PDF Preview
            </h3>
            <p className="text-xs text-slate-500">{title} • AY {academicYear}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrintLandscape}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-navy hover:bg-brand-navyDark text-white text-xs font-semibold shadow-sm"
            >
              <Printer className="w-4 h-4 text-brand-gold" />
              <span>Print</span>
            </button>
            <button
              type="button"
              onClick={handlePrintLandscape}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-gold hover:bg-amber-700 text-white text-xs font-semibold shadow-sm"
            >
              <Download className="w-4 h-4" />
              <span>Download PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Preview Body */}
        <div className="p-4 sm:p-6 overflow-auto bg-slate-100">
          <div className="bg-white border-2 border-brand-navy rounded-xl p-5 shadow-sm min-w-[780px]">
            <div className="flex items-center justify-between gap-4 border-b-2 border-brand-navy pb-3.5 mb-3.5">
              <img
                src={schoolLogoUrl}
                alt="School Logo"
                className="w-14 h-14 rounded-full object-contain border-2 border-brand-gold p-0.5 bg-white"
              />
              <div className="text-center flex-1">
                <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
                  {societyName}
                </div>
                <div className="text-lg font-serif font-bold text-brand-navy">
                  {schoolName.toUpperCase()}
                </div>
                {schoolNameKn && (
                  <div className="text-xs font-semibold text-slate-700">{schoolNameKn}</div>
                )}
                <div className="text-[11px] text-slate-600">
                  {schoolAddress} {regNo ? `| Reg: ${regNo}` : ''} • Phone: {phone}
                </div>
              </div>
              <div className="text-right text-xs">
                <span className="inline-block bg-brand-navy text-white px-2.5 py-1 rounded font-bold text-[10px]">
                  ACADEMIC TIMETABLE
                </span>
                <div className="mt-1 font-semibold text-slate-700">AY: {academicYear}</div>
              </div>
            </div>

            <div className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2 mb-3 text-xs">
              <strong className="text-brand-navy">{title}</strong>
              <span className="text-slate-600">{subtitle}</span>
            </div>

            <table className="w-full border-collapse text-center text-xs">
              <thead>
                <tr className="bg-brand-navy text-white">
                  <th className="border border-slate-300 py-2 px-2 w-28">Period / Time</th>
                  {DAYS.map((d) => (
                    <th key={d} className="border border-slate-300 py-2 px-2">
                      {d}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {mode === 'class'
                  ? (periods || []).map((p) => {
                      if (p.isBreak) {
                        return (
                          <tr key={p.periodNumber} className="bg-amber-50 text-amber-900 font-bold">
                            <td className="border border-slate-300 py-2 px-2 text-[11px]">
                              {p.label}
                              <div className="text-[10px] font-normal">
                                {p.startTime}–{p.endTime}
                              </div>
                            </td>
                            <td colSpan={6} className="border border-slate-300 py-2 px-2">
                              {p.label.toUpperCase()} ({p.startTime} – {p.endTime})
                            </td>
                          </tr>
                        );
                      }
                      return (
                        <tr key={p.periodNumber}>
                          <td className="border border-slate-300 py-2 px-2 bg-slate-50 font-semibold text-brand-navy text-[11px]">
                            {p.label}
                            <div className="text-[10px] font-normal text-slate-500">
                              {p.startTime}–{p.endTime}
                            </div>
                          </td>
                          {DAYS.map((day) => {
                            const cell = cellMap.get(`${day}_${p.periodNumber}`);
                            return (
                              <td key={day} className="border border-slate-300 py-2 px-2 align-middle">
                                {cell && (cell.subject || cell.teacherName) ? (
                                  <div>
                                    <div className="font-bold text-brand-navy">{cell.subject}</div>
                                    {cell.teacherName && (
                                      <div className="text-[10px] text-slate-600">
                                        {cell.teacherName}
                                      </div>
                                    )}
                                    {cell.roomNo && (
                                      <div className="text-[10px] font-semibold text-amber-700">
                                        Room: {cell.roomNo}
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-slate-300">—</span>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })
                  : Array.from(
                      new Set((teacherAssignments || []).map((a) => `${a.startTime}–${a.endTime}`))
                    )
                      .sort()
                      .map((slot) => (
                        <tr key={slot}>
                          <td className="border border-slate-300 py-2 px-2 bg-slate-50 font-semibold text-brand-navy text-[11px]">
                            {slot}
                          </td>
                          {DAYS.map((day) => {
                            const found = (teacherAssignments || []).find(
                              (a) => a.day === day && `${a.startTime}–${a.endTime}` === slot
                            );
                            return (
                              <td key={day} className="border border-slate-300 py-2 px-2">
                                {found ? (
                                  <div>
                                    <div className="font-bold text-brand-navy">
                                      {found.className}-{found.section}
                                    </div>
                                    <div className="text-[10px] text-slate-700">{found.subject}</div>
                                  </div>
                                ) : (
                                  <span className="text-slate-300">—</span>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
              </tbody>
            </table>

            <div className="flex items-end justify-between mt-4 pt-3">
              <div className="text-[10px] text-slate-500">
                Official Academic Timetable • Powered by ShalaOne (ಶಾಲಾ ಒನ್)
              </div>
              <OfficialDigitalSignature compact />
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

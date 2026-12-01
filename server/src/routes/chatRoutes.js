const express = require('express');
const rateLimit = require('express-rate-limit');
const { GoogleGenAI } = require('@google/genai');
const optionalChatAuth = require('../middleware/optionalChatAuth');
const { getToolDeclarationsForRole, executeRoleTool } = require('../services/chatTools');

const router = express.Router();

const chatRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: (req) => (req.chatRole && req.chatRole !== 'public' ? 60 : 25),
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: 'Too many chat requests. Please wait a moment and try again.',
  },
});

function formatINR(amount = 0) {
  return `₹${Number(amount || 0).toLocaleString('en-IN')}`;
}

/**
 * Deterministic role-gated fallback responder when GEMINI_API_KEY is not set
 * or Gemini is temporarily unreachable. Uses the exact same executeRoleTool guards.
 */
async function buildDeterministicFallbackReply({ message, role, schoolId, schoolName, user, lang }) {
  const q = String(message || '').trim().toLowerCase();
  const isKn = lang === 'kn' || /[\u0C80-\u0CFF]/.test(message);
  const ctx = { role, schoolId, user };

  // Global ShalaOne Directory (no schoolSlug)
  if (!schoolId) {
    if (/feature|module|what is|about|onboard|pricing|erp|pwa|ವೈಶಿಷ್ಟ್ಯ/.test(q)) {
      const f = await executeRoleTool('getShalaOneFeatures', {}, ctx);
      return [
        `**${f.platformName}** — *${f.tagline}*`,
        '',
        ...f.modules.map((m) => `- ${m}`),
        '',
        f.onboardingInfo,
      ].join('\n');
    }
    const list = await executeRoleTool('listActiveSchools', {}, ctx);
    const rows = (list.schools || []).map(
      (s) => `| ${s.name} | ${s.district} | \`/school/${s.slug}\` |`
    );
    return [
      isKn
        ? `**ಶಾಲಾ ಒನ್ (ShalaOne)** ನಲ್ಲಿ ಪ್ರಸ್ತುತ **${list.totalSchools}** ಸಕ್ರಿಯ ಶಾಲೆಗಳಿವೆ:`
        : `There are **${list.totalSchools}** active schools on **ShalaOne (ಶಾಲಾ ಒನ್)**:`,
      '',
      '| School Name | District | Portal |',
      '|---|---|---|',
      ...rows,
      '',
      isKn
        ? 'ನೀವು ಯಾವುದೇ ಶಾಲೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ ಅದರ ವೆಬ್‌ಸೈಟ್ ಮತ್ತು ERP ಪೋರ್ಟಲ್ ತೆರೆಯಬಹುದು.'
        : 'Select any school from the directory above to open its website or ERP portal.',
    ].join('\n');
  }

  // Private ERP intent detection
  const asksStudentCount = /how many student|student count|total student|class.?wise|enrollment|strength|ಎಷ್ಟು ವಿದ್ಯಾರ್ಥಿ/.test(q);
  const asksFeeSummary = /fee|ledger|collection|pending due|dues|paid|balance|ಶುಲ್ಕ/.test(q);
  const asksSearchStudent = /search student|find student|student detail|details of|lookup/.test(q);
  const asksTimetable = /timetable|schedule|period|workload|ವೇಳಾಪಟ್ಟಿ/.test(q);
  const asksChild = /my child|children|son|daughter|ward|ನನ್ನ ಮಗು/.test(q);
  const asksOverviewOrEnquiries = /enquir|lead|staff|faculty|teacher.*count|homework|overview|dashboard|summary|ವಿಚಾರಣೆ|ಸಿಬ್ಬಂದಿ|ಮನೆಕೆಲಸ/.test(q);

  // 1. School Admin / Super Admin ERP queries
  if (role === 'school_admin' || role === 'super_admin') {
    if (asksOverviewOrEnquiries && !asksFeeSummary && !asksStudentCount && !asksTimetable) {
      const ov = await executeRoleTool('getAdminOverviewAndEnquiries', {}, ctx);
      const staffRows = (ov.staffDirectory || []).map(
        (u) => `| ${u.name} | ${u.role} | ${u.assignedClass || '—'} |`
      );
      const enqRows = (ov.recentEnquiries || []).map(
        (e) => `| ${e.studentName} | ${e.guardianName} | ${e.classOfInterest} | ${e.status} |`
      );
      return [
        `**${schoolName} — Admin Overview, Enquiries & Staff**`,
        '',
        `- **Admission Enquiries:** ${ov.totalEnquiries} total (${ov.newEnquiries} new leads)`,
        `- **Active Staff & Faculty:** ${ov.activeStaffCount} accounts`,
        `- **Published Homework:** ${ov.homeworkCount} • **Active Notices:** ${ov.activeNoticesCount}`,
        ...(staffRows.length > 0
          ? ['', '**Staff & Faculty:**', '| Name | Role | Assigned Class |', '|---|---|---|', ...staffRows]
          : []),
        ...(enqRows.length > 0
          ? ['', '**Recent Enquiries:**', '| Student | Guardian | Class | Status |', '|---|---|---|---|', ...enqRows]
          : []),
      ].join('\n');
    }
    if (asksStudentCount) {
      const data = await executeRoleTool('getStudentCountsBreakdown', {}, ctx);
      const rows = (data.classWise || []).map((c) => `| ${c.classSection} | ${c.count} |`);
      return [
        `**${schoolName} — Live Student Enrollment Summary**`,
        '',
        `- **Total Active Students:** ${data.totalActiveStudents}`,
        `- **School Transport Users:** ${data.schoolTransportUsers || 0}`,
        `- **Gender:** Male: ${data.genderDistribution?.Male || 0} • Female: ${data.genderDistribution?.Female || 0}`,
        ...(rows.length > 0
          ? ['', '| Class / Section | Students |', '|---|---|', ...rows]
          : []),
      ].join('\n');
    }

    if (asksFeeSummary) {
      const f = await executeRoleTool('getFeeLedgerSummary', {}, ctx);
      return [
        `**${schoolName} — Fee Ledger Summary**`,
        '',
        '| Metric | Amount / Count |',
        '|---|---|',
        `| Total Students | ${f.totalStudents} |`,
        `| Total Billed Fee | ${formatINR(f.totalBilledFeeINR)} |`,
        `| Tuition Fee | ${formatINR(f.totalTuitionFeeINR)} |`,
        `| Transport Fee | ${formatINR(f.totalTransportFeeINR)} |`,
        `| Total Collected | **${formatINR(f.totalCollectedINR)}** |`,
        `| Total Pending Due | **${formatINR(f.totalPendingDueINR)}** |`,
        `| Paid / Partial / Pending | ${f.fullyPaidStudents} / ${f.partialPaidStudents} / ${f.unpaidPendingStudents} |`,
      ].join('\n');
    }

    if (asksSearchStudent) {
      const queryStr = message
        .replace(/search student|find student|student details?|details of|lookup/gi, '')
        .trim();
      const res = await executeRoleTool('searchStudentDetails', { query: queryStr || 'a' }, ctx);
      if (!res.results || res.results.length === 0) {
        return `No students matched "${queryStr}" in **${schoolName}**.`;
      }
      const rows = res.results.map(
        (s) =>
          `| ${s.admissionNumber} | ${s.studentName} | ${s.grade}-${s.section} | ${s.contactPhoneMasked} | ${s.paymentStatus} (${formatINR(s.balanceDue)} due) |`
      );
      return [
        `**Student Search Results (${res.count})**`,
        '',
        '| Adm No | Name | Class | Contact | Fee Status |',
        '|---|---|---|---|---|',
        ...rows,
      ].join('\n');
    }

    if (asksTimetable) {
      const tt = await executeRoleTool('getTimetableOverview', {}, ctx);
      if (!tt.totalTimetables) {
        return `No timetables have been configured yet for **${schoolName}**. You can create them in **Academic Timetable** from the sidebar.`;
      }
      const rows = tt.classesConfigured.map(
        (c) => `| ${c.className} (${c.section}) | ${c.academicYear} | ${c.totalScheduledPeriods} periods |`
      );
      return [
        `**${schoolName} — Timetable Overview (${tt.totalTimetables} classes)**`,
        '',
        '| Class | Academic Year | Scheduled |',
        '|---|---|---|',
        ...rows,
      ].join('\n');
    }
  }

  // 2. Teacher ERP queries
  if (role === 'teacher') {
    if (asksTimetable) {
      const tt = await executeRoleTool('getMyTeachingSchedule', {}, ctx);
      if (!tt.totalAssignedPeriods) {
        return `No timetable periods are currently assigned to **${tt.teacherName}** in **${schoolName}**.`;
      }
      const rows = tt.schedule.map(
        (s) => `| ${s.day} | ${s.time} | ${s.className}-${s.section} | ${s.subject} |`
      );
      return [
        `**${tt.teacherName} — My Teaching Schedule (${tt.totalAssignedPeriods} periods)**`,
        '',
        '| Day | Time | Class | Subject |',
        '|---|---|---|---|',
        ...rows,
      ].join('\n');
    }
    if (asksStudentCount) {
      const c = await executeRoleTool('getAssignedClassCounts', {}, ctx);
      const rows = (c.classBreakdown || []).map(
        (r) => `| ${r.grade} (${r.section}) | ${r.studentCount} |`
      );
      return [
        `**Assigned Class Student Counts — ${schoolName}**`,
        '',
        `- **Total Students:** ${c.totalStudents}`,
        ...(rows.length > 0 ? ['', '| Class | Students |', '|---|---|', ...rows] : []),
      ].join('\n');
    }
  }

  // 3. Parent ERP queries
  if (role === 'parent' && (asksChild || asksFeeSummary || asksStudentCount)) {
    const data = await executeRoleTool('getMyChildrenSummary', {}, ctx);
    if (!data.children || data.children.length === 0) {
      return `No linked student records were found for your parent account at **${schoolName}**.`;
    }
    const rows = data.children.map(
      (c) =>
        `| ${c.studentName} | ${c.grade}-${c.section} | ${formatINR(c.amountPaid)} / ${formatINR(c.totalFee)} | ${formatINR(c.balanceDue)} (${c.paymentStatus}) |`
    );
    return [
      `**Your Children Summary — ${schoolName}**`,
      '',
      '| Student | Class | Fee Paid / Total | Balance Due |',
      '|---|---|---|---|',
      ...rows,
    ].join('\n');
  }

  // 4. Guardrail for public visitors asking private ERP questions
  if (role === 'public' && (asksStudentCount || asksFeeSummary || asksSearchStudent)) {
    const profile = await executeRoleTool('getSchoolPublicProfile', {}, ctx);
    return isKn
      ? `ವಿದ್ಯಾರ್ಥಿಗಳ ಸಂಖ್ಯೆ, ವೈಯಕ್ತಿಕ ವಿವರಗಳು ಮತ್ತು ಶುಲ್ಕ ಖಾತೆಗಳನ್ನು ನೋಡಲು **ಶಾಲಾ ಅಡ್ಮಿನ್ ಲಾಗಿನ್ (School Admin Login)** ಅಗತ್ಯವಿದೆ.\n\nಸಾರ್ವಜನಿಕ ಮಾಹಿತಿಗಾಗಿ ಅಥವಾ ದಾಖಲಾತಿಗಾಗಿ ಸಂಪರ್ಕಿಸಿ: **${profile.phone}** | **${profile.email}**`
      : `Internal student counts, student records, and fee ledgers require **School Admin Login**.\n\nFor admissions or public enquiries at **${profile.name}**, please contact **${profile.phone}** or **${profile.email}** (Office Hours: ${profile.officeHours}).`;
  }

  // 5. Public Notices & Holidays
  if (/notice|holiday|circular|event|calendar|vacation|ರಜೆ|ಸೂಚನೆ/.test(q)) {
    const data = await executeRoleTool('getPublicNoticesAndHolidays', {}, ctx);
    const lines = [`**${schoolName} — Notices & Upcoming Holidays**`, ''];
    if (data.notices?.length > 0) {
      lines.push('**Latest Notices:**');
      data.notices.slice(0, 5).forEach((n) => lines.push(`- **${n.title}** (${n.category}): ${n.content}`));
      lines.push('');
    }
    if (data.upcomingHolidays?.length > 0) {
      lines.push('**Upcoming Holidays:**');
      lines.push('| Holiday | Date |');
      lines.push('|---|---|');
      data.upcomingHolidays.slice(0, 5).forEach((h) =>
        lines.push(`| ${h.title} | ${h.startDate}${h.endDate !== h.startDate ? ` to ${h.endDate}` : ''} |`)
      );
    }
    return lines.join('\n');
  }

  // 6. Default: Complete Public School Profile + CMS Highlights
  const profile = await executeRoleTool('getSchoolPublicProfile', {}, ctx);
  const aboutText = profile.websiteSections?.aboutUs?.[0]?.description || '';
  const campusList = (profile.websiteSections?.campusLifeAndFacilities || [])
    .slice(0, 4)
    .map((c) => `- **${c.title}:** ${c.description}`);

  return [
    `**${profile.name}**${profile.nameKn ? ` (${profile.nameKn})` : ''}`,
    profile.societyName ? `*Managed by ${profile.societyName}*` : '',
    '',
    `- **Classes Offered:** ${profile.classesOffered} (${profile.academicYear})`,
    `- **Admissions:** ${profile.admissionsOpen ? 'Open' : 'Check with school office'}`,
    `- **Address:** ${profile.address}`,
    `- **Office Hours:** ${profile.officeHours}`,
    `- **Contact:** ${profile.phone} | ${profile.email}`,
    ...(aboutText ? ['', aboutText] : []),
    ...(campusList.length > 0 ? ['', '**Campus & Facilities:**', ...campusList] : []),
  ]
    .filter(Boolean)
    .join('\n');
}

router.post('/', optionalChatAuth, chatRateLimiter, async (req, res) => {
  try {
    const { message, history = [], lang = 'en' } = req.body || {};
    if (!message || !String(message).trim()) {
      return res.status(400).json({ success: false, error: 'Message is required' });
    }

    const role = req.chatRole || 'public';
    const schoolName = req.school ? req.school.name : 'ShalaOne Platform';
    const toolDeclarations = getToolDeclarationsForRole(role, Boolean(req.schoolId));

    // If GEMINI_API_KEY is not configured, use deterministic role-gated tool responder
    if (!process.env.GEMINI_API_KEY) {
      const reply = await buildDeterministicFallbackReply({
        message: String(message).trim(),
        role,
        schoolId: req.schoolId,
        schoolName,
        user: req.user,
        lang,
      });
      return res.json({
        success: true,
        reply,
        role,
        schoolName,
        engine: 'tool-direct',
      });
    }

    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const candidateModels = [
      process.env.GEMINI_MODEL || 'gemini-3.8-flash',
      'gemini-3.7-flash',
      'gemini-3.5-flash-lite',
    ].filter((m, idx, arr) => m && arr.indexOf(m) === idx);

    const systemInstruction = `
You are the official AI Assistant for ${schoolName} on ShalaOne (ಶಾಲಾ ಒನ್).
Current User Role: ${role.toUpperCase()}.
Preferred Language: ${
      lang === 'kn'
        ? 'Kannada (ಕನ್ನಡ) with clear English terms where helpful'
        : 'English (switch to Kannada if the user writes in Kannada)'
    }.

Strict Rules:
1. Always call your authorized tools to fetch live data before answering. Never invent student numbers, fees, dates, addresses, or policies.
2. For any school website question (about, leadership, facilities, transport, timings, admissions, notices, holidays), call getSchoolPublicProfile or getPublicNoticesAndHolidays.
3. If a 'public' visitor asks for private student records, internal student counts, or fee ledgers, politely inform them that those records require School Admin login and offer public admission or school contact details instead.
4. Keep answers clear, structured (use concise bullet points or Markdown tables for counts/schedules/fees), and helpful.
`;

    const baseContents = [
      ...(Array.isArray(history) ? history.slice(-8) : []).map((m) => ({
        role: m.sender === 'user' ? 'user' : 'model',
        parts: [{ text: String(m.text || '') }],
      })),
      { role: 'user', parts: [{ text: String(message).trim() }] },
    ];

    let lastGeminiErr = null;
    for (const activeModel of candidateModels) {
      try {
        const contents = [...baseContents];
        let response = await ai.models.generateContent({
          model: activeModel,
          contents,
          config: {
            systemInstruction,
            tools: toolDeclarations.length > 0 ? [{ functionDeclarations: toolDeclarations }] : undefined,
            temperature: 0.2,
          },
        });

        let iterations = 0;
        while (response.functionCalls && response.functionCalls.length > 0 && iterations < 3) {
          iterations++;
          const modelTurn = response.candidates?.[0]?.content;
          if (modelTurn) contents.push(modelTurn);

          const functionResponses = [];
          for (const call of response.functionCalls) {
            const toolResult = await executeRoleTool(call.name, call.args || {}, {
              role,
              schoolId: req.schoolId,
              user: req.user,
            });
            functionResponses.push({
              functionResponse: {
                name: call.name,
                response: toolResult,
              },
            });
          }

          contents.push({ role: 'user', parts: functionResponses });

          response = await ai.models.generateContent({
            model: activeModel,
            contents,
            config: {
              systemInstruction,
              tools: toolDeclarations.length > 0 ? [{ functionDeclarations: toolDeclarations }] : undefined,
              temperature: 0.2,
            },
          });
        }

        return res.json({
          success: true,
          reply: response.text || 'How else can I help you today?',
          role,
          schoolName,
          engine: activeModel,
        });
      } catch (geminiErr) {
        lastGeminiErr = geminiErr;
        console.warn(`[Gemini Model ${activeModel} Failed]`, geminiErr.message);
      }
    }

    console.error('[Gemini Fallback Triggered]', lastGeminiErr?.message);
    const reply = await buildDeterministicFallbackReply({
      message: String(message).trim(),
      role,
      schoolId: req.schoolId,
      schoolName,
      user: req.user,
      lang,
    });
    return res.json({
      success: true,
      reply,
      role,
      schoolName,
      engine: 'tool-fallback',
    });
  } catch (err) {
    console.error('[ShalaOne Chat Error]', err);
    return res.status(500).json({
      success: false,
      error: 'Assistant temporarily unavailable. Please try again.',
    });
  }
});

module.exports = router;

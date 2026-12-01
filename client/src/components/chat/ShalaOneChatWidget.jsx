import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import {
  MessageSquare,
  X,
  Send,
  Sparkles,
  ShieldCheck,
  GraduationCap,
  Users,
  Globe,
  RotateCcw,
  Loader2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

const ROLE_META = {
  school_admin: {
    label: 'Admin Copilot',
    labelKn: 'ಅಡ್ಮಿನ್ ಸಹಾಯಕ',
    badgeClass: 'bg-amber-400/20 text-amber-200 border-amber-400/40',
    Icon: ShieldCheck,
  },
  super_admin: {
    label: 'Admin Copilot',
    labelKn: 'ಅಡ್ಮಿನ್ ಸಹಾಯಕ',
    badgeClass: 'bg-amber-400/20 text-amber-200 border-amber-400/40',
    Icon: ShieldCheck,
  },
  teacher: {
    label: 'Teacher Assistant',
    labelKn: 'ಶಿಕ್ಷಕರ ಸಹಾಯಕ',
    badgeClass: 'bg-emerald-400/20 text-emerald-200 border-emerald-400/40',
    Icon: GraduationCap,
  },
  parent: {
    label: 'Parent Helper',
    labelKn: 'ಪೋಷಕರ ಸಹಾಯಕ',
    badgeClass: 'bg-sky-400/20 text-sky-200 border-sky-400/40',
    Icon: Users,
  },
  public: {
    label: 'Public Guide',
    labelKn: 'ಸಾರ್ವಜನಿಕ ಮಾರ್ಗದರ್ಶಿ',
    badgeClass: 'bg-white/15 text-amber-200 border-white/25',
    Icon: Globe,
  },
};

function getQuickPrompts(role, hasSchool, lang) {
  const isKn = lang === 'kn';
  if (!hasSchool) {
    return isKn
      ? [
          'ಸಕ್ರಿಯ ಶಾಲೆಗಳ ಪಟ್ಟಿ ತೋರಿಸಿ',
          'ಶಾಲಾ ಒನ್ ವೈಶಿಷ್ಟ್ಯಗಳು ಯಾವುವು?',
          'ಹೊಸ ಶಾಲೆಯನ್ನು ಹೇಗೆ ನೋಂದಾಯಿಸುವುದು?',
        ]
      : [
          'List all active schools on ShalaOne',
          'What are ShalaOne platform features?',
          'How can a school onboard?',
        ];
  }

  if (role === 'school_admin' || role === 'super_admin') {
    return isKn
      ? [
          'ಒಟ್ಟು ಎಷ್ಟು ವಿದ್ಯಾರ್ಥಿಗಳು ದಾಖಲಾಗಿದ್ದಾರೆ?',
          'ಶುಲ್ಕ ಸಂಗ್ರಹಣೆ ಮತ್ತು ಬಾಕಿ ವರದಿ ತೋರಿಸಿ',
          'ವೇಳಾಪಟ್ಟಿ ಸಾರಾಂಶ ತೋರಿಸಿ',
          'ಮುಂಬರುವ ರಜೆಗಳು ಮತ್ತು ಸೂಚನೆಗಳು',
        ]
      : [
          'How many students are enrolled?',
          'Show fee ledger summary',
          'Show timetable overview',
          'Upcoming holidays & notices',
        ];
  }

  if (role === 'teacher') {
    return isKn
      ? [
          'ನನ್ನ ಬೋಧನಾ ವೇಳಾಪಟ್ಟಿ ತೋರಿಸಿ',
          'ನನ್ನ ತರಗತಿಗಳ ವಿದ್ಯಾರ್ಥಿಗಳ ಸಂಖ್ಯೆ',
          'ಮುಂಬರುವ ರಜೆಗಳು ಮತ್ತು ಸೂಚನೆಗಳು',
        ]
      : [
          'Show my teaching schedule',
          'My assigned class student counts',
          'Upcoming holidays & notices',
        ];
  }

  if (role === 'parent') {
    return isKn
      ? [
          'ನನ್ನ ಮಗುವಿನ ಶುಲ್ಕ ಮತ್ತು ತರಗತಿ ವಿವರ',
          'ಮುಂಬರುವ ರಜೆಗಳು ಮತ್ತು ಸೂಚನೆಗಳು',
          'ಶಾಲೆಯ ಕಚೇರಿ ಸಮಯ ಮತ್ತು ಸಂಪರ್ಕ',
        ]
      : [
          "Show my child's fee & class summary",
          'Upcoming holidays & notices',
          'School timings & contact info',
        ];
  }

  // Public visitor on /s/:schoolSlug
  return isKn
    ? [
        'ಶಾಲೆಯ ವಿಳಾಸ, ಸಮಯ ಮತ್ತು ಸಂಪರ್ಕ',
        '2026–27 ದಾಖಲಾತಿ ಮಾಹಿತಿ',
        'ಕ್ಯಾಂಪಸ್ ಸೌಲಭ್ಯಗಳು ಮತ್ತು ವಾಹನ ವ್ಯವಸ್ಥೆ',
        'ಸೂಚನೆಗಳು ಮತ್ತು ಮುಂಬರುವ ರಜೆಗಳು',
      ]
    : [
        'School address, timings & contact',
        'Admissions 2026–27 details',
        'Campus facilities & transport',
        'Latest notices & upcoming holidays',
      ];
}

function renderInlineMarkdown(text) {
  const parts = String(text || '').split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-bold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          className="px-1 py-0.5 rounded bg-slate-100 text-[#1A365D] font-mono text-[11px]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('*') && part.endsWith('*')) {
      return (
        <em key={idx} className="italic text-slate-600">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function MarkdownMessage({ text }) {
  const lines = String(text || '').split('\n');
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i].trim();

    // Markdown Table detection
    if (
      line.startsWith('|') &&
      i + 1 < lines.length &&
      /^\|[\s:-]+\|/.test(lines[i + 1].trim())
    ) {
      const headers = line
        .split('|')
        .slice(1, -1)
        .map((c) => c.trim());
      i += 2; // Skip header & separator
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        const cols = lines[i]
          .trim()
          .split('|')
          .slice(1, -1)
          .map((c) => c.trim());
        rows.push(cols);
        i++;
      }
      blocks.push(
        <div
          key={`tbl-${i}`}
          className="my-2 overflow-x-auto rounded-lg border border-slate-200 bg-white"
        >
          <table className="min-w-full text-[11.5px] text-left border-collapse">
            <thead className="bg-[#1A365D] text-white">
              <tr>
                {headers.map((h, hi) => (
                  <th key={hi} className="px-2.5 py-1.5 font-semibold whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r, ri) => (
                <tr key={ri} className={ri % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'}>
                  {r.map((cell, ci) => (
                    <td key={ci} className="px-2.5 py-1.5 text-slate-700 align-top">
                      {renderInlineMarkdown(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Bullet list items
    if (/^[-*•]\s+/.test(line)) {
      const listItems = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        listItems.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
        i++;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="list-disc pl-4 my-1.5 space-y-1 text-slate-700">
          {listItems.map((li, lIdx) => (
            <li key={lIdx}>{renderInlineMarkdown(li)}</li>
          ))}
        </ul>
      );
      continue;
    }

    if (line === '') {
      i++;
      continue;
    }

    blocks.push(
      <p key={`p-${i}`} className="my-1 leading-relaxed text-slate-700">
        {renderInlineMarkdown(line)}
      </p>
    );
    i++;
  }

  return <div className="text-xs sm:text-[13px] space-y-0.5">{blocks}</div>;
}

export default function ShalaOneChatWidget() {
  const location = useLocation();
  const { token: authContextToken, user } = useAuth();
  const { language } = useLanguage();

  const [isOpen, setIsOpen] = useState(false);
  const [chatLang, setChatLang] = useState(language === 'kn' ? 'kn' : 'en');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState([]);
  const [serverRole, setServerRole] = useState(null);
  const [activeSchoolName, setActiveSchoolName] = useState('');
  const endRef = useRef(null);

  // Sync chat language when global site language changes
  useEffect(() => {
    setChatLang(language === 'kn' ? 'kn' : 'en');
  }, [language]);

  // Extract active schoolSlug from pathname (/school/:schoolSlug/...)
  const schoolSlug = useMemo(() => {
    const match = location.pathname.match(/^\/(?:school|s)\/([^/?#]+)/);
    if (match) return decodeURIComponent(match[1]);
    if (location.pathname.startsWith('/portal') || location.pathname === '/enquiry') {
      return 'kes-khanatti';
    }
    return '';
  }, [location.pathname]);

  // Resolve active JWT from sessionStorage (per PRD) or AuthContext
  const activeToken = useMemo(() => {
    if (typeof window !== 'undefined' && schoolSlug) {
      const perTenantToken = window.sessionStorage.getItem(`shalaone_token_${schoolSlug}`);
      if (perTenantToken) return perTenantToken;
    }
    return authContextToken || '';
  }, [schoolSlug, authContextToken, location.pathname]);

  // Derive local UI role badge (verified server-side on every /api/chat call)
  const detectedRole = useMemo(() => {
    if (serverRole) return serverRole;
    if (!activeToken || !user) return 'public';
    if (!schoolSlug) {
      return user.role === 'super_admin' ? 'super_admin' : 'public';
    }
    if (user.role === 'admin' || user.role === 'school_admin' || user.role === 'super_admin') {
      return 'school_admin';
    }
    if (user.role === 'teacher') return 'teacher';
    if (user.role === 'parent') return 'parent';
    return 'public';
  }, [serverRole, activeToken, user, schoolSlug]);

  // Clear chat history whenever schoolSlug or active auth token changes (logout / tenant switch / return to /)
  useEffect(() => {
    setMessages([]);
    setServerRole(null);
    setActiveSchoolName('');
    setInput('');
  }, [schoolSlug, activeToken]);

  useEffect(() => {
    if (isOpen && endRef.current) {
      endRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, sending]);

  const roleMeta = ROLE_META[detectedRole] || ROLE_META.public;
  const RoleIcon = roleMeta.Icon;
  const quickPrompts = getQuickPrompts(detectedRole, Boolean(schoolSlug), chatLang);

  const sendMessage = async (rawText) => {
    const trimmed = String(rawText || input).trim();
    if (!trimmed || sending) return;

    const userMsg = { id: Date.now(), sender: 'user', text: trimmed };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setSending(true);

    try {
      const headers = { 'Content-Type': 'application/json' };
      if (activeToken) {
        headers.Authorization = `Bearer ${activeToken}`;
      }
      if (schoolSlug) {
        headers['x-school-slug'] = schoolSlug;
      }

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          message: trimmed,
          schoolSlug: schoolSlug || null,
          lang: chatLang,
          history: messages.slice(-8).map((m) => ({
            sender: m.sender,
            text: m.text,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Assistant temporarily unavailable.');
      }

      if (data.role) setServerRole(data.role);
      if (data.schoolName) setActiveSchoolName(data.schoolName);

      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          sender: 'bot',
          text: data.reply || 'How else can I help you today?',
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          sender: 'bot',
          text: err.message || 'Sorry, I could not reach the assistant right now. Please try again.',
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage(input);
  };

  const welcomeTitle =
    chatLang === 'kn'
      ? 'ನಮಸ್ಕಾರ! ಶಾಲಾ ಒನ್ AI ಸಹಾಯಕಕ್ಕೆ ಸುಸ್ವಾಗತ'
      : `Welcome to ${activeSchoolName || (schoolSlug ? 'School AI Assistant' : 'ShalaOne AI Assistant')}`;

  const welcomeDesc =
    chatLang === 'kn'
      ? detectedRole === 'school_admin' || detectedRole === 'super_admin'
        ? 'ವಿದ್ಯಾರ್ಥಿಗಳ ಸಂಖ್ಯೆ, ಶುಲ್ಕ ಖಾತೆ, ವಿದ್ಯಾರ್ಥಿ ಹುಡುಕಾಟ ಅಥವಾ ವೇಳಾಪಟ್ಟಿ ಬಗ್ಗೆ ಕೇಳಿ.'
        : 'ದಾಖಲಾತಿ, ಶಾಲೆಯ ವಿಳಾಸ, ಸಮಯ, ಸೂಚನೆಗಳು ಅಥವಾ ರಜೆಗಳ ಬಗ್ಗೆ ಕೇಳಿ.'
      : detectedRole === 'school_admin' || detectedRole === 'super_admin'
        ? 'Ask about live student counts, fee collection & dues, student search, or timetables.'
        : detectedRole === 'teacher'
          ? 'Ask about your teaching timetable, assigned class student counts, or school notices.'
          : detectedRole === 'parent'
            ? "Ask about your child's fee balance, class details, notices, or upcoming holidays."
            : schoolSlug
              ? 'Ask anything about admissions, address, timings, facilities, notices, or holidays.'
              : 'Ask about schools on ShalaOne, platform features, or how to onboard a new school.';

  const hasFloatingWhatsApp = Boolean(schoolSlug) && !location.pathname.includes('/portal');
  const positionClasses = hasFloatingWhatsApp
    ? 'bottom-[124px] md:bottom-[72px] right-3.5 md:right-6'
    : 'bottom-[76px] md:bottom-5 right-3.5 md:right-6';

  return (
    <div className={`fixed ${positionClasses} z-50 flex flex-col items-end`}>
      {/* Chat Drawer / Window */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="ShalaOne AI Assistant"
          className="mb-3 w-[calc(100vw-2rem)] sm:w-[390px] max-h-[75vh] sm:max-h-[560px] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden"
        >
          {/* Dynamic Tenant Brand Header */}
          <div
            className="px-4 py-3 border-b-2 flex items-center justify-between gap-2"
            style={{
              background: 'linear-gradient(135deg, var(--brand-primary-dark, #0F2342), var(--brand-primary, #1A365D))',
              color: 'var(--brand-on-primary, #FFFFFF)',
              borderBottomColor: 'var(--brand-accent, #D97706)',
            }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="w-10 h-10 rounded-full bg-white border-2 overflow-hidden flex items-center justify-center shadow-sm flex-shrink-0"
                style={{ borderColor: 'var(--brand-accent, #D97706)' }}
              >
                <img
                  src="/images/shalaone-ai-bot.png"
                  alt="ShalaOne AI Bot"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h3 className="font-serif font-bold text-sm leading-tight truncate">
                    {chatLang === 'kn' ? 'ಶಾಲಾ ಒನ್ ಸಹಾಯಕ' : 'ShalaOne AI'}
                  </h3>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${roleMeta.badgeClass}`}
                  >
                    <RoleIcon className="w-2.5 h-2.5" />
                    <span>{chatLang === 'kn' ? roleMeta.labelKn : roleMeta.label}</span>
                  </span>
                </div>
                <p className="text-[10.5px] text-slate-300 truncate mt-0.5">
                  {activeSchoolName || (schoolSlug ? `Portal: ${schoolSlug}` : 'ShalaOne Directory')}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 flex-shrink-0">
              {/* EN | ಕನ್ನಡ Toggle */}
              <button
                type="button"
                onClick={() => setChatLang((prev) => (prev === 'en' ? 'kn' : 'en'))}
                className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-[10.5px] font-bold text-amber-200 transition cursor-pointer"
                title="Switch Chat Language (EN / ಕನ್ನಡ)"
              >
                {chatLang === 'en' ? 'ಕನ್ನಡ' : 'EN'}
              </button>

              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => setMessages([])}
                  className="p-1.5 rounded-lg hover:bg-white/15 text-slate-300 hover:text-white transition cursor-pointer"
                  title="Clear chat"
                  aria-label="Clear chat"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/15 text-slate-200 hover:text-white transition cursor-pointer"
                aria-label="Close AI Assistant"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages Body */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-[#F8FAFC]">
            {messages.length === 0 ? (
              <div className="space-y-3">
                <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-2xs">
                  <h4 className="font-serif font-bold text-sm text-[#1A365D]">
                    {welcomeTitle}
                  </h4>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">{welcomeDesc}</p>
                </div>

                {/* Role-Tailored Quick Prompt Chips */}
                <div className="space-y-1.5">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 px-1">
                    {chatLang === 'kn' ? 'ತ್ವರಿತ ಪ್ರಶ್ನೆಗಳು' : 'Quick Questions'}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {quickPrompts.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => sendMessage(prompt)}
                        className="text-left text-xs px-3 py-1.5 rounded-xl bg-white hover:bg-amber-50 text-[#1A365D] border border-slate-200 hover:border-[#D97706] shadow-2xs transition cursor-pointer"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 shadow-2xs ${
                      msg.sender === 'user'
                        ? 'bg-[#1A365D] text-white rounded-br-sm text-xs sm:text-[13px]'
                        : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm'
                    }`}
                  >
                    {msg.sender === 'user' ? (
                      <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                    ) : (
                      <MarkdownMessage text={msg.text} />
                    )}
                  </div>
                </div>
              ))
            )}

            {sending && (
              <div className="flex justify-start">
                <div className="bg-white border border-slate-200 rounded-2xl rounded-bl-sm px-3.5 py-2.5 inline-flex items-center gap-2 text-xs text-slate-500 shadow-2xs">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D97706]" />
                  <span>{chatLang === 'kn' ? 'ಉತ್ತರ ಸಿದ್ಧಪಡಿಸಲಾಗುತ್ತಿದೆ...' : 'Checking live records...'}</span>
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Input Composer */}
          <form
            onSubmit={handleSubmit}
            className="p-2.5 bg-white border-t border-slate-200 flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                chatLang === 'kn' ? 'ನಿಮ್ಮ ಪ್ರಶ್ನೆಯನ್ನು ಇಲ್ಲಿ ಟೈಪ್ ಮಾಡಿ...' : 'Ask ShalaOne AI...'
              }
              className="flex-1 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#1A365D] focus:outline-none text-xs sm:text-sm text-slate-800"
            />
            <button
              type="submit"
              disabled={!input.trim() || sending}
              className="w-9 h-9 rounded-xl bg-[#D97706] hover:bg-amber-700 disabled:opacity-45 text-white flex items-center justify-center shadow-sm transition cursor-pointer flex-shrink-0"
              aria-label="Send message"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* Floating Launcher Pill */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="group inline-flex items-center gap-2 pl-1.5 pr-4 py-1.5 rounded-full border-2 shadow-xl transition-all active:scale-95 cursor-pointer"
        style={{
          background: 'linear-gradient(135deg, var(--brand-primary, #1A365D), var(--brand-primary-dark, #0F2342))',
          color: 'var(--brand-on-primary, #FFFFFF)',
          borderColor: 'var(--brand-accent, #D97706)',
        }}
        aria-label="Open ShalaOne AI Assistant"
      >
        {isOpen ? (
          <span
            className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
            style={{
              backgroundColor: 'var(--brand-accent, #D97706)',
              color: 'var(--brand-on-accent, #FFFFFF)',
            }}
          >
            <X className="w-4 h-4" />
          </span>
        ) : (
          <span className="w-8 h-8 rounded-full bg-white overflow-hidden border border-amber-300 flex items-center justify-center flex-shrink-0 shadow-xs">
            <img
              src="/images/shalaone-ai-bot.png"
              alt="ShalaOne AI"
              className="w-full h-full object-cover"
            />
          </span>
        )}
        <span className="text-xs font-bold tracking-wide whitespace-nowrap">
          {isOpen ? 'Close AI' : chatLang === 'kn' ? 'ಶಾಲಾ ಒನ್ AI' : 'ShalaOne AI'}
        </span>
      </button>
    </div>
  );
}

import React from 'react';
import { useLocation } from 'react-router-dom';
import { MessageCircle } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useTenant } from '../context/TenantContext';

export default function FloatingWhatsAppButton() {
  const location = useLocation();
  const { language } = useLanguage();
  const { school } = useTenant();

  // Strict scope guard: render ONLY on the public-facing website
  if (location.pathname.includes('/portal')) {
    return null;
  }

  const whatsappNumber = String(school?.whatsappNumber || '917795770785').replace(/\D/g, '');
  const schoolName = school?.name || 'Shri Siddharoodha English Medium School, Khanatti';
  const schoolNameKn = school?.nameKn || 'ಶ್ರೀ ಸಿದ್ಧಾರೂಢ ಆಂಗ್ಲ ಮಾಧ್ಯಮ ಶಾಲೆ, ಖಾನಟ್ಟಿ';

  const enquiryText =
    language === 'kn'
      ? [
          'ನಮಸ್ಕಾರ,',
          '',
          `*${schoolNameKn}* ಯಲ್ಲಿ 2026-2027 ನೇ ಸಾಲಿನ ಪ್ರವೇಶಾತಿ ಬಗ್ಗೆ ವಿಚಾರಿಸಲು ಬಯಸುತ್ತೇನೆ.`,
          '',
          '• ಮಗುವಿನ ಹೆಸರು: ',
          '• ತರಗತಿ: (Nursery / LKG / UKG / Primary)',
          '• ಗ್ರಾಮ / ಪಟ್ಟಣ: ',
          '• ಶಾಲಾ ವಾಹನ ಸೌಲಭ್ಯ ಬೇಕೇ: (ಹೌದು / ಇಲ್ಲ)',
          '',
          'ದಯವಿಟ್ಟು ಪ್ರವೇಶಾತಿ ವಿವರಗಳನ್ನು ಹಂಚಿಕೊಳ್ಳಿ. ಧನ್ಯವಾದಗಳು!',
        ].join('\n')
      : [
          'Namaste,',
          '',
          `I would like to enquire about 2026-2027 admission at *${schoolName}*.`,
          '',
          "• Child's Name: ",
          '• Class: (Nursery / LKG / UKG / Primary)',
          '• Village / Town: ',
          '• School Van Required: (Yes / No)',
          '',
          'Please share admission details. Thank you!',
        ].join('\n');

  const waHref = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(enquiryText)}`;
  const buttonLabel =
    language === 'kn' ? 'WhatsApp ನಲ್ಲಿ ವಿಚಾರಿಸಿ' : 'Ask / Enquire on WhatsApp';

  return (
    <a
      href={waHref}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={buttonLabel}
      className="fixed bottom-[76px] right-3.5 md:bottom-5 md:right-6 z-40 bg-white text-slate-800 border border-emerald-200 shadow-lg hover:shadow-xl hover:border-emerald-300 rounded-full px-3 sm:px-4 py-2 sm:py-2.5 flex items-center gap-1.5 sm:gap-2 text-xs font-semibold transition-all duration-200 active:scale-95"
    >
      <MessageCircle className="w-4 h-4 text-[#059669] flex-shrink-0" />
      <span className="sm:hidden">{language === 'kn' ? 'WhatsApp' : 'WhatsApp'}</span>
      <span className="hidden sm:inline">{buttonLabel}</span>
    </a>
  );
}

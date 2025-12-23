import { Languages } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import { useLocale } from '../contexts/LocaleContext';

export default function LanguageSelector() {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const isOpeningRef = useRef(false);
  const { language, availableLanguages, setLanguage } = useLocale();

  useEffect(() => {
    if (!isOpen) {
      isOpeningRef.current = false;
      return;
    }

    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      // Don't close if we're in the process of opening
      if (isOpeningRef.current) {
        console.log('LanguageSelector: Click outside blocked - still opening');
        return;
      }
      
      const target = event.target as Node;
      const clickedButton = buttonRef.current && buttonRef.current.contains(target);
      const clickedDropdown = dropdownRef.current && dropdownRef.current.contains(target);
      
      if (!clickedButton && !clickedDropdown) {
        console.log('LanguageSelector: Click outside detected, closing');
        setIsOpen(false);
      }
    };

    // Delay adding the listener to prevent immediate closure from the same click
    // Use a longer delay and requestAnimationFrame to ensure the click event has fully propagated
    const timeoutId = setTimeout(() => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          isOpeningRef.current = false;
          console.log('LanguageSelector: Click outside listener attached');
          document.addEventListener('mousedown', handleClickOutside, true);
          document.addEventListener('touchstart', handleClickOutside, true);
        });
      });
    }, 300);

    return () => {
      clearTimeout(timeoutId);
      document.removeEventListener('mousedown', handleClickOutside, true);
      document.removeEventListener('touchstart', handleClickOutside, true);
    };
  }, [isOpen]);

  const handleLanguageChange = async (languageCode: string) => {
    await setLanguage(languageCode);
    setIsOpen(false);
    isOpeningRef.current = false;
  };

  const handleToggle = () => {
    console.log('LanguageSelector: handleToggle called, current isOpen:', isOpen);
    isOpeningRef.current = true;
    setIsOpen((prev) => {
      console.log('LanguageSelector: setIsOpen called, prev:', prev, 'new:', !prev);
      return !prev;
    });
  };

  const currentLanguageName = availableLanguages.find(l => l.code === language)?.name || 'English';

  console.log('LanguageSelector: Rendering, isOpen:', isOpen, 'language:', language);

  return (
    <div className="relative flex-shrink-0" ref={dropdownRef} style={{ zIndex: 1000, isolation: 'isolate' }}>
      <button
        ref={buttonRef}
        onClick={(e) => {
          console.log('LanguageSelector: onClick fired');
          e.stopPropagation();
          handleToggle();
        }}
        className="flex items-center space-x-1.5 sm:space-x-2 px-2 sm:px-3 py-1.5 sm:py-2 text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors relative cursor-pointer"
        style={{ pointerEvents: 'auto', position: 'relative', zIndex: 1001 }}
        title="Change Language"
        type="button"
      >
        <Languages className="w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0" />
        <span className="text-xs sm:text-sm font-medium hidden lg:inline whitespace-nowrap">{currentLanguageName}</span>
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-56 bg-white rounded-lg shadow-xl border border-slate-200 py-2" style={{ zIndex: 10001, position: 'absolute' }}>
          <div className="px-4 py-2 border-b border-slate-200">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Select Language</p>
          </div>
          <div className="max-h-80 overflow-y-auto">
            {availableLanguages.map((lang) => (
              <button
                key={lang.code}
                onClick={() => handleLanguageChange(lang.code)}
                className={`w-full text-left px-4 py-2.5 text-sm transition-colors ${
                  language === lang.code
                    ? 'bg-blue-50 text-blue-700 font-medium'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span>{lang.name}</span>
                  {language === lang.code && (
                    <span className="text-blue-600">✓</span>
                  )}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Languages } from 'lucide-react';
import { useLocale } from '../contexts/LocaleContext';

export default function LanguageSelector() {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const isOpeningRef = useRef(false);
  const [dropdownPosition, setDropdownPosition] = useState({ top: 0, right: 0 });
  const { language, availableLanguages, setLanguage } = useLocale();

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleClickOutside = (event: MouseEvent) => {
      // Don't close if we're in the process of opening
      if (isOpeningRef.current) {
        console.log('LanguageSelector: Click outside blocked - still opening');
        return;
      }
      
      const target = event.target as Node;
      const clickedButton = buttonRef.current && buttonRef.current.contains(target);
      const clickedDropdown = dropdownRef.current && dropdownRef.current.contains(target);
      
      console.log('LanguageSelector: Click outside check - button:', clickedButton, 'dropdown:', clickedDropdown);
      
      if (!clickedButton && !clickedDropdown) {
        console.log('LanguageSelector: Click outside detected, closing');
        setIsOpen(false);
      }
    };

    // Wait longer before attaching listener to ensure state has fully updated
    const timeoutId = setTimeout(() => {
      console.log('LanguageSelector: Click outside listener attached, isOpeningRef:', isOpeningRef.current);
      // Use click event in bubble phase
      document.addEventListener('click', handleClickOutside, false);
    }, 250);

    return () => {
      clearTimeout(timeoutId);
      document.removeEventListener('click', handleClickOutside, false);
    };
  }, [isOpen]);

  const handleLanguageChange = async (languageCode: string) => {
    await setLanguage(languageCode);
    setIsOpen(false);
    isOpeningRef.current = false;
  };

  const handleToggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    console.log('LanguageSelector: handleToggle called, current isOpen:', isOpen);
    isOpeningRef.current = true;
    
    if (!isOpen && buttonRef.current) {
      // Calculate position for portal
      const rect = buttonRef.current.getBoundingClientRect();
      setDropdownPosition({
        top: rect.bottom + window.scrollY + 8,
        right: window.innerWidth - rect.right
      });
    }
    
    setIsOpen((prev) => {
      const newValue = !prev;
      console.log('LanguageSelector: setIsOpen called, prev:', prev, 'new:', newValue);
      // Keep the flag true for longer to prevent immediate closure
      if (newValue) {
        setTimeout(() => {
          isOpeningRef.current = false;
          console.log('LanguageSelector: Opening flag cleared');
        }, 500);
      }
      return newValue;
    });
  };

  const currentLanguageName = availableLanguages.find(l => l.code === language)?.name || 'English';

  console.log('LanguageSelector: Rendering, isOpen:', isOpen, 'language:', language);

  return (
    <div className="relative flex-shrink-0" ref={dropdownRef} style={{ zIndex: 1000, isolation: 'isolate' }}>
      <button
        ref={buttonRef}
        onClick={handleToggle}
        className="flex items-center space-x-1.5 sm:space-x-2 px-2 sm:px-3 py-1.5 sm:py-2 text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors relative cursor-pointer"
        style={{ pointerEvents: 'auto', position: 'relative', zIndex: 1001 }}
        title="Change Language"
        type="button"
      >
        <Languages className="w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0" />
        <span className="text-xs sm:text-sm font-medium hidden lg:inline whitespace-nowrap">{currentLanguageName}</span>
      </button>

      {isOpen && typeof document !== 'undefined' && createPortal(
        <div 
          ref={dropdownRef}
          className="fixed w-56 bg-white rounded-lg shadow-xl border border-slate-200 py-2" 
          style={{ 
            zIndex: 10001, 
            top: `${dropdownPosition.top}px`,
            right: `${dropdownPosition.right}px`
          }}
        >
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
        </div>,
        document.body
      )}
    </div>
  );
}

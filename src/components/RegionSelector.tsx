import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Globe, Check } from 'lucide-react';
import { useLocale } from '../contexts/LocaleContext';

export default function RegionSelector() {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const isOpeningRef = useRef(false);
  const [dropdownPosition, setDropdownPosition] = useState({ top: 0, right: 0 });
  const { country, availableCountries, setCountry } = useLocale();

  const handleCountrySelect = (countryCode: string) => {
    setCountry(countryCode);
    setIsOpen(false);
    isOpeningRef.current = false;
  };

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleClickOutside = (event: MouseEvent) => {
      // Don't close if we're in the process of opening
      if (isOpeningRef.current) {
        console.log('RegionSelector: Click outside blocked - still opening');
        return;
      }
      
      const target = event.target as Node;
      const clickedButton = buttonRef.current && buttonRef.current.contains(target);
      const clickedDropdown = dropdownRef.current && dropdownRef.current.contains(target);
      
      console.log('RegionSelector: Click outside check - button:', clickedButton, 'dropdown:', clickedDropdown);
      
      if (!clickedButton && !clickedDropdown) {
        console.log('RegionSelector: Click outside detected, closing');
        setIsOpen(false);
      }
    };

    // Wait longer before attaching listener to ensure state has fully updated
    const timeoutId = setTimeout(() => {
      console.log('RegionSelector: Click outside listener attached, isOpeningRef:', isOpeningRef.current);
      // Use click event in bubble phase
      document.addEventListener('click', handleClickOutside, false);
    }, 250);

    return () => {
      clearTimeout(timeoutId);
      document.removeEventListener('click', handleClickOutside, false);
    };
  }, [isOpen]);

  const handleToggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    console.log('RegionSelector: handleToggle called, current isOpen:', isOpen);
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
      console.log('RegionSelector: setIsOpen called, prev:', prev, 'new:', newValue);
      // Keep the flag true for longer to prevent immediate closure
      if (newValue) {
        setTimeout(() => {
          isOpeningRef.current = false;
          console.log('RegionSelector: Opening flag cleared');
        }, 500);
      }
      return newValue;
    });
  };

  if (!country) return null;

  console.log('RegionSelector: Rendering, isOpen:', isOpen, 'country:', country);

  return (
    <div className="relative flex-shrink-0" ref={dropdownRef} style={{ zIndex: 1000, isolation: 'isolate' }}>
      <button
        ref={buttonRef}
        onClick={handleToggle}
        className="flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg hover:bg-slate-100 transition-colors relative cursor-pointer"
        style={{ pointerEvents: 'auto', position: 'relative', zIndex: 1001 }}
        aria-label="Select region"
        type="button"
      >
        <Globe className="w-4 h-4 sm:w-5 sm:h-5 text-slate-600 flex-shrink-0" />
        <span className="text-xs sm:text-sm font-medium text-slate-700 whitespace-nowrap">{country.code}</span>
      </button>

      {isOpen && typeof document !== 'undefined' && createPortal(
        <div 
          ref={dropdownRef}
          className="fixed w-64 bg-white rounded-lg shadow-lg border border-slate-200 max-h-96 overflow-y-auto" 
          style={{ 
            zIndex: 10001, 
            top: `${dropdownPosition.top}px`,
            right: `${dropdownPosition.right}px`
          }}
        >
          <div className="p-2">
            <div className="px-3 py-2 text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Select Region
            </div>
            {availableCountries.map((c) => (
              <button
                key={c.code}
                onClick={() => handleCountrySelect(c.code)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-sm transition-colors ${
                  c.code === country.code
                    ? 'bg-cyan-50 text-cyan-700'
                    : 'hover:bg-slate-50 text-slate-700'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="font-medium">{c.code}</span>
                  <span className="text-slate-600">{c.name_en}</span>
                </div>
                {c.code === country.code && (
                  <Check className="w-4 h-4 text-cyan-600" />
                )}
              </button>
            ))}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

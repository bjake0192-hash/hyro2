import { useState, useRef, useEffect } from 'react';
import { Globe, Check } from 'lucide-react';
import { useLocale } from '../contexts/LocaleContext';

export default function RegionSelector() {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const isOpeningRef = useRef(false);
  const { country, availableCountries, setCountry } = useLocale();

  const handleCountrySelect = (countryCode: string) => {
    setCountry(countryCode);
    setIsOpen(false);
    isOpeningRef.current = false;
  };

  useEffect(() => {
    if (!isOpen) {
      isOpeningRef.current = false;
      return;
    }

    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      // Don't close if we're in the process of opening
      if (isOpeningRef.current) {
        console.log('RegionSelector: Click outside blocked - still opening');
        return;
      }
      
      const target = event.target as Node;
      const clickedButton = buttonRef.current && buttonRef.current.contains(target);
      const clickedDropdown = dropdownRef.current && dropdownRef.current.contains(target);
      
      if (!clickedButton && !clickedDropdown) {
        console.log('RegionSelector: Click outside detected, closing');
        setIsOpen(false);
      }
    };

    // Delay adding the listener to prevent immediate closure from the same click
    // Use a longer delay and requestAnimationFrame to ensure the click event has fully propagated
    const timeoutId = setTimeout(() => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          isOpeningRef.current = false;
          console.log('RegionSelector: Click outside listener attached');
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

  const handleToggle = () => {
    console.log('RegionSelector: handleToggle called, current isOpen:', isOpen);
    isOpeningRef.current = true;
    setIsOpen((prev) => {
      console.log('RegionSelector: setIsOpen called, prev:', prev, 'new:', !prev);
      return !prev;
    });
  };

  if (!country) return null;

  console.log('RegionSelector: Rendering, isOpen:', isOpen, 'country:', country);

  return (
    <div className="relative flex-shrink-0" ref={dropdownRef} style={{ zIndex: 1000, isolation: 'isolate' }}>
      <button
        ref={buttonRef}
        onClick={(e) => {
          console.log('RegionSelector: onClick fired');
          e.stopPropagation();
          handleToggle();
        }}
        className="flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg hover:bg-slate-100 transition-colors relative cursor-pointer"
        style={{ pointerEvents: 'auto', position: 'relative', zIndex: 1001 }}
        aria-label="Select region"
        type="button"
      >
        <Globe className="w-4 h-4 sm:w-5 sm:h-5 text-slate-600 flex-shrink-0" />
        <span className="text-xs sm:text-sm font-medium text-slate-700 whitespace-nowrap">{country.code}</span>
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-64 bg-white rounded-lg shadow-lg border border-slate-200 max-h-96 overflow-y-auto" style={{ zIndex: 10001, position: 'absolute' }}>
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
          </div>
      )}
    </div>
  );
}

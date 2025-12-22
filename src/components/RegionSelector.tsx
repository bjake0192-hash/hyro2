import { useState } from 'react';
import { Globe, Check } from 'lucide-react';
import { useLocale } from '../contexts/LocaleContext';

export default function RegionSelector() {
  const [isOpen, setIsOpen] = useState(false);
  const { country, availableCountries, setCountry } = useLocale();

  const handleCountrySelect = (countryCode: string) => {
    setCountry(countryCode);
    setIsOpen(false);
  };

  if (!country) return null;

  return (
    <div className="relative flex-shrink-0" style={{ zIndex: 1000, isolation: 'isolate' }}>
      <button
        onClick={(e) => {
          e.stopPropagation();
          console.log('Region selector button clicked');
          setIsOpen((prev) => {
            console.log('Setting isOpen to:', !prev);
            return !prev;
          });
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
        <>
          <div
            className="fixed inset-0"
            style={{ zIndex: 999 }}
            onClick={() => setIsOpen(false)}
            onTouchStart={() => setIsOpen(false)}
          />
          <div className="absolute right-0 mt-2 w-64 bg-white rounded-lg shadow-lg border border-slate-200 max-h-96 overflow-y-auto" style={{ zIndex: 1001 }}>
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
        </>
      )}
    </div>
  );
}

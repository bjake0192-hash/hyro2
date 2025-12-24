import { useVat } from '../contexts/VatContext';
import { ToggleLeft, ToggleRight } from 'lucide-react';

export default function VatToggle() {
  const { vatPreference, setVatPreference, showVatToggle } = useVat();

  // Only show toggle for VAT registered vendors
  if (!showVatToggle) {
    return null;
  }

  const toggleVat = () => {
    setVatPreference(vatPreference === 'incl' ? 'excl' : 'incl');
  };

  return (
    <div className="relative flex-shrink-0">
      <button
        onClick={toggleVat}
        className="flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg hover:bg-slate-100 transition-colors"
        aria-label={`Toggle VAT display: ${vatPreference === 'incl' ? 'Including' : 'Excluding'} VAT`}
        title={`Currently showing prices ${vatPreference === 'incl' ? 'including' : 'excluding'} VAT. Click to toggle.`}
      >
        {vatPreference === 'incl' ? (
          <ToggleRight className="w-4 h-4 sm:w-5 sm:h-5 text-teal-600 flex-shrink-0" />
        ) : (
          <ToggleLeft className="w-4 h-4 sm:w-5 sm:h-5 text-slate-400 flex-shrink-0" />
        )}
        <span className="text-xs sm:text-sm font-medium text-slate-700 whitespace-nowrap">
          {vatPreference === 'incl' ? 'Incl. VAT' : 'Excl. VAT'}
        </span>
      </button>
    </div>
  );
}


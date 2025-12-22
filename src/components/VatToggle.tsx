import { useVat } from '../contexts/VatContext';
import { ToggleLeft, ToggleRight } from 'lucide-react';

export default function VatToggle() {
  const { vatPreference, setVatPreference } = useVat();

  const toggleVat = () => {
    setVatPreference(vatPreference === 'incl' ? 'excl' : 'incl');
  };

  return (
    <div className="relative">
      <button
        onClick={toggleVat}
        className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-slate-100 transition-colors"
        aria-label={`Toggle VAT display: ${vatPreference === 'incl' ? 'Including' : 'Excluding'} VAT`}
        title={`Currently showing prices ${vatPreference === 'incl' ? 'including' : 'excluding'} VAT. Click to toggle.`}
      >
        {vatPreference === 'incl' ? (
          <ToggleRight className="w-5 h-5 text-teal-600" />
        ) : (
          <ToggleLeft className="w-5 h-5 text-slate-400" />
        )}
        <span className="text-sm font-medium text-slate-700">
          {vatPreference === 'incl' ? 'Incl. VAT' : 'Excl. VAT'}
        </span>
      </button>
    </div>
  );
}


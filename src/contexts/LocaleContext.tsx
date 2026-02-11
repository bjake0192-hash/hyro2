import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { supabase } from '../lib/supabase';

type Country = {
  code: string;
  name_en: string;
  name_local: string;
  currency_code: string;
  currency_symbol: string;
  language_code: string;
  url_prefix: string;
  google_maps_region: string;
  default_latitude: number;
  default_longitude: number;
  default_zoom: number;
  is_active: boolean;
};

type Translations = {
  [key: string]: string;
};

type LocaleContextType = {
  country: Country | null;
  language: string;
  translations: Translations;
  currencySymbol: string;
  setCountry: (countryCode: string) => void;
  setLanguage: (languageCode: string) => void;
  availableLanguages: { code: string; name: string }[];
  t: (key: string, fallback?: string) => string;
  formatCurrency: (amount: number) => string;
  availableCountries: Country[];
  loading: boolean;
};

const LocaleContext = createContext<LocaleContextType | undefined>(undefined);

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [country, setCountryState] = useState<Country | null>(null);
  const [currentLanguage, setCurrentLanguage] = useState<string>('en');
  const [translations, setTranslations] = useState<Translations>({});
  const [availableCountries, setAvailableCountries] = useState<Country[]>([]);
  const [availableLanguages] = useState([
    { code: 'en', name: 'English' },
    { code: 'de', name: 'Deutsch' },
    { code: 'fr', name: 'Français' },
    { code: 'es', name: 'Español' },
    { code: 'it', name: 'Italiano' },
    { code: 'nl', name: 'Nederlands' },
    { code: 'id-ID', name: 'Bahasa Indonesia' },
  ]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadCountries();
  }, []);

  const loadCountries = async () => {
    try {
      const { data: countries, error } = await supabase
        .from('countries')
        .select('*')
        .eq('is_active', true)
        .order('name_en');

      // Default fallback country if query fails or returns no data
      const defaultCountry: Country = {
        code: 'GB',
        name_en: 'United Kingdom',
        name_local: 'United Kingdom',
        currency_code: 'GBP',
        currency_symbol: '£',
        language_code: 'en',
        url_prefix: '/',
        google_maps_region: 'GB',
        default_latitude: 51.5074,
        default_longitude: -0.1278,
        default_zoom: 6,
        is_active: true,
      };

      if (error || !countries || countries.length === 0) {
        console.warn('Error loading countries or no countries found, using default:', error);
        setAvailableCountries([defaultCountry]);
        setCountryState(defaultCountry);
        const savedLanguage = localStorage.getItem('selectedLanguage') || 'en';
        setCurrentLanguage(savedLanguage);
        await loadTranslations(savedLanguage);
        setLoading(false);
        return;
      }

      setAvailableCountries(countries);

      const detectedCountry = detectCountryFromUrl(countries);
      const savedCountryCode = localStorage.getItem('selectedCountry');

      let selectedCountry = detectedCountry;

      if (savedCountryCode) {
        const saved = countries.find(c => c.code === savedCountryCode);
        if (saved) selectedCountry = saved;
      }

      if (!selectedCountry && !savedCountryCode) {
        const geoCountry = await detectCountryFromGeolocation(countries);
        if (geoCountry) {
          selectedCountry = geoCountry;
          const currentPath = window.location.pathname;
          if (!currentPath.startsWith(geoCountry.url_prefix)) {
            window.history.replaceState({}, '', geoCountry.url_prefix || '/');
          }
        }
      }

      if (!selectedCountry) {
        selectedCountry = countries.find(c => c.code === 'GB') || countries[0] || defaultCountry;
      }

      if (selectedCountry) {
        setCountryState(selectedCountry);
        const savedLanguage = localStorage.getItem('selectedLanguage');
        const languageToUse = savedLanguage || selectedCountry.language_code || 'en';
        setCurrentLanguage(languageToUse);
        await loadTranslations(languageToUse);
      } else {
        // Fallback to default if somehow no country was selected
        setCountryState(defaultCountry);
        setCurrentLanguage('en');
        await loadTranslations('en');
      }
    } catch (error) {
      console.error('Error loading countries:', error);
      // Set default country on error
      const defaultCountry: Country = {
        code: 'GB',
        name_en: 'United Kingdom',
        name_local: 'United Kingdom',
        currency_code: 'GBP',
        currency_symbol: '£',
        language_code: 'en',
        url_prefix: '/',
        google_maps_region: 'GB',
        default_latitude: 51.5074,
        default_longitude: -0.1278,
        default_zoom: 6,
        is_active: true,
      };
      setAvailableCountries([defaultCountry]);
      setCountryState(defaultCountry);
      setCurrentLanguage('en');
      await loadTranslations('en');
    } finally {
      setLoading(false);
    }
  };

  const detectCountryFromGeolocation = async (countries: Country[]): Promise<Country | null> => {
    return new Promise((resolve) => {
      if (!('geolocation' in navigator)) {
        resolve(null);
        return;
      }

      navigator.geolocation.getCurrentPosition(
        async (position) => {
          try {
            const { latitude, longitude } = position.coords;

            const response = await fetch(
              `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=3`
            );

            if (response.ok) {
              const data = await response.json();
              const countryCode = data.address?.country_code?.toUpperCase();

              if (countryCode) {
                const country = countries.find(c => c.code === countryCode);
                if (country) {
                  console.log('Detected country from geolocation:', country.name_en);
                  resolve(country);
                  return;
                }
              }
            }
          } catch (error) {
            console.error('Error geocoding location:', error);
          }
          resolve(null);
        },
        (error) => {
          console.log('Geolocation permission denied or unavailable:', error);
          resolve(null);
        },
        { timeout: 5000 }
      );
    });
  };

  const detectCountryFromUrl = (countries: Country[]): Country | null => {
    const path = window.location.pathname;

    for (const country of countries) {
      if (country.url_prefix && path.startsWith(country.url_prefix)) {
        return country;
      }
    }

    return null;
  };

  const loadTranslations = async (languageCode: string) => {
    try {
      const { data, error } = await supabase
        .from('translations')
        .select('key, value')
        .eq('language_code', languageCode);

      if (error) {
        console.warn('Error loading translations:', error);
        setTranslations({});
        return;
      }

      if (data) {
        const translationsMap: Translations = {};
        data.forEach(t => {
          translationsMap[t.key] = t.value;
        });
        setTranslations(translationsMap);
      } else {
        setTranslations({});
      }
    } catch (error) {
      console.error('Error loading translations:', error);
      setTranslations({});
    }
  };

  const setCountry = async (countryCode: string) => {
    const newCountry = availableCountries.find(c => c.code === countryCode);
    if (newCountry) {
      setCountryState(newCountry);
      localStorage.setItem('selectedCountry', countryCode);

      const savedLanguage = localStorage.getItem('selectedLanguage');
      const languageToUse = savedLanguage || newCountry.language_code;
      setCurrentLanguage(languageToUse);
      await loadTranslations(languageToUse);

      const newPath = newCountry.url_prefix || '/';
      if (window.location.pathname !== newPath) {
        window.history.pushState({}, '', newPath);
      }
    }
  };

  const setLanguage = async (languageCode: string) => {
    setCurrentLanguage(languageCode);
    localStorage.setItem('selectedLanguage', languageCode);
    await loadTranslations(languageCode);
  };

  const t = (key: string, fallback?: string): string => {
    return translations[key] || fallback || key;
  };

  const formatCurrency = (amount: number): string => {
    if (!country) return `${amount.toFixed(2)}`;

    return new Intl.NumberFormat(country.language_code, {
      style: 'currency',
      currency: country.currency_code,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  };

  const value: LocaleContextType = {
    country,
    language: currentLanguage,
    translations,
    currencySymbol: country?.currency_symbol || '$',
    setCountry,
    setLanguage,
    availableLanguages,
    t,
    formatCurrency,
    availableCountries,
    loading,
  };

  return (
    <LocaleContext.Provider value={value}>
      {children}
    </LocaleContext.Provider>
  );
}

export function useLocale() {
  const context = useContext(LocaleContext);
  if (context === undefined) {
    throw new Error('useLocale must be used within a LocaleProvider');
  }
  return context;
}

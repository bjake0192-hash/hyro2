import { useEffect, useRef, useState } from 'react';
import { MapPin, Navigation } from 'lucide-react';
import { useLocale } from '../contexts/LocaleContext';
import { useAuth } from '../contexts/AuthContext';

type LocationAutocompleteProps = {
  value: string;
  onChange: (address: string, lat?: number, lng?: number, city?: string, postalCode?: string) => void;
  placeholder?: string;
  className?: string;
  required?: boolean;
  isValid?: boolean; // Indicates if the current value has valid coordinates
  onCurrentLocationClick?: () => void; // Optional handler for current location button
};

export default function LocationAutocomplete({
  value,
  onChange,
  placeholder = 'Enter location',
  className = '',
  required = false,
  isValid: externalIsValid,
  onCurrentLocationClick,
}: LocationAutocompleteProps) {
  const { country } = useLocale();
  const { profile } = useAuth();

  const inputRef = useRef<HTMLInputElement>(null);
  const autocompleteRef = useRef<google.maps.places.Autocomplete | null>(null);
  const isSelectingPlaceRef = useRef(false);

  const [isLoaded, setIsLoaded] = useState(false);
  const [isValidSelection, setIsValidSelection] = useState(false);

  // Use external isValid prop if provided, otherwise use internal state
  const isValid = externalIsValid !== undefined ? externalIsValid : isValidSelection;

  /* -----------------------------------------------
   * Load Google Maps Script ONLY ONCE
   * ----------------------------------------------- */
  useEffect(() => {
    // Load from environment with fallback for production (similar to Supabase setup)
    // If Bolt doesn't support env vars, use hardcoded fallback
    // TODO: Set VITE_GOOGLE_MAPS_API_KEY in Bolt hosting platform and remove hardcoded fallback
    // 
    // TEMPORARY FIX: Add your Google Maps API key here as a fallback for production
    // Replace 'YOUR_GOOGLE_MAPS_API_KEY_HERE' with your actual API key from .env
    const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || 'AIzaSyCVjKQXQVHldkVSC5U5pTt7nzUlxGWgSDA';
    
    // Debug logging to help diagnose issues
    console.log('🔍 LocationAutocomplete Debug:', {
      hasApiKey: !!apiKey,
      apiKeyLength: apiKey?.length || 0,
      apiKeyPreview: apiKey ? apiKey.substring(0, 10) + '...' : 'MISSING',
      isDev: import.meta.env.DEV,
      isProd: import.meta.env.PROD,
      mode: import.meta.env.MODE,
      allEnvKeys: Object.keys(import.meta.env).filter(k => k.includes('GOOGLE') || k.includes('MAPS'))
    });
    
    if (!apiKey) {
      console.error('❌ Google Maps API key missing!');
      console.error('Environment check:', {
        VITE_GOOGLE_MAPS_API_KEY: import.meta.env.VITE_GOOGLE_MAPS_API_KEY,
        allViteKeys: Object.keys(import.meta.env).filter(k => k.startsWith('VITE_'))
      });
      console.error('⚠️ Note: .env files only work in local development.');
      console.error('⚠️ For production, you MUST set VITE_GOOGLE_MAPS_API_KEY in your hosting platform (Bolt).');
      console.error('⚠️ OR add it as a hardcoded fallback in LocationAutocomplete.tsx (line ~40)');
      // Set loaded to true anyway so the input shows (without autocomplete)
      setIsLoaded(true);
      return;
    }

    // Log API key status (first few chars only for security)
    console.log('✅ Google Maps API Key found:', apiKey.substring(0, 10) + '...' + apiKey.substring(apiKey.length - 4));

    // Already loaded?
    if (window.google?.maps?.places) {
      setIsLoaded(true);
      return;
    }

    // Check if script is already being loaded
    const existingScript = document.querySelector(`script[src*="maps.googleapis.com"]`);
    if (existingScript) {
      // Wait for it to load
      const handleLoad = () => {
        setIsLoaded(true);
        existingScript.removeEventListener('load', handleLoad);
      };
      existingScript.addEventListener('load', handleLoad);
      
      // Also check if it's already loaded but we missed it
      if ((window as any).google?.maps?.places) {
        setIsLoaded(true);
        existingScript.removeEventListener('load', handleLoad);
      }
      return;
    }

    // Inject script
    const script = document.createElement('script');
    script.src =
      `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=places`;
    script.async = true;
    script.defer = true;
    
    script.onload = () => {
      // Check if Google Maps loaded successfully
      // Use a small delay to ensure the library is fully initialized
      setTimeout(() => {
        if (window.google?.maps?.places) {
          console.log('✅ Google Maps Places API loaded successfully!');
          setIsLoaded(true);
        } else {
          console.error('❌ Google Maps Places library failed to load');
          console.error('Script loaded but Places API not available');
          console.error('Possible causes:');
          console.error('1. Invalid API key');
          console.error('2. API key restrictions (HTTP referrer) blocking your domain');
          console.error('3. Billing/quota issues with Google Cloud');
          console.error('4. Places API not enabled in Google Cloud Console');
          console.error('5. Check API key in Google Cloud Console → APIs & Services → Credentials');
          setIsLoaded(true); // Still set to true so input works without autocomplete
        }
      }, 500);
    };
    
    script.onerror = (error) => {
      console.error('❌ Failed to load Google Maps API script:', error);
      console.error('Script URL attempted:', script.src.substring(0, 80) + '...');
      console.error('Possible causes:');
      console.error('1. Invalid API key');
      console.error('2. API key restrictions (HTTP referrer) blocking your domain');
      console.error('3. Billing/quota issues with Google Cloud');
      console.error('4. Network/CORS issues');
      console.error('5. ⚠️ IMPORTANT: .env files do NOT work in production!');
      console.error('   You MUST set VITE_GOOGLE_MAPS_API_KEY in your hosting platform (Bolt)');
      console.error('   The .env file is only for local development');
      setIsLoaded(true); // Set to true so input still works
    };
    
    document.head.appendChild(script);
  }, []);

  /* -----------------------------------------------------------
   * Initialise autocomplete when google + input is ready
   * Re-initialize when country changes to update restrictions
   * ----------------------------------------------------------- */
  useEffect(() => {
    if (!isLoaded) return;
    if (!inputRef.current) return;
    
    // Check if Google Maps Places API is actually available
    if (!window.google?.maps?.places) {
      console.warn('Google Maps Places API not available. Autocomplete disabled.');
      return;
    }

    // Clean up existing autocomplete instance if it exists
    if (autocompleteRef.current) {
      google.maps.event.clearInstanceListeners(autocompleteRef.current);
      autocompleteRef.current = null;
    }

    // Prioritize country from LocaleContext (which detects from geolocation/URL)
    // Fall back to profile country_code, then default to GB
    const userCountryCode =
      (country?.code || profile?.country_code || 'GB').toLowerCase();

    const options = {
      componentRestrictions: { country: userCountryCode },
      fields: ['formatted_address', 'geometry', 'name', 'address_components'],
      types: ['geocode'],
    };

    let ac: google.maps.places.Autocomplete | null = null;
    try {
      ac = new google.maps.places.Autocomplete(inputRef.current, options);
      autocompleteRef.current = ac;
    } catch (error) {
      console.error('Error initializing Google Maps Autocomplete:', error);
      return;
    }

    if (!ac) {
      return;
    }

    const handlePlaceChanged = () => {
      if (!autocompleteRef.current) return;
      const place = autocompleteRef.current.getPlace();

      // Mark that we're selecting a place to prevent handleManualChange from interfering
      isSelectingPlaceRef.current = true;

      if (place?.geometry?.location) {
        const address = place.formatted_address || place.name || value;
        const lat = place.geometry.location.lat();
        const lng = place.geometry.location.lng();

        // Extract city/town and postal code from address components
        let cityName = '';
        let postalCode = '';
        if (place.address_components) {
          // Look for locality (city), administrative_area_level_2 (county), or postal_town
          const cityComponent = place.address_components.find(
            (component: any) =>
              component.types.includes('locality') ||
              component.types.includes('postal_town') ||
              component.types.includes('administrative_area_level_2')
          );
          if (cityComponent) {
            cityName = cityComponent.long_name;
          }
          
          // Extract postal code
          const postalCodeComponent = place.address_components.find(
            (component: any) => component.types.includes('postal_code')
          );
          if (postalCodeComponent) {
            postalCode = postalCodeComponent.long_name;
          }
        }

        setIsValidSelection(true);
        // Pass city name as fourth parameter and postal code as fifth parameter if available
        onChange(address, lat, lng, cityName, postalCode);
      } else {
        // If place doesn't have geometry, it's not a valid selection
        setIsValidSelection(false);
      }

      // Reset the flag after a short delay to allow the input onChange to complete
      setTimeout(() => {
        isSelectingPlaceRef.current = false;
      }, 100);
    };

    ac.addListener('place_changed', handlePlaceChanged);

    return () => {
      if (autocompleteRef.current) {
        google.maps.event.clearInstanceListeners(autocompleteRef.current);
        autocompleteRef.current = null;
      }
    };
  }, [isLoaded, country?.code, profile?.country_code]);


  /* -----------------------------------------------
   * Manual typing DOES NOT wipe lat/lng anymore
   * ----------------------------------------------- */
  const handleManualChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    // Don't do anything if we're in the middle of selecting a place from autocomplete
    // This prevents the manual onChange from interfering with the place_changed event
    if (isSelectingPlaceRef.current) {
      return;
    }

    const newValue = e.target.value;
    
    // If Google Maps API is not available, allow manual typing as valid
    // This is especially important for mobile devices where the API might not load
    if (!isLoaded || !window.google?.maps?.places) {
      // For manual typing when autocomplete is unavailable, consider it valid if it has content
      // This allows users to search even when autocomplete doesn't work
      setIsValidSelection(newValue.length > 0);
      onChange(newValue);
      return;
    }

    setIsValidSelection(false);
    // Keep previous lat/lng untouched - only pass the address string
    onChange(newValue);
  };

  return (
    <div className="relative">
      <div className="relative">
        <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 z-10" />

        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={handleManualChange}
          placeholder={placeholder}
          required={required}
          className={`w-full pl-10 ${onCurrentLocationClick ? 'pr-12' : isValid && value ? 'pr-10' : 'pr-4'} h-14 border rounded-lg
            ${required && !isValid && value
              ? 'border-red-300 focus:ring-red-500'
              : 'border-slate-300 focus:ring-slate-900'}
            focus:ring-2 transition-colors ${className}`}
        />

        {onCurrentLocationClick && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onCurrentLocationClick();
            }}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-2 hover:bg-slate-100 rounded-lg transition-colors z-10 flex items-center justify-center"
            title="Use current location"
          >
            <Navigation className="w-4 h-4 text-slate-500 hover:text-blue-600" />
          </button>
        )}

        {!onCurrentLocationClick && isValid && value && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2">
            <div className="w-2 h-2 bg-green-500 rounded-full"></div>
          </div>
        )}
      </div>

      {required && !isValid && value && isLoaded && window.google?.maps?.places && (
        <p className="mt-1.5 text-xs text-red-600 flex items-center gap-1">
          <span>⚠</span> Please select a location from the dropdown suggestions
        </p>
      )}

      {!isLoaded && (
        <p className="mt-1.5 text-xs text-slate-500 flex items-center gap-1">
          <span className="animate-spin">⏳</span> Loading location search...
        </p>
      )}
      
      {isLoaded && !window.google?.maps?.places && (
        <div className="mt-1.5 text-xs text-amber-600">
          <p className="mb-1">
            ⚠️ Location autocomplete unavailable. You can still type a location manually.
          </p>
          {!import.meta.env.VITE_GOOGLE_MAPS_API_KEY && (
            <p className="text-amber-700 font-medium">
              Google Maps API key not configured. Set VITE_GOOGLE_MAPS_API_KEY in your environment variables.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
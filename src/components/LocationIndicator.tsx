import { useState, useEffect } from 'react';
import { MapPin, RefreshCcw } from 'lucide-react';

type LocationIndicatorProps = {
  onLocationDetected?: (coords: { lat: number; lng: number } | null) => void;
};

export default function LocationIndicator({ onLocationDetected }: LocationIndicatorProps) {
  const [location, setLocation] = useState<{ city?: string; country?: string } | null>(null);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const cached = localStorage.getItem('userLocation');
    const cachedTime = localStorage.getItem('userLocationTimestamp');

    if (cached && cachedTime && Date.now() - parseInt(cachedTime) < 24 * 60 * 60 * 1000) {
      const parsed = JSON.parse(cached);
      setLocation(parsed.location);
      setCoords(parsed.coords);
      setLoading(false);
      if (onLocationDetected) onLocationDetected(parsed.coords);
      return;
    }

    detectLocation();
  }, []);

  const detectLocation = async () => {
    setLoading(true);
    if (!navigator.geolocation) {
      setLocation({ city: 'Unknown', country: '' });
      setLoading(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        setCoords({ lat: latitude, lng: longitude });
        if (onLocationDetected) onLocationDetected({ lat: latitude, lng: longitude });

        try {
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=10`
          );
          const data = await response.json();
          const city =
            data.address?.city ||
            data.address?.town ||
            data.address?.village ||
            data.address?.county;
          const country = data.address?.country;

          const newLocation = { city, country };
          setLocation(newLocation);

          localStorage.setItem('userLocation', JSON.stringify({ location: newLocation, coords: { lat: latitude, lng: longitude } }));
          localStorage.setItem('userLocationTimestamp', Date.now().toString());
        } catch {
          setLocation({ city: 'Unknown', country: '' });
        } finally {
          setLoading(false);
        }
      },
      () => {
        setLocation({ city: 'Location', country: '' });
        setLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  if (loading) {
    return (
      <div className="flex items-center gap-1.5 px-2 py-1 bg-blue-50 rounded-md border border-blue-200 text-xs text-blue-700">
        Detecting...
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1.5 px-2 py-1 bg-blue-50 rounded-md border border-blue-200 flex-shrink-0">
      <MapPin className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
      <span className="text-xs font-medium text-blue-900 whitespace-nowrap">
        {location?.city || location?.country || 'Location'}
      </span>
      <button
        onClick={detectLocation}
        className="ml-1 text-blue-600 hover:text-blue-800 flex-shrink-0"
        title="Refresh location"
      >
        <RefreshCcw className="w-3 h-3" />
      </button>
    </div>
  );
}
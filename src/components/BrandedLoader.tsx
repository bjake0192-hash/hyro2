import { useEffect, useState } from 'react';

type BrandedLoaderProps = {
  show: boolean;
  message?: string;
};

export default function BrandedLoader({ show, message = 'Loading...' }: BrandedLoaderProps) {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (show) {
      setIsVisible(true);
    } else {
      // Delay hiding to allow fade out animation
      const timer = setTimeout(() => setIsVisible(false), 300);
      return () => clearTimeout(timer);
    }
  }, [show]);

  if (!isVisible) return null;

  return (
    <div
      className={`fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-sm transition-opacity duration-300 ${
        show ? 'opacity-100' : 'opacity-0'
      }`}
    >
      <div className="flex flex-col items-center gap-4">
        <div className="relative">
          {/* Flashing/pulsing logo */}
          <div className="animate-pulse">
            <img
              src="/logohyro-removebg-preview.png"
              alt="Hyro Logo"
              className="w-24 h-24 sm:w-32 sm:h-32 object-contain drop-shadow-2xl"
            />
          </div>
          {/* Pop animation overlay */}
          <div className="absolute inset-0 animate-ping opacity-20">
            <img
              src="/logohyro-removebg-preview.png"
              alt="Hyro Logo"
              className="w-24 h-24 sm:w-32 sm:h-32 object-contain"
            />
          </div>
        </div>
        {message && (
          <p className="text-white font-semibold text-sm sm:text-base animate-pulse">
            {message}
          </p>
        )}
      </div>
    </div>
  );
}


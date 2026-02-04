// src/components/HomeWrapper.tsx

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { useNavigate } from "react-router-dom";
import { createSlug } from '../lib/utils';

import { Search, Calendar, Star, CheckCircle, Truck, MapPin } from "lucide-react";

import { supabase, isSupabaseConfigured } from "../lib/supabase";

import { useAuth } from "../contexts/AuthContext";
import { useVat } from "../contexts/VatContext";
import { calculatePriceForListing, getVatLabelForListing } from "../utils/vatUtils";
import StarRating from "./StarRating";

import HowItWorksStep from "./HowItWorksStep";

import LocationAutocomplete from "./LocationAutocomplete";

import {

  motion,

  AnimatePresence,

  useScroll,

  useTransform,

  useSpring,

} from "framer-motion";

import { DateRange } from "react-date-range";
import "react-date-range/dist/styles.css";
import "react-date-range/dist/theme/default.css";



/* ---------------------- Config / Helpers ---------------------- */



// Enhanced icon mapping with realistic royalty-free images
const CATEGORY_IMAGE_MAP: Record<string, string> = {
  Vehicles: "https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?w=400&h=400&fit=crop",
  Construction: "https://images.unsplash.com/photo-1504307651254-35680f356dfd?w=400&h=400&fit=crop",
  "Construction Equipment": "https://images.unsplash.com/photo-1504307651254-35680f356dfd?w=400&h=400&fit=crop",
  Tools: "https://images.unsplash.com/photo-1581147036324-c17ac41dfa6c?w=400&h=400&fit=crop",
  Gardening: "https://images.unsplash.com/photo-1585320806297-9794b3e4eeae?w=400&h=400&fit=crop",
  Industrial: "https://images.unsplash.com/photo-1516937941344-00b4e0337589?w=400&h=400&fit=crop",
  Events: "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=400&h=400&fit=crop",
  Cleaning: "https://images.unsplash.com/photo-1528740561666-dc2479dc08ab?w=400&h=400&fit=crop",
  Electronics: "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=400&h=400&fit=crop",
  Agricultural: "https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=400&h=400&fit=crop",
  Marine: "https://images.unsplash.com/photo-1544551763-46a013bb70d5?w=400&h=400&fit=crop",
  Aerospace: "https://images.unsplash.com/photo-1517976487492-5750f3195933?w=400&h=400&fit=crop",
  Medical: "https://images.unsplash.com/photo-1516549655169-df83a0774514?w=400&h=400&fit=crop",
  Excavators: "https://images.unsplash.com/photo-1579412691529-0435210143a8?w=400&h=400&fit=crop",
  Vans: "https://images.unsplash.com/photo-1519003722824-19fd64067332?w=400&h=400&fit=crop",
  Scaffolding: "https://images.unsplash.com/photo-1581092918056-0c4c3acd3789?w=400&h=400&fit=crop",
  Generators: "https://images.unsplash.com/photo-1581092160562-40aa08e78837?w=400&h=400&fit=crop",
  Trailers: "https://images.unsplash.com/photo-1532635241-17e820acc59f?w=400&h=400&fit=crop",
  "Power Tools": "https://images.unsplash.com/photo-1504148455328-c376907d082c?w=400&h=400&fit=crop",
  "Mini Diggers": "https://images.unsplash.com/photo-1579412691529-0435210143a8?w=400&h=400&fit=crop",
  "Plant Hire": "https://images.unsplash.com/photo-1541888946425-d81bb19480c5?w=400&h=400&fit=crop",
  "Tool Hire": "https://images.unsplash.com/photo-1581147036324-c17ac41dfa6c?w=400&h=400&fit=crop",
  "Access Hire": "https://images.unsplash.com/photo-1581092918056-0c4c3acd3789?w=400&h=400&fit=crop",
  "Powered Access": "https://images.unsplash.com/photo-1581092918056-0c4c3acd3789?w=400&h=400&fit=crop",
  "Lifting Equipment": "https://images.unsplash.com/photo-1581092160562-40aa08e78837?w=400&h=400&fit=crop",
  "Waste Management": "https://images.unsplash.com/photo-1532996122724-e3c354a0b15b?w=400&h=400&fit=crop",
  "Site Welfare": "https://images.unsplash.com/photo-1581092160562-40aa08e78837?w=400&h=400&fit=crop",
  "Small Tools": "https://images.unsplash.com/photo-1581147036324-c17ac41dfa6c?w=400&h=400&fit=crop",
  "Landscape": "https://images.unsplash.com/photo-1592150621344-c90ef2b07a82?w=400&h=400&fit=crop",
  "Plant": "https://images.unsplash.com/photo-1541888946425-d81bb19480c5?w=400&h=400&fit=crop",
  "Garden": "https://images.unsplash.com/photo-1585320806297-9794b3e4eeae?w=400&h=400&fit=crop",
  "Building": "https://images.unsplash.com/photo-1541888946425-d81bb19480c5?w=400&h=400&fit=crop",
};


/** Haversine */

function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number) {

  const toRad = (v: number) => (v * Math.PI) / 180;

  const R = 6371;

  const dLat = toRad(lat2 - lat1);

  const dLon = toRad(lon2 - lon1);

  const a =

    Math.sin(dLat / 2) ** 2 +

    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;

}



const cardVariants = {

  enter: (dir: number) => ({ opacity: 0, x: 40 * dir }),

  center: { opacity: 1, x: 0 },

  exit: (dir: number) => ({ opacity: 0, x: -40 * dir }),

};



/* ---------------------- Mobile How It Works Carousel ---------------------- */

function MobileHowItWorksCarousel(): JSX.Element {

  const steps = [

    { Icon: Search, title: "Search", text: "Find equipment fast based on your needs." },

    { Icon: CheckCircle, title: "Choose", text: "Compare pricing, reviews and availability." },

    { Icon: Truck, title: "Receive", text: "Pickup or get quick delivery to your site." },

  ];



  const [index, setIndex] = useState(0);

  const autoRef = useRef<number | null>(null);



  useEffect(() => {

    autoRef.current = window.setInterval(() => {

      setIndex((i) => (i + 1) % steps.length);

    }, 4000);

    return () => {

      if (autoRef.current) {

        clearInterval(autoRef.current);

      }

    };

  }, [steps.length]);



  const prev = () => setIndex((i) => (i - 1 + steps.length) % steps.length);

  const next = () => setIndex((i) => (i + 1) % steps.length);

  const step = steps[index];



  return (

    <div className="w-full flex flex-col items-center">

      <div className="w-full max-w-sm mx-auto px-2">

        <AnimatePresence initial={false} mode="wait">

          <motion.div

            key={index}

            initial={{ opacity: 0, y: 12 }}

            animate={{ opacity: 1, y: 0 }}

            exit={{ opacity: 0, y: -12 }}

            transition={{ duration: 0.35 }}

            className="bg-white rounded-2xl shadow-xl p-6 text-center border-2 border-purple-100"

          >

            <div className="w-16 h-16 mx-auto mb-4 relative">

              <div className="absolute inset-0 bg-gradient-to-br from-purple-400 via-teal-400 to-blue-400 rounded-2xl blur-md opacity-40"></div>

              <div className="relative bg-gradient-to-br from-purple-500 via-teal-500 to-blue-500 rounded-2xl shadow-lg flex items-center justify-center h-full">

                <step.Icon size={28} className="text-white" strokeWidth={2.5} />

              </div>

            </div>



            <div className="text-xl font-bold text-slate-900 mb-2">{step.title}</div>

            <div className="text-slate-600 text-sm leading-relaxed font-medium">{step.text}</div>

          </motion.div>

        </AnimatePresence>

      </div>

    </div>

  );

}



/* ---------------------- Nearby Carousel (single-card) ---------------------- */

interface NearbyCarouselProps {
  items: any[];
  navigateTo: (id: string, title: string) => void;
}



function NearbyCarousel({ items, navigateTo }: NearbyCarouselProps): JSX.Element | null {

  const { vatPreference } = useVat();
  const [index, setIndex] = useState(0);

  const [dir, setDir] = useState(1);

  const autoRef = useRef<number | null>(null);

  const pausedRef = useRef(false);

  const touchStartX = useRef<number | null>(null);



  useEffect(() => {

    if (!items?.length) return;

    autoRef.current = window.setInterval(() => {

      if (!pausedRef.current) {

        setDir(1);

        setIndex((i) => (i + 1) % items.length);

      }

    }, 4500);

    return () => autoRef.current && clearInterval(autoRef.current);

  }, [items]);



  useEffect(() => {

    if (index >= items.length) setIndex(0);

  }, [items.length, index]);



  if (!items?.length) return null;

  const item = items[index];



  const prev = () => {

    setDir(-1);

    setIndex((i) => (i - 1 + items.length) % items.length);

  };

  const next = () => {

    setDir(1);

    setIndex((i) => (i + 1) % items.length);

  };



  return (

    <div

      className="relative w-full flex flex-col items-center -mt-8"

      style={{ height: "auto" }}

      onMouseEnter={() => (pausedRef.current = true)}

      onMouseLeave={() => (pausedRef.current = false)}

      onTouchStart={(e) => {

        touchStartX.current = e.touches?.[0]?.clientX ?? null;

      }}

      onTouchEnd={(e) => {

        const endX = e.changedTouches?.[0]?.clientX ?? null;

        if (touchStartX.current !== null && endX !== null) {

          const diff = endX - touchStartX.current;

          if (Math.abs(diff) > 40) {

            if (diff > 0) prev();

            else next();

          }

        }

        touchStartX.current = null;

      }}

    >

      <div className="relative w-[85%] max-w-xs mx-auto">

        <AnimatePresence initial={false} custom={dir} mode="wait">

          <motion.div

            key={item.id ?? index}

            custom={dir}

            variants={cardVariants}

            initial="enter"

            animate="center"

            exit="exit"

            transition={{ duration: 0.35 }}

            className="absolute inset-0"

          >

            <div

              role="button"

              onClick={() => {
                if (item.id && item.title) {
                  navigateTo(String(item.id), item.title);
                } else if (item.id) {
                  navigateTo(String(item.id), '');
                } else {
                  console.error('Listing item missing id:', item);
                }
              }}

              className="w-full bg-white border rounded-xl shadow-lg overflow-hidden cursor-pointer select-none flex flex-col"

            >

              <div className="w-full h-52 bg-gray-200 relative">

                <img

                  src={item.images?.[0] || "/placeholder.jpg"}

                  alt={item.title}

                  className="w-full h-full object-cover"

                />
                {item.owner?.is_test_account && (
                  <div className="absolute bottom-2 right-2 bg-red-600 text-white px-3 py-1 rounded-full text-xs font-semibold shadow-lg z-10">
                    TEST
                  </div>
                )}

              </div>



              <div className="p-4 flex flex-col">

                <div className="font-semibold text-lg truncate">{item.title}</div>

                <div className="text-sm text-slate-500 truncate mt-1">

                  {item.location || (item.dist ? `${item.dist.toFixed(1)} km away` : "Nearby")}

                </div>

                <div className="text-xl font-bold mt-2">£{Number(calculatePriceForListing(item.daily_rate || 0, item.owner, vatPreference)).toFixed(0)}</div>

                <div className="text-xs text-slate-400 -mt-1">per day <span className="text-slate-500">{getVatLabelForListing(item.owner, vatPreference)}</span></div>

              </div>

            </div>

          </motion.div>

        </AnimatePresence>

      </div>

    </div>

  );

}



/* ---------------------- Recently Added Carousel (mobile) ---------------------- */

interface RecentlyAddedCarouselProps {
  items: any[];
  navigateTo: (id: string, title: string) => void;
}

/* ---------------------- Recently Added Carousel (desktop auto-scroll) ---------------------- */

interface DesktopRecentlyAddedCarouselProps {
  items: any[];
  navigateTo: (id: string, title: string) => void;
}

function DesktopRecentlyAddedCarousel({ items, navigateTo }: DesktopRecentlyAddedCarouselProps): JSX.Element | null {
  const { vatPreference } = useVat();
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const animationFrameRef = useRef<number | null>(null);
  const scrollPositionRef = useRef(0);
  const isUserScrollingRef = useRef(false);
  const [isPaused, setIsPaused] = useState(false);
  const hoverTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!scrollContainerRef.current || !items.length) return;

    const container = scrollContainerRef.current;
    const scrollSpeed = 80; // Pixels per second (increased for faster scrolling)
    let rafId: number | null = null;
    let lastTime = performance.now();
    let targetScroll = 0;
    
    // Sync scroll position when user manually scrolls
    const handleScroll = () => {
      if (container) {
        const currentScroll = container.scrollLeft;
        scrollPositionRef.current = currentScroll;
        targetScroll = currentScroll;
        isUserScrollingRef.current = true;
        // Reset flag after a delay
        setTimeout(() => {
          isUserScrollingRef.current = false;
        }, 300);
      }
    };
    
    container.addEventListener('scroll', handleScroll);
    
    const scroll = (currentTime: number) => {
      const container = scrollContainerRef.current;
      if (!container) {
        rafId = null;
        animationFrameRef.current = null;
        return;
      }
      
      // Don't auto-scroll if user is manually scrolling or paused
      if (isPaused || isUserScrollingRef.current) {
        lastTime = currentTime;
        targetScroll = container.scrollLeft;
        scrollPositionRef.current = targetScroll;
        rafId = requestAnimationFrame(scroll);
        animationFrameRef.current = rafId;
        return;
      }

      const maxScroll = container.scrollWidth - container.clientWidth;
      
      // Wait for container to be ready - check both dimensions
      if (maxScroll <= 0) {
        lastTime = currentTime;
        rafId = requestAnimationFrame(scroll);
        animationFrameRef.current = rafId;
        return;
      }
      
      // Use delta time for consistent speed regardless of frame rate
      const deltaTime = Math.min(currentTime - lastTime, 33); // Cap at ~30fps minimum (33ms)
      const deltaScroll = (scrollSpeed * deltaTime) / 1000; // Convert to pixels per millisecond
      
      targetScroll += deltaScroll;
      
      // Reset to start for infinite scroll when we reach the end
      // Reset to the start of the second set of items (one full set width)
      const singleSetWidth = (container.scrollWidth / 3); // Since we have 3 sets
      if (targetScroll >= singleSetWidth * 2) {
        targetScroll = targetScroll - singleSetWidth;
      }
      
      // Apply scroll - ensure we don't exceed maxScroll
      if (targetScroll > maxScroll) {
        targetScroll = maxScroll;
      }
      
      // Smooth interpolation to prevent jitter
      const currentScroll = scrollPositionRef.current;
      const diff = targetScroll - currentScroll;
      // Use easing for smooth interpolation (0.1 = smooth, 1.0 = instant)
      scrollPositionRef.current = currentScroll + (diff * 0.15);
      
      // Direct assignment for smooth scrolling
      container.scrollLeft = scrollPositionRef.current;
      
      lastTime = currentTime;
      rafId = requestAnimationFrame(scroll);
      animationFrameRef.current = rafId;
    };

    // Use ResizeObserver to detect when container becomes visible and has dimensions
    let retryCount = 0;
    const resizeObserver = new ResizeObserver((entries) => {
      const container = scrollContainerRef.current;
      if (!container) return;
      
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        
        if (width > 0 && height > 0) {
          // Container has dimensions, check if scrollable
          const scrollWidth = container.scrollWidth;
          const clientWidth = container.clientWidth;
          const maxScroll = scrollWidth - clientWidth;
          
          if (maxScroll > 0 && !animationFrameRef.current) {
            scrollPositionRef.current = 0;
            container.scrollLeft = 0;
            rafId = requestAnimationFrame(scroll);
            animationFrameRef.current = rafId;
            }
        }
      }
    });
    
    resizeObserver.observe(container);
    
    // Fallback: also try after a delay in case ResizeObserver doesn't fire
    const startAnimation = () => {
      const container = scrollContainerRef.current;
      if (!container) return;
      
      const checkAndStart = () => {
        const offsetHeight = container.offsetHeight;
        const offsetWidth = container.offsetWidth;
        const scrollWidth = container.scrollWidth;
        const clientWidth = container.clientWidth;
        const maxScroll = scrollWidth - clientWidth;
        
        if (offsetWidth > 0 && offsetHeight > 0 && maxScroll > 0 && !animationFrameRef.current) {
          scrollPositionRef.current = 0;
          targetScroll = 0;
          container.scrollLeft = 0;
          lastTime = performance.now();
          rafId = requestAnimationFrame(scroll);
          animationFrameRef.current = rafId;
        }
      };
      
      setTimeout(checkAndStart, 1000);
    };
    
    const timeoutId = setTimeout(startAnimation, 1000);

    return () => {
      resizeObserver.disconnect();
      container.removeEventListener('scroll', handleScroll);
      clearTimeout(timeoutId);
      if (hoverTimeoutRef.current) {
        clearTimeout(hoverTimeoutRef.current);
      }
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [items.length, isPaused]);

  if (!items?.length) return null;

  // Duplicate items multiple times for seamless infinite scroll
  const duplicatedItems = [...items, ...items, ...items];

  const handleCardMouseEnter = () => {
    setIsPaused(true);
    // Clear any existing timeout
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
    }
  };

  const handleCardMouseLeave = () => {
    // Resume scrolling after a short delay when mouse leaves card
    hoverTimeoutRef.current = setTimeout(() => {
      setIsPaused(false);
    }, 100);
  };

  return (
    <div className="relative w-full px-4 sm:px-6 lg:px-8">
      <div
        ref={scrollContainerRef}
        className="flex gap-6 overflow-x-auto scrollbar-hide pb-4"
        style={{ 
          scrollbarWidth: 'none',
          msOverflowStyle: 'none',
          WebkitOverflowScrolling: 'touch',
        }}
      >
        {duplicatedItems.map((item, idx) => (
          <div
            key={`${item.id}-${idx}`}
            className="flex-shrink-0 w-80"
            onClick={() => {
              if (item.id && item.title) {
                navigateTo(String(item.id), item.title);
              } else if (item.id) {
                navigateTo(String(item.id), '');
              }
            }}
            onMouseEnter={handleCardMouseEnter}
            onMouseLeave={handleCardMouseLeave}
          >
            <div className="group bg-white rounded-xl border-2 border-teal-100 shadow-lg hover:shadow-2xl hover:shadow-teal-200 cursor-pointer overflow-hidden transition-all transform hover:-translate-y-2">
              <div className="relative h-48 overflow-hidden bg-slate-100">
                {item.images && item.images.length > 0 ? (
                  <img
                    src={item.images[0]}
                    alt={item.title}
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-200 to-slate-300">
                    <Truck className="w-16 h-16 text-slate-400" />
                  </div>
                )}
                <div className="absolute top-3 right-3 bg-white/90 backdrop-blur-sm px-3 py-1.5 rounded-full shadow-lg z-10">
                  <span className="text-sm font-bold text-teal-700">
                    £{Number(calculatePriceForListing(item.daily_rate || 0, item.owner, vatPreference)).toFixed(0)}<span className="text-xs text-slate-600 font-normal">/day <span className="text-slate-500">{getVatLabelForListing(item.owner, vatPreference)}</span></span>
                  </span>
                </div>
                {item.owner?.is_test_account && (
                  <div className="absolute bottom-2 right-2 bg-red-600 text-white px-3 py-1 rounded-full text-xs font-semibold shadow-lg z-10">
                    TEST
                  </div>
                )}
              </div>
              <div className="p-4">
                <h4 className="font-bold text-lg text-slate-900 mb-1 line-clamp-1 group-hover:text-teal-600 transition-colors">
                  {item.title}
                </h4>
                <div className="flex items-center gap-2 text-slate-600 mb-2">
                  <MapPin className="w-4 h-4 text-teal-600 flex-shrink-0" />
                  <span className="text-sm line-clamp-1">{item.location}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-block px-2.5 py-1 bg-slate-100 text-slate-700 text-xs font-medium rounded-full capitalize">
                    {item.category || item.category_name || 'Equipment'}
                  </span>
                  {item.average_item_rating != null && item.average_item_rating > 0 && item.total_item_ratings != null && item.total_item_ratings > 0 && (
                    <StarRating
                      rating={item.average_item_rating}
                      totalRatings={item.total_item_ratings}
                      size="sm"
                      subtle={true}
                    />
                  )}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function RecentlyAddedCarousel({ items, navigateTo }: RecentlyAddedCarouselProps): JSX.Element | null {
  const { vatPreference } = useVat();

  if (!items?.length) return null;

  return (
    <div className="relative w-full">
      {/* Scrollable container with native snapping */}
      <div
        className="flex gap-4 overflow-x-auto snap-x snap-mandatory scrollbar-hide pb-4 -mx-4 px-4"
        style={{ 
          scrollbarWidth: 'none', 
          msOverflowStyle: 'none',
          WebkitOverflowScrolling: 'touch',
          scrollPaddingLeft: '16px',
          scrollPaddingRight: '16px'
        }}
      >
        {items.slice(0, Math.min(items.length, 10)).map((item, idx) => (
          <div
            key={item.id || idx}
            className="flex-shrink-0 w-[80%] snap-center"
            onClick={() => {
              if (item.id && item.title) {
                navigateTo(String(item.id), item.title);
              } else if (item.id) {
                navigateTo(String(item.id), '');
              }
            }}
          >
            <div className="bg-white border-2 border-teal-100 rounded-2xl shadow-xl overflow-hidden cursor-pointer select-none flex flex-col transform active:scale-[0.98] transition-transform">
              <div className="w-full h-48 bg-gray-200 relative overflow-hidden">
                <img
                  src={item.images?.[0] || "/placeholder.jpg"}
                  alt={item.title}
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-2 right-2 bg-white/90 backdrop-blur-sm px-2 py-1 rounded-lg shadow-md z-10">
                  <div className="text-xs font-bold text-teal-700">
                    £{Number(calculatePriceForListing(item.daily_rate || 0, item.owner, vatPreference)).toFixed(0)}<span className="text-slate-500 font-normal">/day <span className="text-slate-400">{getVatLabelForListing(item.owner, vatPreference)}</span></span>
              </div>
                </div>
                {item.owner?.is_test_account && (
                  <div className="absolute bottom-2 right-2 bg-red-600 text-white px-3 py-1 rounded-full text-xs font-semibold shadow-lg z-10">
                    TEST
                  </div>
                )}
              </div>
              <div className="p-4 flex flex-col flex-1">
                <div className="font-bold text-base text-slate-900 line-clamp-2 mb-1 leading-tight">{item.title}</div>
                <div className="text-xs text-slate-500 truncate mb-2">
                  {item.location || "United Kingdom"}
                </div>
                <div className="flex items-center justify-between mt-auto">
                  <span className="inline-block px-2.5 py-1 bg-slate-100 text-slate-700 text-xs font-medium rounded-full capitalize">
                    {item.category || 'Equipment'}
                  </span>
                  {item.average_item_rating != null && item.average_item_rating > 0 && item.total_item_ratings != null && item.total_item_ratings > 0 && (
                    <StarRating
                      rating={item.average_item_rating}
                      totalRatings={item.total_item_ratings}
                      size="sm"
                      subtle={true}
                    />
                  )}
                </div>
              </div>
      </div>
          </div>
          ))}
      </div>
    </div>
  );
}

/* ---------------------- Testimonials Carousel (mobile) ---------------------- */

interface TestimonialsCarouselProps {
  items: any[];
}

function TestimonialsCarousel({ items }: TestimonialsCarouselProps): JSX.Element | null {
  const [index, setIndex] = useState(0);
  const [dir, setDir] = useState(1);
  const autoRef = useRef<number | null>(null);
  const pausedRef = useRef(false);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    if (!items?.length) return;
    autoRef.current = window.setInterval(() => {
      if (!pausedRef.current) {
        setDir(1);
        setIndex((i) => (i + 1) % items.length);
      }
    }, 5000);
    return () => autoRef.current && clearInterval(autoRef.current);
  }, [items]);

  useEffect(() => {
    if (index >= items.length) setIndex(0);
  }, [items.length, index]);

  if (!items?.length) return null;

  const item = items[index];

  const prev = () => {
    setDir(-1);
    setIndex((i) => (i - 1 + items.length) % items.length);
  };

  const next = () => {
    setDir(1);
    setIndex((i) => (i + 1) % items.length);
  };

  return (
    <div
      className="relative w-full flex flex-col items-center overflow-hidden"
      onMouseEnter={() => (pausedRef.current = true)}
      onMouseLeave={() => (pausedRef.current = false)}
      onTouchStart={(e) => {
        touchStartX.current = e.touches?.[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        const endX = e.changedTouches?.[0]?.clientX ?? null;
        if (touchStartX.current !== null && endX !== null) {
          const diff = endX - touchStartX.current;
          if (Math.abs(diff) > 40) {
            if (diff > 0) prev();
            else next();
          }
        }
        touchStartX.current = null;
      }}
    >
      <div className="relative w-full max-w-md mx-auto overflow-hidden px-2">
        <AnimatePresence initial={false} custom={dir} mode="wait">
          <motion.div
            key={item.id ?? index}
            custom={dir}
            variants={cardVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.35 }}
            className="w-full"
          >
            <div className="w-full p-5 bg-white rounded-2xl shadow-lg border-2 border-teal-100">
              <div className="flex items-start gap-3 mb-3">
                <div className="w-14 h-14 bg-gradient-to-br from-teal-500 to-cyan-500 rounded-full flex items-center justify-center text-white flex-shrink-0 shadow-md">
                  {item.avatar ? (
                    <img src={item.avatar} className="w-14 h-14 rounded-full object-cover border-2 border-white" alt={item.name} />
                  ) : (
                    <Star className="w-6 h-6 fill-white" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-base text-slate-800 truncate">{item.name}</div>
                  <div className="text-xs text-teal-600 font-medium truncate mt-0.5">{item.role}</div>
                </div>
              </div>
              <div className="flex gap-1 mb-2">
                {[1, 2, 3, 4, 5].map((i) => (
                  <Star key={i} className="w-3 h-3 fill-yellow-400 text-yellow-400" />
                ))}
              </div>
              <p className="mt-2 text-sm text-slate-700 leading-relaxed font-medium">"{item.message}"</p>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

/* ---------------------- Main Component ---------------------- */



export default function HomeWrapper(): JSX.Element {

  const navigate = useNavigate();

  const { user } = useAuth();



  /* ---------------------- HOW IT WORKS REFS / ANIMATION HOOKS ---------------------- */

  const containerRef = useRef<HTMLElement | null>(null);

  const sectionContainerRef = useRef<HTMLElement | null>(null);



  const { scrollYProgress } = useScroll({

    target: containerRef,

    offset: ["start end", "end start"],

  });



  const connectorPathLength = useSpring(

    useTransform(scrollYProgress, [0.05, 0.85], [0, 1]),

    { stiffness: 100, damping: 20 }

  );



  const seg1Opacity = useSpring(

    useTransform(scrollYProgress, [0, 0.18], [0.12, 1]),

    { stiffness: 120, damping: 18 }

  );



  const seg2Opacity = useSpring(

    useTransform(scrollYProgress, [0.18, 0.55], [0.12, 1]),

    { stiffness: 120, damping: 18 }

  );



  const seg3Opacity = useSpring(

    useTransform(scrollYProgress, [0.5, 1], [0.12, 1]),

    { stiffness: 120, damping: 18 }

  );



  // Search form state

  const [query, setQuery] = useState("");

  const [location, setLocation] = useState("");

  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);

  const [startDate, setStartDate] = useState<string | null>(null);

  const [endDate, setEndDate] = useState<string | null>(null);

  const [showDatePicker, setShowDatePicker] = useState(false);
  const [datePickerPosition, setDatePickerPosition] = useState<{ top: number; left: number } | null>(null);
  const [isMobile, setIsMobile] = useState(false);
  const dateButtonRef = useRef<HTMLButtonElement>(null);



  // small date-range state for the react-date-range component

  const [dateRange, setDateRange] = useState([

    {

      startDate: new Date(),

      endDate: new Date(),

      key: "selection",

    },

  ]);



  const handleDateChange = (ranges: any) => {

    const sel = ranges.selection;

    setDateRange([sel]);

    setStartDate(sel.startDate ? sel.startDate.toISOString().split("T")[0] : null);

    setEndDate(sel.endDate ? sel.endDate.toISOString().split("T")[0] : null);

  };

  // Check if mobile on mount and resize
  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 640);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Update calendar position on scroll/resize when open (absolute positioning needs updates)
  useEffect(() => {
    if (showDatePicker && dateButtonRef.current) {
      const updatePosition = () => {
        if (dateButtonRef.current) {
          const rect = dateButtonRef.current.getBoundingClientRect();
          const mobile = window.innerWidth < 640;
          
          if (mobile) {
            // On mobile, use fixed positioning (handled by className)
            setDatePickerPosition({
              top: 0, // Not used on mobile (fixed positioning)
              left: window.innerWidth / 2,
            });
          } else {
            // On desktop, use absolute positioning relative to button
            setDatePickerPosition({
              top: rect.bottom + window.scrollY + 8,
              left: rect.left + window.scrollX,
            });
          }
        }
      };

      // Initial position calculation
      updatePosition();
      
      // Only update on scroll/resize for desktop (mobile uses fixed positioning)
      if (!isMobile) {
        window.addEventListener('scroll', updatePosition, true);
        window.addEventListener('resize', updatePosition);
      }

      return () => {
        if (!isMobile) {
          window.removeEventListener('scroll', updatePosition, true);
          window.removeEventListener('resize', updatePosition);
        }
      };
    } else if (!showDatePicker) {
      setDatePickerPosition(null);
    }
  }, [showDatePicker, isMobile]);

  // Format dates for display
  const formatDateDisplay = (date: Date | null) => {
    if (!date) return null;
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const getDateButtonText = () => {
    return 'Dates';
  };



  // data

  const [nearby, setNearby] = useState<any[]>([]);

  const [trending, setTrending] = useState<any[]>([]);

  const [categories, setCategories] = useState<any[]>([]);

  const [testimonials, setTestimonials] = useState<any[]>([]);

  const [faq, setFaq] = useState<any[]>([]);

  const [stats, setStats] = useState({ activeListings: 0, totalBookings: 0, totalUsers: 0 });

  const [loadingTrending, setLoadingTrending] = useState(true);

  const [recentlyAdded, setRecentlyAdded] = useState<any[]>([]);

  const searchDebounce = useRef<number | null>(null);

  const [searchHints, setSearchHints] = useState<string[]>([]);



  const trendingSingleRow = useMemo(() => trending.slice(0, 8), [trending]);



  /* ---------------------- initial loads ---------------------- */

  // Fetch categories based on user location
  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    
    (async () => {
      try {
        // First fetch all categories
        const { data: categoriesData, error: categoriesError } = await supabase.from("categories").select("id,name,icon").limit(12);
        if (categoriesError) {
          console.error("Error fetching categories:", categoriesError);
          return;
        }
        
        if (!categoriesData || categoriesData.length === 0) return;
        
        // Try to get user's location from localStorage or state
        let userCoords: { lat: number; lng: number } | null = null;
        
        // Check localStorage first (from LocationIndicator)
        const cachedLocation = localStorage.getItem('userLocation');
        if (cachedLocation) {
          try {
            const parsed = JSON.parse(cachedLocation);
            if (parsed.coords && parsed.coords.lat && parsed.coords.lng) {
              userCoords = { lat: parsed.coords.lat, lng: parsed.coords.lng };
            }
          } catch (e) {
            console.warn("Failed to parse cached location:", e);
          }
        }
        
        // Also check coords state if available
        if (!userCoords && coords) {
          userCoords = coords;
        }
        
        // If no cached location, try to get from geolocation
        if (!userCoords && 'geolocation' in navigator) {
          try {
            const position = await new Promise<GeolocationPosition>((resolve, reject) => {
              navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 5000 });
            });
            userCoords = { lat: position.coords.latitude, lng: position.coords.longitude };
          } catch (e) {
            console.log("Geolocation not available or denied");
          }
        }
        
        // Fetch active listings with location data
        const { data: listingsData, error: listingsError } = await supabase
          .from("listings")
          .select("category,latitude,longitude")
          .eq("status", "active")
          .eq("is_deleted", false)
          .not("latitude", "is", null)
          .not("longitude", "is", null);
        
        if (!listingsError && listingsData && listingsData.length > 0) {
          // If we have user location, filter by distance
          if (userCoords) {
            const radiusKm = 100; // 100km radius
            const nearbyListings = listingsData.filter((listing) => {
              if (!listing.latitude || !listing.longitude) return false;
              const dist = distanceKm(
                userCoords!.lat,
                userCoords!.lng,
                Number(listing.latitude),
                Number(listing.longitude)
              );
              return dist <= radiusKm;
            });
            
            // If we have nearby listings, filter categories to only show those with listings
            if (nearbyListings.length > 0) {
              const categoriesWithListings = new Set<string>();
              nearbyListings.forEach((listing) => {
                if (listing.category) {
                  categoriesWithListings.add(listing.category);
                }
              });
              
              // Filter categories to only those with nearby listings
              const filteredCategories = categoriesData.filter((cat) =>
                categoriesWithListings.has(cat.name)
              );
              
              // Count listings per category for sorting
              const categoryCounts: Record<string, number> = {};
              nearbyListings.forEach((listing) => {
                if (listing.category) {
                  categoryCounts[listing.category] = (categoryCounts[listing.category] || 0) + 1;
                }
              });
              
              // Sort by count, then alphabetically
              const sortedCategories = filteredCategories.sort((a, b) => {
                const countA = categoryCounts[a.name] || 0;
                const countB = categoryCounts[b.name] || 0;
                if (countA !== countB) {
                  return countB - countA;
                }
                return a.name.localeCompare(b.name);
              });
              
              setCategories(sortedCategories);
              return; // Exit early since we've set categories
            }
            // If no nearby listings found, fall through to show all categories
          }
          
          // Fallback: If no location OR no nearby listings, show all categories
          // Count listings per category globally for sorting
          const categoryCounts: Record<string, number> = {};
          listingsData.forEach((listing) => {
            if (listing.category) {
              categoryCounts[listing.category] = (categoryCounts[listing.category] || 0) + 1;
            }
          });
          
          // Sort categories by listing count (descending), then by name
          const sortedCategories = [...categoriesData].sort((a, b) => {
            const countA = categoryCounts[a.name] || 0;
            const countB = categoryCounts[b.name] || 0;
            if (countA !== countB) {
              return countB - countA; // Descending by count
            }
            return a.name.localeCompare(b.name); // Alphabetical if same count
          });
          
          setCategories(sortedCategories);
        } else {
          // Fallback: just use categories as-is if listing fetch fails
          setCategories(categoriesData);
        }
      } catch (err) {
        console.error("Error fetching categories:", err);
      }
    })();
  }, [coords]); // Re-fetch when coords change

  useEffect(() => {

    // Check if Supabase is configured
    if (!isSupabaseConfigured()) {
      console.warn("⚠️ Supabase not configured - features requiring database will not work");
      console.warn("Please check your .env file and restart the dev server");
      setLoadingTrending(false);
      return;
    }
    
    console.log("🔍 Starting to fetch listings data...");

    (async () => {

      try {

        const { data, error } = await supabase.rpc("get_public_stats");

        if (error) {
          console.error("stats rpc failed", error);
        } else if (data) {
          setStats((s) => ({ ...s, ...data }));
        }

      } catch (err) {

        console.error("stats rpc failed", err);

      }

    })();



    (async () => {

      try {

        const { data: trendingData, error: trendingError } = await supabase

          .from("listings")

          .select(`
            id,title,images,daily_rate,average_item_rating,total_item_ratings,
            owner:profiles!listings_owner_id_fkey(
              account_type,
              is_vat_registered,
              is_corporate_account,
              average_vendor_rating,
              total_vendor_ratings,
              is_test_account
            )
          `)

          .eq("status", "active")

          .eq("is_deleted", false)

          .order("created_at", { ascending: false })

          .limit(12);

        if (trendingError) {

          console.error("❌ Error fetching trending listings:", trendingError);
          console.error("Error details:", JSON.stringify(trendingError, null, 2));
          setTrending([]);

        } else {

          console.log("✅ Fetched trending listings:", trendingData?.length || 0, "items");
          setTrending(trendingData || []);

        }



        // Fetch most recently added listings
        const { data: recent, error: recentError } = await supabase

          .from("listings")

          .select(`
            id,title,images,daily_rate,location,created_at,category,average_item_rating,total_item_ratings,
            owner:profiles!listings_owner_id_fkey(
              account_type,
              is_vat_registered,
              is_corporate_account,
              average_vendor_rating,
              total_vendor_ratings,
              is_test_account
            )
          `)

          .eq("status", "active")

          .eq("is_deleted", false)

          .order("created_at", { ascending: false })

          .limit(20);

        if (recentError) {

          console.error("❌ Error fetching recently added listings:", recentError);
          console.error("Error details:", JSON.stringify(recentError, null, 2));
          setRecentlyAdded([]);

        } else {

          console.log("✅ Fetched recently added listings:", recent?.length || 0, "items");
          setRecentlyAdded(recent || []);

        }

      } catch (err) {

        console.error("fetch trending", err);
        setTrending([]);
        setRecentlyAdded([]);

      } finally {

        setLoadingTrending(false);

      }



      try {
        if (isSupabaseConfigured()) {
          const { data, error } = await supabase.from("testimonials").select("id,name,role,message,avatar").limit(6);
          if (error) {
            console.error("Error fetching testimonials:", error);
          } else {
        setTestimonials(data || []);
          }
        }
      } catch (err) {

        console.error("Error fetching testimonials:", err);

      }



      try {
        if (isSupabaseConfigured()) {
          const { data, error } = await supabase.from("faq").select("id,question,answer").limit(10);
          if (error) {
            console.error("Error fetching FAQ:", error);
            // Use fallback FAQ
            setFaq([
            { id: "1", question: "How do bookings work?", answer: "Search, choose dates, pay and receive confirmation. Delivery options depend on the listing." },
            { id: "2", question: "Are items insured?", answer: "Many vendors offer insurance; check listing details." },
            ]);
          } else {
            setFaq(data || [
              { id: "1", question: "How do bookings work?", answer: "Search, choose dates, pay and receive confirmation. Delivery options depend on the listing." },
              { id: "2", question: "Are items insured?", answer: "Many vendors offer insurance; check listing details." },
            ]);
          }
        } else {
          // Use fallback FAQ when Supabase not configured
          setFaq([
            { id: "1", question: "How do bookings work?", answer: "Search, choose dates, pay and receive confirmation. Delivery options depend on the listing." },
            { id: "2", question: "Are items insured?", answer: "Many vendors offer insurance; check listing details." },
          ]);
        }
      } catch (err) {

        console.error("faq", err);
        setFaq([
          { id: "1", question: "How do bookings work?", answer: "Search, choose dates, pay and receive confirmation. Delivery options depend on the listing." },
          { id: "2", question: "Are items insured?", answer: "Many vendors offer insurance; check listing details." },
        ]);

      }

    })();

  }, []);



  /* ---------------------- geolocation & nearby ---------------------- */

  useEffect(() => {

    if (!("geolocation" in navigator)) return;

    navigator.geolocation.getCurrentPosition(

      (pos) => {

        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });

      },

      () => setCoords(null),

      { timeout: 6000 }

    );

  }, []);



  useEffect(() => {

    if (coords === null) return;

    // Check if Supabase is configured
    if (!isSupabaseConfigured()) {
      console.warn("⚠️ Supabase not configured - nearby listings will not load");
      setNearby([]);
      return;
    }

    (async () => {

      try {

        const { data: nearbyData, error: nearbyError } = await supabase

          .from("listings")

          .select(`
            id,title,images,daily_rate,latitude,longitude,location,average_item_rating,total_item_ratings,
            owner:profiles!listings_owner_id_fkey(
              account_type,
              is_vat_registered,
              is_corporate_account,
              average_vendor_rating,
              total_vendor_ratings,
              is_test_account
            )
          `)

          .eq("status", "active")

          .eq("is_deleted", false)

          .limit(500);

        if (nearbyError) {

          console.error("Error fetching nearby listings:", nearbyError);
          setNearby([]);
          return;

        }

        const rows = (nearbyData || []).filter((x: any) => x.latitude && x.longitude);

        const withDist = rows.map((r: any) => ({

          ...r,

          dist: distanceKm(coords.lat, coords.lng, Number(r.latitude), Number(r.longitude)),

        }));

        withDist.sort((a: any, b: any) => a.dist - b.dist);

        setNearby(withDist.slice(0, 12));

      } catch (err) {

        console.error("nearby fetch", err);
        setNearby([]);

      }

    })();

  }, [coords]);



  /* ---------------------- search hints (local) ---------------------- */

  useEffect(() => {

    if (searchDebounce.current) window.clearTimeout(searchDebounce.current);

    searchDebounce.current = window.setTimeout(() => {

      if (!query) {

        setSearchHints([]);

        return;

      }

      const q = query.toLowerCase();

      const fromTrending = trending.filter((t) => t.title?.toLowerCase().includes(q)).slice(0, 3).map((t) => t.title);

      const fromCategories = categories.filter((c) => c.name?.toLowerCase().includes(q)).slice(0, 3).map((c) => c.name);

      const hints = Array.from(new Set([...fromTrending, ...fromCategories]));

      setSearchHints(hints);

    }, 220);



    return () => {

      if (searchDebounce.current) window.clearTimeout(searchDebounce.current);

    };

  }, [query, trending, categories]);



  const handleSearch = () => {

    const params = new URLSearchParams();

    if (query) params.set("query", query);

    if (location) params.set("location", location);

    if (startDate) params.set("start", startDate);

    if (endDate) params.set("end", endDate);

    // Include coordinates if available for distance filtering
    if (coords) {
      params.set("coords", `${coords.lat},${coords.lng}`);
    }

    navigate(`/search?${params.toString()}`);

  };

  // Check if search button should be enabled
  // Allow search with just query and location text (coordinates optional for mobile)
  const isSearchEnabled = query.trim().length > 0 && (location.trim().length > 0 || coords !== null) && startDate !== null && endDate !== null;



  /* ---------------------- AI Recs ---------------------- */

  const aiRecs = useMemo(() => {

    if (!trending.length) return [];

    const nearbyIds = new Set(nearby.map((n) => n.id));

    return trending.filter((t) => !nearbyIds.has(t.id)).slice(0, 3);

  }, [trending, nearby]);



  /* ---------------------- JSX ---------------------- */

  return (

    <>

      {/* Supabase Configuration Warning */}
      {!isSupabaseConfigured() && (
        <div className="bg-gradient-to-r from-amber-400 via-orange-400 to-red-400 border-b border-amber-300 px-4 py-3 text-center">
          <p className="text-sm text-white font-semibold">
            ⚠️ <strong>Database not configured:</strong> Some features may not work. Please configure Supabase environment variables.
          </p>
        </div>
      )}

      {/* HERO */}
      <header className="relative pt-16 md:pt-20 pb-12 md:pb-16 overflow-hidden">
        {/* Background Image with Dark Overlay */}
        <div className="absolute inset-0">
          <img
            src="https://images.unsplash.com/photo-1514565131-fce0801e5785?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=2070&q=80"
            alt="Aerial cityscape at dusk"
            className="w-full h-full object-cover"
          />
          {/* Dark overlay to make content stand out */}
          <div className="absolute inset-0 bg-gradient-to-br from-slate-900/80 via-slate-800/75 to-slate-900/80"></div>
        </div>
        
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">

          <div className="bg-white/95 backdrop-blur-xl rounded-2xl md:rounded-3xl p-6 md:p-12 shadow-2xl border-2 border-white/50 relative">

            <div className="flex flex-col md:flex-row gap-6 items-center">

              <div className="flex-1 w-full md:w-auto">

                <motion.h1 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, ease: "easeOut" }}
                  className="text-3xl md:text-6xl font-extrabold leading-tight mb-2"
                >
                  <span className="inline-block bg-gradient-to-r from-purple-600 via-purple-500 to-teal-500 bg-clip-text text-transparent tracking-tight">
                    Hyro
                  </span>
                  <span className="inline-block ml-2 md:ml-3 bg-gradient-to-r from-teal-500 via-cyan-500 to-blue-500 bg-clip-text text-transparent tracking-tight">
                    Anything
                  </span>
                </motion.h1>

                <p className="text-sm md:text-xl text-black leading-relaxed mt-2 md:mt-3 font-medium drop-shadow-md">Compare and book Anything, Anywhere, Anytime.</p>



                <div className="mt-5 md:mt-8 grid grid-cols-1 sm:grid-cols-3 gap-3 md:gap-3">

                  <div className="col-span-1 relative">
                    <div className="absolute inset-0 bg-gradient-to-r from-purple-500 to-teal-500 rounded-xl blur opacity-20"></div>
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="What are you looking for?"
                      className="relative w-full h-14 md:h-14 px-4 text-base md:text-base rounded-xl border-2 border-purple-200 bg-white focus:border-teal-400 focus:ring-2 focus:ring-teal-300 transition-all placeholder:text-slate-400"
                  />
                  </div>

                  <div className="col-span-1 relative">
                    <div className="absolute inset-0 bg-gradient-to-r from-blue-500 to-cyan-500 rounded-xl blur opacity-20"></div>
                    <LocationAutocomplete
                      value={location}
                      onChange={(address, lat, lng) => {
                        setLocation(address);
                        if (lat && lng) {
                          setCoords({ lat, lng });
                        } else {
                          // Allow search with just text if coordinates aren't available
                          // This is important for mobile when Google Maps API might not load
                          setCoords(null);
                        }
                      }}
                      placeholder="Location"
                      className="relative h-14 md:h-14 rounded-xl border-2 border-blue-200 focus:border-blue-400 focus:ring-2 focus:ring-blue-300"
                      required={false}
                      isValid={location.length > 0 || coords !== null}
                      onCurrentLocationClick={async () => {
                        if (!navigator.geolocation) {
                          alert('Geolocation is not supported by your browser');
                          return;
                        }

                        try {
                          navigator.geolocation.getCurrentPosition(
                            async (position) => {
                              const lat = position.coords.latitude;
                              const lng = position.coords.longitude;
                              
                              // Set coordinates immediately
                              setCoords({ lat, lng });
                              
                              // Reverse geocode to get address
                              try {
                                const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || 'AIzaSyCVjKQXQVHldkVSC5U5pTt7nzUlxGWgSDA';
                                
                                // Ensure Google Maps is loaded
                                if (!window.google?.maps) {
                                  // Load Google Maps if not already loaded
                                  await new Promise((resolve, reject) => {
                                    if (window.google?.maps) {
                                      resolve(true);
                                      return;
                                    }
                                    
                                    const script = document.createElement('script');
                                    script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=places`;
                                    script.async = true;
                                    script.defer = true;
                                    script.onload = () => resolve(true);
                                    script.onerror = () => reject(new Error('Failed to load Google Maps'));
                                    document.head.appendChild(script);
                                  });
                                }
                                
                                const geocoder = new google.maps.Geocoder();
                                geocoder.geocode(
                                  { location: { lat, lng } },
                                  (results, status) => {
                                    if (status === 'OK' && results && results[0]) {
                                      setLocation(results[0].formatted_address);
                                    } else {
                                      // Fallback to coordinates if geocoding fails
                                      setLocation(`${lat.toFixed(6)}, ${lng.toFixed(6)}`);
                                    }
                                  }
                                );
                              } catch (error) {
                                console.error('Error reverse geocoding:', error);
                                // Fallback to coordinates
                                setLocation(`${lat.toFixed(6)}, ${lng.toFixed(6)}`);
                              }
                            },
                            (error) => {
                              console.error('Geolocation error:', error);
                              alert('Unable to get your location. Please make sure location services are enabled.');
                            },
                            { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
                          );
                        } catch (error) {
                          console.error('Error getting location:', error);
                          alert('Error getting your location');
                        }
                      }}
                    />
                  </div>

                  <div className="col-span-1 flex gap-2">

  <div className="relative">
  <button 
    ref={dateButtonRef}
    onClick={() => {
      if (dateButtonRef.current) {
        const rect = dateButtonRef.current.getBoundingClientRect();
        const isMobile = window.innerWidth < 640;
        setDatePickerPosition({
          top: rect.bottom + 8,
          left: isMobile ? window.innerWidth / 2 : rect.left,
        });
        setShowDatePicker(true);
      } else {
        setShowDatePicker((s) => !s);
      }
    }} 
    className={`relative h-14 px-4 rounded-xl flex items-center justify-center gap-2 transition-all font-medium text-sm md:text-base active:scale-95 md:hover:scale-105 ${
      startDate && endDate
        ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-lg shadow-emerald-200 md:hover:shadow-xl md:hover:shadow-emerald-300'
        : 'bg-gradient-to-r from-teal-500 to-cyan-500 text-white md:hover:from-teal-600 md:hover:to-cyan-600 shadow-md md:hover:shadow-lg'
    }`}
  >
    <Calendar className="w-4 h-4" /> 
    <span className="hidden sm:inline">{getDateButtonText()}</span>
    <span className="sm:hidden">Dates</span>
  </button>

                {typeof document !== 'undefined' ? createPortal(
                <AnimatePresence>
                    {showDatePicker && datePickerPosition && (
                      <>
                        {/* Backdrop overlay */}
                        <div 
                          className="fixed inset-0 bg-black/20"
                          style={{ zIndex: 99998 }}
                          onClick={() => setShowDatePicker(false)}
                        />
                    <motion.div 
                      initial={{ opacity: 0, y: -10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -10, scale: 0.95 }}
                      transition={{ duration: 0.2 }}
                          className={`bg-white shadow-2xl border-2 border-purple-200 overflow-hidden flex flex-col overflow-y-auto ${
                            isMobile 
                              ? 'fixed inset-x-4 top-[40%] -translate-y-1/2 rounded-xl max-h-[85vh] mx-auto max-w-[340px]' 
                              : 'absolute rounded-2xl w-auto min-w-[340px] max-h-[75vh]'
                          }`}
                          style={{
                            zIndex: 99999,
                            ...(isMobile ? {
                              paddingLeft: '0.5rem',
                              paddingRight: '0.5rem',
                            } : {}),
                            ...(!isMobile && datePickerPosition ? {
                              top: `${datePickerPosition.top}px`,
                              left: datePickerPosition.left === window.innerWidth / 2 ? '50%' : `${datePickerPosition.left}px`,
                              transform: datePickerPosition.left === window.innerWidth / 2 ? 'translateX(-50%)' : 'none',
                            } : {}),
                          }}
                    >
                          <div className="p-3 sm:p-4 border-b border-purple-100 bg-gradient-to-r from-purple-500 via-teal-500 to-cyan-500 flex-shrink-0">
                      <div className="flex items-center justify-between">
                        <div>
                                <h3 className="font-bold text-white text-base sm:text-lg">Select Dates</h3>
                                <p className="text-xs text-white/90 mt-0.5 hidden sm:block">Choose your rental period</p>
                        </div>
                              {startDate && endDate ? (
                        <button 
                          onClick={() => setShowDatePicker(false)}
                                  className="px-4 py-2 bg-white/20 hover:bg-white/30 rounded-lg transition-colors text-white font-semibold text-sm"
                                  aria-label="Apply"
                        >
                                  Apply
                                </button>
                              ) : (
                                <button 
                                  onClick={() => setShowDatePicker(false)}
                                  className="p-2 hover:bg-white/20 rounded-lg transition-colors"
                                  aria-label="Close"
                                >
                                  <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                              )}
                      </div>
                    </div>
                    
                          <div className="p-2 sm:p-3 flex-1 overflow-y-auto" style={isMobile ? { paddingLeft: '0.25rem', paddingRight: '0.25rem' } : {}}>
                            <style>{`
                              .date-range-wrapper .rdrCalendarWrapper {
                                width: 100%;
                                font-size: 16px;
                                box-sizing: border-box;
                              }
                              .date-range-wrapper .rdrMonth {
                                padding: 1rem;
                                width: 100%;
                                box-sizing: border-box;
                              }
                              .date-range-wrapper .rdrDays {
                                width: 100%;
                                table-layout: fixed;
                              }
                              .date-range-wrapper .rdrWeekDays {
                                width: 100%;
                                table-layout: fixed;
                              }
                              .date-range-wrapper .rdrWeekDay {
                                font-size: 13px;
                                padding: 0.75rem 0;
                                width: calc(100% / 7);
                                text-align: center;
                              }
                              .date-range-wrapper .rdrDay {
                                height: 44px;
                                width: calc(100% / 7);
                                font-size: 14px;
                                padding: 0;
                                margin: 0;
                                text-align: center;
                              }
                              .date-range-wrapper .rdrDayNumber {
                                width: 100%;
                                height: 100%;
                                display: flex;
                                align-items: center;
                                justify-content: center;
                              }
                              .date-range-wrapper .rdrDayStartOfWeek,
                              .date-range-wrapper .rdrDayEndOfWeek {
                                width: calc(100% / 7);
                              }
                              .date-range-wrapper .rdrMonthAndYearWrapper {
                                padding: 1rem;
                                font-size: 16px;
                              }
                              .date-range-wrapper .rdrNextPrevButton {
                                width: 32px;
                                height: 32px;
                              }
                              /* Hide date input boxes - target the actual classes */
                              .date-range-wrapper .rdrDateInput,
                              .date-range-wrapper .rdrDateDisplayItem,
                              .date-range-wrapper .rdrDateDisplayItemActive,
                              .date-range-wrapper .rdrDateDisplay,
                              .date-range-wrapper .rdrDateDisplayWrapper,
                              .date-range-wrapper .rdrInputRange,
                              .date-range-wrapper .rdrInputRangeInput,
                              .date-range-wrapper input[type="text"],
                              .date-range-wrapper .rdrDateRangeWrapper .rdrInputRanges {
                                display: none !important;
                                visibility: hidden !important;
                                height: 0 !important;
                                padding: 0 !important;
                                margin: 0 !important;
                                opacity: 0 !important;
                                width: 0 !important;
                                overflow: hidden !important;
                              }
                              @media (max-width: 640px) {
                                .date-range-wrapper .rdrCalendarWrapper {
                                  font-size: 13px;
                                  padding: 0;
                                  box-sizing: border-box;
                                  width: 100%;
                                }
                                .date-range-wrapper .rdrMonth {
                                  padding: 0.5rem 0.25rem;
                                  width: 100%;
                                  box-sizing: border-box;
                                }
                                .date-range-wrapper .rdrDay {
                                  height: 32px;
                                  width: calc(100% / 7);
                                  font-size: 11px;
                                  padding: 0;
                                  margin: 0;
                                }
                                .date-range-wrapper .rdrWeekDay {
                                  font-size: 10px;
                                  padding: 0.4rem 0;
                                  width: calc(100% / 7);
                                }
                                .date-range-wrapper .rdrMonthAndYearWrapper {
                                  padding: 0.5rem 0.25rem;
                                  font-size: 13px;
                                }
                                .date-range-wrapper .rdrNextPrevButton {
                                  width: 24px;
                                  height: 24px;
                                }
                                .date-range-wrapper .rdrDayNumber {
                                  font-size: 11px;
                                }
                              }
                            `}</style>
                      <DateRange
                        ranges={dateRange}
                        onChange={handleDateChange}
                        moveRangeOnFirstSelection={false}
                              rangeColors={["#14b8a6"]}
                              editableDateInputs={false}
                        className="date-range-wrapper"
                      />
                    </div>
                        </motion.div>
                      </>
                    )}
                  </AnimatePresence>,
                  document.body
                ) : null}
  </div>

                      <button 
    onClick={handleSearch} 
    disabled={!isSearchEnabled}
    className={`w-full sm:w-auto px-8 py-4 md:px-6 md:py-3 rounded-xl font-bold text-white text-base md:text-base transition-all transform active:scale-95 md:hover:scale-105 ${
      isSearchEnabled 
        ? 'bg-gradient-to-r from-violet-600 via-purple-600 to-teal-600 active:from-violet-700 active:via-purple-700 active:to-teal-700 md:hover:from-violet-700 md:hover:via-purple-700 md:hover:to-teal-700 cursor-pointer shadow-lg shadow-purple-300 md:hover:shadow-xl md:hover:shadow-teal-400' 
        : 'bg-slate-300 text-slate-500 cursor-not-allowed'
    }`}
  >
    Search
                      </button>

</div>

                </div>



                {searchHints.length > 0 && (

                  <div className="mt-4 md:mt-4 flex flex-wrap gap-2">

                    <span className="text-xs md:text-sm font-medium text-slate-600 w-full md:w-auto mb-1 md:mb-0">Suggestions:</span>
                    {searchHints.map((hint, idx) => (
                      <button 
                        key={idx}
                        onClick={() => setQuery(hint)}
                        className="text-xs md:text-sm px-4 py-2 md:px-3 md:py-1 bg-gradient-to-r from-purple-100 to-teal-100 text-purple-700 rounded-full active:from-purple-200 active:to-teal-200 md:hover:from-purple-200 md:hover:to-teal-200 transition-all font-medium active:scale-95"
                      >
                        {hint}
                      </button>
                    ))}

                    </div>

                  )}




              </div>



              {/* Nearby carousel moved into hero — slightly raised */}

          <div className="hidden md:block w-full md:w-1/3 -mt-64 relative" style={{ zIndex: 10 }}>

            {nearby.length > 0 ? (
              <div className="relative">
                <div className="absolute inset-0 bg-gradient-to-br from-purple-400 via-pink-400 to-blue-400 rounded-2xl blur-xl opacity-30"></div>
                <div className="relative">
  <NearbyCarousel
    items={nearby}
    navigateTo={(id, title) => navigate(`/listing/${createSlug(title, id)}`)}
  />
                </div>
              </div>
            ) : trending.length > 0 ? (
              <div className="relative">
                <div className="absolute inset-0 bg-gradient-to-br from-purple-400 via-pink-400 to-blue-400 rounded-2xl blur-xl opacity-30"></div>
                <div className="relative">
  <NearbyCarousel
    items={trending.slice(0, 12)}
    navigateTo={(id, title) => navigate(`/listing/${createSlug(title, id)}`)}
  />
                </div>
              </div>
            ) : coords ? (
              <div className="bg-gradient-to-br from-purple-100 via-teal-100 to-blue-100 backdrop-blur-sm rounded-xl p-6 border-2 border-teal-200 shadow-lg text-center">
                <p className="text-sm font-medium text-teal-700">No nearby listings found</p>
                {!isSupabaseConfigured() && (
                  <p className="text-xs text-orange-600 mt-2 font-semibold">⚠️ Database connection required</p>
                )}
              </div>
            ) : null}

</div>

            </div>

          </div>

        </div>

      </header>

      {/* CATEGORIES (Mobile - directly below hero) */}
      <section className="py-2 mt-4 md:mt-0 bg-gradient-to-b from-teal-50/50 via-white to-cyan-50/50 md:hidden">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Mobile: Single row with horizontal scroll */}
          <div className="flex gap-3 overflow-x-auto pb-3 -mx-4 px-4 scrollbar-hide" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none', WebkitOverflowScrolling: 'touch' }}>
            {categories.length
              ? categories.map((c: any) => {
                  // Robust matching: exact case-insensitive, then partial match
                  const dbName = c.name.toLowerCase().trim();
                  const normalizedName = Object.keys(CATEGORY_IMAGE_MAP).find(key => {
                    const mapKey = key.toLowerCase();
                    // Match if names are same, or if one contains the other (e.g. "Garden" matches "Gardening")
                    return mapKey === dbName || dbName.includes(mapKey) || mapKey.includes(dbName) ||
                           (mapKey === 'construction' && (dbName.includes('build') || dbName.includes('construct'))) ||
                           (mapKey === 'gardening' && (dbName.includes('garden') || dbName.includes('landscape')));
                  });
                  const imageUrl = normalizedName ? CATEGORY_IMAGE_MAP[normalizedName] : null;

                  if (!imageUrl) {
                    console.warn(`[Category Image] No image found for category: "${c.name}" (normalized: "${dbName}")`);
                  }

                  return (
                    <button
                      key={c.id}
                      onClick={() => navigate(`/search?category=${encodeURIComponent(c.name)}`)}
                      className="min-w-[110px] flex-shrink-0 flex flex-col items-center p-4 bg-gradient-to-br from-white via-slate-50 to-white border-2 border-slate-200 rounded-2xl shadow-lg active:shadow-md active:scale-[0.96] transition-all transform active:-translate-y-0.5 group"
                    >
                      <div className="w-14 h-14 rounded-xl overflow-hidden mb-2.5 shadow-md group-hover:shadow-lg transition-all relative">
                        {imageUrl ? (
                          <img 
                            src={imageUrl} 
                            alt={c.name} 
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-125"
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-slate-400 to-slate-600 flex items-center justify-center text-white font-bold text-lg">
                            {c.name ? c.name[0] : '?'}
                          </div>
                        )}
                      </div>
                      <span className="text-xs font-semibold text-slate-700 text-center leading-tight">{c.name}</span>
                    </button>
                  );
                })
              : ["Vans", "Excavators", "Scaffolding", "Generators", "Mini Diggers", "Trailers"].map((name) => {
                  const imageUrl = CATEGORY_IMAGE_MAP[name] || null;
                  return (
                    <button 
                      key={name} 
                      onClick={() => navigate(`/search?query=${encodeURIComponent(name)}`)} 
                      className="min-w-[110px] flex-shrink-0 flex flex-col items-center p-4 bg-white border-2 border-slate-200 rounded-2xl shadow-lg active:shadow-md active:scale-[0.96] transition-all transform active:-translate-y-0.5 group"
                    >
                      <div className="w-14 h-14 rounded-xl overflow-hidden mb-2.5 shadow-md group-hover:shadow-lg transition-all relative">
                        {imageUrl ? (
                          <img 
                            src={imageUrl} 
                            alt={name} 
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-125"
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-slate-400 to-slate-600 flex items-center justify-center text-white font-bold text-lg">
                            {name[0]}
                          </div>
                        )}
                      </div>
                      <span className="text-xs font-semibold text-slate-700 text-center leading-tight">{name}</span>
                    </button>
                  );
                })}
          </div>
        </div>
      </section>

      {/* CATEGORIES (Desktop only) */}
      <section className="py-2 mt-4 md:mt-0 hidden md:block bg-gradient-to-b from-teal-50/50 via-white to-cyan-50/50">
        {/* Desktop: Single row with horizontal scroll - Edge to edge */}
        <div className="hidden md:flex gap-4 overflow-x-auto pb-4 px-4 scrollbar-thin scrollbar-thumb-slate-300 scrollbar-track-slate-100 hover:scrollbar-thumb-slate-400" style={{ scrollbarWidth: 'thin' }}>
            {categories.length
              ? categories.map((c: any) => {
                  // Robust matching: exact case-insensitive, then partial match
                  const dbName = c.name.toLowerCase().trim();
                  const normalizedName = Object.keys(CATEGORY_IMAGE_MAP).find(key => {
                    const mapKey = key.toLowerCase();
                    // Match if names are same, or if one contains the other (e.g. "Garden" matches "Gardening")
                    return mapKey === dbName || dbName.includes(mapKey) || mapKey.includes(dbName) ||
                           (mapKey === 'construction' && (dbName.includes('build') || dbName.includes('construct'))) ||
                           (mapKey === 'gardening' && (dbName.includes('garden') || dbName.includes('landscape')));
                  });
                  const imageUrl = normalizedName ? CATEGORY_IMAGE_MAP[normalizedName] : null;
 
                    if (!imageUrl) {
                      console.warn(`[Category Image Desktop] No image found for category: "${c.name}" (normalized: "${dbName}")`);
                    }

                  return (
                    <button
                      key={c.id}
                      onClick={() => navigate(`/search?category=${encodeURIComponent(c.name)}`)}
                      className="min-w-[140px] flex-shrink-0 p-5 bg-gradient-to-br from-white via-slate-50 to-white border-2 border-slate-200 rounded-2xl shadow-md hover:shadow-xl hover:shadow-blue-200/50 hover:-translate-y-1 transition-all flex flex-col items-center group transform"
                    >
                      <div className="w-16 h-16 rounded-xl overflow-hidden mb-3 shadow-md group-hover:shadow-lg transition-all relative">
                        {imageUrl ? (
                          <img 
                            src={imageUrl} 
                            alt={c.name} 
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-125"
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-slate-400 to-slate-600 flex items-center justify-center text-white font-bold text-xl">
                            {c.name ? c.name[0] : '?'}
                          </div>
                        )}
                      </div>
                      <span className="text-sm font-semibold text-slate-700 text-center">{c.name}</span>
                    </button>
                  );
                })
              : ["Vans", "Excavators", "Scaffolding", "Generators", "Mini Diggers", "Trailers"].map((name) => {
                  const imageUrl = CATEGORY_IMAGE_MAP[name] || null;
                  return (
                    <button
                      key={name}
                      onClick={() => navigate(`/search?query=${encodeURIComponent(name)}`)}
                      className="min-w-[140px] flex-shrink-0 p-5 bg-white border-2 border-slate-200 rounded-2xl shadow-md hover:shadow-lg hover:-translate-y-1 transition-all flex flex-col items-center group transform"
                    >
                      <div className="w-16 h-16 rounded-xl overflow-hidden mb-3 shadow-md group-hover:shadow-lg transition-all relative">
                        {imageUrl ? (
                          <img 
                            src={imageUrl} 
                            alt={name} 
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-125"
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-slate-400 to-slate-600 flex items-center justify-center text-white font-bold text-xl">
                            {name[0]}
                          </div>
                        )}
                      </div>
                      <span className="text-sm font-semibold text-slate-700 text-center">{name}</span>
                    </button>
                  );
                })}
          </div>
      </section>

      {/* MOST VIEWED / TRENDING */}
      <section className="py-8 md:py-12 bg-gradient-to-b from-blue-50 via-purple-50 to-teal-50">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between mb-6 md:mb-8">
            <h3 className="text-2xl md:text-3xl font-bold tracking-tight bg-gradient-to-r from-blue-600 via-purple-600 to-teal-600 bg-clip-text text-transparent">
              Recently Added Listings
            </h3>
            <p className="text-sm text-slate-600 hidden md:block font-medium">Updated dynamically based on platform activity</p>
          </div>
          {/* Mobile Carousel */}
          <div className="md:hidden">
            {recentlyAdded && recentlyAdded.length ? (
              <RecentlyAddedCarousel
                items={recentlyAdded}
                navigateTo={(id, title) => navigate(`/listing/${createSlug(title, id)}`)}
              />
            ) : (
              <div className="bg-white rounded-xl border p-4 shadow-sm space-y-3">
                <div className="w-full h-44 bg-slate-200 rounded animate-pulse" />
                <div className="h-4 w-2/3 bg-slate-200 rounded animate-pulse" />
                <div className="h-4 w-1/3 bg-slate-200 rounded animate-pulse" />
              </div>
            )}
          </div>
        </div>
        {/* Desktop Auto-scroll Carousel */}
        <div className="hidden md:block -mx-4 sm:-mx-6 lg:-mx-8">
          {recentlyAdded && recentlyAdded.length ? (
            <DesktopRecentlyAddedCarousel
              items={recentlyAdded}
              navigateTo={(id, title) => navigate(`/listing/${createSlug(title, id)}`)}
            />
          ) : (
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="bg-white rounded-xl border p-6 shadow-sm text-center">
                <p className="text-slate-600 font-medium">No listings available yet</p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ---------------------- HOW IT WORKS (premium, option B) ---------------------- */}
      <section className="pt-8 pb-8 md:pt-12 md:pb-12 relative overflow-hidden order-4 md:order-none bg-gradient-to-b from-white via-purple-50/30 to-teal-50/30">
        <div className="absolute inset-0 -z-10 pointer-events-none">
          <div
            className="absolute bottom-0 right-1/3 w-[600px] h-[600px] bg-gradient-to-br from-purple-300 via-teal-300 to-blue-300 rounded-full blur-3xl opacity-30"
            style={{ transform: "translateY(12px)" }}
          />
          <div
            className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-gradient-to-br from-cyan-300 via-blue-300 to-indigo-300 rounded-full blur-3xl opacity-25"
            style={{ transform: "translateY(-12px)" }}
          />
        </div>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.h2
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: "easeOut" }}
            viewport={{ once: true }}
            className="text-3xl md:text-3xl font-bold text-center mb-6 md:mb-8 tracking-tight bg-gradient-to-r from-purple-600 via-teal-600 to-blue-600 bg-clip-text text-transparent"
          >
            How It Works
          </motion.h2>
          {/* mobile fallback */}
<div className="md:hidden">
  <MobileHowItWorksCarousel />
</div>
{/* desktop animated layout */}
          <div className="hidden md:block mt-0 translate-y-0">
            <div ref={sectionContainerRef as any}>
              <div ref={containerRef as any} className="relative flex items-start justify-between">
                <motion.div
                  className="flex w-full justify-between"
                  initial="hidden"
                  whileInView="show"
                  viewport={{ once: true, amount: 0.3 }}
                  variants={{
                    hidden: {},
                    show: { transition: { staggerChildren: 0.22 } },
                  }}
                >
                  {[
                    {
                      Icon: Search,
                      title: "Search",
                      text: "Find the best equipment instantly in your area.",
                    },
                    {
                      Icon: CheckCircle,
                      title: "Choose",
                      text: "Compare price, availability and reviews in one place.",
                    },
                    {
                      Icon: Truck,
                      title: "Receive",
                      text: "Pickup or get hassle-free delivery to your site.",
                    },
                  ].map((s) => (
                    <motion.div
                      key={s.title}
                      className="flex flex-col items-center w-1/3 px-4 text-center"
                      variants={{
                        hidden: { opacity: 0, y: 18 },
                        show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: "easeOut" } },
                      }}
                    >
                      <motion.div
                        className={`w-16 h-16 md:w-16 md:h-16 rounded-full shadow-xl flex items-center justify-center mb-3 ${
                          s.title === "Search" 
                            ? "bg-gradient-to-br from-purple-500 to-teal-500" 
                            : s.title === "Choose"
                            ? "bg-gradient-to-br from-blue-500 to-cyan-500"
                            : "bg-gradient-to-br from-teal-500 to-cyan-500"
                        }`}
                        animate={{ y: [0, -6, 0] }}
                        transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
                        whileHover={{ scale: 1.1, rotate: 5 }}
                      >
                        <s.Icon className="w-6 h-6 md:w-6 md:h-6 text-white" />
                      </motion.div>
                      <h3 className="font-bold text-base md:text-base mb-1 text-slate-800">{s.title}</h3>
                      <p className="text-slate-600 text-sm max-w-[18rem] font-medium">{s.text}</p>
                    </motion.div>
                  ))}
                </motion.div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="flex flex-col md:contents">

      </div>

      {/* TESTIMONIALS */}

      <section className="py-8 md:py-12 bg-gradient-to-br from-purple-100 via-teal-100 to-blue-100 md:mt-0">

        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">

          <h3 className="text-3xl font-bold mb-8 bg-gradient-to-r from-purple-600 via-teal-600 to-blue-600 bg-clip-text text-transparent text-center">
            What customers say
          </h3>

          {/* Mobile Carousel */}
          <div className="md:hidden">
            <TestimonialsCarousel
              items={testimonials.length ? testimonials : [
                { id: "1", name: "Alice", role: "Construction Manager", message: "Quick and reliable.", avatar: null },
                { id: "2", name: "Ben", role: "Event Planner", message: "Saved our deadline!", avatar: null },
                { id: "3", name: "Clara", role: "Site Owner", message: "Great communication.", avatar: null },
              ]}
            />
          </div>

          {/* Desktop Grid */}
          <div className="hidden md:grid grid-cols-3 gap-4">

            {(testimonials.length ? testimonials : [

              { id: "1", name: "Alice", role: "Construction Manager", message: "Quick and reliable.", avatar: null },

              { id: "2", name: "Ben", role: "Event Planner", message: "Saved our deadline!", avatar: null },

              { id: "3", name: "Clara", role: "Site Owner", message: "Great communication.", avatar: null },

            ]).map((t: any) => (

              <div key={t.id} className="p-6 bg-white rounded-xl shadow-lg border-2 border-teal-100 hover:shadow-2xl hover:shadow-teal-200 transition-all transform hover:-translate-y-1">
                <div className="flex items-start gap-3 mb-4">
                  <div className="w-14 h-14 bg-gradient-to-br from-teal-500 to-cyan-500 rounded-full flex items-center justify-center text-white shadow-lg">
                    {t.avatar ? (
                      <img src={t.avatar} className="w-14 h-14 rounded-full border-2 border-white" />
                    ) : (
                      <Star className="w-7 h-7 fill-white" />
                    )}
                  </div>
                  <div>
                    <div className="font-bold text-slate-800">{t.name}</div>
                    <div className="text-xs text-teal-600 font-medium">{t.role}</div>
                  </div>
                </div>
                <div className="flex gap-1 mb-2">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Star key={i} className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                  ))}
                </div>
                <p className="text-sm text-slate-700 font-medium leading-relaxed">"{t.message}"</p>
              </div>

            ))}

          </div>

        </div>

      </section>



      {/* FAQ + CTA */}

      <section className="py-12 mt-8">

        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">

          <div className="grid md:grid-cols-2 gap-8 items-start">

            <div>

              <h3 className="text-xl font-semibold mb-4">Frequently asked</h3>

              <div className="space-y-3">

                {faq.map((q: any, idx: number) => {

                  const colors = [
                    "from-purple-100 to-teal-100 border-purple-200",
                    "from-blue-100 to-cyan-100 border-blue-200",
                    "from-teal-100 to-cyan-100 border-teal-200",
                  ];
                  const colorClass = colors[idx % colors.length];

                  return (
                    <details 
                      key={q.id} 
                      className={`bg-gradient-to-r ${colorClass} border-2 rounded-xl p-4 md:p-4 shadow-md md:hover:shadow-lg transition-all active:scale-[0.98] md:hover:scale-[1.01]`}
                    >
                      <summary className="font-bold cursor-pointer text-sm md:text-base text-slate-800 md:hover:text-teal-600 transition-colors leading-tight">
                        {q.question}
                      </summary>
                      <div className="mt-3 text-xs md:text-sm text-slate-700 font-medium leading-relaxed">{q.answer}</div>
                  </details>
                  );
                })}

              </div>

            </div>



            <div className="p-6 md:p-8 bg-gradient-to-br from-purple-600 via-teal-600 to-cyan-500 text-white rounded-2xl shadow-2xl border-2 border-white/20 relative overflow-hidden">
              <div className="absolute inset-0 opacity-20" style={{
                backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='0.1'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`
              }}></div>
              <div className="relative">
                <h4 className="text-xl md:text-2xl font-bold mb-2 md:mb-3 leading-tight">Ready to get equipment on site?</h4>
                <p className="mb-5 md:mb-6 text-sm md:text-base text-white/90 font-medium leading-relaxed">Create an account and book in minutes — free demo available for businesses.</p>
              <div className="flex flex-col sm:flex-row gap-3">
                  <a 
                    href="/signup" 
                    className="w-full sm:w-auto px-6 py-3.5 md:py-3 bg-white text-teal-600 rounded-xl font-bold shadow-lg active:shadow-md md:hover:shadow-xl transform active:scale-95 md:hover:scale-105 transition-all text-center"
                  >
                    Get started
                  </a>
                  <a 
                    href="/how-it-works" 
                    className="w-full sm:w-auto px-6 py-3.5 md:py-3 border-2 border-white/80 rounded-xl text-white font-bold active:bg-white/30 md:hover:bg-white/20 transition-all transform active:scale-95 md:hover:scale-105 text-center"
                  >
                    How It Works
                  </a>
              </div>
                </div>

            </div>

          </div>

        </div>

      </section>

 

      {/* FOOTER */}

      <footer className="bg-slate-900 text-white mt-8 md:mt-12">

        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-10 text-center text-xs md:text-sm text-slate-300">

        </div>

      </footer>

    </>

  );

}

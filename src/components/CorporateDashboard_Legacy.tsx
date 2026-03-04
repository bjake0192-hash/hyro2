// src/components/CorporateDashboard_Legacy.tsx
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  DollarSign,
  Package,
  Hammer,
  Wrench,
  Users,
  FileText,
  AlertCircle,
  X,
  MessageCircle,
  AlertTriangle,
  CheckCircle,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";

import BookingCalendar from "./BookingCalendar";
import ManualBooking from "./ManualBooking";
import Lightbox from "./Lightbox";
import TeamManagementLightbox from "./TeamManagementLightbox";
import BookingDetails from "./BookingDetails";
import ChatBox from "./ChatBox";

import FinancialPerformance from "./lightboxes/FinancialPerformance";
import MonthlyBookings from "./lightboxes/MonthlyBookings";
import MaintenanceRequests from "./lightboxes/MaintenanceRequests";
import UpgradeFeatures from "./lightboxes/UpgradeFeatures";
import MyFiles from "./MyFiles";
import AdditionalServicesModal from "./AdditionalServicesModal";

import { supabase } from "../lib/supabase";

export default function CorporateDashboard(): JSX.Element {
  const navigate = useNavigate();
  const { user, profile } = useAuth();

  // -------------------------------
  // STATE
  // -------------------------------
  const [loading, setLoading] = useState(true);
  const [listings, setListings] = useState<any[]>([]);
  const [bookings, setBookings] = useState<any[]>([]);
  const [team, setTeam] = useState<any[]>([]);
  const [manualBookingOpen, setManualBookingOpen] = useState(false);
  const [additionalServicesOpen, setAdditionalServicesOpen] = useState(false);
  const [lightbox, setLightbox] = useState<null | "financial" | "monthly" | "files" | "incomplete" | "maintenance" | "upgrade">(null);
  const [teamLightboxOpen, setTeamLightboxOpen] = useState(false);
  const [showBookingDetails, setShowBookingDetails] = useState(false);
  const [bookingDetailsBooking, setBookingDetailsBooking] = useState<any>(null);
  const [showIncompleteWarning, setShowIncompleteWarning] = useState(true);
  const [chatOpen, setChatOpen] = useState(false);
  const [selectedBookingForChat, setSelectedBookingForChat] = useState<any>(null);
  const [triggerCancel, setTriggerCancel] = useState(0);
  const [triggerComplete, setTriggerComplete] = useState(0);

  // -------------------------------
  // FETCH DATA
  // -------------------------------
  useEffect(() => {
    let mounted = true;

    async function load() {
      setLoading(true); 
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const userId = sessionData?.session?.user?.id;

        if (!userId) {
          if (mounted) setLoading(false);
          return;
        }

        const [lRes, pRes] = await Promise.all([
          supabase.from("listings").select("*").eq("owner_id", userId).eq("is_deleted", false).limit(200),
          supabase.rpc("get_child_accounts_with_email_status", { parent_id: userId }),
        ]);

        if (!mounted) return;

        if (lRes.error) {
          console.error("Error fetching listings:", lRes.error);
        }
        
        // Handle RPC function - fallback to regular query if RPC doesn't exist
        let childAccounts = [];
        if (pRes.error) {
          console.error("Error fetching child accounts via RPC:", pRes.error);
          console.log("Falling back to regular query...");
          // Fallback to regular query if RPC function doesn't exist
          const { data: fallbackData, error: fallbackError } = await supabase
            .from("profiles")
            .select("id, full_name, email, logo_url, is_admin")
            .eq("parent_account_id", userId)
            .limit(200);
          
          if (fallbackError) {
            console.error("Error fetching profiles (fallback):", fallbackError);
          } else {
            childAccounts = fallbackData || [];
            console.log("Fallback query returned", childAccounts.length, "child accounts");
          }
        } else {
          childAccounts = pRes.data || [];
          console.log("RPC query returned", childAccounts.length, "child accounts");
        }
        
        console.log("Child accounts to set:", childAccounts);

        const myListings = lRes.data || [];

        setListings(myListings);
        setTeam(childAccounts);

        const childIds = childAccounts.map((p) => p.id).filter(Boolean);
        const listingIds = myListings.map((l) => l.id).filter(Boolean);

        const bookingSelect = `
          *,
          listing:listings(title),
          renter:profiles!bookings_renter_id_fkey(full_name, business_name, company_name, account_type, is_business),
          owner:profiles!bookings_owner_id_fkey(full_name, business_name, company_name),
          assigned_user:profiles!bookings_assigned_to_fkey(id, full_name, email, logo_url)
        `;
        
        const queries: any[] = [
          supabase
            .from("bookings")
            .select(bookingSelect)
            .eq("owner_id", userId)
            .limit(1000),
        ];
        
        // Also fetch bookings where corporate/vendor account is the renter
        const isVendorOrCorporate = profile?.is_business || profile?.account_type === 'vendor' || profile?.account_type === 'corporate';
        if (isVendorOrCorporate) {
          queries.push(
            supabase
              .from("bookings")
              .select(bookingSelect)
              .eq("renter_id", userId)
              .limit(1000)
          );
        }
        if (childIds.length) {
          queries.push(
            supabase
              .from("bookings")
              .select(bookingSelect)
              .in("renter_id", childIds)
              .limit(1000)
          );
          // Also fetch bookings assigned to child accounts
          queries.push(
            supabase
              .from("bookings")
              .select(bookingSelect)
              .in("assigned_to", childIds)
              .limit(1000)
          );
        }
        if (listingIds.length)
          queries.push(
            supabase
              .from("bookings")
              .select(bookingSelect)
              .in("listing_id", listingIds)
              .limit(1000)
          );

        const results = await Promise.all(queries);

        if (!mounted) return;

        const combined: any[] = [];
        const seen = new Map<string, any>(); // Use Map to preserve the best version of each booking
        
        console.log("CorporateDashboard - Number of query results:", results.length);
        
        for (let i = 0; i < results.length; i++) {
          const r = results[i];
          console.log(`CorporateDashboard - Query ${i + 1} result:`, { 
            hasError: !!r.error, 
            hasData: !!r.data, 
            dataLength: Array.isArray(r.data) ? r.data.length : 'not array',
            error: r.error 
          });
          
          if (r.error) {
            console.error(`CorporateDashboard - Query ${i + 1} error:`, r.error);
            console.error("CorporateDashboard - Error details:", JSON.stringify(r.error, null, 2));
            continue;
          }
          
          if (Array.isArray(r.data)) {
            console.log(`CorporateDashboard - Query ${i + 1} returned ${r.data.length} bookings`);
            if (r.data.length > 0) {
              console.log(`CorporateDashboard - Query ${i + 1} first booking:`, r.data[0]);
              console.log(`CorporateDashboard - Query ${i + 1} first booking has renter:`, !!r.data[0].renter);
              console.log(`CorporateDashboard - Query ${i + 1} first booking has listing:`, !!r.data[0].listing);
              console.log(`CorporateDashboard - Query ${i + 1} first booking renter:`, r.data[0].renter);
              console.log(`CorporateDashboard - Query ${i + 1} first booking listing:`, r.data[0].listing);
            }
            
            for (const b of r.data) {
              if (b?.id) {
                const existing = seen.get(b.id);
                // If booking doesn't exist yet, or if this version has more complete data (has renter/listing), use it
                if (!existing || (!existing.renter && b.renter) || (!existing.listing && b.listing)) {
                  seen.set(b.id, b);
                }
              }
            }
          } else {
            console.warn(`CorporateDashboard - Query ${i + 1} result is not an array:`, r.data);
          }
        }
        
        // Convert map values to array
        combined.push(...Array.from(seen.values()));

        // Debug: Log bookings to see their structure
        console.log("CorporateDashboard - Combined bookings count:", combined.length);
        if (combined.length > 0) {
          console.log("CorporateDashboard - First booking structure (full):", JSON.stringify(combined[0], null, 2));
          console.log("CorporateDashboard - First booking renter:", combined[0].renter);
          console.log("CorporateDashboard - First booking listing:", combined[0].listing);
          console.log("CorporateDashboard - First booking customer_name:", combined[0].customer_name);
        } else {
          console.warn("CorporateDashboard - No bookings combined!");
        }

        setBookings(combined);
      } catch (err) {
        console.error(err);
        setListings([]);
        setBookings([]);
        setTeam([]);
      } finally {
        if (mounted) setLoading(false);
      }
    }

    load();
    return () => {
      mounted = false;
    };
  }, []);

  // -------------------------------
  // DERIVED VALUES
  // -------------------------------
  const totalListingsCount = listings.length;

  const totalIncome = useMemo(
    () =>
      bookings.reduce((acc, b) => acc + (Number(b?.total_amount ?? b?.amount ?? 0) || 0), 0),
    [bookings]
  );

  const monthlyBookings = useMemo(() => {
    const now = new Date();
    const filtered = bookings.filter((b) => {
      // Only show bookings where the listing belongs to the current user (owner_id matches)
      if (b?.owner_id !== user?.id) return false;
      
      // Exclude maintenance/service bookings
      if (b?.payment_status === 'service' || b?.is_service || b?.type === 'service') return false;
      
      // Filter by current month
      const d = b?.start_date ? new Date(b.start_date) : b?.date ? new Date(b.date) : null;
      if (!d) return false;
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    });
    
    return filtered;
  }, [bookings, user?.id]);

  // Find incomplete bookings from previous months
  const incompletePreviousBookings = useMemo(() => {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    
    return bookings.filter((b) => {
      // Only bookings owned by current user
      if (b?.owner_id !== user?.id) return false;
      
      // Not completed or cancelled
      if (b?.status === 'completed' || b?.status === 'cancelled') return false;
      
      // From a previous month
      const d = b?.start_date ? new Date(b.start_date) : b?.date ? new Date(b.date) : null;
      if (!d) return false;
      
      const bookingMonth = d.getMonth();
      const bookingYear = d.getFullYear();
      
      // Check if booking is from a previous month/year
      return bookingYear < currentYear || 
             (bookingYear === currentYear && bookingMonth < currentMonth);
    });
  }, [bookings, user?.id]);

  // Show warning bar automatically when there are incomplete bookings
  useEffect(() => {
    if (incompletePreviousBookings.length > 0) {
      setShowIncompleteWarning(true);
    }
  }, [incompletePreviousBookings.length]);

  // Transform bookings into jobs format for TeamManagementLightbox
  const jobsByChild = useMemo(() => {
    const jobsMap: Record<string, Array<{ id: string; title: string; date: string; status?: string; listing_id?: string }>> = {};
    
    // Initialize map for all child accounts
    team.forEach((child) => {
      jobsMap[child.id] = [];
    });

    // Map bookings assigned to child accounts
    bookings.forEach((booking) => {
      if (booking.assigned_to && jobsMap[booking.assigned_to]) {
        jobsMap[booking.assigned_to].push({
          id: booking.id,
          title: booking.listing?.title || 'Untitled Booking',
          date: booking.start_date || booking.date || new Date().toISOString(),
          status: booking.status || 'pending',
          listing_id: booking.listing_id,
        });
      }
    });

    return jobsMap;
  }, [bookings, team]);

  // Map full booking objects by child account for TeamManagementLightbox
  const bookingsByChild = useMemo(() => {
    const bookingsMap: Record<string, any[]> = {};
    
    // Initialize map for all child accounts
    team.forEach((child) => {
      bookingsMap[child.id] = [];
    });

    // Map bookings assigned to child accounts
    bookings.forEach((booking) => {
      if (booking.assigned_to && bookingsMap[booking.assigned_to]) {
        bookingsMap[booking.assigned_to].push(booking);
      }
    });

    return bookingsMap;
  }, [bookings, team]);

  const maintenanceDue = useMemo(() => {
    const fromBookings = bookings.filter((b) => 
      b?.type === "service" || 
      b?.is_service || 
      b?.payment_status === 'service'
    );
    const fromListings = listings.filter(
      (l) => l?.next_service_date && new Date(l.next_service_date) <= new Date()
    );
    return { count: fromBookings.length + fromListings.length };
  }, [bookings, listings]);

  // -------------------------------
  // UI HELPERS
  // -------------------------------
  const openLightbox = (name: any) => setLightbox(name);
  const closeLightbox = () => setLightbox(null);
  const handleSubscribe = () => (window.location.href = "/checkout?trial=14");
  
  const handleUpgradeClick = () => {
    // Check if mobile (screen width < 768px)
    const isMobile = window.innerWidth < 768;
    if (isMobile) {
      openLightbox("upgrade");
    } else {
      navigate("/upgrade");
    }
  };

  const onCalendarViewDetails = (b: any) => {
    setBookingDetailsBooking(b);
    setShowBookingDetails(true);
  };

  if (!user)
    return (
      <div>
        Loading...
      </div>
    );

  if (loading)
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div>Loading…</div>
      </div>
    );

  // -------------------------------
  // CARD COMPONENT
  // -------------------------------
  interface MetricCardProps {
    icon: JSX.Element;
    label: string;
    value: string | number | JSX.Element;
    sub: string;
    onClick: () => void;
  }

  const MetricCard = ({ icon, label, value, sub, onClick }: MetricCardProps) => (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => e.key === "Enter" && onClick()}
      className="rounded-xl p-3 md:p-3 lg:p-4 bg-white shadow-sm border border-slate-200 cursor-pointer flex flex-col justify-between hover:shadow-lg transition-all h-full min-h-0 aspect-square md:aspect-auto"
    >
      <div className="flex flex-col items-center justify-center flex-shrink-0">
        <div className="mb-1 flex-shrink-0">{icon}</div>
        <div className="text-xs md:text-sm lg:text-sm text-slate-500 text-center leading-tight px-1">{label}</div>
      </div>
      {value && (
        <div className="text-base md:text-xl lg:text-2xl xl:text-3xl 2xl:text-4xl font-semibold text-center flex items-center justify-center gap-1 md:gap-2 flex-shrink-0 min-h-0 break-words px-1">
          {value}
        </div>
      )}
      <div className="text-xs md:text-sm lg:text-sm text-slate-400 text-center leading-tight flex-shrink-0 px-1">{sub}</div>
    </div>
  );

  // -------------------------------
  // RENDER
  // -------------------------------
  return (
    <div className="w-full min-h-screen p-8 bg-slate-50">
      {/* HEADER */}
      <header className="flex flex-col md:flex-row items-center justify-between mb-6 gap-4 md:gap-0">
        {/* LOGO SECTION - LEFT */}
        <div className="flex-shrink-0 w-full md:w-auto">
          {profile?.logo_url ? (
            <div className="flex flex-col items-center md:items-start">
              <img
                src={profile.logo_url}
                alt="Business Logo"
                className="h-25 w-auto max-w-[200px] object-contain"
              />
            </div>
          ) : (
            <div className="flex flex-col items-center md:items-start">
              <img
                src="/logohyro-removebg-preview.png"
                alt="Hyro Logo"
                className="h-16 w-auto object-contain"
              />
              <p className="text-xs text-slate-500 mt-2 text-center md:text-left max-w-[200px]">
                Add your logo to business settings to show it here
              </p>
            </div>
          )}
        </div>

        {/* TITLE SECTION - CENTER */}
        <div className="flex-1 flex flex-col items-center text-center">
          <h1 className="text-4xl font-extrabold text-slate-900">Corporate Dashboard</h1>
          <p className="text-sm text-slate-500 mt-1">
            Overview — manage listings, bookings and your team
          </p>
        </div>

        {/* ADDITIONAL SERVICES BOX - RIGHT */}
        <div className="flex-shrink-0 w-full md:w-[360px]">
          <div
            className="relative rounded-2xl p-4 w-full h-[120px]
              bg-gradient-to-br from-purple-600 via-pink-600 to-rose-600 text-white shadow-xl 
              overflow-hidden cursor-pointer hover:shadow-2xl transition-shadow"
            onClick={() => setAdditionalServicesOpen(true)}
          >
            <div className="absolute top-2 right-2 bg-white/20 backdrop-blur-sm text-[10px] px-2 py-0.5 rounded-full font-semibold tracking-wide">
              SERVICES
            </div>
            <div className="relative z-10">
              <div className="text-[10px] uppercase tracking-wide text-purple-200">Additional</div>
              <h3 className="text-base font-bold mt-0.5">Services</h3>
              <p className="mt-0.5 text-[10px] text-purple-100 max-w-[260px] leading-tight">
                Get expert support and strategy sessions.
              </p>
            </div>
            <div className="relative z-10 flex justify-end mt-2">
              <Button
                onClick={(e) => {
                  e.stopPropagation();
                  setAdditionalServicesOpen(true);
                }}
                className="bg-white text-purple-700 text-xs px-3 py-1 h-auto hover:bg-purple-50"
              >
                View Services
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Incomplete Bookings Warning Bar */}
      {incompletePreviousBookings.length > 0 && showIncompleteWarning && (
        <div className="mb-6 bg-red-50 border-2 border-red-300 rounded-xl p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-6 h-6 text-red-600 flex-shrink-0" />
            <div>
              <p className="font-semibold text-red-900">
                You have {incompletePreviousBookings.length} incomplete booking{incompletePreviousBookings.length !== 1 ? 's' : ''} from previous months
              </p>
              <p className="text-sm text-red-700 mt-1">
                These bookings need to be marked as complete or cancelled
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setLightbox("incomplete");
                setShowIncompleteWarning(false);
              }}
              className="px-4 py-2 bg-red-600 text-white rounded-lg font-semibold hover:bg-red-700 transition-colors"
            >
              Review
            </button>
            <button
              onClick={() => setShowIncompleteWarning(false)}
              className="p-2 text-red-600 hover:bg-red-100 rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* MOBILE CARDS */}
      <div className="block md:hidden mb-4 grid grid-cols-2 gap-3">
        <MetricCard
          icon={<DollarSign className="w-4 h-4 md:w-5 md:h-5 lg:w-6 lg:h-6 text-emerald-500" />}
          label="Total Income"
          value={`£${totalIncome.toFixed(2)}`}
          sub={`${monthlyBookings.length} bookings this month`}
          onClick={() => openLightbox("financial")}
        />
        <MetricCard
          icon={<Package className="w-4 h-4 md:w-5 md:h-5 lg:w-6 lg:h-6 text-sky-500" />}
          label="Monthly Bookings"
          value={
            <div className="flex items-center gap-2">
              <span>{monthlyBookings.length}</span>
              {incompletePreviousBookings.length > 0 && (
                <AlertCircle className="w-4 h-4 md:w-5 md:h-5 lg:w-6 lg:h-6 text-red-500" />
              )}
            </div>
          }
          sub="This month"
          onClick={() => {
            openLightbox("monthly");
          }}
        />
        <MetricCard
          icon={<Hammer className="w-4 h-4 md:w-5 md:h-5 lg:w-6 lg:h-6 text-amber-500" />}
          label="Listings"
          value={totalListingsCount}
          sub="Manage listings"
          onClick={() => navigate("/listings")}
        />
        <MetricCard
          icon={<Users className="w-4 h-4 md:w-5 md:h-5 lg:w-6 lg:h-6 text-purple-500 mt-1" />}
          label="Team Management"
          value={team.length}
          sub="Child accounts"
          onClick={() => setTeamLightboxOpen(true)}
        />
        <MetricCard
          icon={<Wrench className="w-4 h-4 md:w-5 md:h-5 lg:w-6 lg:h-6 text-slate-600" />}
          label="Maintenance Requests"
          value={maintenanceDue.count}
          sub="View what's due"
          onClick={() => openLightbox("maintenance")}
        />
        <MetricCard
          icon={<FileText className="w-4 h-4 md:w-5 md:h-5 lg:w-6 lg:h-6 text-indigo-500" />}
          label="My Files"
          value=""
          sub="View saved documents"
          onClick={() => setLightbox("files")}
        />
      </div>

      {/* DESKTOP CARDS + CALENDAR */}
      <div className="hidden md:grid grid-cols-12 gap-6">
        <div className="col-span-3 grid grid-cols-2 auto-rows-fr gap-4 h-full">
          <MetricCard
            icon={<DollarSign className="w-4 h-4 md:w-5 md:h-5 lg:w-6 lg:h-6 text-emerald-500" />}
            label="Total Income"
            value={`£${totalIncome.toFixed(2)}`}
            sub={`${monthlyBookings.length} bookings this month`}
            onClick={() => openLightbox("financial")}
          />
          <MetricCard
            icon={<Package className="w-4 h-4 md:w-5 md:h-5 lg:w-6 lg:h-6 text-sky-500" />}
            label="Monthly Bookings"
            value={
              <div className="flex items-center gap-2">
                <span>{monthlyBookings.length}</span>
                {incompletePreviousBookings.length > 0 && (
                  <AlertCircle className="w-4 h-4 md:w-5 md:h-5 lg:w-6 lg:h-6 text-red-500" />
                )}
              </div>
            }
            sub="This month"
          onClick={() => {
            openLightbox("monthly");
          }}
          />
          <MetricCard
            icon={<Hammer className="w-4 h-4 md:w-5 md:h-5 lg:w-6 lg:h-6 text-amber-500" />}
            label="Listings"
            value={totalListingsCount}
            sub="Manage listings"
            onClick={() => navigate("/listings")}
          />
          <MetricCard
            icon={<Users className="w-4 h-4 md:w-5 md:h-5 lg:w-6 lg:h-6 text-purple-500 mt-1" />}
            label="Team Management"
            value={team.length}
            sub="Child accounts"
            onClick={() => setTeamLightboxOpen(true)}
          />
          <MetricCard
            icon={<Wrench className="w-4 h-4 md:w-5 md:h-5 lg:w-6 lg:h-6 text-slate-600" />}
            label="Maintenance Requests"
            value={maintenanceDue.count}
            sub="View what's due"
            onClick={() => openLightbox("maintenance")}
          />
          <MetricCard
            icon={<FileText className="w-4 h-4 md:w-5 md:h-5 lg:w-6 lg:h-6 text-indigo-500" />}
            label="My Files"
            value=""
            sub="View saved documents"
            onClick={() => setLightbox("files")}
          />
        </div>

        <div className="col-span-9">
          <div className="relative bg-white rounded-2xl shadow p-4 h-auto">
            <BookingCalendar 
              bookings={bookings} 
              currentUserId={user.id}
              onViewDetails={onCalendarViewDetails} 
            />
          </div>
        </div>
      </div>

      {/* LIGHTBOXES */}
      <Lightbox open={lightbox === "financial"} onClose={closeLightbox} title="Financial Performance">
        <FinancialPerformance data={{ listings, bookings, totalIncome }} />
      </Lightbox>

      <Lightbox open={lightbox === "monthly"} onClose={closeLightbox} title="Monthly Bookings">
        <MonthlyBookings 
          bookings={bookings}
          currentUserId={user?.id}
          onViewBooking={(booking) => {
            setBookingDetailsBooking(booking);
            setShowBookingDetails(true);
            setLightbox(null);
          }}
        />
      </Lightbox>

      <Lightbox open={lightbox === "files"} onClose={closeLightbox} title="My Files">
        <MyFiles />
      </Lightbox>

      <Lightbox open={lightbox === "maintenance"} onClose={closeLightbox} title="Maintenance Requests">
        <MaintenanceRequests 
          bookings={bookings} 
          listings={listings}
          onViewBooking={(booking) => {
            setBookingDetailsBooking(booking);
            setShowBookingDetails(true);
            setLightbox(null);
          }}
        />
      </Lightbox>

      {/* Upgrade lightbox hidden - pro account not ready */}
      {/* <Lightbox open={lightbox === "upgrade"} onClose={closeLightbox} title="Hyro Pro Features">
        <UpgradeFeatures onClose={closeLightbox} />
      </Lightbox> */}

      <Lightbox 
        open={lightbox === "incomplete"} 
        onClose={() => {
          closeLightbox();
          setShowIncompleteWarning(false);
        }} 
        title={`Incomplete Bookings (${incompletePreviousBookings.length})`}
      >
        <div className="space-y-4">
          {incompletePreviousBookings.length === 0 ? (
            <div className="text-center py-8 text-slate-500">
              No incomplete bookings found.
            </div>
          ) : (
            incompletePreviousBookings.map((booking) => {
              const bookingDate = booking.start_date ? new Date(booking.start_date) : booking.date ? new Date(booking.date) : null;
              return (
                <div
                  key={booking.id}
                  className="p-4 border-2 border-red-200 rounded-lg bg-red-50 hover:bg-red-100 transition-colors cursor-pointer"
                  onClick={() => {
                    setBookingDetailsBooking(booking);
                    setShowBookingDetails(true);
                    setLightbox(null);
                    setShowIncompleteWarning(false);
                  }}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="font-semibold text-slate-900 text-lg">
                        {booking.listing?.title || 'Unknown Listing'}
                      </div>
                      <div className="text-sm text-slate-600 mt-1">
                        {booking.renter?.full_name || booking.renter?.business_name || booking.renter?.company_name || booking.customer_name || 'Unknown Customer'}
                      </div>
                      {bookingDate && (
                        <div className="text-xs text-slate-500 mt-1">
                          {bookingDate.toLocaleDateString('en-GB', {
                            day: 'numeric',
                            month: 'long',
                            year: 'numeric'
                          })}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`text-xs px-3 py-1 rounded-full font-semibold ${
                        booking.status === 'confirmed'
                          ? 'bg-blue-100 text-blue-700'
                          : booking.status === 'active'
                          ? 'bg-green-100 text-green-700'
                          : booking.status === 'pending'
                          ? 'bg-yellow-100 text-yellow-700'
                          : 'bg-gray-100 text-gray-700'
                      }`}>
                        {booking.status || 'N/A'}
                      </span>
                      {booking.total_amount && (
                        <span className="text-sm font-semibold text-slate-900">
                          £{Number(booking.total_amount).toFixed(2)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </Lightbox>

      <Lightbox
        open={showBookingDetails}
        onClose={() => setShowBookingDetails(false)}
        title={bookingDetailsBooking && (bookingDetailsBooking.payment_status === 'service' || bookingDetailsBooking.is_service || bookingDetailsBooking.type === 'service') 
          ? `Maintenance Details — ${bookingDetailsBooking.listing?.title || 'Booking'}` 
          : "Booking Details"}
        headerAction={
          bookingDetailsBooking && (() => {
            // Check if can mark complete
            const isVendor = user?.id === bookingDetailsBooking?.owner_id;
            const isChildAccount = user?.id === bookingDetailsBooking?.assigned_to;
            const isMaintenance = bookingDetailsBooking?.payment_status === 'service' || 
                                  bookingDetailsBooking?.is_service || 
                                  bookingDetailsBooking?.type === 'service';
            const isCompleted = bookingDetailsBooking?.status === 'completed';
            
            // Date check
            let canMarkComplete = false;
            if (bookingDetailsBooking?.end_date && (isVendor || isChildAccount) && !isMaintenance && !isCompleted) {
              const today = new Date();
              const todayYear = today.getFullYear();
              const todayMonth = today.getMonth();
              const todayDay = today.getDate();
              
              const endDateStr = String(bookingDetailsBooking.end_date);
              let endDate: Date;
              if (endDateStr.includes('T')) {
                endDate = new Date(endDateStr);
                if (isNaN(endDate.getTime())) {
                  const dateOnly = endDateStr.split('T')[0];
                  const parts = dateOnly.split('-');
                  if (parts.length === 3) {
                    endDate = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
                  }
                }
              } else {
                const dateParts = endDateStr.split('-');
                if (dateParts.length === 3) {
                  endDate = new Date(parseInt(dateParts[0]), parseInt(dateParts[1]) - 1, parseInt(dateParts[2]));
                } else {
                  endDate = new Date(endDateStr);
                }
              }
              
              const endYear = endDate.getFullYear();
              const endMonth = endDate.getMonth();
              const endDay = endDate.getDate();
              
              const isOnOrAfterEndDate = 
                todayYear > endYear ||
                (todayYear === endYear && todayMonth > endMonth) ||
                (todayYear === endYear && todayMonth === endMonth && todayDay >= endDay);
              
              const isValidStatus = bookingDetailsBooking.status === 'confirmed' || 
                                    bookingDetailsBooking.status === 'active' || 
                                    bookingDetailsBooking.status === 'pending';
              
              canMarkComplete = isValidStatus && 
                                bookingDetailsBooking.status !== 'cancelled' &&
                                bookingDetailsBooking.status !== 'completed' &&
                                !isCompleted &&
                                isOnOrAfterEndDate;
            }
            
            return (
              <div className="flex items-center gap-2">
                {(user?.id === bookingDetailsBooking.renter_id || user?.id === bookingDetailsBooking.owner_id) && (
                  <button
                    onClick={() => {
                      setSelectedBookingForChat(bookingDetailsBooking);
                      setChatOpen(true);
                      setShowBookingDetails(false);
                    }}
                    className="flex items-center gap-2 px-3 py-1.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Chat
                  </button>
                )}
                {user?.id === bookingDetailsBooking?.owner_id && !isMaintenance &&
                 (bookingDetailsBooking.status === 'pending' || bookingDetailsBooking.status === 'confirmed') && (
                  <button
                    onClick={() => {
                      setTriggerCancel(prev => prev + 1);
                    }}
                    className="flex items-center gap-2 px-3 py-1.5 bg-red-500 text-white rounded-lg text-sm font-medium hover:bg-red-600 transition-colors"
                  >
                    <AlertTriangle className="w-4 h-4" />
                    Cancel
                  </button>
                )}
                {canMarkComplete && (
                  <button
                    onClick={() => {
                      setTriggerComplete(prev => prev + 1);
                    }}
                    className="flex items-center gap-2 px-3 py-1.5 bg-green-500 text-white rounded-lg text-sm font-medium hover:bg-green-600 transition-colors"
                  >
                    <CheckCircle className="w-4 h-4" />
                    Complete
                  </button>
                )}
              </div>
            );
          })()
        }
      >
        <BookingDetails
          booking={bookingDetailsBooking}
          onClose={() => setShowBookingDetails(false)}
          noWrapper={true}
          onOpenChat={() => {
            setSelectedBookingForChat(bookingDetailsBooking);
            setChatOpen(true);
            setShowBookingDetails(false);
          }}
          onRefresh={async () => {
            // Refresh the booking data after completion
            if (bookingDetailsBooking?.id) {
              const { data: updatedBooking, error } = await supabase
                .from('bookings')
                .select(`
                  *,
                  listing:listings(title),
                  renter:profiles!bookings_renter_id_fkey(full_name, email, phone, business_name, company_name, average_client_rating, total_client_ratings),
                  owner:profiles!bookings_owner_id_fkey(full_name, business_name, company_name, average_vendor_rating, total_vendor_ratings),
                  assigned_user:profiles!bookings_assigned_to_fkey(id, full_name, email, logo_url)
                `)
                .eq('id', bookingDetailsBooking.id)
                .single();
              
              if (!error && updatedBooking) {
                setBookingDetailsBooking(updatedBooking as any);
              }
            }
            // Also refresh the bookings list
            // The existing useEffect will handle fetching updated bookings
          }}
          showCancelButton={
            bookingDetailsBooking && 
            !(bookingDetailsBooking.payment_status === 'service' || bookingDetailsBooking.is_service || bookingDetailsBooking.type === 'service') &&
            user?.id === bookingDetailsBooking?.owner_id && 
            (bookingDetailsBooking?.status === 'pending' || bookingDetailsBooking?.status === 'confirmed')
          }
          triggerCancel={triggerCancel}
          triggerComplete={triggerComplete}
        />
      </Lightbox>

      {chatOpen && selectedBookingForChat && (
        <ChatBox
          bookingId={selectedBookingForChat.id}
          otherUserId={user?.id === selectedBookingForChat.owner_id 
            ? selectedBookingForChat.renter_id 
            : selectedBookingForChat.owner_id}
          otherUserName={user?.id === selectedBookingForChat.owner_id
            ? (selectedBookingForChat.renter?.full_name || selectedBookingForChat.customer_name || 'Client')
            : (selectedBookingForChat.owner?.company_name || selectedBookingForChat.owner?.full_name || 'Vendor')}
          bookingStatus={selectedBookingForChat.status}
          listingTitle={selectedBookingForChat.listing?.title}
          onClose={() => {
            setChatOpen(false);
            setSelectedBookingForChat(null);
          }}
        />
      )}


      <TeamManagementLightbox
        team={team}
        jobs={jobsByChild}
        bookings={bookingsByChild}
        open={teamLightboxOpen}
        onClose={() => setTeamLightboxOpen(false)}
        onViewBooking={(booking) => {
          setBookingDetailsBooking(booking);
          setShowBookingDetails(true);
        }}
        onTeamUpdate={async () => {
          console.log("onTeamUpdate called, refreshing team list...");
          // Refresh team data
          if (user?.id) {
            console.log("Fetching child accounts for parent:", user.id);
            
            // Try RPC first
            const { data: updatedTeam, error: rpcError } = await supabase
              .rpc("get_child_accounts_with_email_status", { parent_id: user.id });
            
            if (rpcError) {
              console.error("Error refreshing team via RPC:", rpcError);
              console.log("Falling back to regular query...");
            }
            
            // Always also try fallback query to ensure we get the latest data
            const { data: fallbackData, error: fallbackError } = await supabase
              .from("profiles")
              .select("id, full_name, email, logo_url, is_admin")
              .eq("parent_account_id", user.id)
              .limit(200);
            
            if (fallbackError) {
              console.error("Fallback query error:", fallbackError);
            } else {
              console.log("Fallback query returned", fallbackData?.length || 0, "child accounts");
            }
            
            // Use fallback data if RPC failed, otherwise prefer RPC (has email status)
            if (rpcError || !updatedTeam) {
              if (fallbackData) {
                console.log("Using fallback query results");
                setTeam(fallbackData);
              }
            } else {
              console.log("RPC query returned", updatedTeam?.length || 0, "child accounts");
              // If RPC returned fewer accounts than fallback, use fallback (RPC might be stale)
              if (fallbackData && fallbackData.length > updatedTeam.length) {
                console.log("Fallback has more accounts, using fallback instead");
                setTeam(fallbackData);
              } else {
                setTeam(updatedTeam);
              }
            }
          } else {
            console.error("No user ID available for team update");
          }
        }}
      />


      {manualBookingOpen && (
        <ManualBooking
          onSuccess={() => {
            setManualBookingOpen(false);
            window.location.reload();
          }}
          onClose={() => setManualBookingOpen(false)}
        />
      )}

      {additionalServicesOpen && (
        <AdditionalServicesModal
          onClose={() => setAdditionalServicesOpen(false)}
        />
      )}
    </div>
  );
}

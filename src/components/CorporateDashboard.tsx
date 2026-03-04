// src/components/CorporateDashboard.tsx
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
  Plus,
  Calendar as CalendarIcon,
  ChevronRight,
  Settings,
  Briefcase,
  ExternalLink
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
        
        let childAccounts = [];
        if (pRes.error) {
          const { data: fallbackData } = await supabase
            .from("profiles")
            .select("id, full_name, email, logo_url, is_admin")
            .eq("parent_account_id", userId)
            .limit(200);
          childAccounts = fallbackData || [];
        } else {
          childAccounts = pRes.data || [];
        }
        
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
        const seen = new Map<string, any>();
        
        for (let i = 0; i < results.length; i++) {
          const r = results[i];
          if (r.error || !Array.isArray(r.data)) continue;
            
          for (const b of r.data) {
            if (b?.id) {
              const existing = seen.get(b.id);
              if (!existing || (!existing.renter && b.renter) || (!existing.listing && b.listing)) {
                seen.set(b.id, b);
              }
            }
          }
        }
        
        combined.push(...Array.from(seen.values()));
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
      if (b?.owner_id !== user?.id) return false;
      if (b?.payment_status === 'service' || b?.is_service || b?.type === 'service') return false;
      const d = b?.start_date ? new Date(b.start_date) : b?.date ? new Date(b.date) : null;
      if (!d) return false;
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    });
    return filtered;
  }, [bookings, user?.id]);

  const incompletePreviousBookings = useMemo(() => {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    
    return bookings.filter((b) => {
      if (b?.owner_id !== user?.id) return false;
      if (b?.status === 'completed' || b?.status === 'cancelled') return false;
      const d = b?.start_date ? new Date(b.start_date) : b?.date ? new Date(b.date) : null;
      if (!d) return false;
      const bookingMonth = d.getMonth();
      const bookingYear = d.getFullYear();
      return bookingYear < currentYear || (bookingYear === currentYear && bookingMonth < currentMonth);
    });
  }, [bookings, user?.id]);

  useEffect(() => {
    if (incompletePreviousBookings.length > 0) {
      setShowIncompleteWarning(true);
    }
  }, [incompletePreviousBookings.length]);

  const jobsByChild = useMemo(() => {
    const jobsMap: Record<string, Array<{ id: string; title: string; date: string; status?: string; listing_id?: string }>> = {};
    team.forEach((child) => { jobsMap[child.id] = []; });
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

  const bookingsByChild = useMemo(() => {
    const bookingsMap: Record<string, any[]> = {};
    team.forEach((child) => { bookingsMap[child.id] = []; });
    bookings.forEach((booking) => {
      if (booking.assigned_to && bookingsMap[booking.assigned_to]) {
        bookingsMap[booking.assigned_to].push(booking);
      }
    });
    return bookingsMap;
  }, [bookings, team]);

  const maintenanceDue = useMemo(() => {
    const fromBookings = bookings.filter((b) => 
      b?.type === "service" || b?.is_service || b?.payment_status === 'service'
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
  
  const onCalendarViewDetails = (b: any) => {
    setBookingDetailsBooking(b);
    setShowBookingDetails(true);
  };

  if (!user) return <div className="p-8 text-center text-slate-500">Loading user data...</div>;
  if (loading) return <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-500">Loading dashboard...</div>;

  // -------------------------------
  // NEW SLEEK COMPONENT HELPERS
  // -------------------------------
  const StatWidget = ({ title, value, sub, icon, onClick, colorClass }: any) => (
    <div 
      onClick={onClick}
      className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100 hover:shadow-md transition-all cursor-pointer group flex flex-col justify-between h-full"
    >
      <div className="flex justify-between items-start mb-2">
        <div className={`p-2 rounded-xl ${colorClass} bg-opacity-10 text-opacity-100`}>
          {React.cloneElement(icon, { className: `w-5 h-5 ${colorClass.replace('bg-', 'text-')}` })}
        </div>
        <ExternalLink className="w-4 h-4 text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity" />
      </div>
      <div>
        <div className="text-2xl font-bold text-slate-900 tracking-tight">{value}</div>
        <div className="text-sm font-medium text-slate-600 mt-0.5">{title}</div>
        <div className="text-xs text-slate-400 mt-2">{sub}</div>
      </div>
    </div>
  );

  const QuickAction = ({ icon, label, onClick }: any) => (
    <button 
      onClick={onClick}
      className="flex items-center gap-3 p-3 w-full rounded-xl hover:bg-slate-50 text-slate-700 transition-colors text-left group"
    >
      <div className="p-2 bg-slate-100 rounded-lg group-hover:bg-white group-hover:shadow-sm transition-all text-slate-600">
        {icon}
      </div>
      <span className="font-medium text-sm">{label}</span>
      <ChevronRight className="w-4 h-4 ml-auto text-slate-300 group-hover:text-slate-500" />
    </button>
  );

  // -------------------------------
  // RENDER - NEW LAYOUT
  // -------------------------------
  return (
    <div className="w-full min-h-screen bg-slate-50/50">
      {/* TOP NAVIGATION BAR */}
      <div className="sticky top-0 z-30 bg-white/80 backdrop-blur-md border-b border-slate-200 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
           {profile?.logo_url ? (
              <img src={profile.logo_url} alt="Logo" className="h-10 w-auto object-contain" />
            ) : (
              <img src="/logohyro-removebg-preview.png" alt="Hyro" className="h-8 w-auto opacity-80" />
            )}
            <div className="h-6 w-px bg-slate-200 mx-2 hidden md:block"></div>
            <h1 className="text-lg font-bold text-slate-800 hidden md:block">Corporate Dashboard</h1>
        </div>
        
        <div className="flex items-center gap-3">
          <Button 
            variant="outline" 
            size="sm" 
            className="hidden md:flex gap-2 text-slate-600"
            onClick={() => navigate('/settings')}
          >
            <Settings className="w-4 h-4" />
            Settings
          </Button>
          <Button 
            size="sm" 
            className="bg-slate-900 text-white hover:bg-slate-800 gap-2 shadow-lg shadow-slate-900/20"
            onClick={() => setManualBookingOpen(true)}
          >
            <Plus className="w-4 h-4" />
            New Booking
          </Button>
        </div>
      </div>

      <div className="max-w-[1600px] mx-auto p-6 space-y-6">
        
        {/* WARNING ALERTS */}
        {incompletePreviousBookings.length > 0 && showIncompleteWarning && (
          <div className="bg-rose-50 border border-rose-100 rounded-2xl p-4 flex items-center justify-between shadow-sm animate-in fade-in slide-in-from-top-2">
            <div className="flex items-center gap-4">
              <div className="p-2 bg-rose-100 rounded-full text-rose-600">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-semibold text-rose-900">Action Required: {incompletePreviousBookings.length} Incomplete Bookings</h3>
                <p className="text-sm text-rose-700">These past bookings need to be marked as complete or cancelled.</p>
              </div>
            </div>
            <div className="flex gap-3">
              <Button 
                variant="outline" 
                size="sm" 
                className="text-rose-700 border-rose-200 hover:bg-rose-100"
                onClick={() => setLightbox("incomplete")}
              >
                Review Now
              </Button>
              <button onClick={() => setShowIncompleteWarning(false)} className="text-rose-400 hover:text-rose-600">
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}

        {/* MAIN GRID LAYOUT */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* LEFT COLUMN - STATS & ACTIONS (3 cols) */}
          <div className="lg:col-span-3 space-y-6">
            {/* Stats Grid */}
            <div className="grid grid-cols-1 gap-4">
              <StatWidget 
                title="Total Income" 
                value={`£${totalIncome.toFixed(0)}`} 
                sub="Lifetime earnings"
                icon={<DollarSign />} 
                colorClass="bg-emerald-500 text-emerald-600"
                onClick={() => openLightbox("financial")}
              />
              <StatWidget 
                title="Active Listings" 
                value={totalListingsCount} 
                sub="Equipment & Vehicles"
                icon={<Hammer />} 
                colorClass="bg-amber-500 text-amber-600"
                onClick={() => navigate("/listings")}
              />
              <StatWidget 
                title="This Month" 
                value={monthlyBookings.length} 
                sub="Active Bookings"
                icon={<Package />} 
                colorClass="bg-sky-500 text-sky-600"
                onClick={() => openLightbox("monthly")}
              />
            </div>

            {/* Quick Actions Panel */}
            <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">Quick Actions</h3>
              <div className="space-y-1">
                <QuickAction 
                  icon={<Users className="w-4 h-4" />} 
                  label="Manage Team" 
                  onClick={() => setTeamLightboxOpen(true)} 
                />
                <QuickAction 
                  icon={<Briefcase className="w-4 h-4" />} 
                  label="Additional Services" 
                  onClick={() => setAdditionalServicesOpen(true)} 
                />
                <QuickAction 
                  icon={<FileText className="w-4 h-4" />} 
                  label="My Documents" 
                  onClick={() => setLightbox("files")} 
                />
                <QuickAction 
                  icon={<Wrench className="w-4 h-4" />} 
                  label={`Maintenance (${maintenanceDue.count})`} 
                  onClick={() => openLightbox("maintenance")} 
                />
              </div>
            </div>
          </div>

          {/* MIDDLE COLUMN - CALENDAR (6 cols) */}
          <div className="lg:col-span-6 h-full min-h-[500px]">
            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 h-full flex flex-col overflow-hidden">
              <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/30">
                <div className="flex items-center gap-2">
                  <CalendarIcon className="w-5 h-5 text-slate-500" />
                  <h2 className="font-semibold text-slate-800">Booking Calendar</h2>
                </div>
              </div>
              <div className="flex-1 p-4 overflow-y-auto">
                <BookingCalendar 
                  bookings={bookings} 
                  currentUserId={user.id}
                  onViewDetails={onCalendarViewDetails} 
                />
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN - TEAM & ALERTS (3 cols) */}
          <div className="lg:col-span-3 space-y-6">
            {/* Team Snapshot */}
            <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100">
              <div className="flex justify-between items-center mb-4">
                <h3 className="font-bold text-slate-800">Team Status</h3>
                <span className="text-xs bg-slate-100 px-2 py-1 rounded-full text-slate-600">{team.length} Members</span>
              </div>
              
              <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
                {team.slice(0, 5).map((member) => (
                  <div key={member.id} className="flex items-center gap-3 p-2 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer" onClick={() => setTeamLightboxOpen(true)}>
                    <div className="w-8 h-8 rounded-full bg-slate-200 overflow-hidden flex-shrink-0">
                      {member.logo_url ? (
                        <img src={member.logo_url} alt={member.full_name} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs font-bold text-slate-500">
                          {member.full_name?.charAt(0) || 'U'}
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-slate-900 truncate">{member.full_name}</div>
                      <div className="text-xs text-slate-500 truncate">{bookingsByChild[member.id]?.length || 0} active jobs</div>
                    </div>
                    <div className={`w-2 h-2 rounded-full ${bookingsByChild[member.id]?.length > 0 ? 'bg-green-500' : 'bg-slate-300'}`}></div>
                  </div>
                ))}
                
                {team.length === 0 && (
                  <div className="text-center py-6 text-slate-400 text-sm">
                    No team members yet.
                    <button onClick={() => setTeamLightboxOpen(true)} className="block mx-auto mt-2 text-blue-600 hover:underline">Add Member</button>
                  </div>
                )}
              </div>
            </div>

            {/* Maintenance/Alerts Widget */}
            <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100">
               <h3 className="font-bold text-slate-800 mb-4">Attention Needed</h3>
               
               <div className="space-y-3">
                 {maintenanceDue.count > 0 ? (
                   <div 
                    onClick={() => openLightbox("maintenance")}
                    className="p-3 bg-amber-50 rounded-xl border border-amber-100 cursor-pointer hover:bg-amber-100 transition-colors"
                   >
                     <div className="flex items-center gap-2 text-amber-800 font-medium text-sm mb-1">
                       <Wrench className="w-4 h-4" />
                       {maintenanceDue.count} Maintenance Tasks
                     </div>
                     <div className="text-xs text-amber-600">Equipment due for service</div>
                   </div>
                 ) : (
                   <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-center">
                     <CheckCircle className="w-5 h-5 text-slate-300 mx-auto mb-1" />
                     <div className="text-xs text-slate-500">No maintenance due</div>
                   </div>
                 )}

                 <div 
                   onClick={() => setAdditionalServicesOpen(true)}
                   className="p-3 bg-purple-50 rounded-xl border border-purple-100 cursor-pointer hover:bg-purple-100 transition-colors group"
                 >
                   <div className="flex items-center gap-2 text-purple-800 font-medium text-sm mb-1">
                     <Briefcase className="w-4 h-4" />
                     Explore Services
                   </div>
                   <div className="text-xs text-purple-600">Upgrade your business tools</div>
                 </div>
               </div>
            </div>
          </div>

        </div>
      </div>

      {/* ---------------------------------------------------------------------- */}
      {/* MODALS & LIGHTBOXES (Keep logic identical to original)                 */}
      {/* ---------------------------------------------------------------------- */}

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
          // Refresh team data logic (same as original)
          if (user?.id) {
            const { data: updatedTeam, error: rpcError } = await supabase
              .rpc("get_child_accounts_with_email_status", { parent_id: user.id });
            
            const { data: fallbackData } = await supabase
              .from("profiles")
              .select("id, full_name, email, logo_url, is_admin")
              .eq("parent_account_id", user.id)
              .limit(200);
            
            if (rpcError || !updatedTeam) {
              if (fallbackData) setTeam(fallbackData);
            } else {
              if (fallbackData && fallbackData.length > updatedTeam.length) {
                setTeam(fallbackData);
              } else {
                setTeam(updatedTeam);
              }
            }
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

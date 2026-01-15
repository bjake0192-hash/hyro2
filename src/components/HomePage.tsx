// src/components/HomePage.tsx
import { useState, useEffect, useMemo } from "react";
import { Search, Calendar as CalendarIcon } from "lucide-react";
import LocationAutocomplete from "./LocationAutocomplete";
import DateRangeCalendar from "./DateRangeCalendar";
import NearbyListingsCarousel from "./NearbyListingsCarousel";
import LocationIndicator from "./LocationIndicator";
import { formatDateToYYYYMMDD, formatLocalDate } from "../utils/dateUtils";
import { supabase } from "../lib/supabase";
import { useLocale } from "../contexts/LocaleContext";
import { useAuth } from "../contexts/AuthContext";
import { useNavigate, useLocation } from "react-router-dom";
import { usePageTitle } from "../hooks/usePageTitle";

/**
 * Haversine formula to compute distance in miles between two lat/lng points
 */
function haversineMiles(lat1: number, lon1: number, lat2: number, lon2: number) {
  const toRad = (v: number) => (v * Math.PI) / 180;
  const R = 3958.8; // Earth radius in miles
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export default function HomePage() {
  const { t } = useLocale();
  const { user } = useAuth();
  usePageTitle('Rent Anything, Safe, Speedy, Sorted');
  const navigate = useNavigate();
  const locationHook = useLocation();
  const isHome = locationHook.pathname === "/";

  const [searchQuery, setSearchQuery] = useState("");
  const [location, setLocation] = useState("");
  const [locationCoords, setLocationCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [showCalendar, setShowCalendar] = useState(false);
  const [stats, setStats] = useState({
    activeListings: 0,
    totalUsers: 0,
    totalBookings: 0,
    satisfaction: 0,
  });

  // Nearby
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [nearbyListings, setNearbyListings] = useState<any[]>([]);
  const [allListings, setAllListings] = useState<any[]>([]);

  // Fetch stats + listings
  useEffect(() => {
    fetchStats();
    fetchListings();
  }, []);

  const fetchStats = async () => {
    try {
      // attempt to call stored proc if present, fallback to simple counts
      const { data, error } = await supabase.rpc("get_public_stats").catch(() => ({ data: null, error: true }));
      if (data && !error) {
        setStats({
          activeListings: data?.active_listings ?? 0,
          totalUsers: data?.total_users ?? 0,
          totalBookings: data?.total_bookings ?? 0,
          satisfaction: data?.satisfaction_percent ?? 98,
        });
        return;
      }

      // fallback: simple queries (fast enough)
      const [listRes, usersRes, bookingsRes] = await Promise.all([
        supabase.from("listings").select("id").eq("status", "active"),
        supabase.from("profiles").select("id"),
        supabase.from("bookings").select("id"),
      ]);
      setStats({
        activeListings: listRes.data?.length ?? 0,
        totalUsers: usersRes.data?.length ?? 0,
        totalBookings: bookingsRes.data?.length ?? 0,
        satisfaction: 98,
      });
    } catch (err) {
      console.error("Error fetching stats:", err);
    }
  };

  const fetchListings = async () => {
    try {
      // fetch active listings (limit to 500 to avoid huge payloads)
      const { data, error } = await supabase
        .from("listings")
        .select("id,title,daily_rate,latitude,longitude,images,location,city")
        .eq("status", "active")
        .limit(500);
      if (error) throw error;
      setAllListings(data || []);
    } catch (err) {
      console.error("Error fetching listings:", err);
    }
  };

  // Compute nearby listings whenever userCoords or allListings change
  useEffect(() => {
    if (!userCoords || !allListings.length) {
      setNearbyListings([]);
      return;
    }
    const radiusMiles = 50; // 50 miles
    const near = allListings
      .map((l) => {
        if (l.latitude == null || l.longitude == null) return null;
        const dist = haversineMiles(userCoords.lat, userCoords.lng, Number(l.latitude), Number(l.longitude));
        return { ...l, _distance_miles: dist };
      })
      .filter(Boolean)
      .filter((l) => (l as any)._distance_miles <= radiusMiles)
      .sort((a: any, b: any) => a._distance_miles - b._distance_miles)
      .slice(0, 24); // cap
    setNearbyListings(near);
  }, [userCoords, allListings]);

  const handleLocationChange = (address: string, lat?: number, lng?: number) => {
    setLocation(address);
    if (lat && lng) setLocationCoords({ lat, lng });
    else setLocationCoords(null);
  };

  const handleDateRangeSelect = (start: Date | null, end: Date | null) => {
    setStartDate(start ? formatDateToYYYYMMDD(start) : "");
    setEndDate(end ? formatDateToYYYYMMDD(end) : "");
  };

  const handleSearch = () => {
    if (!location) {
      alert("Please fill in a location");
      return;
    }
    if (!locationCoords) {
      alert("Please select a location from the suggestions");
      return;
    }
    if (startDate && !endDate) {
      alert("Please select an end date");
      return;
    }
    if (!startDate && endDate) {
      alert("Please select a start date");
      return;
    }

    setLoading(true);
    setShowCalendar(false);
    const coordsStr = locationCoords ? `${locationCoords.lat},${locationCoords.lng}` : "";
    const searchPath = `/search?query=${encodeURIComponent(searchQuery)}&location=${encodeURIComponent(
      location
    )}&start=${startDate}&end=${endDate}&coords=${coordsStr}`;
    navigate(searchPath);
  };

  // Pretty small stat card
  const StatCard = ({ label, value }: { label: string; value: string | number }) => (
    <div className="bg-white/60 backdrop-blur-sm border border-white/10 rounded-xl px-4 py-3 text-center shadow-sm">
      <div className="text-xs text-slate-500">{label}</div>
      <div className="text-lg font-semibold text-slate-900 mt-1">{value}</div>
    </div>
  );

  // Nice hero headline with subtle subtext
  return (
    <div className="min-h-screen bg-slate-50">
      {/* Location indicator (top-left) */}
      <div className="absolute top-4 left-4 z-50">
        <LocationIndicator onLocationDetected={(coords) => setUserCoords(coords)} />
      </div>

      {/* HERO */}
      <section className="relative overflow-hidden">
        {/* Background Image with Dark Overlay */}
        <div className="absolute inset-0">
          <img
            src="https://images.unsplash.com/photo-1581092160562-40aa08e78837?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=2070&q=80"
            alt="Construction equipment"
            className="w-full h-full object-cover"
          />
          {/* Dark overlay to make text stand out */}
          <div className="absolute inset-0 bg-gradient-to-br from-slate-900/75 via-slate-800/70 to-slate-900/75"></div>
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7">
              <h1 className="text-4xl sm:text-5xl font-extrabold text-white leading-tight drop-shadow-lg">
                {t("home.hero.title", "Rent equipment nearby — fast, reliable, local")}
              </h1>
              <p className="mt-4 text-lg text-slate-100 max-w-2xl drop-shadow-md">
                {t(
                  "home.hero.subtitle",
                  "From heavy machinery to vans and tools — find local owners, compare prices and book with confidence."
                )}
              </p>

              <div className="mt-6 grid grid-cols-3 gap-3 max-w-sm">
                <StatCard label="Active listings" value={stats.activeListings} />
                <StatCard label="Total bookings" value={stats.totalBookings} />
                <StatCard label="Satisfaction" value={`${stats.satisfaction}%`} />
              </div>
            </div>

            <div className="lg:col-span-5">
              {/* Search Card */}
              <div className="bg-white rounded-2xl shadow-2xl p-5 border border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="flex-1">
                    <label className="block text-xs font-medium text-slate-500 mb-2">
                      {t("search.what", "What")}
                    </label>
                    <div className="relative">
                      <Search className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                      <input
                        className="w-full pl-10 pr-4 py-3 rounded-lg border border-slate-200 focus:ring-2 focus:ring-blue-200 focus:border-transparent text-slate-900 placeholder-slate-400"
                        placeholder={t("search.placeholder", "e.g., Excavator, Van, Tools")}
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-500 mb-2">
                      {t("search.location", "Location")}
                    </label>
                    <LocationAutocomplete
                      value={location}
                      onChange={handleLocationChange}
                      placeholder={t("search.location.placeholder", "City or postcode")}
                      className="w-full pl-3 pr-3 py-3 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-200"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-500 mb-2">
                      {t("search.dates", "Dates")}
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowCalendar((s) => !s)}
                      className="w-full text-left pl-3 pr-3 py-3 border border-slate-200 rounded-lg bg-white hover:bg-slate-50"
                    >
                      <div className="flex items-center gap-2">
                        <CalendarIcon className="w-4 h-4 text-slate-400" />
                        <span className="text-sm text-slate-700">
                          {startDate && endDate
                            ? `${formatLocalDate(startDate)} - ${formatLocalDate(endDate)}`
                            : startDate
                            ? `${t("search.from", "From")} ${formatLocalDate(startDate)}`
                            : t("search.selectdates", "Select dates")}
                        </span>
                      </div>
                    </button>
                  </div>
                </div>

                {showCalendar && (
                  <div className="mt-3">
                    <DateRangeCalendar onDateRangeSelect={handleDateRangeSelect} bookedDates={[]} />
                  </div>
                )}

                <div className="mt-4">
                  <button
                    onClick={handleSearch}
                    disabled={loading}
                    className="w-full bg-gradient-to-r from-blue-600 to-cyan-500 text-white py-3 rounded-lg font-semibold shadow-lg hover:scale-[1.01] transform transition"
                  >
                    {loading ? t("search.searching", "Searching...") : t("search.button", "Search")}
                  </button>
                </div>

                <div className="mt-4 text-xs text-slate-500">
                  Best prices & secure payments. Need help?{" "}
                  <button
                    onClick={() => navigate("/help")}
                    className="text-indigo-600 hover:underline"
                  >
                    Contact support
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* NEARBY CAROUSEL */}
      {isHome && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-2xl font-semibold text-slate-900">Listings Near You</h3>
            <p className="text-sm text-slate-500">Within 50 miles</p>
          </div>

          {userCoords ? (
            nearbyListings.length ? (
              <NearbyListingsCarousel listings={nearbyListings} center={userCoords} />
            ) : (
              <div className="bg-white rounded-xl p-6 border border-slate-100 text-slate-600">
                No nearby listings found within 50 miles. Try expanding the location or search area.
              </div>
            )
          ) : (
            <div className="bg-white rounded-xl p-6 border border-slate-100 text-slate-600 flex items-center justify-between">
              <div>
                <div className="font-semibold">Enable location to see nearby listings</div>
                <div className="text-sm">Allow location or set a city in the search box to get local results.</div>
              </div>
              <div>
                <button
                  onClick={() => {
                    // request geolocation
                    if (navigator.geolocation) {
                      navigator.geolocation.getCurrentPosition(
                        (pos) => setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
                        (err) => alert("Unable to detect location: " + err.message)
                      );
                    } else {
                      alert("Geolocation not supported in this browser");
                    }
                  }}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg"
                >
                  Enable location
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* CATEGORIES / CTA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="text-center mb-8">
          <h2 className="text-3xl font-bold text-slate-900">Popular Categories</h2>
          <p className="text-slate-600 mt-2">Browse top equipment categories near you</p>
        </div>

        {/* Simple placeholder category grid — keep your existing categories if you have them */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-100 text-center">
            <div className="text-xl font-semibold">Construction</div>
            <div className="text-sm text-slate-500 mt-2">Excavators, diggers & more</div>
          </div>
          <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-100 text-center">
            <div className="text-xl font-semibold">Transport</div>
            <div className="text-sm text-slate-500 mt-2">Vans, trucks & trailers</div>
          </div>
          <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-100 text-center">
            <div className="text-xl font-semibold">Events</div>
            <div className="text-sm text-slate-500 mt-2">Staging, AV & power</div>
          </div>
          <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-100 text-center">
            <div className="text-xl font-semibold">Tools</div>
            <div className="text-sm text-slate-500 mt-2">Small tools & kit</div>
          </div>
        </div>
      </section>
    </div>
  );
}
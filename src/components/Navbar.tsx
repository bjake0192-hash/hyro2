// src/components/Navbar.tsx
import {
  Menu,
  X,
  User,
  LogOut,
  Bell,
  MessageCircle
} from "lucide-react";

import { useState, useEffect } from "react";
import { Link, NavLink, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useLocale } from "../contexts/LocaleContext";
import { supabase } from "../lib/supabase";

import NotificationPanel from "./NotificationPanel";
import MessagesPanel from "./MessagesPanel";
import RegionSelector from "./RegionSelector";
import LocationIndicator from "./LocationIndicator";
import LanguageSelector from "./LanguageSelector";
import VatToggle from "./VatToggle";

type NavbarProps = {
  onOpenChat?: (
    bookingId: string,
    otherUserId: string,
    otherUserName: string,
    bookingStatus: string,
    listingTitle?: string
  ) => void;
};

export default function Navbar({ onOpenChat }: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationPanelOpen, setNotificationPanelOpen] = useState(false);
  const [messagesPanelOpen, setMessagesPanelOpen] = useState(false);

  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);

  const { user, profile, signOut, loading } = useAuth();
  console.log("NAVBAR PROFILE:", profile);
console.log("ACCOUNT TYPE:", profile?.account_type);
  const { t } = useLocale();
  const navigate = useNavigate();
  const location = useLocation();

  /** Fetch unread counters */
  const fetchUnreadCounts = async () => {
    if (!user) return;

    try {
      const [notificationsRes, messagesRes] = await Promise.all([
        supabase
          .from("notifications")
          .select("id", { count: "exact", head: true })
          .eq("user_id", user.id)
          .eq("is_read", false),

        supabase
          .from("messages")
          .select("id", { count: "exact", head: true })
          .eq("receiver_id", user.id)
          .eq("read", false)
      ]);

      setUnreadNotifications(notificationsRes.count || 0);
      setUnreadMessages(messagesRes.count || 0);
    } catch (err) {
      console.error("Failed to load unread counts", err);
    }
  };

  /** Subscribe to DB changes */
  const subscribeToUpdates = () => {
    if (!user) return;

    const notificationsChannel = supabase
      .channel("navbar-notifications")
      .on(
        "postgres_changes",
        {
          schema: "public",
          table: "notifications",
          event: "*",
          filter: `user_id=eq.${user.id}`
        },
        fetchUnreadCounts
      )
      .subscribe();

    const messagesChannel = supabase
      .channel("navbar-messages")
      .on(
        "postgres_changes",
        {
          schema: "public",
          table: "messages",
          event: "*",
          filter: `receiver_id=eq.${user.id}`
        },
        fetchUnreadCounts
      )
      .subscribe();

    return () => {
      supabase.removeChannel(notificationsChannel);
      supabase.removeChannel(messagesChannel);
    };
  };

  useEffect(() => {
    if (user) {
      fetchUnreadCounts();
      const cleanup = subscribeToUpdates();
      return cleanup;
    } else {
      setUnreadNotifications(0);
      setUnreadMessages(0);
    }
  }, [user]);

  /** Handles logout */
  const handleSignOut = async () => {
    try {
      // Sign out first
      await signOut();
      
      // Clear any saved checkout drafts and user-specific data
      const keys = Object.keys(localStorage);
      keys.forEach(key => {
        if (key.startsWith('checkout_draft_') || key.startsWith('createListing_draft')) {
          localStorage.removeItem(key);
        }
      });
      
      // Wait for auth state to fully clear
      await new Promise(resolve => setTimeout(resolve, 150));
      
      // Use window.location.href instead of navigate + reload to ensure clean state
      window.location.href = "/";
    } catch (err) {
      console.error("Error signing out:", err);
      alert("Failed to sign out. Please try again.");
      // Force logout even if there's an error
      window.location.href = "/";
    }
  };

  /** Role-based dashboard selection */
  const goToDashboardForRole = () => {
    if (!profile) return navigate("/dashboard");

    const routes: Record<string, string> = {
      vendor: "/vendor/dashboard",
      client: "/client/dashboard",
      corporate: "/corporate/dashboard",
      child: "/child/dashboard",
      master: "/admin/crm",
      admin: "/admin/crm"
    };

    navigate(routes[profile.account_type] || "/dashboard");
  };

  return (
    <>
      {/* NAVBAR MAIN */}
      <nav className="bg-white shadow-md sticky top-0 z-50 border-b-2 border-blue-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">

            {/* LEFT SECTION */}
            <div className="flex items-center space-x-4 flex-1">
              {/* Mobile Notifications & Messages (Left) */}
              {user && (
                <div className="md:hidden flex items-center gap-2">
                  {/* Notifications */}
                  <button
                    onClick={() => setNotificationPanelOpen(true)}
                    className="relative p-2 text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                  >
                    <Bell className="w-5 h-5" />
                    {unreadNotifications > 0 && (
                      <span className="absolute -top-1 -right-1 w-5 h-5 flex items-center justify-center bg-red-600 text-white text-xs font-bold rounded-full">
                        {unreadNotifications > 9 ? "9+" : unreadNotifications}
                      </span>
                    )}
                  </button>

                  {/* Messages */}
                  <button
                    onClick={() => setMessagesPanelOpen(true)}
                    className="relative p-2 text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                  >
                    <MessageCircle className="w-5 h-5" />
                    {unreadMessages > 0 && (
                      <span className="absolute -top-1 -right-1 w-5 h-5 flex items-center justify-center bg-blue-600 text-white text-xs font-bold rounded-full">
                        {unreadMessages > 9 ? "9+" : unreadMessages}
                      </span>
                    )}
                  </button>
                </div>
              )}

              {/* Desktop Left Section */}
              <div className="hidden md:flex items-center space-x-4">
                {user && (
                  <>
                    {/* Notifications */}
                    <button
                      onClick={() => setNotificationPanelOpen(true)}
                      className="relative p-2 text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                    >
                      <Bell className="w-5 h-5" />
                      {unreadNotifications > 0 && (
                        <span className="absolute -top-1 -right-1 w-5 h-5 flex items-center justify-center bg-red-600 text-white text-xs font-bold rounded-full">
                          {unreadNotifications > 9 ? "9+" : unreadNotifications}
                        </span>
                      )}
                    </button>

                    {/* Messages */}
                    <button
                      onClick={() => setMessagesPanelOpen(true)}
                      className="relative p-2 text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                    >
                      <MessageCircle className="w-5 h-5" />
                      {unreadMessages > 0 && (
                        <span className="absolute -top-1 -right-1 w-5 h-5 flex items-center justify-center bg-blue-600 text-white text-xs font-bold rounded-full">
                          {unreadMessages > 9 ? "9+" : unreadMessages}
                        </span>
                      )}
                    </button>
                  </>
                )}

                <NavLink
                  to="/"
                  className={({ isActive }) =>
                    `text-sm font-medium transition-colors ${isActive ? "text-blue-600 font-semibold" : "text-slate-600 hover:text-blue-600"}`
                  }
                >
                  {t("nav.home", "Home")}
                </NavLink>

                {user && (
                  <>
                    {profile?.account_type === "master" && (
                      <NavLink
                        to="/admin/crm"
                        className={({ isActive }) =>
                          `text-sm font-medium ${isActive ? "text-blue-600 font-semibold" : "text-slate-600 hover:text-blue-600"}`
                        }
                      >
                        Master CRM
                      </NavLink>
                    )}

                    {profile?.account_type === "corporate" && (
                      <NavLink
                        to="/corporate/dashboard"
                        className={({ isActive }) =>
                          `text-sm font-medium ${isActive ? "text-blue-600 font-semibold" : "text-slate-600 hover:text-blue-600"}`
                        }
                      >
                        Corporate
                      </NavLink>
                    )}

                    {profile?.account_type === "child" && (
                      <NavLink
                        to="/child/jobs"
                        className={({ isActive }) =>
                          `text-sm font-medium ${isActive ? "text-blue-600 font-semibold" : "text-slate-600 hover:text-blue-600"}`
                        }
                      >
                        My Jobs
                      </NavLink>
                    )}

                    {(profile?.account_type === "vendor" ||
                      profile?.account_type === "client") && (
                      <button
                        onClick={goToDashboardForRole}
                        className={`text-sm font-medium transition-colors ${
                          location.pathname.includes("/dashboard")
                            ? "text-blue-600 font-semibold"
                            : "text-slate-600 hover:text-blue-600"
                        }`}
                      >
                        Dashboard
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* LOGO CENTER */}
            <div className="flex items-center justify-center absolute left-1/2 transform -translate-x-1/2">
              <Link to="/">
                <img
                  src="/logohyro-removebg-preview.png"
                  alt="Hyro"
                  className="h-13"
                />
              </Link>
            </div>

            {/* RIGHT SECTION */}
            <div className="hidden md:flex items-center space-x-4 flex-1 justify-end">
              {loading ? (
                <span className="text-sm text-slate-500">Loading...</span>
              ) : user ? (
                <>
                  {profile?.account_type === "client" && (
                    <NavLink
                      to="/client/dashboard"
                      className="px-4 py-2 text-sm font-medium text-slate-700 hover:text-blue-600"
                    >
                      Dashboard
                    </NavLink>
                  )}
                  <button
                    onClick={() => navigate("/account-settings")}
                    className="flex items-center px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 rounded-lg"
                  >
                    <User className="w-4 h-4 mr-2" />
                    {profile?.account_type === "vendor" 
                      ? (profile?.business_name || profile?.company_name || profile?.full_name || "...")
                      : (profile?.full_name || "...")}
                  </button>

                  <button
                    onClick={handleSignOut}
                    className="flex items-center px-3 py-2 text-sm text-slate-700 hover:text-slate-900"
                  >
                    <LogOut className="w-4 h-4 mr-2" />
                    {t("nav.signout", "Sign Out")}
                  </button>
                </>
              ) : (
                <>
                  <NavLink
                    to="/signin"
                    className="px-4 py-2 text-sm font-medium text-slate-700 hover:text-blue-600"
                  >
                    {t("nav.signin", "Sign In")}
                  </NavLink>

                  <NavLink
                    to="/signup"
                    className="px-4 py-2 text-sm font-semibold text-white rounded-lg bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 shadow-md"
                  >
                    {t("nav.signup", "Sign Up")}
                  </NavLink>
                </>
              )}
            </div>

            {/* MOBILE MENU BUTTON */}
            <div className="md:hidden flex items-center justify-end flex-1">
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="text-slate-700"
              >
                {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* SUB NAV (LOCATION + LANGUAGE + VAT TOGGLE) */}
      <div className="bg-white shadow-sm border-b border-slate-200 sticky top-16 relative" style={{ zIndex: 50 }}>
        <div className="max-w-7xl mx-auto px-2 sm:px-4 lg:px-8 py-2 sm:py-3" style={{ overflow: 'visible' }}>
          <div className="flex gap-2 sm:gap-3 md:gap-4 items-center overflow-x-auto scrollbar-hide relative" style={{ pointerEvents: 'auto' }}>
            <LocationIndicator />
            <RegionSelector />
            <LanguageSelector />
            <VatToggle />
          </div>
        </div>
      </div>

      {/* MOBILE MENU */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white sticky top-16 z-40 shadow-lg">
          <div className="px-4 py-4 space-y-3 max-h-[calc(100vh-4rem)] overflow-y-auto">
            {loading ? (
              <span className="text-sm text-slate-500">Loading...</span>
            ) : user ? (
              <>
                {profile?.account_type === "master" && (
                  <Link
                    to="/admin/crm"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block px-3 py-2 text-sm font-medium text-purple-700 hover:bg-purple-50 rounded-lg"
                  >
                    Master CRM
                  </Link>
                )}

                {profile?.account_type === "corporate" && (
                  <Link
                    to="/corporate/dashboard"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block px-3 py-2 text-sm font-medium text-blue-700 hover:bg-blue-50 rounded-lg"
                  >
                    Corporate Dashboard
                  </Link>
                )}

                {profile?.account_type === "child" && (
                  <Link
                    to="/child/jobs"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block px-3 py-2 text-sm font-medium text-green-700 hover:bg-green-50 rounded-lg"
                  >
                    My Jobs
                  </Link>
                )}

                {(profile?.account_type === "vendor" ||
                  profile?.account_type === "client") && (
                  <Link
                    to={
                      profile.account_type === "vendor"
                        ? "/vendor/dashboard"
                        : "/client/dashboard"
                    }
                    onClick={() => setMobileMenuOpen(false)}
                    className="block px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
                  >
                    Dashboard
                  </Link>
                )}

                <div className="pt-3 border-t border-slate-200">
                  <Link
                    to="/account-settings"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 rounded-lg"
                  >
                    {profile?.account_type === "vendor" 
                      ? (profile?.business_name || profile?.company_name || profile?.full_name || "...")
                      : (profile?.full_name || "...")}
                  </Link>

                  <button
                    onClick={() => {
                      handleSignOut();
                      setMobileMenuOpen(false);
                    }}
                    className="block w-full text-left px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 rounded-lg"
                  >
                    {t("nav.signout", "Sign Out")}
                  </button>
                </div>
              </>
            ) : (
              <>
                <Link
                  to="/signin"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
                >
                  {t("nav.signin", "Sign In")}
                </Link>

                <Link
                  to="/signup"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 text-sm font-semibold text-white bg-gradient-to-r from-orange-500 to-amber-500 rounded-lg hover:from-orange-600 hover:to-amber-600"
                >
                  {t("nav.signup", "Sign Up")}
                </Link>
              </>
            )}
          </div>
        </div>
      )}

      {/* PANELS */}
      {notificationPanelOpen && (
        <NotificationPanel
          onClose={() => setNotificationPanelOpen(false)}
          onNavigateToBooking={() => {
            setNotificationPanelOpen(false);
            navigate("/dashboard");
          }}
        />
      )}

      {messagesPanelOpen && onOpenChat && (
        <MessagesPanel
          onClose={() => setMessagesPanelOpen(false)}
          onOpenChat={onOpenChat}
        />
      )}
    </>
  );
}
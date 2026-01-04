// src/components/MobileBottomNav.tsx
import { NavLink, useLocation } from "react-router-dom";
import { 
  Home, 
  Search, 
  LayoutDashboard, 
  Package, 
  Briefcase, 
  Settings, 
  LogIn,
  HeadphonesIcon
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { getDashboardPath } from "../utils/dashboardUtils";
import { useState } from "react";
import AIChatbot from "./AIChatbot";

export default function MobileBottomNav() {
  const { user, profile } = useAuth();
  const location = useLocation();
  const [aiChatOpen, setAiChatOpen] = useState(false);

  // Determine which nav items to show based on user type
  const getNavItems = () => {
    if (!user) {
      // Logged out: Home, Search, Sign In/Sign Up, Settings
      return [
        { icon: Home, label: "Home", path: "/" },
        { icon: Search, label: "Search", path: "/search" },
        { icon: LogIn, label: "Sign In", path: "/signin" },
        { icon: Settings, label: "Settings", path: "/account-settings" },
      ];
    }

    const accountType = profile?.account_type;

    if (accountType === "vendor" || accountType === "corporate") {
      // Vendor + Corporate: Home, Listings, Dashboard, Support, Settings
      return [
        { icon: Home, label: "Home", path: "/" },
        { icon: Package, label: "Listings", path: "/listings" },
        { icon: LayoutDashboard, label: "Dashboard", path: getDashboardPath(profile) },
        { icon: HeadphonesIcon, label: "Support", path: "#", isAction: true, action: () => setAiChatOpen(true) },
        { icon: Settings, label: "Settings", path: "/account-settings" },
      ];
    }

    if (accountType === "client") {
      // Client: Home, My Orders, Dashboard, Support, Settings
      return [
        { icon: Home, label: "Home", path: "/" },
        { icon: Package, label: "My Orders", path: "/client/dashboard?tab=orders" },
        { icon: LayoutDashboard, label: "Dashboard", path: "/client/dashboard" },
        { icon: HeadphonesIcon, label: "Support", path: "#", isAction: true, action: () => setAiChatOpen(true) },
        { icon: Settings, label: "Settings", path: "/account-settings" },
      ];
    }

    if (accountType === "child") {
      // Child: My Jobs, Settings
      return [
        { icon: Briefcase, label: "My Jobs", path: "/child/jobs" },
        { icon: Settings, label: "Settings", path: "/account-settings" },
      ];
    }

    if (accountType === "admin") {
      // Admin Account: Home, CRM, Settings
      return [
        { icon: Home, label: "Home", path: "/" },
        { icon: LayoutDashboard, label: "CRM", path: "/admin/crm" },
        { icon: Settings, label: "Settings", path: "/account-settings" },
      ];
    }

    if (accountType === "master" || profile?.is_master_admin) {
      // Admin/Master: Home, Dashboard, Admin Settings
      return [
        { icon: Home, label: "Home", path: "/" },
        { icon: LayoutDashboard, label: "Dashboard", path: "/admin/crm" },
        { icon: Settings, label: "Admin Settings", path: "/account-settings" },
      ];
    }

    // Default fallback
    return [
      { icon: Home, label: "Home", path: "/" },
      { icon: Settings, label: "Settings", path: "/account-settings" },
    ];
  };

  const navItems = getNavItems();
  const centerIndex = Math.floor(navItems.length / 2);
  const hasCenterItem = navItems.length % 2 === 1;

  const isActive = (path: string) => {
    if (path === "#") return false;
    if (path.includes("?")) {
      const [basePath] = path.split("?");
      return location.pathname === basePath;
    }
    return location.pathname === path;
  };

  return (
    <>
      {/* Mobile Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-slate-900 shadow-2xl z-50">
        {/* Shimmer line if no center item */}
        {!hasCenterItem && (
          <div 
            className="absolute top-0 left-0 right-0 h-0.5"
            style={{
              background: 'linear-gradient(90deg, transparent, rgba(192, 192, 192, 0.6), transparent)',
              animation: 'shimmer 3s ease-in-out infinite'
            }}
          />
        )}
        
        {/* Hump above center item */}
        {hasCenterItem && (
          <div className="absolute top-0 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-16 h-8 bg-slate-900 rounded-t-full border-t-2 border-slate-800 shadow-lg" />
        )}
        
        <div className="flex items-center justify-around h-24 px-2 pt-2">
          {navItems.map((item, index) => {
            const Icon = item.icon;
            const active = isActive(item.path);
            const isCenter = hasCenterItem && index === centerIndex;
            
            if (item.isAction && item.action) {
              return (
                <button
                  key={index}
                  onClick={item.action}
                  className={`flex flex-col items-center justify-center flex-1 h-full transition-all ${
                    active
                      ? "text-white"
                      : "text-slate-400 hover:text-white"
                  } ${isCenter ? "scale-110 -mt-2" : ""}`}
                >
                  <Icon className={`${isCenter ? "w-7 h-7" : "w-6 h-6"} mb-1 ${active ? "stroke-[2.5]" : ""}`} />
                  <span className={`text-xs font-medium ${active ? "font-semibold" : ""} ${isCenter ? "text-xs" : ""}`}>
                    {item.label}
                  </span>
                </button>
              );
            }

            return (
              <NavLink
                key={index}
                to={item.path}
                className={({ isActive: navIsActive }) =>
                  `flex flex-col items-center justify-center flex-1 h-full transition-all ${
                    navIsActive || active
                      ? "text-white"
                      : "text-slate-400 hover:text-white"
                  } ${isCenter ? "scale-110 -mt-2" : ""}`
                }
              >
                <Icon className={`${isCenter ? "w-7 h-7" : "w-6 h-6"} mb-1 ${active ? "stroke-[2.5]" : ""}`} />
                <span className={`text-xs font-medium ${active ? "font-semibold" : ""} ${isCenter ? "text-xs" : ""}`}>
                  {item.label}
                </span>
              </NavLink>
            );
          })}
        </div>
      </nav>

      {/* Spacer to prevent content from being hidden behind bottom nav */}
      <div className="md:hidden h-24" />

      {/* AI Chatbot - controlled by support button */}
      <AIChatbot 
        isOpen={aiChatOpen} 
        onOpen={() => setAiChatOpen(true)} 
        onClose={() => setAiChatOpen(false)}
        hideFloatingButton={true}
      />
    </>
  );
}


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
import { motion } from "framer-motion";

export default function MobileBottomNav() {
  const { user, profile } = useAuth();
  const location = useLocation();
  const [aiChatOpen, setAiChatOpen] = useState(false);

  // Determine which nav items to show based on user type
  const getNavItems = () => {
    if (!user) {
      // Logged out: Home, Search, Sign In, Settings
      return [
        { icon: Home, label: "Home", path: "/" },
        { icon: Search, label: "Search", path: "/search" },
        { icon: LogIn, label: "Sign In", path: "/signin" },
        { icon: Settings, label: "Settings", path: "/account-settings" },
      ];
    }

    const accountType = profile?.account_type;

    if (accountType === "vendor" || accountType === "corporate") {
      return [
        { icon: Home, label: "Home", path: "/" },
        { icon: Package, label: "Listings", path: "/listings" },
        { icon: LayoutDashboard, label: "Dashboard", path: getDashboardPath(profile) },
        { icon: HeadphonesIcon, label: "Support", path: "#", isAction: true, action: () => setAiChatOpen(true) },
        { icon: Settings, label: "Settings", path: "/account-settings" },
      ];
    }

    if (accountType === "client") {
      return [
        { icon: Home, label: "Home", path: "/" },
        { icon: Package, label: "Orders", path: "/client/dashboard?tab=orders" },
        { icon: LayoutDashboard, label: "Dashboard", path: "/client/dashboard" },
        { icon: HeadphonesIcon, label: "Support", path: "#", isAction: true, action: () => setAiChatOpen(true) },
        { icon: Settings, label: "Settings", path: "/account-settings" },
      ];
    }

    if (accountType === "child") {
      return [
        { icon: Home, label: "Home", path: "/" },
        { icon: Briefcase, label: "My Jobs", path: "/child/jobs" },
        { icon: HeadphonesIcon, label: "Support", path: "#", isAction: true, action: () => setAiChatOpen(true) },
        { icon: Settings, label: "Settings", path: "/account-settings" },
      ];
    }

    if (accountType === "admin" || accountType === "master" || profile?.is_master_admin) {
      return [
        { icon: Home, label: "Home", path: "/" },
        { icon: LayoutDashboard, label: "CRM", path: "/admin/crm" },
        { icon: HeadphonesIcon, label: "Support", path: "#", isAction: true, action: () => setAiChatOpen(true) },
        { icon: Settings, label: "Settings", path: "/account-settings" },
      ];
    }

    return [
      { icon: Home, label: "Home", path: "/" },
      { icon: Settings, label: "Settings", path: "/account-settings" },
    ];
  };

  const navItems = getNavItems();

  const isActive = (path: string) => {
    if (path === "#") return false;
    if (path.includes("?")) {
      const [basePath] = path.split("?");
      return location.pathname === basePath;
    }
    return location.pathname === path;
  };

  const handleNavClick = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      {/* Floating Mobile Navigation Bar */}
      <div className="md:hidden fixed bottom-6 left-0 right-0 px-4 z-50 pointer-events-none">
        <nav className="mx-auto max-w-lg bg-white/80 backdrop-blur-xl border border-slate-200/50 shadow-[0_8px_32px_rgba(0,0,0,0.12)] rounded-[24px] pointer-events-auto overflow-hidden">
          <div className="flex items-center justify-around h-20 px-2 relative">
            {navItems.map((item, index) => {
              const Icon = item.icon;
              const active = isActive(item.path);
              
              const content = (
                <>
                  <div className="relative pt-1">
                    {active && (
                      <motion.div 
                        layoutId="nav-indicator"
                        className="absolute -top-1 left-1/2 -translate-x-1/2 w-1 h-1 bg-blue-600 rounded-full"
                        transition={{ type: "spring", stiffness: 380, damping: 30 }}
                      />
                    )}
                    <Icon className={`w-6 h-6 mb-1 transition-all duration-300 ${active ? "text-blue-600 stroke-[2.5]" : "text-slate-500"}`} />
                  </div>
                  <span className={`text-[10px] font-medium transition-colors duration-300 ${active ? "text-blue-600 font-bold" : "text-slate-500"}`}>
                    {item.label}
                  </span>
                </>
              );

              if (item.isAction && item.action) {
                return (
                  <button
                    key={index}
                    onClick={() => {
                      item.action!();
                      handleNavClick();
                    }}
                    className="flex flex-col items-center justify-center flex-1 h-full py-2 outline-none"
                  >
                    {content}
                  </button>
                );
              }

              return (
                <NavLink
                  key={index}
                  to={item.path}
                  onClick={handleNavClick}
                  className="flex flex-col items-center justify-center flex-1 h-full py-2 outline-none"
                >
                  {content}
                </NavLink>
              );
            })}
          </div>
        </nav>
      </div>

      {/* Spacer to prevent content from being hidden behind bottom nav */}
      <div className="md:hidden h-28" />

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


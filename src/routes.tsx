// src/router.tsx
import React from "react";
import { createBrowserRouter, useNavigate, useParams, Navigate } from "react-router-dom";
import BrandedErrorElement from "./components/BrandedErrorElement";

// Layouts
import AppLayout from "./layouts/AppLayout";
import DashboardLayout from "./layouts/DashboardLayout";

// Protected
import ProtectedRoute from "./components/ProtectedRoute";
import { useAuth } from "./contexts/AuthContext";
import { getDashboardPath } from "./utils/dashboardUtils";

// Public Pages
import HomeWrapper from "./components/HomeWrapper";
import AboutPage from "./components/AboutPage";
import HowItWorksPage from "./components/HowItWorksPage";
import CareersPage from "./components/CareersPage";
import VacancyDetail from "./components/VacancyDetail";
import Contact from "./components/Contact";
import HelpdeskPage from "./components/HelpdeskPage";
import HelpdeskArticle from "./components/HelpdeskArticle";

// Auth
import AuthLayout from "./components/AuthLayout";
import SignInPage from "./components/auth/SignInPage";
import SignUpPage from "./components/auth/SignUpPage";
import ForgotPasswordPage from "./components/auth/ForgotPasswordPage";
import ResetPasswordPage from "./components/auth/ResetPasswordPage";
import VerifyEmailPage from "./components/auth/VerifyEmailPage";
import EmailConfirmedPage from "./components/auth/EmailConfirmedPage";

// Marketplace
import MyListings from "./components/MyListings";
import ListingDetail from "./components/ListingDetail";
import SearchResults from "./components/SearchResults";
import CreateListing from "./components/CreateListing";
import EditListing from "./components/EditListing";
import Checkout from "./components/Checkout";
import CheckoutHire from "./components/CheckoutHire";

// Dashboards
import Dashboard from "./components/Dashboard";
import ClientDashboard from "./components/ClientDashboard";
import CorporateDashboard from "./components/CorporateDashboard";
import MyJobs from "./components/MyJobs";
import VendorProfile from "./components/VendorProfile";
import AccountSettings from "./components/AccountSettings";
import UpgradePage from "./components/UpgradePage";

// Admin
import AdminDashboard from "./components/AdminDashboard";
import AdminListings from "./components/AdminListings";
import AdminProfiles from "./components/AdminProfiles";
import AdminCRM from "./components/AdminCRM";

// Legal
import {
  TermsPage,
  PrivacyPage,
  CookiePolicyPage,
  AcceptableUsePage,
} from "./components/LegalPages";

// Investors & Team
import InvestorsPage from "./components/InvestorsPage";
import HyroTeamLoginPage from "./components/HyroTeamLoginPage";
import PartnersPage from "./components/PartnersPage";

/* ------------------------------
   404 Not Found
------------------------------- */
function NotFound() {
  const navigate = useNavigate();
  
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <div className="text-center">
        <h1 className="text-4xl font-bold text-slate-900 mb-4">404 - Page Not Found</h1>
        <p className="text-slate-600 mb-6">The page you're looking for doesn't exist.</p>
        <button 
          onClick={() => navigate('/')} 
          className="px-6 py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors"
        >
          Go Home
        </button>
      </div>
    </div>
  );
}

/* ------------------------------
   ROLE REDIRECT
------------------------------- */
function RoleRedirect() {
  const { user, profile, loading } = useAuth();
  const navigate = useNavigate();

  React.useEffect(() => {
    if (loading) return;
    if (!user) return navigate("/signin");
    if (!profile) return navigate("/");

    navigate(getDashboardPath(profile), { replace: true });
  }, [user, profile, loading, navigate]);

  return null;
}

/* ------------------------------
   CREATE LISTING MODAL
------------------------------- */
function CreateListingModalWrapper() {
  const navigate = useNavigate();
  const { listingId } = useParams();

  const handleClose = () => {
    // Clear draft if not editing (creating new listing)
    if (!listingId) {
      localStorage.removeItem('createListing_draft');
      sessionStorage.setItem('createListing_cancelled', 'true');
    }
    // Navigate to listings page instead of going back to avoid redirect issues
    // This is safer than navigate(-1) which can cause 301 errors if there's no history
    navigate('/listings', { replace: true });
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-4xl max-h-[90vh] flex flex-col relative shadow-2xl">
        <div className="flex-shrink-0 p-4 sm:p-6 border-b border-slate-200">
          <div className="flex items-center justify-between">
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
              {listingId ? 'Edit Listing' : 'Create New Listing'}
            </h2>
        <button
          onClick={handleClose}
              className="text-gray-500 hover:text-gray-700 p-2 hover:bg-slate-100 rounded-lg transition-colors"
              aria-label="Close"
        >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
        </button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <CreateListing editingId={listingId || null} onNavigate={handleClose} inModal={true} />
        </div>
      </div>
    </div>
  );
}

/* ------------------------------
   COUNTRY CODE REDIRECT COMPONENT
------------------------------- */
function CountryCodeRedirect() {
  return <Navigate to="/" replace />;
}

/* ------------------------------
   FINAL ROUTER
------------------------------- */
export const router = createBrowserRouter([
  /* PUBLIC SECTION */
  {
    path: "/",
    element: <AppLayout />,
    errorElement: <BrandedErrorElement />,
    children: [
      { index: true, element: <HomeWrapper /> },
      { path: "about", element: <AboutPage /> },
      { path: "how-it-works", element: <HowItWorksPage /> },
      { path: "careers", element: <CareersPage /> },
      { path: "careers/:vacancyId", element: <VacancyDetail /> },
      { path: "contact", element: <Contact /> },
      { path: "helpdesk", element: <HelpdeskPage /> },
      { path: "helpdesk/:slug", element: <HelpdeskArticle /> },

      // Auth
      { path: "signin", element: <AuthLayout><SignInPage /></AuthLayout> },
      { path: "signup", element: <AuthLayout><SignUpPage /></AuthLayout> },
      { path: "forgot-password", element: <AuthLayout><ForgotPasswordPage /></AuthLayout> },
      { path: "reset-password", element: <AuthLayout><ResetPasswordPage /></AuthLayout> },
      { path: "verify-email", element: <AuthLayout><VerifyEmailPage /></AuthLayout> },
      { path: "email-confirmed", element: <EmailConfirmedPage /> },

      // Marketplace Public
      { path: "search", element: <SearchResults /> },
      { path: "listing/:slug", element: <ListingDetail /> }, // NEW slug-based route
      { path: "listings/:listingId", element: <ListingDetail /> }, // KEEP for backward compatibility
      { path: "vacancy/:slug", element: <VacancyDetail /> }, // NEW slug-based route
      { path: "careers/:vacancyId", element: <VacancyDetail /> }, // KEEP for backward compatibility
      { path: "vendor/:vendorId", element: <VendorProfile /> }, // PUBLIC vendor profiles (supports both UUID and slugified name)

      // Legal
      { path: "terms", element: <TermsPage /> },
      { path: "privacy", element: <PrivacyPage /> },
      { path: "cookies", element: <CookiePolicyPage /> },
      { path: "acceptable-use", element: <AcceptableUsePage /> },

      // Investors & Team
      { path: "investors", element: <InvestorsPage /> },
      { path: "hyro-team", element: <HyroTeamLoginPage /> },
      { path: "partners", element: <PartnersPage /> },

      // Country code redirects - catch any 2-letter paths that look like country codes
      // This must come before the catch-all "*" route
      { path: ":countryCode", element: <CountryCodeRedirect /> },

      { path: "*", element: <NotFound /> },
    ],
  },

  /* POST-AUTH REDIRECT */
  {
    path: "/redirect",
    element: (
      <ProtectedRoute>
        <RoleRedirect />
      </ProtectedRoute>
    ),
    errorElement: <BrandedErrorElement />,
  },

  /* DASHBOARD / AUTHENTICATED SECTION */
  {
    path: "/",
    element: (
      <ProtectedRoute>
        <DashboardLayout />
      </ProtectedRoute>
    ),
    errorElement: <BrandedErrorElement />,
    children: [
      { path: "dashboard", element: <Dashboard /> },
      { path: "vendor/dashboard", element: <Dashboard /> },
      { path: "client/dashboard", element: <ClientDashboard /> },
      { path: "corporate/dashboard", element: <CorporateDashboard /> },
      { path: "child/dashboard", element: <MyJobs /> },

      // My listings (authenticated users only)
      { path: "listings", element: <MyListings /> },
      { path: "listings/create", element: <CreateListingModalWrapper /> },
      { path: "listings/:id/edit", element: <EditListing /> },

      // Jobs
      { path: "child/jobs", element: <MyJobs /> },

      // Checkout
      { path: "checkout", element: <Checkout /> },
      { path: "checkout-hire", element: <CheckoutHire /> },

      // Account settings
      { path: "account-settings", element: <AccountSettings /> },

      // Upgrade
      { path: "upgrade", element: <UpgradePage /> },

      // Admin
      { path: "admin/crm", element: <AdminCRM /> },
      { path: "admin/dashboard", element: <AdminDashboard /> },
      { path: "admin/listings", element: <AdminListings /> },
      { path: "admin/profiles", element: <AdminProfiles /> },

      { path: "*", element: <NotFound /> },
    ],
  },
]);
import { useState, useEffect } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { Link, useNavigate, useLocation } from "react-router-dom";
import BrandedLoader from "../BrandedLoader";

export default function SignInPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { signIn, profile } = useAuth();
  
  // Get the intended destination from location state (set by ProtectedRoute)
  const from = (location.state as any)?.from?.pathname || null;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Redirect logic after login
  function redirectByRole(profile: any) {
    if (!profile) return;

    // If user was trying to access a specific page (like checkout), redirect there first
    // Include search params if they exist
    if (from && from !== "/signin" && from !== "/signup") {
      const fullPath = (location.state as any)?.from?.pathname + ((location.state as any)?.from?.search || '') || from;
      navigate(fullPath, { replace: true });
      return;
    }

    // Otherwise, redirect to appropriate dashboard based on role
    if (profile.is_master_admin) {
      navigate("/admin/crm");
      return;
    }

    switch (profile.account_type) {
      case "client":
        navigate("/client/dashboard");
        break;
      case "vendor":
        navigate("/vendor/dashboard");
        break;
      case "corporate":
        navigate("/corporate/dashboard");
        break;
      case "child":
        navigate("/child/dashboard");
        break;
      default:
        navigate("/dashboard");
    }
  }

  // Watch for profile updates and redirect automatically
  useEffect(() => {
    if (profile) {
      redirectByRole(profile);
    }
  }, [profile, from]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const { error } = await signIn(email, password);

      if (error) {
        // Check if error is due to unconfirmed email
        const errorMessage = error.message?.toLowerCase() || "";
        const isUnconfirmedEmail = 
          errorMessage.includes("email not confirmed") ||
          errorMessage.includes("email_not_confirmed") ||
          errorMessage.includes("not confirmed") ||
          error.code === "email_not_confirmed";
        
        if (isUnconfirmedEmail) {
          // Redirect to verify email page with email parameter and auto-resend
          navigate(`/verify-email?email=${encodeURIComponent(email)}&autoResend=true`);
          return;
        }
        
        setError(error.message || "Sign in failed");
      }
      // no manual redirect here
    } catch (err: any) {
      setError(err?.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full">
      <div className="flex flex-col gap-1.5 sm:gap-1 mb-4 sm:mb-6">
        <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-slate-900 leading-tight">
          Welcome back
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
          Sign in to your Hyro account to manage rentals and bookings.
        </p>
      </div>

      {error && (
        <div className="mt-3 sm:mt-4 p-3 sm:p-4 bg-red-50 text-red-700 rounded-lg text-xs sm:text-sm">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 sm:mt-6 space-y-4 sm:space-y-5">
        <label className="block">
          <span className="text-sm sm:text-base font-medium text-slate-700 mb-1.5 sm:mb-2 block">Email</span>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
            className="w-full px-4 py-3.5 sm:py-3 text-base sm:text-base rounded-lg border-2 border-slate-200 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
          />
        </label>

        <label className="block">
          <div className="flex justify-between items-center mb-1.5 sm:mb-2">
            <span className="text-sm sm:text-base font-medium text-slate-700">Password</span>
            <Link to="/forgot-password" className="text-xs sm:text-sm text-blue-600 font-medium active:text-blue-700">
              Forgot?
            </Link>
          </div>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="w-full px-4 py-3.5 sm:py-3 text-base sm:text-base rounded-lg border-2 border-slate-200 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
          />
        </label>

        <button
          type="submit"
          disabled={loading}
          className="mt-2 w-full py-3.5 sm:py-3 rounded-lg text-base sm:text-base font-semibold flex items-center justify-center gap-3 bg-gradient-to-r from-blue-600 to-cyan-500 active:from-blue-700 active:to-cyan-600 md:hover:from-blue-700 md:hover:to-cyan-600 transition-all shadow-lg active:shadow-md active:scale-[0.98]"
        >
          {loading ? (
            <>
              <BrandedLoader show={true} message="Signing in..." />
              Sign In
            </>
          ) : "Sign In"}
        </button>
      </form>

      <div className="mt-5 sm:mt-6 text-center">
        <p className="text-xs sm:text-sm text-slate-600">
          New to Hyro?{" "}
          <Link to="/signup" className="text-blue-600 font-medium active:text-blue-700">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
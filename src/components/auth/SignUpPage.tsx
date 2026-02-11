import { useState, useRef, useEffect } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { useLocale } from "../../contexts/LocaleContext";
import { useNavigate, useLocation } from "react-router-dom";
import BrandedLoader from "../BrandedLoader";
import { supabase } from "../../lib/supabase";
import LocationAutocomplete from "../LocationAutocomplete";
import { usePageTitle } from "../../hooks/usePageTitle";

export default function SignUpPage() {
  usePageTitle('Sign Up');
  const navigate = useNavigate();
  const location = useLocation();
  const { signUp } = useAuth();
  const { country: defaultCountry } = useLocale();
  
  // Get the intended destination from location state (set by ProtectedRoute)
  const from = (location.state as any)?.from?.pathname || null;
  
  // Store intended destination for after email verification
  useEffect(() => {
    if (from && from !== "/signin" && from !== "/signup") {
      // Store the full path including search params (e.g., /checkout?listingId=...&start=...&end=...)
      const fullPath = (location.state as any)?.from?.pathname + (location.state as any)?.from?.search || from;
      localStorage.setItem("auth_redirect_after_verify", fullPath);
    }
  }, [from, location.state]);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [confirmEmail, setConfirmEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [accountType, setAccountType] = useState<"vendor" | "client">("client");
  const [step, setStep] = useState<1 | 2>(1); // Step 1: Basic info, Step 2: Vendor details
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  
  // Vendor details (Step 2)
  const [businessName, setBusinessName] = useState("");
  const [businessAddress, setBusinessAddress] = useState("");
  const [businessAddressLat, setBusinessAddressLat] = useState<number | undefined>();
  const [businessAddressLng, setBusinessAddressLng] = useState<number | undefined>();
  const [isVatRegistered, setIsVatRegistered] = useState(false);
  const [vatRegistrationNumber, setVatRegistrationNumber] = useState("");
  const [companyNumber, setCompanyNumber] = useState("");

  // Check if emails match
  const emailsMatch = email && confirmEmail && email === confirmEmail;
  const emailsMismatch = email && confirmEmail && email !== confirmEmail;

  // Check if passwords match
  const passwordsMatch = password && confirmPassword && password === confirmPassword;
  const passwordsMismatch = password && confirmPassword && password !== confirmPassword;

  const handleStep1Next = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    
    // Validate email match
    if (email !== confirmEmail) {
      setError("Email addresses do not match");
      return;
    }
    
    // Validate password match
    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    
    // If vendor, go to step 2, otherwise proceed with signup
    if (accountType === "vendor") {
      setStep(2);
    } else {
      handleSubmit(e);
    }
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError("");
    
    // Validate email match
    if (email !== confirmEmail) {
      setError("Email addresses do not match");
      return;
    }
    
    // Validate password match
    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    
    // Validate vendor details if vendor
    if (accountType === "vendor") {
      if (!businessName.trim()) {
        setError("Business name is required");
        return;
      }
      if (!businessAddress.trim()) {
        setError("Business address is required");
        return;
      }
      if (isVatRegistered && !vatRegistrationNumber.trim()) {
        setError("VAT registration number is required if VAT registered");
        return;
      }
    }
    
    setLoading(true);
    console.log("SignUpPage: Starting signup, loading set to true");

    // Safety timeout - force clear loading after 30 seconds
    // This is a fallback in case the request truly hangs
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => {
      console.warn("SignUpPage: Safety timeout reached after 30 seconds");
      setLoading(false);
      setError("Request is taking longer than expected. Your account may have been created. Please check your email for a confirmation link or try signing in.");
    }, 30000);

    try {
      console.log("SignUpPage: Calling signUp with:", { email, accountType });
      
      // Wait for signup to complete - don't cut it off early
      // The account must be created before we navigate
      const metadata: Record<string, any> = {
        fullName,
        account_type: accountType,
        country: defaultCountry?.code || "GB",
      };
      
      // Add vendor details if vendor
      if (accountType === "vendor") {
        metadata.business_name = businessName;
        metadata.business_address = businessAddress;
        metadata.is_vat_registered = isVatRegistered;
        if (isVatRegistered) {
          metadata.vat_registration_number = vatRegistrationNumber;
        }
        if (companyNumber.trim()) {
          metadata.company_number = companyNumber;
        }
      }
      
      const result = await signUp(email, password, metadata);
      
      // After signup, update profile with vendor details if vendor
      // Note: The trigger should have already created the profile with vendor details from metadata
      // This is a backup update in case the trigger didn't extract everything
      if (accountType === "vendor" && result?.data?.user) {
        // Wait a moment for the trigger to complete
        await new Promise(resolve => setTimeout(resolve, 500));
        
        // Try to update profile, but don't fail if it doesn't exist yet
        const { error: updateError } = await supabase
          .from("profiles")
          .update({
            account_type: "vendor",
            is_business: true,
            business_name: businessName,
            business_address: businessAddress,
            business_address_lat: businessAddressLat,
            business_address_lng: businessAddressLng,
            is_vat_registered: isVatRegistered,
            vat_registration_number: isVatRegistered ? vatRegistrationNumber : null,
            company_number: companyNumber.trim() || null,
          })
          .eq("id", result.data.user.id);
        
        if (updateError) {
          console.warn("Error updating vendor profile (may have been set by trigger):", updateError);
          // Don't fail signup if profile update fails - trigger should have handled it
        } else {
          console.log("Vendor profile details updated successfully");
        }
      }
      
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
      console.log("SignUpPage: signUp returned, clearing loading");
      // Always clear loading first
      setLoading(false);
      
      // Log full result for debugging
      console.log("SignUpPage: Full result:", JSON.stringify(result, null, 2));
      
      const { data, error } = result || {};
      
      console.log("Signup result:", { 
        hasData: !!data, 
        hasUser: !!data?.user,
        hasError: !!error,
        errorType: typeof error,
        errorKeys: error ? Object.keys(error) : [],
        errorMessage: error?.message 
      });
      
      // Check if we have a user - this means account was created
      if (data?.user) {
        console.log("Signup successful - user created:", data.user.id);
        // Account was created successfully - navigate to verify-email with email param
        navigate(`/verify-email?email=${encodeURIComponent(data.user.email || email)}`);
        return;
      }
      
      // Check if there's a real error with actual content
      const hasRealError = error && (
        error.message || 
        (typeof error === 'string' && error.length > 0) ||
        (typeof error === 'object' && Object.keys(error).length > 0 && !error.message)
      );
      
      // Special handling for timeout and network errors
      const isTimeoutError = error?.isTimeout || 
                            error?.is504 ||
                            error?.message?.includes('timeout') || 
                            error?.message?.includes('timed out') ||
                            error?.message?.includes('Connection timeout') ||
                            error?.message?.includes('504') ||
                            error?.message?.includes('upstream request timeout');
      
      const isNetworkError = error?.isNetworkError ||
                            error?.message?.includes('Failed to fetch') ||
                            error?.message?.includes('NetworkError') ||
                            error?.message?.includes('Network error');
      
      // Check for duplicate user error
      const isDuplicateUser = error?.message?.toLowerCase().includes('user already registered') ||
                             error?.message?.toLowerCase().includes('already registered') ||
                             error?.message?.toLowerCase().includes('email already exists') ||
                             error?.message?.toLowerCase().includes('user already exists') ||
                             error?.message?.toLowerCase().includes('already exists');
      
      if (isDuplicateUser) {
        setError("An account with this email already exists. Please sign in instead.");
        return;
      }
      
      if (hasRealError && !isTimeoutError && !isNetworkError) {
        console.error("Signup error detected:", error);
        const errorMsg = typeof error === 'string' 
          ? error 
          : (error?.message || JSON.stringify(error) || "Sign up failed");
        setError(errorMsg);
        return;
      }
      
      // For 504/timeout errors, navigate anyway since account might be created
      if (isTimeoutError) {
        console.warn("504/Timeout error - navigating to verify-email page anyway");
        // Navigate immediately with email parameter so user can resend if needed
        navigate(`/verify-email?email=${encodeURIComponent(email)}`);
        return;
      }
      
      // For network errors, show helpful message
      if (isNetworkError) {
        console.error("Network error - account creation may have failed");
        setError(error?.message || "Network error. Please check your internet connection and try again.");
        return;
      }
      
      // No user and no error - this shouldn't happen, but show error
      console.error("Signup completed but no user created and no error");
      setError("Sign up completed but account may not have been created. Please try again.");
      
    } catch (err: any) {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
      console.error("Signup exception:", err);
      setLoading(false);
      setError(err?.message || err?.toString() || "Something went wrong");
    }
  };

  const handleBusinessAddressChange = (address: string, lat?: number, lng?: number) => {
    setBusinessAddress(address);
    if (lat && lng) {
      setBusinessAddressLat(lat);
      setBusinessAddressLng(lng);
    }
  };

  return (
    <div className="w-full">
      <div className="flex flex-col gap-1.5 sm:gap-1 mb-4 sm:mb-6">
        <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-slate-900 leading-tight">
          {step === 1 ? "Create your account" : "Business details"}
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
          {step === 1 ? "Start listing and booking equipment with Hyro." : "Please provide your business information."}
        </p>
      </div>

      {error && <div className="mt-3 sm:mt-4 p-3 sm:p-4 bg-red-50 text-red-700 rounded-lg text-xs sm:text-sm">{error}</div>}

      {step === 1 ? (
        <form onSubmit={handleStep1Next} className="mt-5 sm:mt-6 space-y-4 sm:space-y-5">
        <div>
          <label className="text-sm sm:text-base font-medium text-slate-700 mb-1.5 sm:mb-2 block">Full name</label>
          <input value={fullName} onChange={(e) => setFullName(e.target.value)} required className="w-full px-4 py-3.5 sm:py-3 text-base sm:text-base rounded-lg border-2 border-slate-200 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-3">
          <div>
            <label className="text-sm sm:text-base font-medium text-slate-700 mb-1.5 sm:mb-2 block">Email</label>
            <input 
              type="email" 
              value={email} 
              onChange={(e) => setEmail(e.target.value)} 
              required 
              className={`w-full px-4 py-3.5 sm:py-3 text-base sm:text-base rounded-lg border-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all ${
                emailsMismatch ? 'border-red-300 focus:border-red-500 focus:ring-red-500' : 'border-slate-200'
              }`} 
            />
            {emailsMatch && (
              <p className="text-xs text-green-600 mt-1">✓ Emails match</p>
            )}
            {emailsMismatch && (
              <p className="text-xs text-red-600 mt-1">✗ Emails do not match</p>
            )}
          </div>
        <div>
            <label className="text-sm sm:text-base font-medium text-slate-700 mb-1.5 sm:mb-2 block">Confirm Email</label>
            <input 
              type="email" 
              value={confirmEmail} 
              onChange={(e) => setConfirmEmail(e.target.value)} 
              required 
              className={`w-full px-4 py-3.5 sm:py-3 text-base sm:text-base rounded-lg border-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all ${
                emailsMismatch ? 'border-red-300 focus:border-red-500 focus:ring-red-500' : 'border-slate-200'
              }`} 
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-3">
          <div>
            <label className="text-sm sm:text-base font-medium text-slate-700 mb-1.5 sm:mb-2 block">Password</label>
            <input 
              type="password" 
              placeholder="Password" 
              value={password} 
              onChange={(e)=>setPassword(e.target.value)} 
              required 
              className={`w-full px-4 py-3.5 sm:py-3 text-base sm:text-base rounded-lg border-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all ${
                passwordsMismatch ? 'border-red-300 focus:border-red-500 focus:ring-red-500' : 'border-slate-200'
              }`} 
            />
            {passwordsMatch && (
              <p className="text-xs text-green-600 mt-1">✓ Passwords match</p>
            )}
            {passwordsMismatch && (
              <p className="text-xs text-red-600 mt-1">✗ Passwords do not match</p>
            )}
          </div>
          <div>
            <label className="text-sm sm:text-base font-medium text-slate-700 mb-1.5 sm:mb-2 block">Confirm password</label>
            <input 
              type="password" 
              placeholder="Confirm password" 
              value={confirmPassword} 
              onChange={(e)=>setConfirmPassword(e.target.value)} 
              required 
              className={`w-full px-4 py-3.5 sm:py-3 text-base sm:text-base rounded-lg border-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all ${
                passwordsMismatch ? 'border-red-300 focus:border-red-500 focus:ring-red-500' : 'border-slate-200'
              }`} 
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-3 mt-2">
          <label className="text-sm sm:text-base font-medium text-slate-700">Account type</label>
          <select value={accountType} onChange={(e)=>setAccountType(e.target.value as any)} className="w-full sm:w-auto sm:ml-auto px-4 py-3 sm:py-2 text-base sm:text-sm border-2 border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all">
            <option value="client">Client</option>
            <option value="vendor">Vendor</option>
          </select>
        </div>

        <button type="submit" disabled={loading} className="mt-2 w-full py-3.5 sm:py-3 rounded-lg text-base sm:text-base font-semibold text-white bg-gradient-to-r from-blue-600 to-cyan-500 active:from-blue-700 active:to-cyan-600 md:hover:from-blue-700 md:hover:to-cyan-600 flex items-center justify-center gap-3 shadow-lg active:shadow-md active:scale-[0.98] transition-all">
          {accountType === "vendor" ? "Next" : (loading ? (
            <>
              <BrandedLoader show={true} message="Creating account..." />
              Create account
            </>
          ) : "Create account")}
        </button>
      </form>
      ) : (
        <form onSubmit={handleSubmit} className="mt-5 sm:mt-6 space-y-4 sm:space-y-5">
          <div>
            <label className="text-sm sm:text-base font-medium text-slate-700 mb-1.5 sm:mb-2 block">
              Business Name <span className="text-red-500">*</span>
            </label>
            <input 
              value={businessName} 
              onChange={(e) => setBusinessName(e.target.value)} 
              required 
              className="w-full px-4 py-3.5 sm:py-3 text-base sm:text-base rounded-lg border-2 border-slate-200 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all" 
            />
          </div>

          <div>
            <label className="text-sm sm:text-base font-medium text-slate-700 mb-1.5 sm:mb-2 block">
              Business Address <span className="text-red-500">*</span>
            </label>
            <LocationAutocomplete
              value={businessAddress}
              onChange={handleBusinessAddressChange}
              placeholder="Enter business address"
              required
              className="w-full"
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="vat-registered"
              checked={isVatRegistered}
              onChange={(e) => setIsVatRegistered(e.target.checked)}
              className="w-4 h-4 text-blue-600 border-slate-300 rounded focus:ring-blue-500"
            />
            <label htmlFor="vat-registered" className="text-sm sm:text-base font-medium text-slate-700">
              Is your business VAT registered?
            </label>
          </div>

          {isVatRegistered && (
            <div>
              <label className="text-sm sm:text-base font-medium text-slate-700 mb-1.5 sm:mb-2 block">
                VAT Registration Number <span className="text-red-500">*</span>
              </label>
              <input 
                value={vatRegistrationNumber} 
                onChange={(e) => setVatRegistrationNumber(e.target.value)} 
                required={isVatRegistered}
                placeholder="e.g., GB123456789"
                className="w-full px-4 py-3.5 sm:py-3 text-base sm:text-base rounded-lg border-2 border-slate-200 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all" 
              />
            </div>
          )}

          <div>
            <label className="text-sm sm:text-base font-medium text-slate-700 mb-1.5 sm:mb-2 block">
              Company Number (if Ltd company)
            </label>
            <input 
              value={companyNumber} 
              onChange={(e) => setCompanyNumber(e.target.value)} 
              placeholder="Optional"
              className="w-full px-4 py-3.5 sm:py-3 text-base sm:text-base rounded-lg border-2 border-slate-200 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all" 
            />
          </div>

          <div className="flex gap-3">
            <button 
              type="button"
              onClick={() => setStep(1)}
              className="flex-1 py-3.5 sm:py-3 rounded-lg text-base sm:text-base font-semibold text-slate-700 bg-slate-100 active:bg-slate-200 md:hover:bg-slate-200 transition-all"
            >
              Back
            </button>
            <button 
              type="submit" 
              disabled={loading} 
              className="flex-1 py-3.5 sm:py-3 rounded-lg text-base sm:text-base font-semibold text-white bg-gradient-to-r from-blue-600 to-cyan-500 active:from-blue-700 active:to-cyan-600 md:hover:from-blue-700 md:hover:to-cyan-600 flex items-center justify-center gap-3 shadow-lg active:shadow-md active:scale-[0.98] transition-all"
            >
              {loading ? (
                <>
                  <BrandedLoader show={true} message="Creating account..." />
                  Create account
                </>
              ) : "Create account"}
            </button>
          </div>
        </form>
      )}

      <div className="mt-5 sm:mt-6 text-xs sm:text-sm text-slate-600 text-center sm:text-left">
        Already have an account? <a className="text-blue-600 font-medium active:text-blue-700" href="/signin">Sign in</a>
      </div>
    </div>
  );
}
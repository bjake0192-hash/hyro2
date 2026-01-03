import { useState, useEffect } from "react";
import { supabase } from "../../lib/supabase";
import { useSearchParams, useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { usePageTitle } from "../../hooks/usePageTitle";

export default function VerifyEmailPage() {
  usePageTitle('Verify Email');
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("");
  const [email, setEmail] = useState("");
  const [searchParams] = useSearchParams();
  
  // Handle email confirmation callback from Supabase (hash fragments)
  useEffect(() => {
    const handleEmailConfirmation = async () => {
      // Check for hash fragments in URL (Supabase email confirmation)
      const hashParams = new URLSearchParams(window.location.hash.substring(1));
      const accessToken = hashParams.get('access_token');
      const type = hashParams.get('type');
      
      if (accessToken && type === 'signup') {
        // User just confirmed email via link - exchange token for session
        try {
          const { data, error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: hashParams.get('refresh_token') || '',
          });
          
          if (error) {
            console.error('Error setting session:', error);
          } else if (data?.user) {
            // Session set successfully, reload user and profile
            // The auth state change will trigger the redirect below
            console.log('Email confirmed successfully');
            
            // Clean up hash fragments from URL (replace current history entry)
            window.history.replaceState(null, '', window.location.pathname + window.location.search);
          }
        } catch (err) {
          console.error('Error handling email confirmation:', err);
        }
      }
    };
    
    handleEmailConfirmation();
  }, []);
  
  // Check if user is verified and redirect to email confirmed page
  useEffect(() => {
    if (user && profile && user.email_confirmed_at) {
      // Check if this is a fresh confirmation (from hash fragments)
      const hashParams = new URLSearchParams(window.location.hash.substring(1));
      const accessToken = hashParams.get('access_token');
      const type = hashParams.get('type');
      
      // If user just confirmed via email link, redirect to email confirmed page
      if (accessToken && type === 'signup') {
        // Small delay to ensure session is set
        setTimeout(() => {
          navigate("/email-confirmed", { replace: true });
        }, 500);
        return;
      }
      
      // Check for stored redirect location
      const redirectPath = localStorage.getItem("auth_redirect_after_verify");
      if (redirectPath) {
        localStorage.removeItem("auth_redirect_after_verify");
        // Use window.location to replace current page (prevents new tab)
        window.location.href = redirectPath;
        return;
      }
      
      // Otherwise redirect to email confirmed page
      navigate("/email-confirmed", { replace: true });
    }
  }, [user, profile, navigate]);

  const handleResend = async (emailToResend?: string) => {
    setLoading(true);
    setStatus("");

    try {
      // Use provided email, or get from state, or try to get from user
      let emailToUse = emailToResend || email;
      if (!emailToUse) {
        const { data: userData } = await supabase.auth.getUser();
        emailToUse = userData?.user?.email || "";
      }

      if (!emailToUse) {
        setStatus("Please enter your email address below to resend the confirmation email.");
        setLoading(false);
        return;
      }

      // First, try to fix orphaned user (user exists but profile doesn't)
      try {
        const { data: fixData, error: fixError } = await supabase.functions.invoke('fix-orphaned-user', {
          body: { email: emailToUse }
        });
        
        if (!fixError && fixData?.success) {
          if (fixData.userDeleted) {
            setStatus("Account cleaned up. Please try signing up again.");
            setLoading(false);
            return;
          } else if (fixData.profileRecreated) {
            setStatus("Profile restored. Please try signing in instead.");
            setLoading(false);
            return;
          }
        }
      } catch (fixErr) {
        console.error('Error fixing orphaned user:', fixErr);
        // Continue to try resending email anyway
      }

      const { error } = await supabase.auth.resend({
        type: "signup", // indicates resend confirmation
        email: emailToUse
      });

      if (error) {
        // If user already exists, that's actually good - account was created
        if (error.message?.includes('already registered') || error.message?.includes('User already registered')) {
          setStatus("Your account already exists! Please check your email for the confirmation link, or try signing in.");
        } else {
          setStatus("Failed to resend email: " + (error.message || "Try again."));
        }
      } else {
        setStatus("Verification email sent! Please check your inbox.");
      }
    } catch (err: any) {
      setStatus("Failed to resend email. Please try again.");
    }
    
    setLoading(false);
  };

  // Get email from URL params if available (from signup redirect)
  useEffect(() => {
    const emailParam = searchParams.get('email');
    const autoResend = searchParams.get('autoResend') === 'true';
    
    if (emailParam) {
      setEmail(emailParam);
      
      // Auto-resend if requested (e.g., from sign-in page)
      if (autoResend) {
        // Small delay to ensure email state is set
        setTimeout(() => {
          handleResend(emailParam);
        }, 500);
      }
    } else {
      // Try to get email from current user session
      supabase.auth.getUser().then(({ data }) => {
        if (data?.user?.email) {
          setEmail(data.user.email);
        }
      });
    }
  }, [searchParams]);

  return (
    <div className="max-w-lg mx-auto text-center mt-16 px-6">
      <h1 className="text-3xl font-bold text-slate-900">Verify your email</h1>

      <p className="text-slate-600 mt-3 leading-relaxed">
        {email 
          ? `We've sent a confirmation link to ${email}.`
          : "We've sent a confirmation link to your inbox."
        }
        <br />
        Click the link to activate your account and start using Hyro.
      </p>
      
      <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
        <p className="text-sm text-blue-800">
          <strong>Note:</strong> The confirmation email may take a few moments to arrive. 
          Please check your spam folder if you don't see it within 5 minutes.
        </p>
      </div>

      {!email && (
        <div className="mt-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
          <p className="text-sm text-yellow-800">
            <strong>Didn't receive an email?</strong> Enter your email below and click "Resend verification email" to receive a new confirmation link.
          </p>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Enter your email address"
            className="mt-2 w-full px-4 py-2 border border-yellow-300 rounded-lg focus:ring-2 focus:ring-yellow-500"
          />
        </div>
      )}

      <div className="mt-8">
        <button
          onClick={handleResend}
          disabled={loading}
          className="px-6 py-3 rounded-lg text-white bg-gradient-to-r from-blue-600 to-cyan-500 font-medium w-full md:w-auto"
        >
          {loading ? "Sending..." : "Resend verification email"}
        </button>
      </div>

      {status && (
        <p className="mt-4 text-sm text-slate-700">{status}</p>
      )}

      <a
        href="/signin"
        className="mt-10 inline-block text-blue-600 font-medium underline"
      >
        Back to sign in
      </a>
    </div>
  );
} 
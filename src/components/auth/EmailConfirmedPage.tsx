import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { supabase } from "../../lib/supabase";
import { CheckCircle, Home, LayoutDashboard } from "lucide-react";
import AccountSetupWizard from "../AccountSetupWizard";

export default function EmailConfirmedPage() {
  const navigate = useNavigate();
  const { user, profile, refreshProfile } = useAuth();
  const [sendingWelcomeEmail, setSendingWelcomeEmail] = useState(false);
  const [welcomeEmailSent, setWelcomeEmailSent] = useState(false);
  const [processing, setProcessing] = useState(true);
  const [showWizard, setShowWizard] = useState(false);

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
            navigate("/verify-email");
            return;
          }
          
          if (data?.user) {
            // Session set successfully, reload user and profile
            console.log('Email confirmed successfully');
            
            // Refresh profile to get updated data
            if (refreshProfile) {
              await refreshProfile();
            }
            
            // Clean up hash fragments from URL
            window.history.replaceState(null, '', '/email-confirmed');
            setProcessing(false);
          }
        } catch (err) {
          console.error('Error handling email confirmation:', err);
          navigate("/verify-email");
        }
      } else {
        // No hash fragments - check if user is already confirmed
        if (user && user.email_confirmed_at) {
          setProcessing(false);
        } else if (user && !user.email_confirmed_at) {
          navigate("/verify-email");
        } else {
          // No user session - redirect to sign in
          navigate("/signin");
        }
      }
    };
    
    handleEmailConfirmation();
  }, [navigate, refreshProfile, user]);

  // Check if wizard should be shown
  useEffect(() => {
    if (processing || !user?.id || !profile) return;

    // Show wizard if:
    // 1. User is a vendor/corporate account
    // 2. Account setup is not completed
    // 3. Missing required fields
    const isBusinessAccount = profile.is_business || profile.account_type === 'vendor' || profile.account_type === 'corporate';
    const setupCompleted = (profile as any).account_setup_completed;
    const missingFields = !profile.business_name || !profile.address_line1 || !profile.city;

    if (isBusinessAccount && (!setupCompleted || missingFields)) {
      setShowWizard(true);
    }
  }, [processing, user, profile]);

  // Check welcome email status and trigger if needed
  useEffect(() => {
    if (processing || !user?.id || !user?.email || !user.email_confirmed_at) {
      return;
    }

    const checkAndSendWelcomeEmail = async () => {
      try {
        // Check if welcome email was already sent
        const { data: profileData, error: profileError } = await supabase
          .from("profiles")
          .select("welcome_email_sent, welcome_email_sent_at")
          .eq("id", user.id)
          .single();

        if (profileError) {
          console.error("Error fetching profile:", profileError);
          return;
        }

        // If already sent, mark as sent
        if (profileData?.welcome_email_sent) {
          console.log("Welcome email already sent");
          setWelcomeEmailSent(true);
          return;
        }

        // Check if email was sent recently (within last 5 minutes) to prevent duplicate sends
        if (profileData?.welcome_email_sent_at) {
          const sentAt = new Date(profileData.welcome_email_sent_at);
          const now = new Date();
          const minutesSinceSent = (now.getTime() - sentAt.getTime()) / (1000 * 60);
          
          if (minutesSinceSent < 5) {
            console.log(`Welcome email sent recently (${minutesSinceSent.toFixed(1)} minutes ago)`);
            setWelcomeEmailSent(true);
            return;
          }
        }

        // Database trigger might not fire reliably, so trigger welcome email directly
        // Use service role via Edge Function (which has service role access)
        try {
          setSendingWelcomeEmail(true);
          console.log("Triggering welcome email for user:", user.email);
          
          const { data: session } = await supabase.auth.getSession();
          const accessToken = session?.session?.access_token;

          if (!accessToken) {
            console.error("No access token available");
            return;
          }

          const response = await fetch(
            `${import.meta.env.VITE_SUPABASE_URL || 'https://vcxcrconlsrlfmwhrrqf.supabase.co'}/functions/v1/send-welcome-email`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${accessToken}`,
              },
              body: JSON.stringify({
                userId: user.id,
                email: user.email,
                fullName: profile?.full_name || "",
              }),
            }
          );

          let responseData;
          try {
            responseData = await response.json();
          } catch (e) {
            const textResponse = await response.text();
            console.error("Failed to parse welcome email response:", textResponse);
            responseData = { error: "Invalid response", raw: textResponse };
          }
          
          if (response.ok) {
            console.log("✅ Welcome email triggered successfully:", responseData);
            
            // Check if email was actually sent or skipped
            if (responseData.skipped) {
              console.log("Welcome email was skipped:", responseData.message);
              setWelcomeEmailSent(true);
            } else if (responseData.success !== false) {
              console.log("Welcome email sent successfully");
              setWelcomeEmailSent(true);
              
              // Update profile to mark email as sent (in case Edge Function doesn't update it)
              await supabase
                .from("profiles")
                .update({ 
                  welcome_email_sent: true,
                  welcome_email_sent_at: new Date().toISOString()
                })
                .eq("id", user.id);
            } else {
              console.error("❌ Welcome email failed:", responseData);
            }
          } else {
            console.error("❌ Failed to trigger welcome email:", response.status, responseData);
            // Don't show error to user, just log it
          }
        } catch (error) {
          console.error("Error triggering welcome email:", error);
          // Don't show error to user, just log it
        } finally {
          setSendingWelcomeEmail(false);
        }
      } catch (error) {
        console.error("Error checking welcome email status:", error);
      }
    };

    // Small delay to ensure profile is loaded
    const timeoutId = setTimeout(() => {
      checkAndSendWelcomeEmail();
    }, 500);

    return () => clearTimeout(timeoutId);
  }, [processing, user, profile]);

  const getDashboardPath = () => {
    if (!profile) return "/dashboard";
    
    if (profile.is_master_admin) {
      return "/admin/crm";
    }
    
    switch (profile.account_type) {
      case "client":
        return "/client/dashboard";
      case "vendor":
        return "/vendor/dashboard";
      case "corporate":
        return "/corporate/dashboard";
      case "child":
        return "/child/dashboard";
      default:
        return "/dashboard";
    }
  };

  if (processing) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-cyan-50 to-teal-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-xl p-8 text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-slate-600">Confirming your email...</p>
        </div>
      </div>
    );
  }

  // Show wizard if needed
  if (showWizard) {
    return (
      <AccountSetupWizard
        onComplete={() => {
          setShowWizard(false);
          if (refreshProfile) refreshProfile();
          navigate(getDashboardPath());
        }}
        onSkip={() => {
          setShowWizard(false);
          navigate(getDashboardPath());
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-cyan-50 to-teal-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-xl p-8 text-center">
        <div className="mb-6">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-12 h-12 text-green-600" />
          </div>
          <h1 className="text-3xl font-bold text-slate-900 mb-2">Welcome to Hyro!</h1>
          <p className="text-slate-600">
            Your email has been confirmed successfully. You're all set to start using Hyro.
          </p>
          {sendingWelcomeEmail && (
            <p className="text-sm text-blue-600 mt-2">Sending welcome email...</p>
          )}
          {welcomeEmailSent && (
            <p className="text-sm text-green-600 mt-2">Welcome email sent!</p>
          )}
        </div>

        <div className="space-y-3">
          <button
            onClick={() => navigate(getDashboardPath())}
            className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-blue-600 to-cyan-600 text-white rounded-lg font-semibold hover:from-blue-700 hover:to-cyan-700 transition-all shadow-md hover:shadow-lg"
          >
            <LayoutDashboard className="w-5 h-5" />
            Go to Dashboard
          </button>
          <button
            onClick={() => navigate("/")}
            className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-white text-slate-700 border-2 border-slate-300 rounded-lg font-semibold hover:bg-slate-50 transition-all"
          >
            <Home className="w-5 h-5" />
            Go Home
          </button>
        </div>
      </div>
    </div>
  );
}


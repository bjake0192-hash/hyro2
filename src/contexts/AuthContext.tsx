// src/contexts/AuthContext.tsx
import { createContext, useContext, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { logUserActivity } from "../utils/activityLogger";

type Profile = {
  id: string;
  email: string;
  full_name: string;
  business_name?: string;
  account_type: "client" | "vendor" | "corporate" | "child" | "master" | "admin";
  is_master_admin: boolean;
  is_admin?: boolean;
  admin_tab_permissions?: string[] | null;
  parent_account_id: string | null;
  country_code: string | null;
  is_vat_registered?: boolean;
  vat_registration_number?: string;
  company_number?: string;
  business_address?: string;
  business_address_lat?: number;
  business_address_lng?: number;
};

// Optional extended user profile
export interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  stripe_customer_id?: string | null;
}

type AuthContextType = {
  session: any;
  user: any;
  profile: Profile | null;
  loading: boolean;
  signUp: (
    email: string,
    password: string,
    metadata?: Record<string, any>
  ) => Promise<{ data: any; error: any }>;
  signIn: (
    email: string,
    password: string
  ) => Promise<{ data: any; error: any }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<any>(null);
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<Profile | null>(null);

  const [initialLoading, setInitialLoading] = useState(true);
  const [authLoading, setAuthLoading] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(false);

  const loading = initialLoading || authLoading || loadingProfile;

  // -----------------------------
  // Presence heartbeat (online / active in last 24h)
  // -----------------------------
  useEffect(() => {
    if (!session?.user?.id) return;

    let intervalId: number | undefined;

    const touchPresence = async () => {
      try {
        // Preferred: server-stamped heartbeat
        const { error: rpcError } = await supabase.rpc("touch_user_presence");
        if (!rpcError) return;

        // Fallback: direct upsert (works if table/policies exist)
        const { error: upsertError } = await supabase
          .from("user_presence")
          .upsert(
            {
              user_id: session.user.id,
              last_seen_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            },
            { onConflict: "user_id" }
          );

        if (upsertError) {
          // Don't spam console with expected "missing table/function" errors in local setups
          if (import.meta.env.DEV) {
            console.warn("Presence heartbeat failed:", { rpcError, upsertError });
          }
        }
      } catch (err) {
        if (import.meta.env.DEV) {
          console.warn("Presence heartbeat exception:", err);
        }
      }
    };

    // Immediate touch + periodic heartbeat
    touchPresence();
    intervalId = window.setInterval(touchPresence, 30_000);

    // Extra touch when returning to the tab
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        touchPresence();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      if (intervalId) window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [session?.user?.id]);

  // -----------------------------
  // Load profile safely
  // -----------------------------
  async function loadProfile(userId: string) {
    if (!userId) return null;

    setLoadingProfile(true);
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .single();

      if (error) {
        console.warn("loadProfile error:", error.message);
        setProfile(null);
        return null;
      }

      setProfile(data);
      return data;
    } catch (err) {
      console.error("loadProfile exception:", err);
      setProfile(null);
      return null;
    } finally {
      setLoadingProfile(false);
    }
  }

  // -----------------------------
  // Initialize auth state
  // -----------------------------
  useEffect(() => {
    const initAuth = async () => {
      try {
        const { data } = await supabase.auth.getSession();

        if (data?.session) {
          setSession(data.session);
          setUser(data.session.user);
          loadProfile(data.session.user.id);
        }
      } catch (err) {
        console.error("initAuth error:", err);
      } finally {
        setInitialLoading(false);
      }
    };

    initAuth();

    let currentUserId: string | null = null;

    const { data: listener } = supabase.auth.onAuthStateChange(async (event: string, session: any) => {
      // Only skip updates for TOKEN_REFRESHED to prevent unnecessary re-renders
      // This prevents form data loss when switching browser tabs
      if (event === 'TOKEN_REFRESHED') {
        // Update session silently without triggering re-renders
        setSession(prevSession => {
          // Only update if user ID is the same (normal token refresh)
          if (prevSession?.user?.id === session?.user?.id && session?.user?.id === currentUserId) {
            return session; // Update session but don't trigger component re-renders
          }
          return session;
        });
        return; // Don't reload profile or update user state on token refresh
      }

      // For actual auth changes (sign in/out/user changed), update everything
      const newUserId = session?.user?.id || null;
      const userIdChanged = currentUserId !== newUserId;
      currentUserId = newUserId;

      setSession(session);
      setUser(session?.user ?? null);

      if (session?.user) {
        // Log login activity when session is restored or user signs in
        if (event === 'SIGNED_IN' || (event === 'INITIAL_SESSION' && userIdChanged)) {
          logUserActivity(session.user.id, 'login', {
            event_type: event,
            timestamp: new Date().toISOString(),
          });
        }
        
        // Only reload profile if user ID actually changed
        if (userIdChanged) {
          loadProfile(session.user.id);
        }
      } else {
        // Log logout activity
        if (event === 'SIGNED_OUT' && currentUserId) {
          logUserActivity(currentUserId, 'logout', {
            timestamp: new Date().toISOString(),
          });
        }
        setProfile(null);
      }
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  // -----------------------------
  // User Presence Heartbeat
  // -----------------------------
  useEffect(() => {
    if (!user?.id) return;

    // Update presence immediately on mount
    const updatePresence = async () => {
      try {
        await supabase
          .from('user_presence')
          .upsert(
            { user_id: user.id, last_seen_at: new Date().toISOString(), updated_at: new Date().toISOString() },
            { onConflict: 'user_id' }
          );
      } catch (error) {
        // Silently fail - presence is not critical
        console.debug('Failed to update user presence:', error);
      }
    };

    updatePresence();

    // Update presence every 30 seconds
    const interval = setInterval(updatePresence, 30000);

    return () => clearInterval(interval);
  }, [user?.id]);

  // -----------------------------
  // Sync Stripe customer
  // -----------------------------
  useEffect(() => {
    if (!session?.user) return;

    const syncStripeCustomer = async () => {
      try {
        // Use Supabase's functions.invoke() which handles CORS automatically
        const { data, error } = await supabase.functions.invoke('create-or-retrieve-customer', {
          body: {
            user_id: session.user.id,
            email: session.user.email,
          },
        });

        if (error) {
          // Silently ignore CORS and network errors - they'll be resolved once Edge Function is deployed
          const isCorsOrNetworkError = 
            error.message?.includes('CORS') ||
            error.message?.includes('Failed to fetch') ||
            error.message?.includes('Failed to send a request') ||
            error.name === 'FunctionsFetchError';
          
          if (!isCorsOrNetworkError) {
            console.error("Stripe sync error:", error);
          }
        }
      } catch (err: any) {
        // Silently ignore CORS and network errors - they'll be resolved once Edge Function is deployed
        const isCorsOrNetworkError = 
          err?.message?.includes('CORS') ||
          err?.message?.includes('Failed to fetch') ||
          err?.message?.includes('Failed to send a request') ||
          err?.name === 'FunctionsFetchError';
        
        if (!isCorsOrNetworkError) {
          console.error("Stripe sync error:", err);
        }
      }
    };

    syncStripeCustomer();
  }, [session]);

  // -----------------------------
  // Sign Up
  // -----------------------------
  async function signUp(
    email: string,
    password: string,
    metadata: Record<string, any> = {}
  ) {
    setAuthLoading(true);
    try {
      console.log("AuthContext: Starting signUp for email:", email);
      console.log("AuthContext: Supabase URL:", import.meta.env.VITE_SUPABASE_URL);
      
      // Proactively check for orphaned users before attempting signup
      // This helps catch cases where Supabase silently fails
      try {
        console.log("Checking for orphaned user before signup...");
        const { data: fixData, error: fixError } = await supabase.functions.invoke('fix-orphaned-user', {
          body: { email }
        });
        
        if (!fixError && fixData?.success) {
          console.log("Pre-signup orphaned user check result:", fixData);
          if (fixData.userDeleted) {
            console.log("Orphaned user was deleted, proceeding with signup...");
          } else if (fixData.profileRecreated) {
            // Profile was recreated - user should sign in
            setAuthLoading(false);
            return {
              data: null,
              error: {
                message: "Your account has been restored. Please sign in instead.",
                isDuplicate: true,
                needsSignIn: true
              }
            };
          }
        } else if (fixError) {
          console.warn("Pre-signup orphaned user check failed (non-critical):", fixError);
        }
      } catch (preCheckErr) {
        console.warn("Pre-signup orphaned user check error (non-critical, continuing):", preCheckErr);
        // Continue with signup even if pre-check fails
      }
      
      // Call signup directly without timeout race - let it complete naturally
      // Supabase has its own timeout handling
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { 
          data: metadata,
          // Redirect to email confirmed page after clicking confirmation link
          emailRedirectTo: `${window.location.origin}/email-confirmed`
        },
      });

      // Log for debugging
      console.log("SignUp result:", { 
        hasUser: !!data?.user, 
        hasError: !!error,
        errorType: typeof error,
        errorName: error?.name,
        errorKeys: error ? Object.keys(error) : [],
        errorMessage: error?.message,
        errorStatus: error?.status,
        errorCode: error?.code,
        userId: data?.user?.id,
        userEmail: data?.user?.email,
        session: !!data?.session,
        fullError: error ? JSON.stringify(error, null, 2) : null
      });
      
      // Log the full response for debugging
      if (error) {
        console.error("SignUp error details:", {
          name: error.name,
          message: error.message,
          status: error.status,
          code: error.code,
          fullError: JSON.stringify(error, null, 2)
        });
      }
      
      if (data?.user) {
        console.log("SignUp success - User created:", {
          id: data.user.id,
          email: data.user.email,
          emailConfirmed: data.user.email_confirmed_at,
          createdAt: data.user.created_at
        });
      }

      // Check for duplicate user error - expanded patterns
      const errorMessage = error?.message?.toLowerCase() || '';
      const errorCode = error?.code?.toLowerCase() || '';
      const errorStatus = error?.status;
      
      const isDuplicateUser = 
        errorMessage.includes('user already registered') ||
        errorMessage.includes('already registered') ||
        errorMessage.includes('email already exists') ||
        errorMessage.includes('user already exists') ||
        errorMessage.includes('already exists') ||
        errorMessage.includes('duplicate') ||
        errorCode.includes('already_registered') ||
        errorCode.includes('user_already_exists') ||
        errorStatus === 422; // 422 often means validation error including duplicate
      
      // Also check if no user was created but no error (silent failure)
      const silentFailure = !data?.user && !error;
      
      if (isDuplicateUser || silentFailure) {
        console.log('Duplicate user detected or silent failure, attempting to fix orphaned user...', {
          isDuplicateUser,
          silentFailure,
          email
        });
        
        // User already exists - this could be an orphaned user (user exists but profile was deleted)
        // Try to fix it using the Edge Function
        try {
          console.log('Calling fix-orphaned-user Edge Function...');
          const { data: fixData, error: fixError } = await supabase.functions.invoke('fix-orphaned-user', {
            body: { email }
          });
          
          console.log('fix-orphaned-user response:', { fixData, fixError });
          
          if (!fixError && fixData?.success) {
            if (fixData.userDeleted) {
              // User was deleted - try signup again
              console.log('Orphaned user deleted, retrying signup...');
              // Retry signup once
              const { data: retryData, error: retryError } = await supabase.auth.signUp({
                email,
                password,
                options: { 
                  data: metadata,
                  emailRedirectTo: `${window.location.origin}/email-confirmed`
                },
              });
              
              console.log('Retry signup result:', { retryData, retryError });
              
              if (retryData?.user && !retryError) {
                return { data: retryData, error: undefined };
              } else {
                return {
                  data: null,
                  error: {
                    message: retryError?.message || "Account cleaned up but signup failed. Please try again.",
                    isDuplicate: false
                  }
                };
              }
            } else if (fixData.profileRecreated) {
              // Profile was recreated - user should sign in
              return {
                data: null,
                error: {
                  message: "Your account has been restored. Please sign in instead.",
                  isDuplicate: true,
                  needsSignIn: true
                }
              };
            } else {
              // Profile exists - user should sign in
              return {
                data: null,
                error: {
                  message: "An account with this email already exists. Please sign in instead.",
                  isDuplicate: true
                }
              };
            }
          } else {
            console.error('fix-orphaned-user failed:', fixError);
          }
        } catch (fixErr) {
          console.error('Error fixing orphaned user:', fixErr);
          // Fall through to normal duplicate user error
        }
        
        return {
          data: null,
          error: {
            message: "An account with this email already exists. Please sign in instead.",
            isDuplicate: true
          }
        };
      }
      
      // Handle timeout and network errors specially (504 Gateway Timeout)
      if (error?.name === 'AuthRetryableFetchError' || 
          error?.status === 504 || 
          error?.message?.includes('timeout') || 
          error?.message?.includes('504') ||
          error?.message?.includes('upstream request timeout')) {
        console.warn("Network/timeout error during signup (504) - user may have been created");
        
        // Even if there's a timeout, the user might have been created
        // Check if we have user data despite the error
        if (data?.user) {
          console.log("User created despite timeout error, proceeding...");
          // Don't return error if we have a user
          return { data, error: undefined };
        }
        
        // For 504 errors, the account might have been created on the server
        // We can't reliably check if it was created without making another request
        // which might also timeout. Instead, we'll return success-like response
        // and let the user check their email
        console.log("504 error - account may have been created on server");
        // Return a response that allows navigation
        // The frontend will navigate to verify-email where user can check their email
        
        // For timeout errors, return data: null but a special error that allows navigation
        // The frontend will handle showing a message but still navigate
        return { 
          data: null, 
          error: { 
            message: "Connection timeout. Your account may have been created. Please check your email for a confirmation link, or try signing in.",
            isTimeout: true, // Flag to indicate this is a timeout, not a real error
            is504: true // Specific flag for 504 errors
          } 
        };
      }

      // Don't wait for profile to load during signup - it may not exist yet
      // The profile will be created by the database trigger, and we'll load it
      // when the user confirms their email and signs in
      // Don't even try to load profile during signup - it's not needed and slows things down
      // Profile will be loaded when user signs in after email confirmation

      // Return error only if it's a real error with actual content
      // Supabase sometimes returns empty error objects {} which should be ignored
      const hasRealError = error && (
        error.message || 
        (typeof error === 'string' && error.length > 0) ||
        (typeof error === 'object' && Object.keys(error).length > 0 && error.message !== undefined)
      );
      
      return { 
        data, 
        error: hasRealError ? error : undefined 
      };
    } catch (err: any) {
      console.error("SignUp exception:", err);
      
      // Handle timeout errors
      if (err?.message?.includes('timeout') || err?.message?.includes('Request timeout') || err?.message?.includes('timed out')) {
        return { 
          data: null, 
          error: { 
            message: err.message || "Request timed out. Please check your connection and try again. Your account may have been created - try signing in.",
            isTimeout: true
          } 
        };
      }
      
      // Handle network errors
      if (err?.message?.includes('Failed to fetch') || err?.message?.includes('NetworkError') || err?.name === 'TypeError') {
        return {
          data: null,
          error: {
            message: "Network error. Please check your internet connection and try again.",
            isNetworkError: true
          }
        };
      }
      
      return { 
        data: null, 
        error: { message: err?.message || "Sign up failed. Please try again." } 
      };
    } finally {
      // Always clear auth loading state
      setAuthLoading(false);
      console.log("AuthContext: signUp completed, authLoading set to false");
    }
  }

  // -----------------------------
  // Sign In
  // -----------------------------
  async function signIn(email: string, password: string) {
    setAuthLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (!error && data?.user) {
        loadProfile(data.user.id);
        // Log login activity
        logUserActivity(data.user.id, 'login', {
          method: 'password',
          timestamp: new Date().toISOString(),
        });
      }

      return { data, error };
    } finally {
      setAuthLoading(false);
    }
  }

  // -----------------------------
  // Sign Out
  // -----------------------------
  async function signOut() {
    setAuthLoading(true);
    const userId = user?.id; // Store user ID before clearing
    
    try {
      // Log logout activity before signing out
      if (userId) {
        logUserActivity(userId, 'logout', {
          timestamp: new Date().toISOString(),
        });
      }
      
      // Clear session first
      await supabase.auth.signOut();
      
      // Clear all state
      setProfile(null);
      setUser(null);
      setSession(null);
      
      // Clear any auth-related localStorage (but keep other data)
      // Supabase handles its own session storage, but we'll ensure it's cleared
      const keys = Object.keys(localStorage);
      keys.forEach(key => {
        // Clear checkout drafts and other user-specific data
        if (key.startsWith('checkout_draft_') || key.startsWith('createListing_draft')) {
          localStorage.removeItem(key);
        }
      });
      
      // Wait a moment to ensure state is cleared
      await new Promise(resolve => setTimeout(resolve, 50));
    } catch (error) {
      console.error("Error during sign out:", error);
      // Still clear local state even if Supabase signOut fails
      setProfile(null);
      setUser(null);
      setSession(null);
    } finally {
      setAuthLoading(false);
    }
  }

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        loading,
        signUp,
        signIn,
        signOut,
        refreshProfile: async () => {
          if (user) await loadProfile(user.id);
        },
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// -----------------------------
// Hook for easy use
// -----------------------------
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
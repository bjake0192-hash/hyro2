import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { useSearchParams } from 'react-router-dom';
import { CreditCard, CheckCircle, XCircle, Loader, ExternalLink, RefreshCw } from 'lucide-react';

export default function VendorStripeOnboarding() {
  const { profile, user, refreshProfile } = useAuth();
  const [searchParams] = useSearchParams();
  const [loading, setLoading] = useState(false);
  const [creatingAccount, setCreatingAccount] = useState(false);
  const [accountStatus, setAccountStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checkingStatus, setCheckingStatus] = useState(false);

  // Check account status directly from Stripe API
  const checkAccountStatus = async () => {
    if (!profile?.stripe_connect_account_id || !user) return;

    setCheckingStatus(true);
    try {
      // Call edge function to sync status directly from Stripe
      const { data: sessionData } = await supabase.auth.getSession();
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://vcxcrconlsrlfmwhrrqf.supabase.co';
      const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
      
      const response = await fetch(`${supabaseUrl}/functions/v1/sync-stripe-status`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${sessionData.session?.access_token || ''}`,
          'apikey': anonKey,
        },
      });

      if (response.ok) {
        const result = await response.json();
        if (result.success) {
          // Success! Now refresh the local profile
          if (refreshProfile) {
            await refreshProfile();
          }
          setAccountStatus(result.status);
          return;
        }
      }

      // Fallback to basic refresh if function fails or not found
      if (refreshProfile) {
        await refreshProfile();
      }
    } catch (err) {
      console.error('Error checking account status:', err);
    } finally {
      setCheckingStatus(false);
    }
  };

  // Check if returning from Stripe onboarding (check URL hash or params)
  useEffect(() => {
    // Check if we're on account-settings page (where Stripe returns to)
    // Refresh profile when component mounts if account exists
    if (profile?.stripe_connect_account_id) {
      // Small delay to allow webhook to process if it just fired
      const timer = setTimeout(() => {
        checkAccountStatus();
      }, 2000);
      return () => clearTimeout(timer);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.stripe_connect_account_id]);

  useEffect(() => {
    if (profile?.stripe_connect_account_id) {
      setAccountStatus(profile.stripe_connect_account_status || 'pending');
    }
  }, [profile]);

  const createConnectedAccount = async () => {
    if (!user) return;

    setCreatingAccount(true);
    setError(null);

    try {
      // Get user session token for authentication
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('Please sign in to continue');
      }

      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://vcxcrconlsrlfmwhrrqf.supabase.co';
      const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
      const response = await fetch(`${supabaseUrl}/functions/v1/create-connected-account`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
          'apikey': anonKey,
        },
        body: JSON.stringify({
          email: profile?.email,
          country: profile?.country_code || 'GB',
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to create account');
      }

      const data = await response.json();
      
      if (data.onboardingRequired) {
        // Get onboarding link
        await getOnboardingLink(data.accountId);
      }
    } catch (err: any) {
      console.error('Error creating connected account:', err);
      setError(err.message || 'Failed to create Stripe account');
    } finally {
      setCreatingAccount(false);
    }
  };

  const getOnboardingLink = async (accountId?: string) => {
    if (!user) return;

    setLoading(true);
    setError(null);

    try {
      // Get user session token for authentication
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('Please sign in to continue');
      }

      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://vcxcrconlsrlfmwhrrqf.supabase.co';
      const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
      const returnUrl = `${window.location.origin}/account-settings`;
      
      const response = await fetch(`${supabaseUrl}/functions/v1/get-account-link`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
          'apikey': anonKey,
        },
        body: JSON.stringify({
          returnUrl,
          refreshUrl: returnUrl,
          accountId: accountId || profile?.stripe_connect_account_id,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to get onboarding link');
      }

      const data = await response.json();
      
      // Redirect to Stripe onboarding
      window.location.href = data.url;
    } catch (err: any) {
      console.error('Error getting onboarding link:', err);
      setError(err.message || 'Failed to get onboarding link');
    } finally {
      setLoading(false);
    }
  };

  const handleStartOnboarding = async () => {
    if (!profile?.stripe_connect_account_id) {
      await createConnectedAccount();
    } else {
      await getOnboardingLink();
    }
  };

  // Don't show for non-vendors
  if (!profile?.is_business && profile?.account_type !== 'vendor') {
    return null;
  }

  // Check if account exists
  const hasAccount = !!profile?.stripe_connect_account_id;
  
  // Account is active only if account exists, status is active, charges are enabled, and onboarding is complete
  const isActive = hasAccount && 
                   accountStatus === 'active' && 
                   profile?.stripe_connect_charges_enabled && 
                   profile?.stripe_connect_onboarding_complete;
  
  // Account is pending if:
  // - No account exists, OR
  // - Status is pending, OR
  // - Onboarding is not complete, OR
  // - Charges are not enabled (even if onboarding says complete)
  const isPending = !hasAccount || 
                    accountStatus === 'pending' || 
                    !profile?.stripe_connect_onboarding_complete || 
                    !profile?.stripe_connect_charges_enabled;
  
  const isRestricted = accountStatus === 'restricted';
  const isRejected = accountStatus === 'rejected';

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <CreditCard className="w-6 h-6 text-blue-600" />
          <div>
            <h3 className="text-lg font-semibold text-slate-900">Stripe Connect Account</h3>
            <p className="text-sm text-slate-600">Manage payments and payouts</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {hasAccount && (
            <button
              onClick={checkAccountStatus}
              disabled={checkingStatus}
              className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors disabled:opacity-50"
              title="Refresh account status"
            >
              <RefreshCw className={`w-5 h-5 ${checkingStatus ? 'animate-spin' : ''}`} />
            </button>
          )}
          {isActive && (
            <CheckCircle className="w-6 h-6 text-green-600" />
          )}
          {isPending && (
            <Loader className="w-6 h-6 text-yellow-600 animate-spin" />
          )}
          {(isRestricted || isRejected) && (
            <XCircle className="w-6 h-6 text-red-600" />
          )}
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">
          {error}
        </div>
      )}

      {isActive ? (
        <div className="space-y-3">
          <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
            <div className="flex items-center gap-2 text-green-700 mb-2">
              <CheckCircle className="w-5 h-5" />
              <span className="font-semibold">Account Active</span>
            </div>
            <p className="text-sm text-green-600">
              Your Stripe Connect account is active. Payments will be automatically split between you and the platform.
            </p>
          </div>
          
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-slate-600">Account ID:</span>
              <p className="font-mono text-xs text-slate-900 mt-1">
                {profile.stripe_connect_account_id?.substring(0, 20)}...
              </p>
            </div>
            <div>
              <span className="text-slate-600">Status:</span>
              <p className="font-semibold text-green-600 mt-1 capitalize">{accountStatus}</p>
            </div>
          </div>

          <a
            href={`https://dashboard.stripe.com/express/${profile.stripe_connect_account_id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors text-sm font-medium"
          >
            <ExternalLink className="w-4 h-4" />
            View Stripe Dashboard
          </a>
        </div>
      ) : isPending ? (
        <div className="space-y-3">
          <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
            <div className="flex items-center gap-2 text-yellow-700 mb-2">
              <Loader className="w-5 h-5 animate-spin" />
              <span className="font-semibold">Onboarding Required</span>
            </div>
            <p className="text-sm text-yellow-600">
              Complete your Stripe Connect onboarding to start receiving payments. This includes verifying your identity and adding bank account details.
            </p>
          </div>

          <button
            onClick={handleStartOnboarding}
            disabled={loading || creatingAccount}
            className="w-full px-4 py-3 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {(loading || creatingAccount) ? (
              <>
                <Loader className="w-5 h-5 animate-spin" />
                {creatingAccount ? 'Creating Account...' : 'Loading...'}
              </>
            ) : (
              <>
                <CreditCard className="w-5 h-5" />
                Complete Onboarding
              </>
            )}
          </button>
        </div>
      ) : (isRestricted || isRejected) ? (
        <div className="space-y-3">
          <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
            <div className="flex items-center gap-2 text-red-700 mb-2">
              <XCircle className="w-5 h-5" />
              <span className="font-semibold">Account Issue</span>
            </div>
            <p className="text-sm text-red-600">
              {isRejected 
                ? 'Your Stripe Connect account was rejected. Please contact support or try creating a new account.'
                : 'Your Stripe Connect account is restricted. Please complete additional verification.'}
            </p>
          </div>

          <button
            onClick={handleStartOnboarding}
            disabled={loading || creatingAccount}
            className="w-full px-4 py-3 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {(loading || creatingAccount) ? (
              <>
                <Loader className="w-5 h-5 animate-spin" />
                Processing...
              </>
            ) : (
              <>
                <CreditCard className="w-5 h-5" />
                {isRejected ? 'Create New Account' : 'Update Account'}
              </>
            )}
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
            <p className="text-sm text-slate-600 mb-4">
              Connect your Stripe account to receive payments automatically. You'll be able to accept payments and receive payouts directly to your bank account.
            </p>
            <ul className="text-sm text-slate-600 space-y-2 mb-4">
              <li className="flex items-start gap-2">
                <CheckCircle className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                <span>Automatic payment splitting</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                <span>Direct payouts to your bank</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                <span>Secure payment processing</span>
              </li>
            </ul>
          </div>

          <button
            onClick={handleStartOnboarding}
            disabled={loading || creatingAccount}
            className="w-full px-4 py-3 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {(loading || creatingAccount) ? (
              <>
                <Loader className="w-5 h-5 animate-spin" />
                {creatingAccount ? 'Creating Account...' : 'Loading...'}
              </>
            ) : (
              <>
                <CreditCard className="w-5 h-5" />
                Connect Stripe Account
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}


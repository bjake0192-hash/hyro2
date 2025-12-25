import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { ArrowLeft, CheckCircle, Zap, Shield, Users, Building2, Sparkles, HeadphonesIcon, TrendingUp, Clock, Star } from 'lucide-react';
import BrandedLoader from './BrandedLoader';

declare global {
  namespace JSX {
    interface IntrinsicElements {
      'stripe-pricing-table': React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement>;
    }
  }
}

export default function StripePricingTable() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { profile, refreshProfile } = useAuth();
  const pricingTableRef = useRef<HTMLElement>(null);
  const [loading, setLoading] = useState(false);
  const [upgradingPlan, setUpgradingPlan] = useState<string | null>(null);

  const isClientAccount = profile?.account_type === 'client';

  // Handle successful subscription redirect
  useEffect(() => {
    const sessionId = searchParams.get('session_id');
    const planParam = searchParams.get('plan');

    if (sessionId && planParam && profile) {
      handleSubscriptionSuccess(sessionId, planParam);
    }
  }, [searchParams, profile]);

  // Handle upgrade button click - create Stripe checkout session
  const handleUpgradeClick = async (planType: 'corporate' | 'pro') => {
    if (!profile) {
      alert('Please sign in to upgrade your plan.');
      navigate('/signin');
      return;
    }

    try {
      setUpgradingPlan(planType);
      
      const { data: { session } } = await supabase.auth.getSession();
      const access_token = session?.access_token;

      if (!access_token) {
        throw new Error('Not authenticated');
      }

      // Get price IDs from environment variables
      // You'll need to set these in your .env file:
      // VITE_STRIPE_CORPORATE_PRICE_ID=price_xxxxx
      // VITE_STRIPE_PRO_PRICE_ID=price_xxxxx
      const corporatePriceId = import.meta.env.VITE_STRIPE_CORPORATE_PRICE_ID;
      const proPriceId = import.meta.env.VITE_STRIPE_PRO_PRICE_ID;
      
      const priceId = planType === 'corporate' 
        ? corporatePriceId 
        : proPriceId;

      // Debug logging
      console.log('Upgrade button clicked:', {
        planType,
        corporatePriceId: corporatePriceId ? `${corporatePriceId.substring(0, 20)}...` : 'NOT SET',
        proPriceId: proPriceId ? `${proPriceId.substring(0, 20)}...` : 'NOT SET',
        selectedPriceId: priceId ? `${priceId.substring(0, 20)}...` : 'NOT SET',
      });

      if (!priceId) {
        // Price ID not configured
        alert(`The ${planType === 'corporate' ? 'Corporate' : 'Pro'} plan is not configured. Please set VITE_STRIPE_${planType === 'corporate' ? 'CORPORATE' : 'PRO'}_PRICE_ID in your environment variables.`);
        setUpgradingPlan(null);
        return;
      }

      // Warn if both price IDs are the same or if Corporate is missing
      if (corporatePriceId && proPriceId && corporatePriceId === proPriceId) {
        console.error('⚠️ ERROR: Corporate and Pro price IDs are the same! Both buttons will use the same plan.');
        alert('Configuration error: Corporate and Pro plans are using the same Stripe price ID. Please check your environment variables.');
        setUpgradingPlan(null);
        return;
      }
      
      if (!corporatePriceId && planType === 'corporate') {
        console.error('⚠️ ERROR: VITE_STRIPE_CORPORATE_PRICE_ID is not set in environment variables.');
      }
      
      if (!proPriceId && planType === 'pro') {
        console.error('⚠️ ERROR: VITE_STRIPE_PRO_PRICE_ID is not set in environment variables.');
      }

      // Create Stripe Checkout Session for subscription
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL || 'https://vcxcrconlsrlfmwhrrqf.supabase.co'}/functions/v1/create-subscription-session`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${access_token}`,
            apikey: import.meta.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZjeGNyY29ubHNybGZtd2hycnFmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTk2NjA4NjEsImV4cCI6MjA3NTIzNjg2MX0.u6kS-hXU8OYH_CU1aVO4jQGG7GQKkM023DYCpBtbrgI',
          },
          body: JSON.stringify({
            price_id: priceId,
            plan_type: planType,
            success_url: `${window.location.origin}/upgrade?session_id={CHECKOUT_SESSION_ID}&plan=${planType}`,
            cancel_url: `${window.location.origin}/upgrade`,
          }),
        }
      );

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || 'Failed to create checkout session');
      }

      const data = await response.json();
      
      if (data.url) {
        // Redirect to Stripe Checkout
        window.location.href = data.url;
      } else {
        throw new Error('No checkout URL returned');
      }
    } catch (error: any) {
      console.error('Upgrade error:', error);
      alert(`Failed to start upgrade: ${error.message || 'Unknown error'}. Please try again or use the pricing table below.`);
      setUpgradingPlan(null);
    }
  };

  const handleSubscriptionSuccess = async (sessionId: string, plan: string) => {
    try {
      setLoading(true);

      if (!profile?.id) {
        throw new Error('User not authenticated');
      }

      // Update account_type in database based on plan parameter
      const accountType = plan === 'corporate' ? 'corporate' : 'pro';
      
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ 
          account_type: accountType,
          is_corporate_account: true,
        })
        .eq('id', profile.id);

      if (updateError) {
        console.error('Error updating account type:', updateError);
        alert('Subscription successful, but failed to update account. Please contact support.');
        return;
      }

      // Refresh profile to get updated account_type
      if (refreshProfile) {
        await refreshProfile();
      }

      // Redirect to corporate dashboard (both corporate and pro use this dashboard)
      // Use window.location to ensure full page reload and profile refresh
      setTimeout(() => {
        window.location.href = '/corporate/dashboard';
      }, 1000);
    } catch (error: any) {
      console.error('Subscription success handling error:', error);
      alert('Subscription successful, but failed to update account. Please contact support.');
    } finally {
      setLoading(false);
    }
  };

  // Hide upgrade page for client accounts
  if (isClientAccount) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-center justify-center">
        <div className="max-w-md mx-auto px-4 text-center">
          <h1 className="text-3xl font-bold text-slate-900 mb-4">No Upgrades Available</h1>
          <p className="text-slate-600 mb-6">
            Client accounts have a single account type with all features included. No upgrades are available.
          </p>
          <button
            onClick={() => navigate(-1)}
            className="px-6 py-3 bg-slate-900 text-white rounded-lg font-semibold hover:bg-slate-800 transition-colors"
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <>
        <BrandedLoader show={true} message="Updating your account..." />
        <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50" />
      </>
    );
  }

  const planBenefits = [
    {
      icon: <Building2 className="w-6 h-6" />,
      title: "Vendor Plan",
      price: "Free",
      color: "from-blue-500 to-cyan-500",
      features: [
        "Perfect for individual vendors and small businesses",
        "Up to 10 active listings",
        "Basic listing management tools",
        "Standard email support",
        "Basic analytics dashboard",
        "Email notifications for bookings",
      ],
      benefits: [
        "Get started instantly with no upfront costs",
        "Perfect for testing the platform",
        "All essential features included",
      ],
    },
    {
      icon: <Users className="w-6 h-6" />,
      title: "Corporate Plan",
      price: "£99/month",
      color: "from-purple-500 to-pink-500",
      popular: false,
      features: [
        "Unlimited active listings",
        "Team management & child accounts",
        "Advanced booking management",
        "Priority email & phone support",
        "Enhanced analytics & reporting",
        "Custom branding options",
        "Bulk operations & CSV exports",
      ],
      benefits: [
        "Scale your business without limits",
        "Manage your entire team from one dashboard",
        "Get priority support when you need it",
        "Professional branding to stand out",
      ],
    },
    {
      icon: <Sparkles className="w-6 h-6" />,
      title: "Pro Plan",
      price: "£199/month",
      color: "from-indigo-600 to-sky-600",
      popular: true,
      features: [
        "Everything in Corporate, plus:",
        "Advanced analytics & custom reports",
        "Full API access for integrations",
        "Dedicated account manager",
        "24/7 priority support",
        "Custom integrations & webhooks",
        "White-label options",
        "Advanced security features",
      ],
      benefits: [
        "Enterprise-grade features for serious businesses",
        "Connect with your existing tools via API",
        "Personal support from your dedicated manager",
        "Customize everything to match your brand",
      ],
    },
  ];

  return (
    <>
      {upgradingPlan && (
        <BrandedLoader show={true} message={`Starting ${upgradingPlan === 'corporate' ? 'Corporate' : 'Pro'} plan checkout...`} />
      )}
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {/* Header */}
          <div className="mb-12">
            <button
              onClick={() => navigate(-1)}
              className="flex items-center gap-2 text-slate-600 hover:text-slate-900 mb-4 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
              <span>Back</span>
            </button>
            <div className="text-center mb-6 sm:mb-8 px-4">
              <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-slate-900 mb-3">
                Choose Your Plan
              </h1>
              <p className="text-base sm:text-lg text-slate-600 max-w-2xl mx-auto mb-4 sm:mb-6 px-4">
                Select the perfect plan to grow your equipment rental business. All plans include a 14-day free trial.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-4 text-sm text-slate-600">
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-green-500" />
                  <span>14-day free trial</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-green-500" />
                  <span>Cancel anytime</span>
                </div>
              </div>
            </div>
          </div>

          {/* Key Benefits Section */}
          <div className="mb-8 sm:mb-12 px-4 sm:px-0">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 text-center mb-6 sm:mb-8">
              Why Upgrade?
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
              <div className="bg-white rounded-xl p-4 sm:p-6 shadow-lg border border-slate-200">
                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center mb-3 sm:mb-4">
                  <TrendingUp className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
                </div>
                <h3 className="text-lg sm:text-xl font-bold text-slate-900 mb-2">Scale Your Business</h3>
                <p className="text-sm sm:text-base text-slate-600">
                  Unlimited listings and advanced features help you grow without limits. Manage more equipment and reach more customers.
                </p>
              </div>
              <div className="bg-white rounded-xl p-4 sm:p-6 shadow-lg border border-slate-200">
                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center mb-3 sm:mb-4">
                  <Users className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
                </div>
                <h3 className="text-lg sm:text-xl font-bold text-slate-900 mb-2">Team Collaboration</h3>
                <p className="text-sm sm:text-base text-slate-600">
                  Manage your entire team from one dashboard. Create child accounts, assign roles, and streamline operations.
                </p>
              </div>
              <div className="bg-white rounded-xl p-4 sm:p-6 shadow-lg border border-slate-200">
                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-500 flex items-center justify-center mb-3 sm:mb-4">
                  <HeadphonesIcon className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
                </div>
                <h3 className="text-lg sm:text-xl font-bold text-slate-900 mb-2">Priority Support</h3>
                <p className="text-sm sm:text-base text-slate-600">
                  Get faster response times and dedicated support. Pro users get 24/7 access and a dedicated account manager.
                </p>
              </div>
            </div>
          </div>

          {/* Plan Comparison Cards */}
          <div className="mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 text-center mb-6 sm:mb-8 px-4">
              Compare Plans
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 mb-8 px-4 sm:px-0">
              {planBenefits.map((plan, index) => {
                const isCorporate = plan.title.toLowerCase().includes('corporate');
                const isPro = plan.title.toLowerCase().includes('pro');
                const planType = isCorporate ? 'corporate' : (isPro ? 'pro' : 'vendor');
                const isCurrentPlan = profile?.account_type === planType || (plan.price === "Free" && profile?.account_type === 'vendor');
                
                return (
                  <div
                    key={index}
                    className={`relative bg-white rounded-xl sm:rounded-2xl p-4 sm:p-6 shadow-lg border-2 transition-all hover:shadow-xl ${
                      isCurrentPlan
                        ? "border-slate-300 opacity-60"
                        : plan.popular
                        ? "border-indigo-500 md:scale-105"
                        : "border-slate-200"
                    }`}
                  >
                  {plan.popular && (
                    <div className="absolute -top-3 sm:-top-4 left-1/2 -translate-x-1/2 bg-gradient-to-r from-indigo-600 to-sky-600 text-white px-3 sm:px-4 py-1 rounded-full text-xs font-semibold">
                      MOST POPULAR
                    </div>
                  )}
                  
                  <div className={`inline-flex p-2 sm:p-3 rounded-lg sm:rounded-xl bg-gradient-to-br ${plan.color} text-white mb-3 sm:mb-4`}>
                    {plan.icon}
                  </div>
                  
                  <h3 className="text-xl sm:text-2xl font-bold text-slate-900 mb-2">{plan.title}</h3>
                  
                  <div className="mb-4 sm:mb-6">
                    <span className="text-3xl sm:text-4xl font-bold text-slate-900">{plan.price}</span>
                    {plan.price !== "Free" && (
                      <span className="text-slate-600 text-xs sm:text-sm ml-2">per month</span>
                    )}
                  </div>

                  <div className="mb-4 sm:mb-6">
                    <h4 className="font-semibold text-slate-900 mb-2 sm:mb-3 text-sm sm:text-base">Key Features:</h4>
                    <ul className="space-y-1.5 sm:space-y-2">
                      {plan.features.map((feature, featureIndex) => (
                        <li key={featureIndex} className="flex items-start gap-2">
                          <CheckCircle className="w-4 h-4 sm:w-5 sm:h-5 text-green-500 flex-shrink-0 mt-0.5" />
                          <span className="text-xs sm:text-sm text-slate-700">{feature}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="bg-slate-50 rounded-lg p-3 sm:p-4 mb-4 sm:mb-6">
                    <h4 className="font-semibold text-slate-900 mb-2 flex items-center gap-2 text-sm sm:text-base">
                      <Star className="w-3 h-3 sm:w-4 sm:h-4 text-yellow-500" />
                      Key Benefits:
                    </h4>
                    <ul className="space-y-1">
                      {plan.benefits.map((benefit, benefitIndex) => (
                        <li key={benefitIndex} className="text-xs sm:text-sm text-slate-600 flex items-start gap-2">
                          <span className="text-indigo-500 mt-1">•</span>
                          <span>{benefit}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Determine current plan */}
                  {(() => {
                    const isCorporate = plan.title.toLowerCase().includes('corporate');
                    const isPro = plan.title.toLowerCase().includes('pro');
                    const planType = isCorporate ? 'corporate' : (isPro ? 'pro' : 'vendor');
                    const isCurrentPlan = profile?.account_type === planType || (plan.price === "Free" && profile?.account_type === 'vendor');
                    const isUpgrading = upgradingPlan === planType;
                    const isVendorPlan = profile?.account_type === 'vendor';
                    const isProPlan = isPro;
                    
                    return (
                      <>
                        {/* Upgrade Button */}
                        {plan.price !== "Free" && !isCurrentPlan && (
                          <button
                            onClick={() => {
                              if (isProPlan) return; // Disable Pro plan button
                              
                              console.log('Button clicked:', {
                                planTitle: plan.title,
                                isCorporate,
                                isPro,
                                planType,
                              });
                              
                              handleUpgradeClick(planType);
                            }}
                            disabled={upgradingPlan !== null || isProPlan}
                            className={`w-full py-2.5 sm:py-3 rounded-lg font-semibold transition-all text-sm sm:text-base ${
                              isProPlan
                                ? "bg-slate-300 text-slate-500 cursor-not-allowed"
                                : plan.popular
                                ? "bg-gradient-to-r from-indigo-600 to-sky-600 text-white hover:from-indigo-700 hover:to-sky-700 shadow-lg"
                                : "bg-slate-900 text-white hover:bg-slate-800"
                            } disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2`}
                          >
                            {isUpgrading ? (
                              <span>Processing...</span>
                            ) : isProPlan ? (
                              <span>Coming Soon</span>
                            ) : (
                              <>
                                <span>{isCorporate && isVendorPlan ? 'Start 14 day trial' : `Upgrade to ${plan.title}`}</span>
                                {!isProPlan && <Sparkles className="w-4 h-4" />}
                              </>
                            )}
                          </button>
                        )}
                        {/* Current Plan Indicator */}
                        {(plan.price === "Free" || isCurrentPlan) && (
                          <div className={`w-full py-2.5 sm:py-3 rounded-lg font-semibold text-center text-sm sm:text-base ${
                            isCurrentPlan 
                              ? "text-slate-500 bg-slate-100 opacity-60" 
                              : "text-slate-500 bg-slate-100"
                          }`}>
                            {isCurrentPlan ? "Current Plan" : "Current Plan"}
                          </div>
                        )}
                      </>
                    );
                  })()}
                    </div>
                  );
              })}
            </div>
          </div>

          {/* Stripe Pricing Table - Hidden, using buttons in plan cards instead */}
          {/* <div className="mb-12">
            <div className="text-center mb-6">
              <h2 className="text-3xl font-bold text-slate-900 mb-3">
                Ready to Get Started?
              </h2>
              <p className="text-lg text-slate-600 max-w-2xl mx-auto">
                Select your plan below and start your 14-day free trial. No credit card required.
              </p>
            </div>
            <div className="flex justify-center">
              <div className="w-full max-w-5xl">
                <stripe-pricing-table
                  ref={pricingTableRef}
                  pricing-table-id="prctbl_1SegAZR1zJNpmmxR98bM1ZSO"
                  publishable-key="pk_live_51SErKER1zJNpmmxRQSDWOjtzw3Cy1NG8AaOXy8zwZuVQbOVaEq7hLNQc4ZZc25ZCUArbVJ90HL6Jl9G57OaT6R7o00HHQB6c3y"
                  customer-email={profile?.email || ''}
                />
              </div>
            </div>
          </div> */}

          {/* Feature Comparison Table */}
          <div className="bg-white rounded-xl sm:rounded-2xl p-4 sm:p-6 lg:p-8 shadow-lg border border-slate-200 mb-8 sm:mb-12 mx-4 sm:mx-0">
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mb-4 sm:mb-6 text-center">
              Detailed Feature Comparison
            </h2>
            <div className="overflow-x-auto -mx-4 sm:mx-0">
              <table className="w-full min-w-[600px]">
                <thead>
                  <tr className="border-b-2 border-slate-200">
                    <th className="text-left py-3 sm:py-4 px-2 sm:px-4 font-semibold text-slate-900 text-sm sm:text-base">Feature</th>
                    <th className="text-center py-3 sm:py-4 px-2 sm:px-4 font-semibold text-slate-900 text-sm sm:text-base">Vendor</th>
                    <th className="text-center py-3 sm:py-4 px-2 sm:px-4 font-semibold text-slate-900 text-sm sm:text-base">Corporate</th>
                    <th className="text-center py-3 sm:py-4 px-2 sm:px-4 font-semibold text-slate-900 text-sm sm:text-base">Pro</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-slate-100">
                    <td className="py-3 sm:py-4 px-2 sm:px-4 text-slate-700 font-medium text-sm sm:text-base">Active Listings</td>
                    <td className="py-3 sm:py-4 px-2 sm:px-4 text-center text-sm sm:text-base">Up to 10</td>
                    <td className="py-3 sm:py-4 px-2 sm:px-4 text-center">
                      <CheckCircle className="w-4 h-4 sm:w-5 sm:h-5 text-green-500 mx-auto" />
                    </td>
                    <td className="py-3 sm:py-4 px-2 sm:px-4 text-center">
                      <CheckCircle className="w-4 h-4 sm:w-5 sm:h-5 text-green-500 mx-auto" />
                    </td>
                  </tr>
                  <tr className="border-b border-slate-100">
                    <td className="py-3 sm:py-4 px-2 sm:px-4 text-slate-700 font-medium text-sm sm:text-base">Team Management</td>
                    <td className="py-3 sm:py-4 px-2 sm:px-4 text-center text-sm sm:text-base">—</td>
                    <td className="py-3 sm:py-4 px-2 sm:px-4 text-center">
                      <CheckCircle className="w-4 h-4 sm:w-5 sm:h-5 text-green-500 mx-auto" />
                    </td>
                    <td className="py-3 sm:py-4 px-2 sm:px-4 text-center">
                      <CheckCircle className="w-4 h-4 sm:w-5 sm:h-5 text-green-500 mx-auto" />
                    </td>
                  </tr>
                  <tr className="border-b border-slate-100">
                    <td className="py-3 sm:py-4 px-2 sm:px-4 text-slate-700 font-medium text-sm sm:text-base">Advanced Analytics</td>
                    <td className="py-3 sm:py-4 px-2 sm:px-4 text-center text-sm sm:text-base">Basic</td>
                    <td className="py-3 sm:py-4 px-2 sm:px-4 text-center text-sm sm:text-base">Enhanced</td>
                    <td className="py-3 sm:py-4 px-2 sm:px-4 text-center">
                      <CheckCircle className="w-4 h-4 sm:w-5 sm:h-5 text-green-500 mx-auto" />
                    </td>
                  </tr>
                  <tr className="border-b border-slate-100">
                    <td className="py-3 sm:py-4 px-2 sm:px-4 text-slate-700 font-medium text-sm sm:text-base">Support Level</td>
                    <td className="py-3 sm:py-4 px-2 sm:px-4 text-center text-sm sm:text-base">Standard</td>
                    <td className="py-3 sm:py-4 px-2 sm:px-4 text-center text-sm sm:text-base">Priority</td>
                    <td className="py-3 sm:py-4 px-2 sm:px-4 text-center text-sm sm:text-base">24/7 Dedicated</td>
                  </tr>
                  <tr className="border-b border-slate-100">
                    <td className="py-3 sm:py-4 px-2 sm:px-4 text-slate-700 font-medium text-sm sm:text-base">API Access</td>
                    <td className="py-3 sm:py-4 px-2 sm:px-4 text-center text-sm sm:text-base">—</td>
                    <td className="py-3 sm:py-4 px-2 sm:px-4 text-center text-sm sm:text-base">—</td>
                    <td className="py-3 sm:py-4 px-2 sm:px-4 text-center">
                      <CheckCircle className="w-4 h-4 sm:w-5 sm:h-5 text-green-500 mx-auto" />
                    </td>
                  </tr>
                  <tr className="border-b border-slate-100">
                    <td className="py-3 sm:py-4 px-2 sm:px-4 text-slate-700 font-medium text-sm sm:text-base">Custom Integrations</td>
                    <td className="py-3 sm:py-4 px-2 sm:px-4 text-center text-sm sm:text-base">—</td>
                    <td className="py-3 sm:py-4 px-2 sm:px-4 text-center text-sm sm:text-base">—</td>
                    <td className="py-3 sm:py-4 px-2 sm:px-4 text-center">
                      <CheckCircle className="w-4 h-4 sm:w-5 sm:h-5 text-green-500 mx-auto" />
                    </td>
                  </tr>
                  <tr className="border-b border-slate-100">
                    <td className="py-3 sm:py-4 px-2 sm:px-4 text-slate-700 font-medium text-sm sm:text-base">Custom Branding</td>
                    <td className="py-3 sm:py-4 px-2 sm:px-4 text-center text-sm sm:text-base">—</td>
                    <td className="py-3 sm:py-4 px-2 sm:px-4 text-center">
                      <CheckCircle className="w-4 h-4 sm:w-5 sm:h-5 text-green-500 mx-auto" />
                    </td>
                    <td className="py-3 sm:py-4 px-2 sm:px-4 text-center">
                      <CheckCircle className="w-4 h-4 sm:w-5 sm:h-5 text-green-500 mx-auto" />
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3 sm:py-4 px-2 sm:px-4 text-slate-700 font-medium text-sm sm:text-base">Account Manager</td>
                    <td className="py-3 sm:py-4 px-2 sm:px-4 text-center text-sm sm:text-base">—</td>
                    <td className="py-3 sm:py-4 px-2 sm:px-4 text-center text-sm sm:text-base">—</td>
                    <td className="py-3 sm:py-4 px-2 sm:px-4 text-center">
                      <CheckCircle className="w-4 h-4 sm:w-5 sm:h-5 text-green-500 mx-auto" />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Trust Indicators */}
          <div className="bg-gradient-to-br from-indigo-600 to-sky-600 rounded-xl sm:rounded-2xl p-6 sm:p-8 md:p-12 text-white text-center shadow-xl mb-8 sm:mb-12 mx-4 sm:mx-0">
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold mb-3 sm:mb-4 px-4">Join Thousands of Happy Customers</h2>
            <p className="text-base sm:text-lg text-sky-100 mb-6 sm:mb-8 max-w-2xl mx-auto px-4">
              Start your upgrade today. All plans include a 14-day free trial. Cancel anytime.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 mt-6 sm:mt-8">
              <div className="flex flex-col items-center">
                <Shield className="w-6 h-6 sm:w-8 sm:h-8 mb-2" />
                <p className="font-semibold text-sm sm:text-base">Secure Payments</p>
                <p className="text-xs sm:text-sm text-sky-100">Powered by Stripe</p>
              </div>
              <div className="flex flex-col items-center">
                <Clock className="w-6 h-6 sm:w-8 sm:h-8 mb-2" />
                <p className="font-semibold text-sm sm:text-base">14-Day Trial</p>
                <p className="text-xs sm:text-sm text-sky-100">Try before you commit</p>
              </div>
              <div className="flex flex-col items-center">
                <Zap className="w-6 h-6 sm:w-8 sm:h-8 mb-2" />
                <p className="font-semibold text-sm sm:text-base">Cancel Anytime</p>
                <p className="text-xs sm:text-sm text-sky-100">No long-term contracts</p>
              </div>
            </div>
          </div>

          {/* FAQ Section */}
          <div className="bg-white rounded-xl sm:rounded-2xl p-4 sm:p-6 lg:p-8 shadow-lg border border-slate-200 mx-4 sm:mx-0">
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mb-4 sm:mb-6 text-center">
              Frequently Asked Questions
            </h2>
            <div className="space-y-4 sm:space-y-6 max-w-3xl mx-auto">
              <div>
                <h3 className="font-semibold text-slate-900 mb-2 text-sm sm:text-base">Can I change plans later?</h3>
                <p className="text-sm sm:text-base text-slate-600">
                  Yes! You can upgrade or downgrade your plan at any time. Changes take effect immediately, and we'll prorate any charges.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-slate-900 mb-2 text-sm sm:text-base">What happens after my free trial?</h3>
                <p className="text-sm sm:text-base text-slate-600">
                  After your 14-day free trial, your subscription will automatically continue. You can cancel anytime before the trial ends with no charges.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-slate-900 mb-2 text-sm sm:text-base">What payment methods do you accept?</h3>
                <p className="text-sm sm:text-base text-slate-600">
                  We accept all major credit cards, debit cards, and other payment methods supported by Stripe. All payments are secure and encrypted.
                </p>
              </div>
            </div>
          </div>
        </div>

        <style>{`
          stripe-pricing-table {
            --pricing-table-header-font-family: system-ui, -apple-system, sans-serif;
            --pricing-table-header-font-weight: 700;
            --pricing-table-header-text-color: #0f172a;
            --pricing-table-body-font-family: system-ui, -apple-system, sans-serif;
            --pricing-table-body-font-weight: 400;
            --pricing-table-body-text-color: #334155;
            --pricing-table-accent-color: #4f46e5;
            --pricing-table-accent-text-color: #ffffff;
            --pricing-table-border-radius: 0.75rem;
            --pricing-table-box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05);
          }
        `}</style>
      </div>
    </>
  );
}

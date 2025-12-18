import { loadStripe } from "@stripe/stripe-js";

// Get Stripe publishable key with better error handling
const stripeKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;

// Comprehensive debug logging
console.log('🔍 Stripe Key Debug Check:', {
  hasStripeKey: !!stripeKey,
  stripeKeyLength: stripeKey?.length || 0,
  stripeKeyPreview: stripeKey ? stripeKey.substring(0, 12) + '...' + stripeKey.substring(stripeKey.length - 4) : 'MISSING',
  stripeKeyStartsWith: stripeKey ? stripeKey.substring(0, 8) : 'N/A',
  mode: import.meta.env.MODE,
  isDev: import.meta.env.DEV,
  isProd: import.meta.env.PROD,
  allViteKeys: Object.keys(import.meta.env).filter(k => k.startsWith('VITE_')),
  envKeysWithStripe: Object.keys(import.meta.env).filter(k => k.toLowerCase().includes('stripe')),
  rawEnvValue: import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY ? 'SET (hidden)' : 'NOT SET'
});

if (!stripeKey) {
  const isProduction = import.meta.env.PROD;
  console.error('⚠️ VITE_STRIPE_PUBLISHABLE_KEY is not set in environment variables');
  console.error('⚠️ All available VITE_ keys:', Object.keys(import.meta.env).filter(k => k.startsWith('VITE_')));
  if (isProduction) {
    console.error('⚠️ PRODUCTION MODE: Environment variable must be set in Bolt.new deployment settings');
    console.error('⚠️ Go to: Bolt.new → Your Project → Deployment Settings → Environment Variables');
    console.error('⚠️ Add: VITE_STRIPE_PUBLISHABLE_KEY = your_stripe_key');
  } else {
    console.error('⚠️ DEVELOPMENT MODE: Please add VITE_STRIPE_PUBLISHABLE_KEY to your .env file');
    console.error('⚠️ Get your key from: https://dashboard.stripe.com/apikeys');
    console.error('⚠️ Make sure the .env file is in the project root and restart the dev server');
  }
} else {
  // Validate key format
  if (!stripeKey.startsWith('pk_test_') && !stripeKey.startsWith('pk_live_')) {
    console.warn('⚠️ Stripe key format warning: Key should start with pk_test_ or pk_live_');
    console.warn('⚠️ Current key starts with:', stripeKey.substring(0, 12));
  } else {
    console.log('✅ Stripe key format is valid');
  }
}

// Only initialize Stripe if key is available
export const stripePromise = stripeKey ? loadStripe(stripeKey) : null;
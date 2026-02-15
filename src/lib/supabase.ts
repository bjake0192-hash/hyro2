import { createClient } from "@supabase/supabase-js";

// Load from environment with fallback for production
// If Bolt doesn't support env vars, these fallbacks will be used
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || "https://vcxcrconlsrlfmwhrrqf.supabase.co";
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.VITE_SUPABASE_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZjeGNyY29ubHNybGZtd2hycnFmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTk2NjA4NjEsImV4cCI6MjA3NTIzNjg2MX0.u6kS-hXU8OYH_CU1aVO4jQGG7GQKkM023DYCpBtbrgI";

// Debug: Log what we're getting from environment
if (import.meta.env.DEV) {
  console.log("🔍 Environment check:", {
    VITE_SUPABASE_URL: supabaseUrl ? `✓ Set (${supabaseUrl.substring(0, 30)}...)` : "✗ Missing",
    VITE_SUPABASE_ANON_KEY: import.meta.env.VITE_SUPABASE_ANON_KEY ? "✓ Set" : "✗ Missing",
    VITE_SUPABASE_KEY: import.meta.env.VITE_SUPABASE_KEY ? "✓ Set" : "✗ Missing",
    allEnvKeys: Object.keys(import.meta.env).filter(k => k.startsWith('VITE_'))
  });
}

// Create Supabase client - use placeholders in dev if missing to allow app to load
let supabaseClient;
let isPlaceholderClient = false;

// Check if we're using the hardcoded fallback values (production)
const isUsingFallback = supabaseUrl === "https://vcxcrconlsrlfmwhrrqf.supabase.co" && 
                        supabaseKey === "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZjeGNyY29ubHNybGZtd2hycnFmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTk2NjA4NjEsImV4cCI6MjA3NTIzNjg2MX0.u6kS-hXU8OYH_CU1aVO4jQGG7GQKkM023DYCpBtbrgI";

if (!supabaseUrl || !supabaseKey || (!isUsingFallback && (supabaseUrl === "https://placeholder.supabase.co" || supabaseKey === "placeholder-key"))) {
  const errorMsg = `
    ⚠️ Missing Supabase environment variables!
    
    Please ensure your .env file contains:
    VITE_SUPABASE_URL=https://your-project.supabase.co
    VITE_SUPABASE_ANON_KEY=your-anon-key
    
    Then restart your dev server with: npm run dev
  `;
  console.error(errorMsg);
  
  // Always create a placeholder client to allow app to load
  // This prevents the app from crashing - API calls will fail but UI will render
  supabaseClient = createClient(
    supabaseUrl || "https://placeholder.supabase.co",
    supabaseKey || "placeholder-key",
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    }
  );
  isPlaceholderClient = true;
  console.warn("⚠️ Using placeholder Supabase client. Environment variables not loaded!");
  console.warn("⚠️ Please ensure your .env file is in the project root and restart your dev server with: npm run dev");
} else {
  // Create the real client
  supabaseClient = createClient(supabaseUrl, supabaseKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  if (import.meta.env.DEV) {
    console.log("✅ Supabase client initialized successfully!");
    console.log("📍 URL:", supabaseUrl);
  }
  if (isUsingFallback && !import.meta.env.DEV) {
    console.log("✅ Using production Supabase configuration");
  }
}

// Export the client
export const supabase = supabaseClient;

// Export a helper to check if we're using a placeholder client
export const isSupabaseConfigured = () => !isPlaceholderClient;

// ----------------------------
// TYPES
// ----------------------------

export type Profile = {
  id: string;
  email: string;
  full_name: string;
  company_name?: string;
  phone?: string;
  location?: string;
  is_business: boolean;
  business_name?: string;
  address_line1?: string;
  address_line2?: string;
  city?: string;
  state?: string;
  postal_code?: string;
  country?: string;
  tax_id?: string;
  bank_account_holder?: string;
  bank_account_number?: string;
  bank_routing_number?: string;
  bank_name?: string;
  is_admin?: boolean;
  is_corporate_account?: boolean;
  is_master_admin?: boolean;
  is_test_account?: boolean;
  admin_tab_permissions?: string[];
  account_type?: "master" | "admin" | "corporate" | "child" | "vendor" | "client";
  parent_account_id?: string;
  logo_url?: string;
  business_description?: string;
  address?: string;
  contact_name?: string;
  // Stripe Connect fields
  stripe_connect_account_id?: string | null;
  stripe_connect_account_status?: string | null;
  stripe_connect_onboarding_complete?: boolean;
  stripe_connect_payouts_enabled?: boolean;
  stripe_connect_charges_enabled?: boolean;
  // VAT Registration fields
  is_vat_registered?: boolean;
  vat_registration_number?: string;
  company_number?: string;
  business_address?: string;
  business_address_lat?: number;
  business_address_lng?: number;
  created_at: string;
  updated_at: string;
};

export type Listing = {
  id: string;
  owner_id: string;
  title: string;
  description: string;
  category: string;
  daily_rate: number;
  commission_rate?: number;
  location: string;
  latitude?: number;
  longitude?: number;
  images: string[];
  specifications?: {
    dvla?: {
      make?: string;
      model?: string;
      colour?: string;
      fuelType?: string;
      yearOfManufacture?: number;
      engineCapacity?: number;
      co2Emissions?: number;
      vehicleType?: string;
      [key: string]: any;
    };
    [key: string]: any;
  };
  status: "active" | "inactive" | "maintenance";
  delivery_area?: string;
  tags?: string[];
  specifications_text?: string;
  ai_enriched?: boolean;
  allow_same_day_booking?: boolean;
  minimum_lead_time_days?: number;
  is_deleted?: boolean;
  deleted_at?: string;
  registration_number?: string;
  distance?: number;
  average_item_rating?: number;
  total_item_ratings?: number;
  created_at: string;
  updated_at: string;
  owner?: {
    id?: string;
    account_type?: 'vendor' | 'corporate' | 'client' | 'child' | 'master';
    is_vat_registered?: boolean;
    is_corporate_account?: boolean;
    average_vendor_rating?: number;
    total_vendor_ratings?: number;
    [key: string]: any;
  };
};

export type Booking = {
  id: string;
  listing_id: string;
  renter_id: string;
  owner_id: string;
  start_date: string;
  end_date: string;
  total_amount: number;
  status: "pending" | "confirmed" | "active" | "completed" | "cancelled";
  assigned_to?: string;
  created_at: string;
  updated_at: string;
};

import { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { supabase, Listing } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { useLocale } from "../contexts/LocaleContext";
import { useVat } from "../contexts/VatContext";
import { calculatePriceForListing, getVatLabelForListing } from "../utils/vatUtils";
import { Check, MapPin, CheckCircle } from "lucide-react";
import LocationAutocomplete from "./LocationAutocomplete";
import MapView from "./MapView";
import BrandedLoader from "./BrandedLoader";
import { Elements, PaymentElement, useStripe, useElements } from "@stripe/react-stripe-js";
import { stripePromise } from "../lib/stripe";
import { getDashboardPath } from "../utils/dashboardUtils";
import { attachListingOwners } from "../lib/profiles";

const TAX_RATE = 0.2;

export default function Checkout() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const listingId = searchParams.get("listingId") || "";
  const startDate = searchParams.get("start") || "";
  const endDate = searchParams.get("end") || "";
  const plan = searchParams.get("plan") || ""; // "corporate" or "pro"

  const { user, profile } = useAuth();
  
  const getDashboardPathForUser = () => getDashboardPath(profile);
  const { currencySymbol } = useLocale();
  const { vatPreference } = useVat();

  const [listing, setListing] = useState<Listing | null>(null);
  const [loading, setLoading] = useState(true);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [step, setStep] = useState<"details" | "payment" | "success">("details");
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [pendingBookingData, setPendingBookingData] = useState<any>(null);
  const [confirmedBookingId, setConfirmedBookingId] = useState<string | null>(null);

  // Customer details
  const [customerName, setCustomerName] = useState("");
  const [customerCompany, setCustomerCompany] = useState("");
  const [customerVatNumber, setCustomerVatNumber] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");

  // Delivery details
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [deliveryNotes, setDeliveryNotes] = useState("");
  const [deliveryCoords, setDeliveryCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [willCollect, setWillCollect] = useState(false);

  // Discount states
  const [discountCodeInput, setDiscountCodeInput] = useState(""); // user-entered code
  const [discountCodeId, setDiscountCodeId] = useState<string | null>(null); // UUID for booking
  const [discountAmount, setDiscountAmount] = useState(0);
  const [discountError, setDiscountError] = useState("");

  // --- Fetch listing ---
  useEffect(() => {
    // If upgrading a plan, skip listing fetch
    if (plan) {
      setLoading(false);
      return;
    }

    if (!listingId) {
      setLoading(false);
      return;
    }

    const fetchListing = async () => {
      try {
        const { data, error } = await supabase
          .from("listings")
          .select(`
            *
          `)
          .eq("id", listingId)
          .single();
        if (error) throw error;
        const [listingWithOwner] = await attachListingOwners([data as any]);
        setListing(listingWithOwner as Listing);
      } catch (err) {
        console.error("Error fetching listing:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchListing();
  }, [listingId, plan]);

  // Scroll to top when component mounts or listingId changes
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    // Also scroll document element for better compatibility
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [listingId]);

  // --- Prefill customer details ---
  useEffect(() => {
    // Always start at details step for new checkout
    setStep("details");
    
    // Load saved checkout data from localStorage first
    const savedCheckout = localStorage.getItem(`checkout_draft_${listingId}`);
    if (savedCheckout) {
      try {
        const parsed = JSON.parse(savedCheckout);
        
        // Only restore if the saved data is for the same listing and is recent (within 1 hour)
        const isRecent = parsed.timestamp && (Date.now() - parsed.timestamp < 3600000);
        const isSameListing = parsed.listingId === listingId || !parsed.listingId;
        
        if (isRecent && isSameListing) {
          setCustomerName(parsed.customerName || "");
          setCustomerCompany(parsed.customerCompany || "");
          setCustomerVatNumber(parsed.customerVatNumber || "");
          setCustomerPhone(parsed.customerPhone || "");
          setCustomerEmail(parsed.customerEmail || "");
          setDeliveryAddress(parsed.deliveryAddress || "");
          setDeliveryNotes(parsed.deliveryNotes || "");
          setDeliveryCoords(parsed.deliveryCoords || null);
          setDiscountCodeInput(parsed.discountCodeInput || "");
          
          // NEVER restore payment step - always start at details
          // Only restore payment data if user explicitly navigated back
          setStep("details");
        } else {
          // Clear old/invalid saved data
          localStorage.removeItem(`checkout_draft_${listingId}`);
        }
      } catch (e) {
        console.error('Failed to load saved checkout data:', e);
        localStorage.removeItem(`checkout_draft_${listingId}`);
      }
    }

    // Then prefill from profile if fields are empty
    if (profile && !customerName && !customerEmail) {
      setCustomerName(profile.full_name || "");
      setCustomerEmail(profile.email || "");
      setCustomerPhone(profile.phone || "");
      setCustomerCompany(profile.business_name || "");
      setCustomerVatNumber(profile.tax_id || "");
    }
  }, [profile, listingId]);

  // Save checkout form state to localStorage (debounced) - but never save payment step
  useEffect(() => {
    if (step === "success" || step === "payment") return; // Don't save payment step or success

    const timeoutId = setTimeout(() => {
      const dataToSave = {
        listingId, // Include listingId to verify it matches
        customerName,
        customerCompany,
        customerVatNumber,
        customerPhone,
        customerEmail,
        deliveryAddress,
        deliveryNotes,
        deliveryCoords,
        discountCodeInput,
        step: "details", // Always save as details step
        timestamp: Date.now(),
      };
      localStorage.setItem(`checkout_draft_${listingId}`, JSON.stringify(dataToSave));
    }, 500);

    return () => clearTimeout(timeoutId);
  }, [customerName, customerCompany, customerVatNumber, customerPhone, customerEmail, deliveryAddress, deliveryNotes, deliveryCoords, discountCodeInput, listingId]);

  // Clear saved draft on successful booking
  useEffect(() => {
    if (step === "success") {
      localStorage.removeItem(`checkout_draft_${listingId}`);
    }
  }, [step, listingId]);

  // Scroll to top when step changes to payment or success
  useEffect(() => {
    if (step === "payment" || step === "success") {
      // Immediate scroll
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
      
      // Also use requestAnimationFrame as backup
      requestAnimationFrame(() => {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;
      });
    }
  }, [step]);

  // --- Calculate rental days ---
  const calculateDays = () => {
    const start = new Date(startDate);
    const end = new Date(endDate);
    return Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  };

  // --- Subtotal calculation based on listing owner's VAT status and user preference ---
  const calculateSubtotal = () => {
    if (!listing) return 0;
    // Use VAT-adjusted daily rate based on listing owner's VAT status
    const listingOwner = (listing as any).owner;
    const dailyRateDisplay = calculatePriceForListing(listing.daily_rate, listingOwner, vatPreference);
    return dailyRateDisplay * calculateDays();
  };

  // --- Get base subtotal excl VAT (before discount) ---
  const getBaseSubtotalExclVat = () => {
    if (!listing) return 0;
    return listing.daily_rate * calculateDays();
  };

  // --- Get discount amount applied to excl VAT ---
  // Discounts are now always calculated on excl VAT amount, so return as-is
  const getDiscountOnExclVat = () => {
    return discountAmount;
  };

  // --- Calculate VAT amount based on listing owner's VAT status ---
  const calculateTax = () => {
    if (!listing) return 0;
    const listingOwner = (listing as any).owner;
    const ownerIsVatRegistered = listingOwner && (
      (listingOwner.account_type === 'vendor' || listingOwner.account_type === 'corporate' || listingOwner.is_corporate_account) &&
      listingOwner.is_vat_registered === true
    );
    
    // If owner is not VAT registered, return 0
    if (!ownerIsVatRegistered) {
      return 0;
    }
    
    // For VAT-registered vendors, the stored daily_rate is EXCLUDING VAT
    // Calculate subtotal excl VAT after discount
    const baseSubtotalExclVat = getBaseSubtotalExclVat();
    const discountOnExclVat = getDiscountOnExclVat();
    const subtotalExclVatAfterDiscount = Math.max(0, baseSubtotalExclVat - discountOnExclVat);
    
    // Calculate VAT on the discounted excl VAT amount
    return subtotalExclVatAfterDiscount * TAX_RATE;
  };

  // --- Total calculation based on VAT preference ---
  const calculateTotal = () => {
    if (!listing) return 0;
    
    // Base subtotal excl VAT
    const baseSubtotalExclVat = getBaseSubtotalExclVat();
    
    // Get discount applied to excl VAT
    const discountOnExclVat = getDiscountOnExclVat();
    
    // Subtotal excl VAT after discount
    const subtotalExclVatAfterDiscount = Math.max(0, baseSubtotalExclVat - discountOnExclVat);
    
    // Calculate VAT on discounted amount
    const taxAmount = calculateTax();
    
    if (vatPreference === 'excl') {
      // Excl VAT: show discounted subtotal excl VAT + VAT
      return subtotalExclVatAfterDiscount + taxAmount;
    } else {
      // Incl VAT: discounted subtotal excl VAT + VAT = subtotalExclVatAfterDiscount * 1.2
      return subtotalExclVatAfterDiscount * (1 + TAX_RATE);
    }
  };

  // --- Apply discount code ---
  const applyDiscountCode = async () => {
    setDiscountError("");
    setDiscountAmount(0);
    setDiscountCodeId(null);

    if (!discountCodeInput) return;

    try {
      const { data: codeData, error } = await supabase
        .from("discount_codes")
        .select("*")
        .eq("code", discountCodeInput.toUpperCase())
        .single();

      if (error || !codeData) {
        setDiscountError("Invalid discount code");
        return;
      }

      if (!codeData.is_active) {
        setDiscountError("Discount code is inactive");
        return;
      }

      // Optional: only apply to corporate listings
      // if (listing?.owner_account_type !== "corporate") {
      //   setDiscountError("Discount codes only apply to corporate-owned listings");
      //   return;
      // }

      // Vendor restrictions
      if (codeData.vendor_ids?.length > 0 && !codeData.vendor_ids.includes(listing!.owner_id)) {
        setDiscountError("Discount code not valid for this vendor");
        return;
      }

      // Check minimum spend requirement (use excl VAT amount for consistency)
      const baseSubtotalExclVat = getBaseSubtotalExclVat();
      const subtotalDisplay = calculateSubtotal(); // For display/validation purposes
      if (codeData.min_order_value && subtotalDisplay < codeData.min_order_value) {
        setDiscountError(`Minimum order value of £${codeData.min_order_value} required`);
        return;
      }

      // Calculate discount - always apply to excl VAT amount
      // This ensures VAT is calculated on the discounted amount
      const amount =
        codeData.discount_type === "percentage"
          ? baseSubtotalExclVat * (codeData.discount_value / 100)
          : codeData.discount_value; // Fixed amounts are treated as excl VAT

      setDiscountAmount(amount);
      setDiscountCodeId(codeData.id); // store UUID for booking
    } catch (err) {
      console.error(err);
      setDiscountError("Failed to apply discount code");
    }
  };

    // --- Proceed to payment / booking ---
  const handleProceedToPayment = async () => {
    if (!customerName || !customerPhone || !customerEmail || (!willCollect && (!deliveryAddress || !deliveryCoords))) {
      alert("Please complete all required fields.");
      return;
    }

    try {
      setBookingLoading(true);

      const subtotal = calculateSubtotal();
      const taxAmount = calculateTax();
      const total = calculateTotal(); // VAT-inclusive total

      const bookingData = {
        listing_id: listingId,
        renter_id: user!.id,
        owner_id: listing!.owner_id,
        start_date: startDate,
        end_date: endDate,
        customer_name: customerName,
        customer_company: customerCompany || null,
        customer_vat_number: customerVatNumber || null,
        customer_phone: customerPhone,
        customer_email: customerEmail,
        delivery_address: willCollect ? null : deliveryAddress,
        delivery_latitude: willCollect ? null : deliveryCoords?.lat || null,
        delivery_longitude: willCollect ? null : deliveryCoords?.lng || null,
        will_collect: willCollect,
        delivery_notes: deliveryNotes,
        subtotal,
        discount_code_id: discountCodeId,
        discount_amount: discountAmount,
        tax_amount: taxAmount,
        total_amount: total,
        certification_image_url: null,
        certification_uploaded: false,
      };

      setPendingBookingData(bookingData);

      if (total <= 0) {
        // Free booking: insert immediately without Stripe
        const { data: bookingResult, error: bookingError } = await supabase.rpc("create_zero_amount_booking", {
          p_booking: { ...bookingData, total_amount: 0 },
        });
        if (bookingError) throw bookingError;
        if (bookingResult) {
          setConfirmedBookingId(bookingResult.id);
          setPendingBookingData({ ...bookingData, id: bookingResult.id });
          
          // Send booking confirmation email with a small delay to ensure booking is committed
          try {
            // Wait a bit to ensure the booking is fully committed to the database
            await new Promise(resolve => setTimeout(resolve, 500));
            await supabase.functions.invoke('send-booking-confirmation', {
              body: { bookingId: bookingResult.id }
            });
          } catch (emailError) {
            // Don't fail the booking if email fails
            console.error('Failed to send booking confirmation email:', emailError);
          }
          
          // Generate receipt/invoice PDF
          try {
            await supabase.functions.invoke('generate-receipt', {
              body: { bookingId: bookingResult.id }
            });
          } catch (receiptError) {
            // Don't fail the booking if receipt generation fails
            console.error('Failed to generate receipt PDF:', receiptError);
          }
        }
        setStep("success");
        return;
      }

      // Stripe payment for total > 0
      const amountInPence = Math.round(total * 100);
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://vcxcrconlsrlfmwhrrqf.supabase.co';
      
      // Use Connect payment intent if vendor has Connect account, otherwise fallback to regular
      const paymentUrl = `${supabaseUrl}/functions/v1/create-payment-intent-connect`;
      const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.VITE_SUPABASE_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZjeGNyY29ubHNybGZtd2hycnFmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTk2NjA4NjEsImV4cCI6MjA3NTIzNjg2MX0.u6kS-hXU8OYH_CU1aVO4jQGG7GQKkM023DYCpBtbrgI";
      
      console.log("Calling Connect payment intent endpoint:", paymentUrl);
      console.log("Using anon key:", anonKey ? `${anonKey.substring(0, 20)}...` : 'MISSING');
      
      const paymentResponse = await fetch(
        paymentUrl,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${anonKey}`,
            "apikey": anonKey,
          },
          body: JSON.stringify({ 
            bookingId: "pending", 
            amount: amountInPence,
            listingId: listingId,
            ownerId: listing?.owner_id,
          }),
        }
      );

      if (!paymentResponse.ok) {
        let errorMessage = `Failed to create payment intent (${paymentResponse.status})`;
        
        if (paymentResponse.status === 401) {
          errorMessage = `Unauthorized (401). Please check that VITE_SUPABASE_ANON_KEY is set correctly in your environment variables.`;
        } else if (paymentResponse.status === 404) {
          errorMessage = `Payment intent function not found (404). The edge function 'create-payment-intent' may not be deployed. Please deploy it using: supabase functions deploy create-payment-intent`;
        } else {
          try {
            const errorData = await paymentResponse.json();
            if (errorData.error) {
              errorMessage = errorData.error;
            }
          } catch (e) {
            const errorText = await paymentResponse.text();
            if (errorText) {
              errorMessage = errorText;
            }
          }
        }
        
        console.error("Payment intent creation failed:", {
          status: paymentResponse.status,
          statusText: paymentResponse.statusText,
          url: paymentUrl,
          error: errorMessage
        });
        
        throw new Error(errorMessage);
      }

      const paymentData = await paymentResponse.json();
      console.log("Payment intent created successfully:", {
        hasClientSecret: !!paymentData.clientSecret,
        clientSecretPrefix: paymentData.clientSecret?.substring(0, 20) + '...',
        mode: paymentData.mode || 'unknown'
      });
      
      if (!paymentData.clientSecret) {
        console.error("Payment intent response missing clientSecret:", paymentData);
        throw new Error("Payment intent created but no client secret returned");
      }
      
      // Validate that the payment intent mode matches the publishable key mode
      const publishableKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;
      if (publishableKey) {
        const isTestClientSecret = paymentData.clientSecret.startsWith('pi_test_');
        const isTestPublishableKey = publishableKey.startsWith('pk_test_');
        const isLiveClientSecret = paymentData.clientSecret.startsWith('pi_live_');
        const isLivePublishableKey = publishableKey.startsWith('pk_live_');
        
        // Extract account identifiers (the part after pk_live_ or pk_test_)
        const publishableAccountId = publishableKey.split('_')[2]?.substring(0, 8) || 'unknown';
        const intentAccountId = paymentData.accountId || 'unknown';
        
        console.log("Stripe key validation:", {
          publishableKeyMode: isTestPublishableKey ? 'test' : isLivePublishableKey ? 'live' : 'unknown',
          publishableAccountId: publishableAccountId,
          intentMode: paymentData.mode || 'unknown',
          intentAccountId: intentAccountId,
          clientSecretMode: isTestClientSecret ? 'test' : isLiveClientSecret ? 'live' : 'unknown'
        });
        
        // Check mode mismatch
        if ((isTestClientSecret && !isTestPublishableKey) || (isLiveClientSecret && !isLivePublishableKey)) {
          const clientMode = isTestClientSecret ? 'test' : isLiveClientSecret ? 'live' : 'unknown';
          const keyMode = isTestPublishableKey ? 'test' : isLivePublishableKey ? 'live' : 'unknown';
          console.error("⚠️ Stripe key mode mismatch detected:", {
            clientSecretMode: clientMode,
            publishableKeyMode: keyMode,
            message: `Payment intent created in ${clientMode} mode but publishable key is ${keyMode} mode`
          });
          throw new Error(`Stripe key mismatch: Payment intent was created in ${clientMode} mode, but your publishable key is ${keyMode} mode. Ensure both keys are from the same Stripe account and environment.`);
        }
        
        // Check account mismatch (if we have account IDs)
        if (intentAccountId !== 'unknown' && publishableAccountId !== 'unknown' && intentAccountId !== publishableAccountId) {
          console.error("⚠️ Stripe account mismatch detected:", {
            publishableAccountId: publishableAccountId,
            intentAccountId: intentAccountId,
            message: "Payment intent created with different Stripe account than publishable key"
          });
          throw new Error(`Stripe account mismatch: Payment intent was created with account ${intentAccountId}..., but your publishable key is from account ${publishableAccountId}.... Ensure both VITE_STRIPE_PUBLISHABLE_KEY (frontend) and STRIPE_SECRET_KEY (Edge Function) are from the same Stripe account.`);
        }
      }
      
      setClientSecret(paymentData.clientSecret);
      setStep("payment");
      
      // Scroll to top when moving to payment step
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error: any) {
      alert("Failed to process booking: " + error.message);
    } finally {
      setBookingLoading(false);
    }
  };

  // --- Handle plan upgrade ---
  const handlePlanUpgrade = async () => {
    if (!user) {
      alert("Please sign in to upgrade your plan.");
      return;
    }

    try {
      setBookingLoading(true);

      const { data: { session } } = await supabase.auth.getSession();
      const access_token = session?.access_token;

      if (!access_token) {
        throw new Error("Not authenticated");
      }

      // Determine price ID based on plan
      const priceId = plan === "corporate" 
        ? import.meta.env.VITE_STRIPE_CORPORATE_PRICE_ID 
        : import.meta.env.VITE_STRIPE_PRO_PRICE_ID;

      if (!priceId) {
        throw new Error(`Stripe price ID not configured for ${plan} plan`);
      }

      // Create Stripe Checkout Session for subscription
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL || 'https://vcxcrconlsrlfmwhrrqf.supabase.co'}/functions/v1/create-subscription-session`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${access_token}`,
            apikey: import.meta.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZjeGNyY29ubHNybGZtd2hycnFmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTk2NjA4NjEsImV4cCI6MjA3NTIzNjg2MX0.u6kS-hXU8OYH_CU1aVO4jQGG7GQKkM023DYCpBtbrgI',
          },
          body: JSON.stringify({
            price_id: priceId,
            plan_type: plan,
          }),
        }
      );

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || "Failed to create checkout session");
      }

      const data = await response.json();
      
      if (data.url) {
        // Redirect to Stripe Checkout
        window.location.href = data.url;
      } else {
        throw new Error("No checkout URL returned");
      }
    } catch (error: any) {
      console.error("Plan upgrade error:", error);
      alert("Failed to start upgrade process: " + (error.message || "Unknown error"));
    } finally {
      setBookingLoading(false);
    }
  };

  // --- Render loading ---
  if (loading) {
    return (
      <>
        <BrandedLoader show={true} message="Loading checkout..." />
        <div className="min-h-screen bg-slate-50" />
      </>
    );
  }

  // --- Plan upgrade UI ---
  if (plan) {
    const planDetails = plan === "corporate" 
      ? {
          name: "Corporate",
          price: 99,
          description: "Ideal for growing businesses with team management needs",
          features: [
            "Unlimited listings",
            "Team management & child accounts",
            "Advanced booking management",
            "Priority support",
            "Enhanced analytics",
            "Custom branding",
            "Bulk operations",
          ],
        }
      : {
          name: "Pro",
          price: 199,
          description: "The ultimate solution for enterprise-level operations",
          features: [
            "Everything in Corporate",
            "Advanced analytics & reporting",
            "API access",
            "Dedicated account manager",
            "24/7 priority support",
            "Custom integrations",
            "White-label options",
            "Advanced security features",
          ],
        };

    return (
      <div className="min-h-screen bg-slate-50 py-8">
        <div className="max-w-2xl mx-auto px-4">
          <h1 className="text-3xl font-bold mb-8">Upgrade to {planDetails.name}</h1>

          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 mb-6">
            <h2 className="text-xl font-bold mb-4">Plan Details</h2>
            <div className="mb-4">
              <p className="text-slate-600 mb-4">{planDetails.description}</p>
              <div className="flex items-baseline gap-2">
                <span className="text-4xl font-bold text-slate-900">£{planDetails.price}</span>
                <span className="text-slate-600">per month</span>
              </div>
            </div>

            <ul className="space-y-2 mb-6">
              {planDetails.features.map((feature, index) => (
                <li key={index} className="flex items-start gap-2">
                  <Check className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
                  <span className="text-slate-700">{feature}</span>
                </li>
              ))}
            </ul>

            <div className="bg-slate-50 rounded-lg p-4 mb-6">
              <h3 className="font-semibold mb-2">Summary</h3>
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span>Monthly Subscription</span>
                  <span>{currencySymbol}{planDetails.price.toFixed(2)}</span>
                </div>
                <div className="border-t pt-2 flex justify-between font-bold">
                  <span>Total</span>
                  <span>{currencySymbol}{planDetails.price.toFixed(2)}/month</span>
                </div>
              </div>
            </div>

            <button
              onClick={handlePlanUpgrade}
              disabled={bookingLoading}
              className="w-full bg-slate-900 text-white py-3 px-6 rounded-lg font-semibold hover:bg-slate-800 disabled:opacity-50"
            >
              {bookingLoading ? "Processing..." : `Upgrade to ${planDetails.name}`}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!listing) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p>Listing not found.</p>
      </div>
    );
  }

  // --- Payment step ---
  if (step === "payment" && clientSecret && pendingBookingData) {
    // Check if Stripe publishable key is configured
    const stripeKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;
    const isProduction = import.meta.env.PROD;
    
    // Debug logging
    console.log('🔍 Checkout Payment Step - Stripe Key Check:', {
      hasStripeKey: !!stripeKey,
      stripeKeyLength: stripeKey?.length || 0,
      stripeKeyPreview: stripeKey ? stripeKey.substring(0, 12) + '...' : 'MISSING',
      hasStripePromise: !!stripePromise,
      mode: import.meta.env.MODE,
      allViteKeys: Object.keys(import.meta.env).filter(k => k.startsWith('VITE_'))
    });
    
    if (!stripeKey) {
      return (
        <div className="min-h-screen bg-slate-50 py-8">
          <div className="max-w-2xl mx-auto px-4">
            <div className="bg-red-50 border border-red-200 text-red-700 p-6 rounded-lg">
              <h2 className="text-xl font-bold mb-2">Stripe Configuration Required</h2>
              <p className="mb-4">The Stripe publishable key is not configured. This is required to process payments.</p>
              
              {/* Debug Information */}
              <div className="mb-4 p-3 bg-slate-50 rounded border border-slate-200">
                <p className="text-xs font-semibold text-slate-700 mb-2">🔍 Debug Information:</p>
                <div className="text-xs font-mono space-y-1">
                  <div>Mode: {import.meta.env.MODE || 'unknown'}</div>
                  <div>Is Dev: {import.meta.env.DEV ? 'Yes' : 'No'}</div>
                  <div>Is Prod: {import.meta.env.PROD ? 'Yes' : 'No'}</div>
                  <div>Key Found: {stripeKey ? 'Yes' : 'No'}</div>
                  <div>Key Length: {stripeKey?.length || 0}</div>
                  <div>Key Preview: {stripeKey ? stripeKey.substring(0, 12) + '...' : 'MISSING'}</div>
                  <div className="mt-2">Available VITE_ keys:</div>
                  <div className="pl-2 text-slate-600">
                    {Object.keys(import.meta.env).filter(k => k.startsWith('VITE_')).length > 0 ? (
                      Object.keys(import.meta.env).filter(k => k.startsWith('VITE_')).map(k => (
                        <div key={k}>- {k}</div>
                      ))
                    ) : (
                      <div className="text-red-600">No VITE_ keys found!</div>
                    )}
                  </div>
                </div>
              </div>

              <div className="bg-white p-4 rounded-lg border border-red-200 mt-4">
                {isProduction ? (
                  <>
                    <p className="text-sm font-semibold mb-2 text-red-700">⚠️ PRODUCTION MODE DETECTED</p>
                    <p className="text-sm mb-3">The environment variable is missing in your published site.</p>
                    <p className="text-sm font-semibold mb-2">To fix this in Bolt.new:</p>
                    <ol className="list-decimal list-inside space-y-2 text-sm mb-4">
                      <li>Go to Bolt.new → Your Project</li>
                      <li>Click on <strong>Deployment Settings</strong> or <strong>Environment Variables</strong></li>
                      <li>Add a new environment variable:
                        <div className="bg-slate-100 p-2 rounded mt-1 font-mono text-xs">
                          Key: VITE_STRIPE_PUBLISHABLE_KEY<br/>
                          Value: pk_test_your_stripe_key_here
                        </div>
                      </li>
                      <li>Get your Stripe publishable key from <a href="https://dashboard.stripe.com/apikeys" target="_blank" rel="noopener noreferrer" className="text-blue-600 underline">Stripe Dashboard → API Keys</a></li>
                      <li>Save and <strong>redeploy</strong> your site</li>
                    </ol>
                  </>
                ) : (
                  <>
                    <p className="text-sm font-semibold mb-2">To fix this:</p>
                    <ol className="list-decimal list-inside space-y-1 text-sm">
                      <li>Create a <code className="bg-slate-100 px-1 rounded">.env</code> file in your project root (if it doesn't exist)</li>
                      <li>Add the following line: <code className="bg-slate-100 px-1 rounded">VITE_STRIPE_PUBLISHABLE_KEY=your_stripe_publishable_key</code></li>
                      <li>Get your Stripe publishable key from <a href="https://dashboard.stripe.com/apikeys" target="_blank" rel="noopener noreferrer" className="text-blue-600 underline">Stripe Dashboard → API Keys</a></li>
                      <li><strong>Restart your development server</strong> (important: env vars are only loaded on startup)</li>
                    </ol>
                    <p className="text-xs mt-4 text-slate-600">
                      <strong>For Bolt.new Production:</strong> You must also set this in Bolt.new's deployment settings before publishing.
                    </p>
                    <p className="text-xs text-slate-600 mt-2">
                      <strong>Debug:</strong> Check the browser console (F12) for detailed debug information about what environment variables are being loaded.
                    </p>
                  </>
                )}
                <p className="text-xs text-slate-600 mt-4 pt-4 border-t border-slate-200">
                  <strong>Common Issues:</strong>
                  <ul className="list-disc list-inside mt-1 space-y-1">
                    <li>Variable name must be exactly <code className="bg-slate-100 px-1 rounded">VITE_STRIPE_PUBLISHABLE_KEY</code> (case-sensitive)</li>
                    <li>No spaces around the = sign in .env file</li>
                    <li>Server must be restarted after adding to .env</li>
                    <li>In Bolt.new, check both development AND production environment variables</li>
                  </ul>
                </p>
              </div>
            </div>
          </div>
        </div>
      );
    }

    // Validate clientSecret format (should start with pi_ or contain secret)
    if (!clientSecret || (!clientSecret.startsWith('pi_') && !clientSecret.includes('secret'))) {
      return (
        <div className="min-h-screen bg-slate-50 py-8">
          <div className="max-w-2xl mx-auto px-4">
            <div className="bg-red-50 border border-red-200 text-red-700 p-6 rounded-lg">
              <h2 className="text-xl font-bold mb-2">Payment Error</h2>
              <p>Invalid payment configuration. Please try again or contact support.</p>
              <p className="text-xs mt-2">Client secret format invalid.</p>
            </div>
          </div>
        </div>
      );
    }

    // Check if stripePromise is null (key not configured)
    if (!stripePromise) {
      const isProduction = import.meta.env.PROD;
      return (
        <div className="min-h-screen bg-slate-50 py-8">
          <div className="max-w-2xl mx-auto px-4">
            <div className="bg-red-50 border border-red-200 text-red-700 p-6 rounded-lg">
              <h2 className="text-xl font-bold mb-2">Stripe Configuration Error</h2>
              <p className="mb-4">Stripe publishable key is not configured. This is required to process payments.</p>
              <div className="bg-white p-4 rounded-lg border border-red-200 mt-4">
                {isProduction ? (
                  <>
                    <p className="text-sm font-semibold mb-2 text-red-700">⚠️ PRODUCTION MODE DETECTED</p>
                    <p className="text-sm mb-3">The environment variable is missing in your published site.</p>
                    <p className="text-sm font-semibold mb-2">To fix this in Bolt.new:</p>
                    <ol className="list-decimal list-inside space-y-2 text-sm mb-4">
                      <li>Go to Bolt.new → Your Project</li>
                      <li>Click on <strong>Deployment Settings</strong> or <strong>Environment Variables</strong></li>
                      <li>Add a new environment variable:
                        <div className="bg-slate-100 p-2 rounded mt-1 font-mono text-xs">
                          Key: VITE_STRIPE_PUBLISHABLE_KEY<br/>
                          Value: pk_test_your_stripe_key_here
                        </div>
                      </li>
                      <li>Get your Stripe publishable key from <a href="https://dashboard.stripe.com/apikeys" target="_blank" rel="noopener noreferrer" className="text-blue-600 underline">Stripe Dashboard → API Keys</a></li>
                      <li>Save and <strong>redeploy</strong> your site</li>
                    </ol>
                  </>
                ) : (
                  <>
                    <p className="text-sm font-semibold mb-2">To fix this:</p>
                    <ol className="list-decimal list-inside space-y-1 text-sm">
                      <li>Create a <code className="bg-slate-100 px-1 rounded">.env</code> file in your project root (if it doesn't exist)</li>
                      <li>Add the following line: <code className="bg-slate-100 px-1 rounded">VITE_STRIPE_PUBLISHABLE_KEY=your_stripe_publishable_key</code></li>
                      <li>Get your Stripe publishable key from <a href="https://dashboard.stripe.com/apikeys" target="_blank" rel="noopener noreferrer" className="text-blue-600 underline">Stripe Dashboard → API Keys</a></li>
                      <li>Restart your development server</li>
                    </ol>
                    <p className="text-xs mt-4 text-slate-600">
                      <strong>For Bolt.new Production:</strong> You must also set this in Bolt.new's deployment settings before publishing.
                    </p>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      );
    }

    // Log payment step details for debugging
    const publishableKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;
    console.log("Payment step - Details:", {
      hasClientSecret: !!clientSecret,
      clientSecretPrefix: clientSecret?.substring(0, 20) + '...',
      hasStripePromise: !!stripePromise,
      stripeKey: publishableKey ? `Set (${publishableKey.substring(0, 12)}...)` : 'Missing',
      stripeKeyPrefix: publishableKey?.substring(0, 12), // pk_test_ or pk_live_
      amount: calculateTotal()
    });
    
    // Validate that publishable key matches the clientSecret account
    // Client secrets from test mode start with pi_test_, live mode with pi_live_
    // Publishable keys from test mode start with pk_test_, live mode with pk_live_
    if (clientSecret && publishableKey) {
      const isTestClientSecret = clientSecret.startsWith('pi_test_');
      const isTestPublishableKey = publishableKey.startsWith('pk_test_');
      const isLiveClientSecret = clientSecret.startsWith('pi_live_');
      const isLivePublishableKey = publishableKey.startsWith('pk_live_');
      
      if ((isTestClientSecret && !isTestPublishableKey) || (isLiveClientSecret && !isLivePublishableKey)) {
        console.error("⚠️ Stripe key mismatch detected:", {
          clientSecretMode: isTestClientSecret ? 'test' : isLiveClientSecret ? 'live' : 'unknown',
          publishableKeyMode: isTestPublishableKey ? 'test' : isLivePublishableKey ? 'live' : 'unknown'
        });
      }
    }

    return (
      <div className="min-h-screen bg-slate-50 py-8">
        <div className="max-w-2xl mx-auto px-4">
          <h1 className="text-3xl font-bold mb-8">Complete Payment</h1>
          <Elements 
            stripe={stripePromise} 
            options={{ 
              clientSecret,
              appearance: {
                theme: 'stripe',
              },
            }} 
            key={clientSecret}
          >
            <PaymentForm
              bookingData={pendingBookingData}
              amount={calculateTotal()}
              onSuccess={(bookingId?: string, bookingData?: any) => {
                if (bookingId) {
                  setConfirmedBookingId(bookingId);
                }
                if (bookingData) {
                  setPendingBookingData(bookingData);
                }
                setStep("success");
              }}
              currencySymbol={currencySymbol}
            />
          </Elements>
        </div>
      </div>
    );
  }

  // --- Success step ---
  if (step === "success") {
    const bookingData = pendingBookingData;
    const days = bookingData ? Math.ceil((new Date(endDate).getTime() - new Date(startDate).getTime()) / (1000 * 60 * 60 * 24)) : 0;
    
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-cyan-50 to-sky-50 py-8">
        <div className="max-w-4xl mx-auto px-4">
          {/* Success Header */}
          <div className="bg-white rounded-2xl shadow-2xl p-8 sm:p-10 text-center mb-8 border border-green-100">
            <div className="flex justify-center mb-6">
              <div className="w-20 h-20 bg-gradient-to-br from-green-400 to-green-600 rounded-full flex items-center justify-center shadow-lg">
                <Check className="w-12 h-12 text-white" />
              </div>
            </div>
            <h2 className="text-3xl sm:text-4xl font-bold mb-3 text-slate-900">Booking Confirmed!</h2>
            <p className="text-slate-600 mb-4 text-base sm:text-lg">
              Your booking has been confirmed. A confirmation email will be sent shortly.
            </p>
            {confirmedBookingId && (
              <div className="inline-flex items-center gap-2 px-4 py-2 bg-slate-100 rounded-lg">
                <span className="text-sm text-slate-600">Booking Reference:</span>
                <span className="font-mono font-semibold text-slate-900">{confirmedBookingId.substring(0, 8)}</span>
              </div>
            )}
            <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
              <button
                onClick={() => navigate(getDashboardPathForUser())}
                className="px-6 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg font-semibold hover:from-blue-700 hover:to-blue-800 transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2"
              >
                <CheckCircle className="w-5 h-5" />
                Go to Dashboard
              </button>
              <button
                onClick={() => navigate('/')}
                className="px-6 py-3 bg-white text-slate-700 border-2 border-slate-300 rounded-lg font-semibold hover:bg-slate-50 transition-all shadow-sm hover:shadow-md"
              >
                Browse More Listings
              </button>
            </div>
          </div>

          {/* Order Summary */}
          {bookingData && listing && (
            <div className="bg-white rounded-2xl shadow-lg border border-slate-200 p-6 sm:p-8 mb-6">
              <h3 className="text-2xl font-bold mb-6 text-slate-900 border-b border-slate-200 pb-4">Order Summary</h3>
              
              {/* Equipment Details */}
              <div className="border-b border-slate-200 pb-6 mb-6">
                <h4 className="text-sm font-semibold text-slate-700 mb-4 uppercase tracking-wide">Equipment</h4>
                <div className="flex flex-col sm:flex-row items-start gap-4">
                  <img
                    src={listing.images?.[0] || "/placeholder.jpg"}
                    alt={listing.title}
                    className="w-full sm:w-32 h-32 object-cover rounded-xl border-2 border-slate-200 shadow-sm"
                  />
                  <div className="flex-1">
                    <h5 className="font-semibold text-xl text-slate-900 mb-2">{listing.title}</h5>
                    <p className="text-sm text-slate-600 mb-3 flex items-center">
                      <MapPin className="w-4 h-4 mr-1.5 text-blue-600" />
                      {listing.location}
                    </p>
                    <div className="bg-slate-50 rounded-lg p-3 text-sm text-slate-700">
                      <p className="mb-1"><strong className="text-slate-900">Rental Period:</strong> {new Date(startDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })} - {new Date(endDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
                      <p><strong className="text-slate-900">Duration:</strong> {days} {days === 1 ? 'day' : 'days'}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Customer Details */}
              <div className="border-b border-slate-200 pb-6 mb-6">
                <h4 className="text-sm font-semibold text-slate-700 mb-4 uppercase tracking-wide">Customer Information</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm bg-slate-50 rounded-lg p-4">
                  <div>
                    <p className="text-slate-500 mb-1">Name</p>
                    <p className="font-medium text-slate-900">{bookingData.customer_name || customerName || 'N/A'}</p>
                  </div>
                  <div>
                    <p className="text-slate-500 mb-1">Email</p>
                    <p className="font-medium text-slate-900">{bookingData.customer_email || customerEmail || 'N/A'}</p>
                  </div>
                  {bookingData.customer_phone && (
                    <div>
                      <p className="text-slate-500 mb-1">Phone</p>
                      <p className="font-medium text-slate-900">{bookingData.customer_phone}</p>
                    </div>
                  )}
                  {bookingData.customer_company && (
                    <div>
                      <p className="text-slate-500 mb-1">Company</p>
                      <p className="font-medium text-slate-900">{bookingData.customer_company}</p>
                    </div>
                  )}
                  {bookingData.customer_vat_number && (
                    <div>
                      <p className="text-slate-500 mb-1">VAT Number</p>
                      <p className="font-medium text-slate-900">{bookingData.customer_vat_number}</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Delivery/Collection Details */}
              {(bookingData.delivery_address || bookingData.will_collect) && (
                <div className="border-b border-slate-200 pb-6 mb-6">
                  <h4 className="text-sm font-semibold text-slate-700 mb-4 uppercase tracking-wide">
                    {bookingData.will_collect ? 'Collection Information' : 'Delivery Information'}
                  </h4>
                  <div className="text-sm bg-slate-50 rounded-lg p-4">
                    {bookingData.will_collect ? (
                      <>
                        <p className="text-slate-500 mb-2 font-medium">Collection Address</p>
                        <p className="font-semibold text-slate-900 mb-3 text-base">
                          {listing?.pickup_available ? 'Details sent to your email' : 'Please contact the vendor for collection details'}
                        </p>
                        <div className="flex items-center gap-2 px-3 py-2 bg-green-50 border border-green-200 rounded-lg mt-3">
                          <CheckCircle className="w-4 h-4 text-green-600 flex-shrink-0" />
                          <p className="text-sm text-green-700 font-medium">You will collect the equipment from the vendor's address</p>
                        </div>
                      </>
                    ) : (
                      <>
                        <p className="text-slate-500 mb-2 font-medium">Delivery Address</p>
                        <p className="font-semibold text-slate-900 mb-3 text-base">{bookingData.delivery_address}</p>
                        {bookingData.delivery_notes && (
                          <>
                            <p className="text-slate-500 mb-2 font-medium mt-4">Delivery Notes</p>
                            <p className="text-slate-900 bg-white rounded p-2 border border-slate-200">{bookingData.delivery_notes}</p>
                          </>
                        )}
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* Pricing Breakdown */}
              <div>
                <h4 className="text-sm font-semibold text-slate-700 mb-4 uppercase tracking-wide">Pricing Breakdown</h4>
                <div className="bg-gradient-to-br from-slate-50 to-slate-100 rounded-xl p-5 border border-slate-200">
                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between items-center py-2 border-b border-slate-200">
                      <span className="text-slate-600">Subtotal</span>
                      <span className="font-semibold text-slate-900">{currencySymbol}{(bookingData.subtotal || 0).toFixed(2)}</span>
                    </div>
                    {bookingData.discount_amount > 0 && (
                      <div className="flex justify-between items-center py-2 border-b border-slate-200">
                        <span className="text-green-700">Discount</span>
                        <span className="font-semibold text-green-600">-{currencySymbol}{bookingData.discount_amount.toFixed(2)}</span>
                      </div>
                    )}
                    {bookingData.tax_amount > 0 && (
                      <div className="flex justify-between items-center py-2 border-b border-slate-200">
                        <span className="text-slate-600">VAT (20%)</span>
                        <span className="font-semibold text-slate-900">{currencySymbol}{bookingData.tax_amount.toFixed(2)}</span>
                      </div>
                    )}
                    <div className="flex justify-between items-center pt-3 mt-3 border-t-2 border-slate-300">
                      <span className="text-lg font-bold text-slate-900">Total ({getVatLabelForListing((listing as any)?.owner, vatPreference)})</span>
                      <span className="text-xl font-bold text-slate-900">{currencySymbol}{(bookingData.total_amount || 0).toFixed(2)}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Next Steps */}
          <div className="bg-gradient-to-br from-blue-50 to-cyan-50 border-2 border-blue-200 rounded-2xl p-6 sm:p-8 shadow-sm">
            <h4 className="font-bold text-blue-900 mb-4 text-lg flex items-center gap-2">
              <CheckCircle className="w-5 h-5" />
              What's Next?
            </h4>
            <ul className="text-sm text-blue-800 space-y-2.5 list-none">
              <li className="flex items-start gap-2">
                <CheckCircle className="w-4 h-4 mt-0.5 text-blue-600 flex-shrink-0" />
                <span>You will receive a confirmation email shortly with all booking details</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle className="w-4 h-4 mt-0.5 text-blue-600 flex-shrink-0" />
                <span>The equipment owner will be notified and will confirm delivery arrangements</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle className="w-4 h-4 mt-0.5 text-blue-600 flex-shrink-0" />
                <span>You can view and manage your booking from your dashboard</span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    );
  }

  // --- Checkout Form ---
  return (
    <div className="min-h-screen bg-slate-50 py-8">
      <div className="max-w-4xl mx-auto px-4">
        <h1 className="text-3xl font-bold mb-8">Checkout</h1>

        {/* Equipment Details */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 mb-6">
          <h2 className="text-xl font-bold mb-4">Equipment Details</h2>
          <div className="flex items-start space-x-4">
            <img
              src={listing.images?.[0] || "/placeholder.jpg"}
              alt={listing.title}
              className="w-24 h-24 object-cover rounded-lg"
            />
            <div>
              <h3 className="font-semibold">{listing.title}</h3>
              <p className="text-sm text-slate-600">{listing.location}</p>
              <p className="text-sm text-slate-600">
                {new Date(startDate).toLocaleDateString()} - {new Date(endDate).toLocaleDateString()} ({calculateDays()} days)
              </p>
            </div>
          </div>
        </div>

        {/* Customer Details */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 mb-6">
          <h2 className="text-xl font-bold mb-4">Customer Details</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Full Name"
              className="border rounded-lg p-3 text-base"
            />
            <input
              type="tel"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="Phone Number"
              className="border rounded-lg p-3 text-base"
            />
            <input
              type="email"
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
              placeholder="Email Address"
              className="border rounded-lg p-3 text-base"
            />
            <input
              type="text"
              value={customerCompany}
              onChange={(e) => setCustomerCompany(e.target.value)}
              placeholder="Company (Optional)"
              className="border rounded-lg p-3 text-base"
            />
          </div>
        </div>

        {/* Discount Code */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 mb-6">
          <h2 className="text-xl font-bold mb-4">Discount Code</h2>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={discountCodeInput}
              onChange={(e) => setDiscountCodeInput(e.target.value.toUpperCase())}
              placeholder="Enter discount code"
              className="border rounded-lg p-3 flex-1 text-base"
            />
            <button
              type="button"
              onClick={applyDiscountCode}
              className="w-full sm:w-auto bg-blue-600 text-white px-4 py-3 rounded-lg font-semibold hover:bg-blue-700 whitespace-nowrap"
            >
              Apply
            </button>
          </div>
          {discountError && <p className="text-red-600 mt-2">{discountError}</p>}
          {discountAmount > 0 && (
            <p className="text-green-600 mt-2">
              Discount applied: {currencySymbol}{discountAmount.toFixed(2)}
            </p>
          )}
        </div>

                 {/* Delivery Details */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 mb-6">
          <h2 className="text-xl font-bold mb-4 flex items-center">
            <MapPin className="w-5 h-5 mr-2" /> Delivery Details
          </h2>
          <label className="flex items-center gap-2 mb-4 cursor-pointer">
            <input
              type="checkbox"
              checked={willCollect}
              onChange={(e) => {
                setWillCollect(e.target.checked);
                if (e.target.checked) {
                  setDeliveryAddress("");
                  setDeliveryCoords(null);
                }
              }}
              className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
            />
            <span className="text-sm font-medium text-slate-700">I Will Collect</span>
          </label>
          {!willCollect && (
            <>
              <LocationAutocomplete
                value={deliveryAddress}
                onChange={(address, lat, lng) => {
                  setDeliveryAddress(address);
                  if (lat && lng) setDeliveryCoords({ lat, lng });
                }}
                placeholder="Start typing your delivery address..."
              />
              {deliveryCoords && (
                <div className="mt-4 h-64 border rounded-lg overflow-hidden">
                  <MapView
                    listings={[]}
                    center={deliveryCoords}
                    zoom={15}
                    onMapClick={(lat, lng) => setDeliveryCoords({ lat, lng })}
                    deliveryMarker={deliveryCoords}
                  />
                </div>
              )}
              <textarea
                value={deliveryNotes}
                onChange={(e) => setDeliveryNotes(e.target.value)}
                placeholder="Additional delivery instructions"
                className="border rounded-lg p-3 mt-4 w-full"
              />
            </>
          )}
          {willCollect && (
            <p className="text-sm text-slate-600 mt-2">
              You will collect the equipment from the vendor's address. Collection details will be provided in your confirmation email.
            </p>
          )}
        </div>

        {/* Summary */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
          <h2 className="text-xl font-bold mb-4">Summary</h2>
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span>Daily Rate</span>
              <span>{currencySymbol}{calculatePriceForListing(listing.daily_rate, (listing as any).owner, vatPreference).toFixed(2)} <span className="text-xs text-slate-500">{getVatLabelForListing((listing as any).owner, vatPreference)}</span></span>
            </div>
            <div className="flex justify-between text-sm">
              <span>Number of Days</span>
              <span>{calculateDays()}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span>Subtotal ({getVatLabelForListing((listing as any).owner, vatPreference)})</span>
              <span>{currencySymbol}{calculateSubtotal().toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span>Discount</span>
              <span>-{currencySymbol}{discountAmount.toFixed(2)}</span>
            </div>
            {vatPreference === 'excl' && calculateTax() > 0 && (
              <div className="flex justify-between text-sm">
                <span>VAT (20%)</span>
                <span>{currencySymbol}{calculateTax().toFixed(2)}</span>
              </div>
            )}
            <div className="border-t pt-3 flex justify-between font-bold text-lg">
              <span>Total ({getVatLabelForListing((listing as any).owner, vatPreference)})</span>
              <span>{currencySymbol}{calculateTotal().toFixed(2)}</span>
            </div>
          </div>
        </div>

        {/* Payment Button */}
        <div className="mt-6">
          <button
            onClick={handleProceedToPayment}
            disabled={bookingLoading}
            className="w-full bg-slate-900 text-white py-3 px-6 rounded-lg font-semibold hover:bg-slate-800 disabled:opacity-50"
          >
            {bookingLoading ? "Processing..." : "Proceed to Payment"}
          </button>
        </div>
      </div>
    </div>
  );
}

/** PaymentForm Component */
function PaymentForm({ bookingData, amount, onSuccess, currencySymbol }: any) {
  const stripe = useStripe();
  const elements = useElements();
  const [processing, setProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [paymentElementReady, setPaymentElementReady] = useState(false);
  const [elementMounted, setElementMounted] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Rely on PaymentElement's onReady callback - no polling needed
  // The element will call onReady when it's actually ready

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements) {
      setErrorMessage("Payment form is not initialized. Please refresh the page.");
      return;
    }

    setProcessing(true);
    setErrorMessage(null);

    try {
      // Let Stripe handle the validation - it will return an error if element isn't ready
      const { error, paymentIntent } = await stripe.confirmPayment({
        elements,
        confirmParams: { return_url: window.location.href },
        redirect: "if_required",
      });

      if (error) {
        // Handle specific Stripe errors
        if (error.message?.includes('element') || error.message?.includes('mounted')) {
          setErrorMessage("Payment form is still loading. Please wait a few seconds and try again.");
        } else {
          setErrorMessage(error.message || "Payment failed");
        }
        setProcessing(false);
      } else {
        const finalBookingData = { ...bookingData, status: "confirmed", payment_status: "paid" };
        const { data: finalizeData, error: bookingError } = await supabase.functions.invoke("finalize-paid-booking", {
          body: {
            paymentIntentId: paymentIntent?.id,
            booking: bookingData,
          },
        });
        const bookingResult = finalizeData?.booking;
        if (bookingError || !bookingResult) {
          setErrorMessage("Payment succeeded but booking creation failed.");
          setProcessing(false);
          return;
        }
        // Store booking ID and updated booking data for success page
        if (bookingResult) {
          // Send booking confirmation email with a small delay to ensure booking is committed
          try {
            // Wait a bit to ensure the booking is fully committed to the database
            await new Promise(resolve => setTimeout(resolve, 500));
            await supabase.functions.invoke('send-booking-confirmation', {
              body: { bookingId: bookingResult.id }
            });
          } catch (emailError) {
            // Don't fail the booking if email fails
            console.error('Failed to send booking confirmation email:', emailError);
          }
          
          // Generate receipt/invoice PDF
          try {
            await supabase.functions.invoke('generate-receipt', {
              body: { bookingId: bookingResult.id }
            });
          } catch (receiptError) {
            // Don't fail the booking if receipt generation fails
            console.error('Failed to generate receipt PDF:', receiptError);
          }
          
          onSuccess(bookingResult.id, { ...finalBookingData, id: bookingResult.id });
        } else {
          onSuccess();
        }
      }
    } catch (err: any) {
      console.error("Payment error:", err);
      if (err.message && (err.message.includes("elements should have a mounted Payment Element") || err.message.includes("destroyed"))) {
        setErrorMessage("Payment form is still loading. Please wait a few seconds and try again.");
      } else {
        setErrorMessage(err.message || "An unexpected error occurred");
      }
      setProcessing(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-xl shadow-sm border p-6">
      <h2 className="text-xl font-bold mb-4">Payment Details</h2>
      <p className="mb-4">Total: {currencySymbol}{amount.toFixed(2)}</p>
      
      {stripe && elements ? (
        <>
          <PaymentElement 
            key="payment-element"
            onReady={() => {
              console.log("PaymentElement onReady callback fired - element is ready");
              setPaymentElementReady(true);
              setElementMounted(true);
            }}
            onLoadError={(error: any) => {
              console.error("PaymentElement load error:", error);
              console.error("Full error object:", JSON.stringify(error, null, 2));
              console.error("Error details:", {
                message: error?.message,
                type: error?.type,
                code: error?.code,
                error: error?.error,
                statusCode: error?.statusCode,
                rawError: error,
                stripeKey: import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY ? 'Set (' + import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY.substring(0, 10) + '...)' : 'Missing',
                stripe: !!stripe,
                elements: !!elements
              });
              
              // Try to extract error message from various possible error structures
              let errorMsg = 'Unknown error';
              if (error?.message) {
                errorMsg = error.message;
              } else if (error?.type) {
                errorMsg = error.type;
              } else if (error?.error?.message) {
                errorMsg = error.error.message;
              } else if (typeof error === 'string') {
                errorMsg = error;
              } else if (error?.statusCode) {
                errorMsg = `HTTP ${error.statusCode}: ${error.message || 'Payment form failed to load'}`;
              } else {
                // Log the entire error structure for debugging
                errorMsg = `Payment form failed to load. Check console for details. Error: ${JSON.stringify(error)}`;
              }
              
              // Check for key mismatch error
              const publishableKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;
              const isKeyMismatch = errorMsg.includes('does not match') || errorMsg.includes('same account');
              
              if (isKeyMismatch) {
                const keyPrefix = publishableKey?.substring(0, 12) || 'unknown';
                errorMsg = `Stripe key mismatch: The payment intent was created with a different Stripe account than your publishable key (${keyPrefix}...). Ensure both VITE_STRIPE_PUBLISHABLE_KEY (frontend) and STRIPE_SECRET_KEY (Edge Function) are from the same Stripe account and environment (test/live).`;
              }
              
              console.error("Extracted error message:", errorMsg);
              setLoadError(errorMsg);
              setErrorMessage(`Failed to load payment form: ${errorMsg}. Please check your Stripe configuration or refresh the page.`);
            }}
            onChange={(event: any) => {
              // PaymentElement is interactive when onChange fires
              if (!paymentElementReady && event.complete !== undefined) {
                console.log("PaymentElement onChange fired - element is interactive");
                setPaymentElementReady(true);
                setElementMounted(true);
              }
            }}
            options={{
              layout: 'tabs'
            }}
          />
          {!paymentElementReady && (
            <div className="bg-blue-50 border border-blue-200 text-blue-700 p-3 rounded-lg mt-4 text-sm">
              <p>⏳ Please wait for the payment form to finish loading...</p>
              <p className="text-xs mt-2">This may take a few seconds.</p>
            </div>
          )}
        </>
      ) : (
        <div className="bg-yellow-50 border border-yellow-200 text-yellow-700 p-4 rounded-lg">
          <p className="font-semibold mb-2">Loading Stripe payment form...</p>
          {!stripe && (
            <div className="mt-2">
              <p className="text-sm">Waiting for Stripe to load...</p>
              <p className="text-xs mt-1 text-yellow-600">If this takes too long, please refresh the page.</p>
            </div>
          )}
          {stripe && !elements && (
            <BrandedLoader show={true} message="Initializing payment form..." />
          )}
          {!stripe && (
            <BrandedLoader show={true} message="Loading Stripe..." />
          )}
        </div>
      )}

      {errorMessage && (
        <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-lg mt-4">
          <p className="font-semibold">Error:</p>
          <p>{errorMessage}</p>
        </div>
      )}
      <button
        type="submit"
        disabled={!stripe || !elements || processing}
        className="w-full bg-slate-900 text-white py-3 px-6 rounded-lg font-semibold hover:bg-slate-800 mt-4 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {processing ? "Processing..." : !stripe || !elements ? "Loading..." : `Pay ${currencySymbol}${amount.toFixed(2)}`}
      </button>
    </form>
  );
}
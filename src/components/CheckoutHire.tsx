import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Elements,
  PaymentElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";
import { stripePromise } from "../lib/stripe";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import BrandedLoader from "./BrandedLoader";

export default function CheckoutHire({ bookingData: propBookingData }: { bookingData?: any }) {
  const [searchParams] = useSearchParams();
  const listingId = searchParams.get("listingId") || "";
  const startDate = searchParams.get("start") || "";
  const endDate = searchParams.get("end") || "";
  const [loading, setLoading] = useState(!propBookingData);
  const [bookingData, setBookingData] = useState<any>(propBookingData);
  const { user } = useAuth();
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [discountCode, setDiscountCode] = useState("");
  const [appliedDiscountCode, setAppliedDiscountCode] = useState("");
  const [discountAmount, setDiscountAmount] = useState(0);
  const [totalWithDiscount, setTotalWithDiscount] = useState(0);
  const [quoteError, setQuoteError] = useState("");

  const fetchServerQuote = async (code: string) => {
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || "https://vcxcrconlsrlfmwhrrqf.supabase.co";
    const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || "";
    const { data: sessionData } = await supabase.auth.getSession();
    const accessToken = sessionData.session?.access_token;
    if (!accessToken) {
      throw new Error("Please sign in to see the booking price.");
    }

    const res = await fetch(`${supabaseUrl}/functions/v1/create-payment-intent-connect`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
        apikey: anonKey,
      },
      body: JSON.stringify({
        quoteOnly: true,
        listingId: listingId || propBookingData?.listing_id || bookingData?.listing_id,
        startDate: startDate || propBookingData?.start_date || bookingData?.start_date,
        endDate: endDate || propBookingData?.end_date || bookingData?.end_date,
        discountCode: code || null,
      }),
    });

    const json = await res.json();
    if (!res.ok || !json.quote) {
      throw new Error(json.error || "Unable to price this booking");
    }
    return json.quote;
  };

  // Fetch listing details. The payable total always comes from the server quote.
  useEffect(() => {
    if (propBookingData) {
      setBookingData(propBookingData);
      setLoading(false);
      return;
    }

    if (!listingId || !startDate || !endDate) {
      return;
    }

    const fetchListing = async () => {
      try {
        setLoading(true);
        const { data, error } = await supabase
          .from("listings")
          .select("*")
          .eq("id", listingId)
          .single();

        if (error) throw error;
        setBookingData({
          listing_id: listingId,
          renter_id: user?.id,
          owner_id: data.owner_id,
          start_date: startDate,
          end_date: endDate,
        });
      } catch (err) {
        console.error("Error fetching listing:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchListing();
  }, [listingId, startDate, endDate, user?.id, propBookingData]);

  useEffect(() => {
    if (!bookingData) return;

    const loadQuote = async () => {
      try {
        setQuoteError("");
        const quote = await fetchServerQuote(appliedDiscountCode);
        setDiscountAmount(Number(quote.discountAmount) || 0);
        setTotalWithDiscount(Number(quote.total) || 0);
        setBookingData((current: any) => ({
          ...current,
          subtotal: quote.subtotal,
          tax_amount: quote.taxAmount,
          discount_amount: quote.discountAmount,
          discount_code_id: quote.discountCodeId,
          total_amount: quote.total,
          total: quote.total,
        }));
      } catch (err: any) {
        setQuoteError(err.message || "Unable to price this booking");
        setTotalWithDiscount(0);
      }
    };

    loadQuote();
  }, [bookingData?.listing_id, bookingData?.start_date, bookingData?.end_date, appliedDiscountCode]);

  useEffect(() => {
    // Only load payment intent if we have booking data and total
    if (!bookingData || totalWithDiscount <= 0) {
      return;
    }

    const loadIntent = async () => {
      try {

        const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://vcxcrconlsrlfmwhrrqf.supabase.co';
        const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
        const { data: sessionData } = await supabase.auth.getSession();
        const accessToken = sessionData.session?.access_token;
        if (!accessToken) {
          throw new Error("Please sign in to pay for this booking.");
        }
        
        const res = await fetch(
          `${supabaseUrl}/functions/v1/create-payment-intent-connect`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${accessToken}`,
              "apikey": anonKey,
            },
            body: JSON.stringify({
              bookingId: "pending",
              listingId: listingId || bookingData?.listing_id,
              startDate: startDate || bookingData?.start_date,
              endDate: endDate || bookingData?.end_date,
              discountCode: appliedDiscountCode || null,
            }),
          }
        );

        if (!res.ok) {
          let errorMessage = `Failed to create payment intent (${res.status})`;
          let errorDetails = null;
          const contentType = res.headers.get('content-type');
          
          try {
            // Try to read as JSON first
            if (contentType && contentType.includes('application/json')) {
              const errorData = await res.json();
              console.error("Payment intent error response (JSON):", errorData);
              
              if (errorData.error) {
                errorMessage = errorData.error;
              } else if (typeof errorData === 'string') {
                errorMessage = errorData;
              } else {
                errorMessage = JSON.stringify(errorData);
              }
              
              // Add details if available
              if (errorData.details) {
                errorDetails = errorData.details;
                console.error("Payment intent error details:", errorDetails);
                // Include Stripe error details in message if available
                if (errorDetails.type) {
                  errorMessage += ` (Type: ${errorDetails.type}`;
                  if (errorDetails.code) {
                    errorMessage += `, Code: ${errorDetails.code}`;
                  }
                  errorMessage += ')';
                }
              }
              
              if (errorData.type && errorData.type !== 'unknown') {
                errorMessage += ` [${errorData.type}]`;
              }
            } else {
              // Try to read as text
              const errorText = await res.text();
              console.error("Payment intent error (text):", errorText);
              if (errorText && errorText.trim()) {
                // Try to parse as JSON if it looks like JSON
                try {
                  const parsed = JSON.parse(errorText);
                  if (parsed.error) {
                    errorMessage = parsed.error;
                    errorDetails = parsed.details;
                  } else {
                    errorMessage = errorText;
                  }
                } catch {
                  errorMessage = errorText;
                }
              } else if (res.statusText) {
                errorMessage += `: ${res.statusText}`;
              }
            }
          } catch (parseError: any) {
            console.error("Error parsing error response:", parseError);
            // Fallback to status text
            if (res.statusText) {
              errorMessage += `: ${res.statusText}`;
            }
          }
          
          console.error("Payment intent creation failed - Summary:", {
            status: res.status,
            statusText: res.statusText,
            contentType: contentType,
            error: errorMessage,
            details: errorDetails
          });
          
          throw new Error(errorMessage);
        }

        const json = await res.json();
        if (!json.clientSecret) {
          throw new Error("No client secret returned from payment intent");
        }
        
        // Validate that the payment intent mode matches the publishable key mode
        const publishableKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;
        if (publishableKey) {
          const isTestClientSecret = json.clientSecret.startsWith('pi_test_');
          const isTestPublishableKey = publishableKey.startsWith('pk_test_');
          const isLiveClientSecret = json.clientSecret.startsWith('pi_live_');
          const isLivePublishableKey = publishableKey.startsWith('pk_live_');
          
          // Extract account identifiers (the part after pk_live_/pk_test_ or sk_live_/sk_test_)
          const publishableAccountId = publishableKey.split('_')[2]?.substring(0, 8) || 'unknown';
          const intentAccountId = json.accountId || 'unknown';
          
          console.log("Stripe key validation:", {
            publishableKeyMode: isTestPublishableKey ? 'test' : isLivePublishableKey ? 'live' : 'unknown',
            publishableAccountId: publishableAccountId,
            intentMode: json.mode || 'unknown',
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
        
        if (typeof json.amount === "number") {
          setTotalWithDiscount(json.amount);
        }
        setClientSecret(json.clientSecret);
      } catch (err: any) {
        console.error("Error loading payment intent:", err);
        const errorMsg = err.message || err.toString() || "Unknown error";
        console.error("Full error object:", err);
        alert(`Failed to process booking: ${errorMsg}`);
      }
    };

    loadIntent();
  }, [totalWithDiscount, bookingData, appliedDiscountCode, listingId, startDate, endDate]);

  // Early return AFTER all hooks are called
  if (loading || !bookingData) {
    return <BrandedLoader show={true} message="Loading checkout..." />;
  }

  const applyDiscount = async () => {
    if (!discountCode) return;
    setClientSecret(null);
    setAppliedDiscountCode(discountCode.trim().toUpperCase());
  };

  if (quoteError) return <p className="p-6 text-red-600">{quoteError}</p>;
  if (!clientSecret && totalWithDiscount <= 0) return <p>Loading price…</p>;
  if (!clientSecret) return <p>Loading payment…</p>;

  // Check if Stripe is configured
  if (!stripePromise) {
    const isProduction = import.meta.env.PROD;
    return (
      <div className="min-h-screen bg-slate-50 py-8">
        <div className="max-w-2xl mx-auto px-4">
          <div className="bg-red-50 border border-red-200 text-red-700 p-6 rounded-lg">
            <h2 className="text-xl font-bold mb-2">Stripe Configuration Required</h2>
            <p className="mb-4">The Stripe publishable key is not configured. This is required to process payments.</p>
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

  return (
    <Elements stripe={stripePromise} options={{ clientSecret }}>
      <HirePaymentForm
        bookingData={bookingData}
        total={totalWithDiscount}
        discountAmount={discountAmount}
        discountCode={discountCode}
        setDiscountCode={setDiscountCode}
        applyDiscount={applyDiscount}
      />
    </Elements>
  );
}

function HirePaymentForm({ bookingData, total, discountAmount, discountCode, setDiscountCode, applyDiscount }: any) {
  const stripe = useStripe();
  const elements = useElements();
  const [processing, setProcessing] = useState(false);
  const [err, setErr] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements) {
      setErr("Payment form is not initialized. Please refresh the page.");
      return;
    }

    setProcessing(true);
    setErr("");

    try {
      // Get the PaymentElement to ensure it's mounted
      const paymentElement = elements.getElement('payment');
      if (!paymentElement) {
        setErr("Payment form is not ready. Please wait a moment and try again.");
        setProcessing(false);
        return;
      }

      const { error, paymentIntent } = await stripe.confirmPayment({
        elements,
        redirect: "if_required",
      });

      if (error) {
        setErr(error.message);
        setProcessing(false);
        return;
      }

      const { error: bookingError } = await supabase.functions.invoke("finalize-paid-booking", {
        body: {
          paymentIntentId: paymentIntent?.id,
          booking: {
            ...bookingData,
            total_amount: total,
          },
        },
      });
      if (bookingError) throw bookingError;

      window.location.href = "/booking-success";
    } catch (err: any) {
      setErr(err.message || "Payment failed");
      setProcessing(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="flex gap-2">
        <input
          type="text"
          value={discountCode}
          onChange={(e) => setDiscountCode(e.target.value)}
          placeholder="Enter discount code"
          className="border rounded-lg p-3 flex-1"
        />
        <button
          type="button"
          onClick={applyDiscount}
          className="btn-primary"
        >
          Apply
        </button>
      </div>

      {discountAmount > 0 && <p>Discount: -£{Number(discountAmount).toFixed(2)}</p>}
      <p>Total: £{Number(total).toFixed(2)}</p>

      {stripe && elements ? (
        <PaymentElement />
      ) : (
        <div className="bg-yellow-50 border border-yellow-200 text-yellow-700 p-4 rounded-lg">
          <p>Loading Stripe payment form...</p>
        </div>
      )}

      {err && <p className="text-red-500">{err}</p>}

      <button 
        disabled={!stripe || !elements || processing} 
        className="btn-primary mt-4 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {processing ? "Processing…" : !stripe || !elements ? "Loading..." : "Confirm Payment"}
      </button>
    </form>
  );
}
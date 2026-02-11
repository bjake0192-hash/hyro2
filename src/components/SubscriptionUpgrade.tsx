import { supabase } from "../lib/supabase";

export default function SubscriptionUpgrade() {
  const startSubscription = async () => {
    const session = await supabase.auth.getSession();
    const access_token = session.data.session?.access_token;

    const res = await fetch(
      `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-subscription-session`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${access_token}`,
        },
        body: JSON.stringify({
          price_id: import.meta.env.VITE_STRIPE_MONTHLY_PRICE_ID,
        }),
      }
    );

    const json = await res.json();
    window.location.href = json.url; // Go to Stripe Checkout
  };

  return (
    <div>
      <h1>Upgrade Subscription</h1>

      <button onClick={startSubscription} className="btn-primary">
        Upgrade for £29/month
      </button>
    </div>
  );
}
import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import CheckoutHire from "./CheckoutHire";
import BrandedLoader from "./BrandedLoader";

export default function CheckoutHireWrapper() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const listingId = searchParams.get("listingId") || "";
  const startDate = searchParams.get("start") || "";
  const endDate = searchParams.get("end") || "";
  const [listing, setListing] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (listingId) {
      fetchListing();
    }
  }, [listingId]);

  const fetchListing = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from("listings")
        .select("*")
        .eq("id", listingId)
        .single();

      if (error) throw error;
      setListing(data);
    } catch (err) {
      console.error("Error fetching listing:", err);
    } finally {
      setLoading(false);
    }
  };

  if (loading || !listing) {
    return <BrandedLoader show={true} message="Loading checkout..." />;
  }

  if (!startDate || !endDate) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-slate-600">Missing booking dates. Please go back and select dates.</p>
        </div>
      </div>
    );
  }

  const bookingData = {
    listing_id: listingId,
    renter_id: user?.id,
    owner_id: listing.owner_id,
    start_date: startDate,
    end_date: endDate,
  };

  return <CheckoutHire bookingData={bookingData} />;
}


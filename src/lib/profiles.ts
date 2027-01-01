import { supabase } from "./supabase";
import { resolveStorageUrl } from "./storage";

export const PUBLIC_PROFILE_COLUMNS =
  "id, full_name, company_name, business_name, logo_url, location, city, country, country_code, created_at, average_vendor_rating, total_vendor_ratings, average_client_rating, total_client_ratings, account_type, is_corporate_account, is_business, business_description, business_hours, business_address, subdomain, slug, is_vat_registered, is_test_account";

export async function fetchPublicProfiles(ids: string[]) {
  const unique = [...new Set(ids.filter(Boolean))];
  if (unique.length === 0) return [];

  const { data, error } = await supabase
    .from("public_profiles")
    .select(PUBLIC_PROFILE_COLUMNS)
    .in("id", unique);

  if (error) throw error;

  return Promise.all(
    (data || []).map(async (profile) => ({
      ...profile,
      logo_url: (await resolveStorageUrl(profile.logo_url)) || profile.logo_url,
    }))
  );
}

export async function attachListingOwners<T extends { owner_id?: string; owner?: any }>(listings: T[]): Promise<T[]> {
  const owners = await fetchPublicProfiles(listings.map((listing) => listing.owner_id || "").filter(Boolean));
  const byId = new Map(owners.map((owner) => [owner.id, owner]));
  return listings.map((listing) => ({
    ...listing,
    owner: listing.owner_id ? byId.get(listing.owner_id) || listing.owner || null : listing.owner || null,
  }));
}

export async function hydrateBookingParties<T extends { id: string; renter?: any; owner?: any; assigned_user?: any }>(
  bookings: T[]
): Promise<T[]> {
  if (bookings.length === 0) return bookings;

  const { data, error } = await supabase.rpc("get_booking_party_profiles", {
    p_booking_ids: bookings.map((booking) => booking.id),
  });

  if (error) {
    console.warn("Failed to load booking party profiles:", error.message);
    return bookings;
  }

  const grouped = new Map<string, { renter?: any; owner?: any; assigned_user?: any }>();
  for (const row of data || []) {
    const current = grouped.get(row.booking_id) || {};
    const party = {
      ...row,
      logo_url: (await resolveStorageUrl(row.logo_url)) || row.logo_url,
    };
    if (row.party === "renter") current.renter = party;
    if (row.party === "owner") current.owner = party;
    if (row.party === "assigned") current.assigned_user = party;
    grouped.set(row.booking_id, current);
  }

  return bookings.map((booking) => ({
    ...booking,
    ...(grouped.get(booking.id) || {}),
  }));
}

export async function transitionBookingStatus(bookingId: string, status: string, reason?: string) {
  const { data, error } = await supabase.rpc("transition_booking_status", {
    p_booking_id: bookingId,
    p_status: status,
    p_reason: reason || null,
  });
  if (error) throw error;
  return data;
}

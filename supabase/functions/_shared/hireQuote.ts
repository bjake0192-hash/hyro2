const VAT_RATE = 0.20;

export type HireQuote = {
  listingId: string;
  ownerId: string;
  days: number;
  dailyRate: number;
  subtotal: number;
  discountAmount: number;
  discountCodeId: string | null;
  taxAmount: number;
  total: number;
  amountPence: number;
  commissionRate: number;
  vatRegistered: boolean;
};

export function rentalDays(startDate: string, endDate: string): number {
  const start = Date.parse(`${startDate}T00:00:00Z`);
  const end = Date.parse(`${endDate}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) {
    throw new Error("Invalid booking dates");
  }
  return Math.ceil((end - start) / 86400000) + 1;
}

function ownerChargesVat(owner: {
  account_type?: string | null;
  is_corporate_account?: boolean | null;
  is_vat_registered?: boolean | null;
} | null): boolean {
  if (!owner) return false;
  const vendorLike =
    owner.account_type === "vendor" ||
    owner.account_type === "corporate" ||
    owner.is_corporate_account === true;
  return vendorLike && owner.is_vat_registered === true;
}

export async function quoteHire(
  supabase: any,
  input: {
    listingId: string;
    startDate: string;
    endDate: string;
    discountCode?: string | null;
    discountCodeId?: string | null;
  },
): Promise<HireQuote> {
  const { data: listing, error: listingError } = await supabase
    .from("listings")
    .select("id, owner_id, daily_rate, commission_rate, status, is_deleted")
    .eq("id", input.listingId)
    .single();

  if (listingError || !listing) {
    throw new Error("Listing not found");
  }
  if (listing.is_deleted || listing.status !== "active") {
    throw new Error("Listing is not available");
  }

  const { data: owner } = await supabase
    .from("profiles")
    .select("account_type, is_corporate_account, is_vat_registered")
    .eq("id", listing.owner_id)
    .single();

  const days = rentalDays(input.startDate, input.endDate);
  const dailyRate = Number(listing.daily_rate);
  if (!Number.isFinite(dailyRate) || dailyRate < 0) {
    throw new Error("Listing rate is invalid");
  }

  const subtotal = roundMoney(dailyRate * days);
  let discountAmount = 0;
  let discountCodeId: string | null = null;

  if (input.discountCode || input.discountCodeId) {
    let query = supabase.from("discount_codes").select("*");
    query = input.discountCodeId
      ? query.eq("id", input.discountCodeId)
      : query.eq("code", String(input.discountCode).trim().toUpperCase());
    const { data: code } = await query.maybeSingle();

    if (!code || !code.is_active) {
      throw new Error("Invalid discount code");
    }
    const now = Date.now();
    if (code.valid_from && Date.parse(code.valid_from) > now) {
      throw new Error("Discount code is not active yet");
    }
    if (code.valid_until && Date.parse(code.valid_until) < now) {
      throw new Error("Discount code has expired");
    }
    if (code.max_uses != null && Number(code.uses_count || 0) >= Number(code.max_uses)) {
      throw new Error("Discount code has reached its usage limit");
    }
    if (Array.isArray(code.vendor_ids) && code.vendor_ids.length > 0 && !code.vendor_ids.includes(listing.owner_id)) {
      throw new Error("Discount code is not valid for this vendor");
    }

    const vatRegisteredForMin = ownerChargesVat(owner);
    const minBasis = vatRegisteredForMin ? roundMoney(subtotal * (1 + VAT_RATE)) : subtotal;
    if (code.min_order_value && minBasis < Number(code.min_order_value)) {
      throw new Error(`Minimum order value of £${code.min_order_value} required`);
    }

    discountAmount = code.discount_type === "percentage"
      ? roundMoney(subtotal * (Number(code.discount_value) / 100))
      : roundMoney(Number(code.discount_value));
    discountAmount = Math.min(discountAmount, subtotal);
    discountCodeId = code.id;
  }

  const discounted = Math.max(0, roundMoney(subtotal - discountAmount));
  const vatRegistered = ownerChargesVat(owner);
  const taxAmount = vatRegistered ? roundMoney(discounted * VAT_RATE) : 0;
  const total = roundMoney(discounted + taxAmount);
  const commissionRate = Number(listing.commission_rate ?? 0.15);

  return {
    listingId: listing.id,
    ownerId: listing.owner_id,
    days,
    dailyRate,
    subtotal,
    discountAmount,
    discountCodeId,
    taxAmount,
    total,
    amountPence: Math.round(total * 100),
    commissionRate: Number.isFinite(commissionRate) ? commissionRate : 0.15,
    vatRegistered,
  };
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

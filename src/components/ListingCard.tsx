import { MapPin } from 'lucide-react';
import { Listing } from '../lib/supabase';
import StarRating from './StarRating';
import { useLocale } from '../contexts/LocaleContext';
import { useVat } from '../contexts/VatContext';
import { calculatePriceForListing, getVatLabelForListing } from '../utils/vatUtils';

type ListingCardProps = {
  listing: Listing & { 
    average_item_rating?: number; 
    total_item_ratings?: number;
    owner?: {
      account_type?: 'vendor' | 'corporate' | 'client' | 'child' | 'master';
      is_vat_registered?: boolean;
      is_corporate_account?: boolean;
      is_test_account?: boolean;
    };
  };
  onClick: () => void;
};

export default function ListingCard({ listing, onClick }: ListingCardProps) {
  const { currencySymbol } = useLocale();
  const { vatPreference } = useVat();
  
  // Format price with commas for 4+ figures
  const formatPrice = (price: number) => {
    return price.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };
  
  const displayPrice = calculatePriceForListing(listing.daily_rate, listing.owner, vatPreference);
  const imageUrl = listing.images && listing.images.length > 0
    ? listing.images[0]
    : 'https://images.unsplash.com/photo-1581094794329-c8112a89af12?w=800&h=600&fit=crop';

  const getDeliveryAreaLabel = (area?: string) => {
    const labels: Record<string, string> = {
      'local_30': '30 miles',
      'local_50': '50 miles',
      'regional_100': '100 miles',
      'nationwide': 'Nationwide',
    };
    return area ? labels[area] || '30 miles' : '30 miles';
  };

  return (
    <button
      onClick={onClick}
      className="bg-white rounded-xl overflow-hidden shadow-sm hover:shadow-lg transition-all border border-slate-200 hover:border-slate-300 text-left w-full group"
    >
      <div className="relative h-48 overflow-hidden">
        <img
          src={imageUrl}
          alt={listing.title}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
        {listing.owner?.is_test_account && (
          <div className="absolute top-0 right-0 bg-red-600 text-white px-3 py-1 text-xs font-bold shadow-lg transform rotate-12 origin-top-right">
            TEST LISTING
          </div>
        )}
        <div className="absolute top-3 right-3 bg-white px-3 py-1 rounded-full shadow-md">
          <span className="text-sm font-bold text-slate-900">
            {currencySymbol}{formatPrice(displayPrice)}
            <span className="text-slate-600 font-normal">/day <span className="text-xs">{getVatLabelForListing(listing.owner, vatPreference)}</span></span>
          </span>
        </div>
      </div>

      <div className="p-4">
        <h3 className="text-lg font-semibold text-slate-900 mb-2 line-clamp-1">
          {listing.title}
        </h3>

        <div className="flex items-center text-sm text-slate-600 mb-2">
          <MapPin className="w-4 h-4 mr-1 flex-shrink-0" />
          <span className="line-clamp-1">{listing.location}</span>
        </div>

        {listing.delivery_area && (
          <div className="text-xs text-slate-500 mb-3">
            Available within {getDeliveryAreaLabel(listing.delivery_area)}
          </div>
        )}

        <div className="flex items-center justify-between">
          <span className="inline-block px-3 py-1 bg-slate-100 text-slate-700 text-xs font-medium rounded-full">
            {listing.category}
          </span>

          {listing.average_item_rating != null && listing.average_item_rating > 0 && listing.total_item_ratings != null && listing.total_item_ratings > 0 && (
            <StarRating
              rating={listing.average_item_rating}
              totalRatings={listing.total_item_ratings}
              size="sm"
              subtle={true}
            />
          )}
        </div>
      </div>
    </button>
  );
}

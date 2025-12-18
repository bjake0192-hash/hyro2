import { useState, useEffect } from 'react';
import { Building2, Users, Briefcase, TrendingUp } from 'lucide-react';
import { supabase } from '../../lib/supabase';

interface CorporateAccount {
  id: string;
  email: string;
  business_name: string;
  full_name: string;
  child_accounts?: { id: string; email: string; full_name: string }[];
  total_bookings?: number;
  total_revenue?: number;
}

export default function CorporateAccountManagement() {
  const [corporates, setCorporates] = useState<CorporateAccount[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchCorporateAccounts();
  }, []);

  const fetchCorporateAccounts = async () => {
    try {
      const { data: corporatesData, error: corporatesError } = await supabase
        .from('profiles')
        .select('id, email, business_name, full_name')
        .eq('account_type', 'corporate');

      if (corporatesError) throw corporatesError;

      // Fetch child accounts for each corporate
      const corporatesWithChildren = await Promise.all(
        (corporatesData || []).map(async (corporate) => {
          const { data: children } = await supabase
            .from('profiles')
            .select('id, email, full_name')
            .eq('parent_account_id', corporate.id);

          // Fetch booking stats
          const { data: bookings } = await supabase
            .from('bookings')
            .select('total_amount')
            .eq('owner_id', corporate.id)
            .in('status', ['completed', 'confirmed']);

          const totalBookings = bookings?.length || 0;
          const totalRevenue = bookings?.reduce((sum, b) => sum + (Number(b.total_amount) || 0), 0) || 0;

          return {
            ...corporate,
            child_accounts: children || [],
            total_bookings: totalBookings,
            total_revenue: totalRevenue
          };
        })
      );

      setCorporates(corporatesWithChildren);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching corporate accounts:', error);
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-slate-900">Corporate Account Management</h2>

      {loading ? (
        <div className="text-center py-12"><p className="text-slate-600">Loading...</p></div>
      ) : (
        <div className="space-y-4">
          {corporates.map(corporate => (
            <div key={corporate.id} className="bg-white rounded-lg shadow-sm p-6">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h3 className="text-lg font-semibold text-slate-900">{corporate.business_name || corporate.full_name}</h3>
                  <p className="text-sm text-slate-600">{corporate.email}</p>
                </div>
                <div className="text-right">
                  <div className="text-sm text-slate-600">Total Bookings</div>
                  <div className="text-xl font-bold text-slate-900">{corporate.total_bookings || 0}</div>
                  <div className="text-sm text-slate-600 mt-2">Total Revenue</div>
                  <div className="text-xl font-bold text-green-600">
                    £{(corporate.total_revenue || 0).toLocaleString('en-GB', { minimumFractionDigits: 2 })}
                  </div>
                </div>
              </div>

              {corporate.child_accounts && corporate.child_accounts.length > 0 && (
                <div className="mt-4 pt-4 border-t border-slate-200">
                  <h4 className="text-sm font-semibold text-slate-700 mb-2">Child Accounts ({corporate.child_accounts.length})</h4>
                  <div className="space-y-2">
                    {corporate.child_accounts.map(child => (
                      <div key={child.id} className="flex items-center justify-between p-2 bg-slate-50 rounded-lg">
                        <div>
                          <p className="text-sm font-medium text-slate-900">{child.full_name}</p>
                          <p className="text-xs text-slate-600">{child.email}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}


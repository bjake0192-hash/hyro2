import { useState, useEffect } from 'react';
import { BarChart3, TrendingUp, Users, Calendar, Download, Filter } from 'lucide-react';
import { supabase } from '../../lib/supabase';

interface AnalyticsData {
  userGrowth: { date: string; count: number }[];
  bookingTrends: { date: string; count: number; revenue: number }[];
  topVendors: { vendor_id: string; name: string; bookings: number; revenue: number }[];
  topCategories: { category: string; bookings: number; revenue: number }[];
}

export default function AnalyticsReporting() {
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState<'7d' | '30d' | '90d' | 'all'>('30d');

  useEffect(() => {
    fetchAnalytics();
  }, [dateRange]);

  const fetchAnalytics = async () => {
    try {
      const dateFilter = dateRange === 'all' ? null : new Date();
      if (dateRange === '7d') dateFilter.setDate(dateFilter.getDate() - 7);
      else if (dateRange === '30d') dateFilter.setDate(dateFilter.getDate() - 30);
      else if (dateRange === '90d') dateFilter.setDate(dateFilter.getDate() - 90);

      // Fetch users
      let usersQuery = supabase.from('profiles').select('created_at');
      if (dateFilter) {
        usersQuery = usersQuery.gte('created_at', dateFilter.toISOString());
      }
      const { data: users } = await usersQuery;

      // Fetch bookings
      let bookingsQuery = supabase
        .from('bookings')
        .select('created_at, total_amount, owner_id, listing:listings(category)');
      if (dateFilter) {
        bookingsQuery = bookingsQuery.gte('created_at', dateFilter.toISOString());
      }
      const { data: bookings } = await bookingsQuery;

      // Process user growth
      const userMap = new Map<string, number>();
      users?.forEach(user => {
        const date = new Date(user.created_at).toISOString().split('T')[0];
        userMap.set(date, (userMap.get(date) || 0) + 1);
      });
      const userGrowth = Array.from(userMap.entries())
        .map(([date, count]) => ({ date, count }))
        .sort((a, b) => a.date.localeCompare(b.date));

      // Process booking trends
      const bookingMap = new Map<string, { count: number; revenue: number }>();
      bookings?.forEach(booking => {
        const date = new Date(booking.created_at).toISOString().split('T')[0];
        const existing = bookingMap.get(date) || { count: 0, revenue: 0 };
        bookingMap.set(date, {
          count: existing.count + 1,
          revenue: existing.revenue + (Number(booking.total_amount) || 0)
        });
      });
      const bookingTrends = Array.from(bookingMap.entries())
        .map(([date, data]) => ({ date, ...data }))
        .sort((a, b) => a.date.localeCompare(b.date));

      // Top vendors
      const vendorMap = new Map<string, { name: string; bookings: number; revenue: number }>();
      bookings?.forEach(booking => {
        const existing = vendorMap.get(booking.owner_id) || { name: 'Unknown', bookings: 0, revenue: 0 };
        vendorMap.set(booking.owner_id, {
          name: existing.name,
          bookings: existing.bookings + 1,
          revenue: existing.revenue + (Number(booking.total_amount) || 0)
        });
      });
      const topVendors = Array.from(vendorMap.entries())
        .map(([vendor_id, data]) => ({ vendor_id, ...data }))
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 10);

      // Top categories
      const categoryMap = new Map<string, { bookings: number; revenue: number }>();
      bookings?.forEach(booking => {
        const category = (booking.listing as any)?.category || 'Unknown';
        const existing = categoryMap.get(category) || { bookings: 0, revenue: 0 };
        categoryMap.set(category, {
          bookings: existing.bookings + 1,
          revenue: existing.revenue + (Number(booking.total_amount) || 0)
        });
      });
      const topCategories = Array.from(categoryMap.entries())
        .map(([category, data]) => ({ category, ...data }))
        .sort((a, b) => b.revenue - a.revenue);

      setAnalytics({ userGrowth, bookingTrends, topVendors, topCategories });
      setLoading(false);
    } catch (error) {
      console.error('Error fetching analytics:', error);
      setLoading(false);
    }
  };

  const exportReport = () => {
    const report = {
      dateRange,
      generatedAt: new Date().toISOString(),
      analytics
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `analytics-report-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-slate-900">Analytics & Reporting</h2>
        <div className="flex gap-2">
          {(['7d', '30d', '90d', 'all'] as const).map(range => (
            <button
              key={range}
              onClick={() => setDateRange(range)}
              className={`px-4 py-2 rounded-lg text-sm font-medium ${
                dateRange === range
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {range === 'all' ? 'All Time' : `Last ${range}`}
            </button>
          ))}
          <button
            onClick={exportReport}
            className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
          >
            <Download className="w-4 h-4" />
            Export
          </button>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-12"><p className="text-slate-600">Loading analytics...</p></div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-lg shadow-sm p-6">
            <h3 className="text-lg font-semibold mb-4">User Growth</h3>
            <div className="space-y-2">
              {analytics?.userGrowth.slice(-10).map(item => (
                <div key={item.date} className="flex justify-between">
                  <span className="text-slate-600">{new Date(item.date).toLocaleDateString()}</span>
                  <span className="font-semibold">{item.count} users</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6">
            <h3 className="text-lg font-semibold mb-4">Top Categories</h3>
            <div className="space-y-2">
              {analytics?.topCategories.slice(0, 10).map(item => (
                <div key={item.category} className="flex justify-between">
                  <span className="text-slate-600">{item.category}</span>
                  <span className="font-semibold">£{item.revenue.toLocaleString('en-GB', { minimumFractionDigits: 2 })}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


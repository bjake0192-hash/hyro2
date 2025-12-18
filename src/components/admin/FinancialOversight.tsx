import { useState, useEffect } from 'react';
import { DollarSign, TrendingUp, TrendingDown, AlertCircle, RefreshCw, Download } from 'lucide-react';
import { supabase } from '../../lib/supabase';

interface FinancialStats {
  totalRevenue: number;
  platformFees: number;
  pendingPayouts: number;
  completedPayouts: number;
  pendingRefunds: number;
  failedTransactions: number;
  monthlyRevenue: { month: string; revenue: number; fees: number }[];
}

export default function FinancialOversight() {
  const [stats, setStats] = useState<FinancialStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState<'7d' | '30d' | '90d' | 'all'>('30d');

  useEffect(() => {
    fetchFinancialData();
  }, [dateRange]);

  const fetchFinancialData = async () => {
    try {
      // Calculate date filter
      const dateFilter = dateRange === 'all' ? null : new Date();
      if (dateRange === '7d') dateFilter.setDate(dateFilter.getDate() - 7);
      else if (dateRange === '30d') dateFilter.setDate(dateFilter.getDate() - 30);
      else if (dateRange === '90d') dateFilter.setDate(dateFilter.getDate() - 90);

      // Fetch bookings
      let bookingsQuery = supabase.from('bookings').select('total_amount, platform_fee_amount, created_at, status');
      if (dateFilter) {
        bookingsQuery = bookingsQuery.gte('created_at', dateFilter.toISOString());
      }
      const { data: bookings } = await bookingsQuery;

      // Fetch payouts
      const { data: payouts } = await supabase
        .from('payouts')
        .select('amount, status');

      // Fetch refunds
      const { data: refunds } = await supabase
        .from('refunds')
        .select('amount, status');

      // Fetch payment errors
      const { data: paymentErrors } = await supabase
        .from('payment_errors')
        .select('id')
        .eq('is_resolved', false);

      // Calculate stats
      const completedBookings = bookings?.filter(b => ['completed', 'confirmed'].includes(b.status)) || [];
      const totalRevenue = completedBookings.reduce((sum, b) => sum + (Number(b.total_amount) || 0), 0);
      const platformFees = completedBookings.reduce((sum, b) => sum + (Number(b.platform_fee_amount) || 0), 0);
      const pendingPayouts = payouts?.filter(p => p.status === 'pending').reduce((sum, p) => sum + (Number(p.amount) || 0), 0) || 0;
      const completedPayouts = payouts?.filter(p => p.status === 'completed').reduce((sum, p) => sum + (Number(p.amount) || 0), 0) || 0;
      const pendingRefunds = refunds?.filter(r => r.status === 'pending').reduce((sum, r) => sum + (Number(r.amount) || 0), 0) || 0;
      const failedTransactions = paymentErrors?.length || 0;

      // Monthly revenue breakdown
      const monthlyMap = new Map<string, { revenue: number; fees: number }>();
      completedBookings.forEach(booking => {
        const month = new Date(booking.created_at).toLocaleDateString('en-GB', { year: 'numeric', month: 'short' });
        const existing = monthlyMap.get(month) || { revenue: 0, fees: 0 };
        monthlyMap.set(month, {
          revenue: existing.revenue + (Number(booking.total_amount) || 0),
          fees: existing.fees + (Number(booking.platform_fee_amount) || 0)
        });
      });
      const monthlyRevenue = Array.from(monthlyMap.entries())
        .map(([month, data]) => ({ month, ...data }))
        .sort((a, b) => new Date(a.month).getTime() - new Date(b.month).getTime());

      setStats({
        totalRevenue,
        platformFees,
        pendingPayouts,
        completedPayouts,
        pendingRefunds,
        failedTransactions,
        monthlyRevenue
      });
      setLoading(false);
    } catch (error) {
      console.error('Error fetching financial data:', error);
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="text-center py-12"><p className="text-slate-600">Loading financial data...</p></div>;
  }

  return (
    <div className="space-y-6">
      {/* Date Range Filter */}
      <div className="bg-white rounded-lg shadow-sm p-4">
        <div className="flex items-center justify-between">
          <div className="flex gap-2">
            {(['7d', '30d', '90d', 'all'] as const).map(range => (
              <button
                key={range}
                onClick={() => setDateRange(range)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  dateRange === range
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {range === 'all' ? 'All Time' : `Last ${range}`}
              </button>
            ))}
          </div>
          <button
            onClick={fetchFinancialData}
            className="flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard
          icon={<DollarSign className="w-6 h-6" />}
          title="Total Revenue"
          value={`£${(stats?.totalRevenue || 0).toLocaleString('en-GB', { minimumFractionDigits: 2 })}`}
          trend="up"
          color="green"
        />
        <StatCard
          icon={<TrendingUp className="w-6 h-6" />}
          title="Platform Fees"
          value={`£${(stats?.platformFees || 0).toLocaleString('en-GB', { minimumFractionDigits: 2 })}`}
          trend="up"
          color="blue"
        />
        <StatCard
          icon={<AlertCircle className="w-6 h-6" />}
          title="Pending Payouts"
          value={`£${(stats?.pendingPayouts || 0).toLocaleString('en-GB', { minimumFractionDigits: 2 })}`}
          trend="neutral"
          color="yellow"
        />
        <StatCard
          icon={<TrendingDown className="w-6 h-6" />}
          title="Pending Refunds"
          value={`£${(stats?.pendingRefunds || 0).toLocaleString('en-GB', { minimumFractionDigits: 2 })}`}
          trend="down"
          color="red"
        />
        <StatCard
          icon={<DollarSign className="w-6 h-6" />}
          title="Completed Payouts"
          value={`£${(stats?.completedPayouts || 0).toLocaleString('en-GB', { minimumFractionDigits: 2 })}`}
          trend="up"
          color="green"
        />
        <StatCard
          icon={<AlertCircle className="w-6 h-6" />}
          title="Failed Transactions"
          value={stats?.failedTransactions || 0}
          trend="neutral"
          color="red"
        />
      </div>

      {/* Monthly Revenue Chart */}
      <div className="bg-white rounded-lg shadow-sm p-6">
        <h3 className="text-lg font-semibold text-slate-900 mb-4">Monthly Revenue Breakdown</h3>
        <div className="space-y-3">
          {stats?.monthlyRevenue.map((month, idx) => (
            <div key={idx} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
              <span className="font-medium text-slate-900">{month.month}</span>
              <div className="flex items-center gap-4">
                <div className="text-right">
                  <div className="text-sm text-slate-600">Revenue</div>
                  <div className="font-semibold text-slate-900">£{month.revenue.toLocaleString('en-GB', { minimumFractionDigits: 2 })}</div>
                </div>
                <div className="text-right">
                  <div className="text-sm text-slate-600">Fees</div>
                  <div className="font-semibold text-blue-600">£{month.fees.toLocaleString('en-GB', { minimumFractionDigits: 2 })}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

interface StatCardProps {
  icon: React.ReactNode;
  title: string;
  value: string | number;
  trend: 'up' | 'down' | 'neutral';
  color: 'green' | 'blue' | 'yellow' | 'red';
}

function StatCard({ icon, title, value, trend, color }: StatCardProps) {
  const colorClasses = {
    green: 'bg-green-50 text-green-600',
    blue: 'bg-blue-50 text-blue-600',
    yellow: 'bg-yellow-50 text-yellow-600',
    red: 'bg-red-50 text-red-600'
  };

  return (
    <div className="bg-white rounded-lg shadow-sm p-6">
      <div className={`w-12 h-12 rounded-lg ${colorClasses[color]} flex items-center justify-center mb-4`}>
        {icon}
      </div>
      <h3 className="text-sm font-medium text-slate-600 mb-1">{title}</h3>
      <p className="text-2xl font-bold text-slate-900">{value}</p>
    </div>
  );
}


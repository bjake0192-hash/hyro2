import { useState, useEffect } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Calendar, MapPin, DollarSign, Clock, AlertCircle, CheckCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import BookingDetails from './BookingDetails';

type MyJobsProps = {
  onNavigate?: (page: string, data?: string) => void;
  onOpenChat?: (bookingId: string, otherUserId: string, otherUserName: string, bookingStatus: string, listingTitle?: string) => void;
};

type Job = {
  id: string;
  listing_id: string;
  start_date: string;
  end_date: string;
  total_amount: number;
  status: string;
  customer_name?: string;
  customer_phone?: string;
  customer_email?: string;
  delivery_address?: string;
  delivery_city?: string;
  delivery_postal_code?: string;
  special_circumstances?: string;
  listing?: {
    title: string;
    category: string;
    images: string[];
  };
  renter?: {
    full_name: string;
    email: string;
    phone: string;
  };
  created_at: string;
};

export default function MyJobs({ onNavigate: propOnNavigate, onOpenChat: propOnOpenChat }: MyJobsProps = {}) {
  const { user, profile } = useAuth();
  // Get context from DashboardLayout
  const outletContext = useOutletContext<{ onNavigate?: (page: string, data?: string) => void; onOpenChat?: (bookingId: string, otherUserId: string, otherUserName: string, bookingStatus: string, listingTitle?: string) => void }>();
  const onNavigate = propOnNavigate || outletContext?.onNavigate || (() => {});
  const onOpenChat = propOnOpenChat || outletContext?.onOpenChat;
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedJob, setSelectedJob] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'upcoming' | 'active' | 'completed'>('all');

  useEffect(() => {
    if (!user) {
      onNavigate('signin');
      return;
    }

    if (profile && profile.account_type !== 'child') {
      onNavigate('home');
      return;
    }

    fetchJobs();
  }, [user, profile]);

  const fetchJobs = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('bookings')
        .select(`
          *,
          listing:listings(title, category, images),
          renter:profiles!bookings_renter_id_fkey(full_name, email, phone),
          owner:profiles!bookings_owner_id_fkey(full_name, company_name, business_name),
          assigned_user:profiles!bookings_assigned_to_fkey(id, full_name, email, logo_url)
        `)
        .eq('assigned_to', user!.id)
        .order('start_date', { ascending: true });

      if (error) throw error;
      setJobs(data || []);
    } catch (error) {
      console.error('Error fetching jobs:', error);
    } finally {
      setLoading(false);
    }
  };

  const getFilteredJobs = () => {
    const now = new Date();
    const filtered = jobs.filter(job => {
      const startDate = new Date(job.start_date);
      const endDate = new Date(job.end_date);

      switch (filter) {
        case 'upcoming':
          return startDate > now && job.status !== 'cancelled';
        case 'active':
          return startDate <= now && endDate >= now && job.status === 'active';
        case 'completed':
          return job.status === 'completed' || job.status === 'cancelled';
        default:
          return true;
      }
    });

    // Sort: active first, upcoming second, completed last
    return filtered.sort((a, b) => {
      const statusA = getJobStatus(a);
      const statusB = getJobStatus(b);
      
      const order = { active: 1, upcoming: 2, completed: 3 };
      const orderA = order[statusA as keyof typeof order] || 4;
      const orderB = order[statusB as keyof typeof order] || 4;
      
      if (orderA !== orderB) {
        return orderA - orderB;
      }
      
      // If same status, sort by start date (earliest first)
      return new Date(a.start_date).getTime() - new Date(b.start_date).getTime();
    });
  };

  const getJobStatus = (job: Job) => {
    const now = new Date();
    const startDate = new Date(job.start_date);
    const endDate = new Date(job.end_date);

    if (job.status === 'completed' || job.status === 'cancelled') {
      return 'completed';
    }
    if (startDate <= now && endDate >= now && job.status === 'active') {
      return 'active';
    }
    if (startDate > now) {
      return 'upcoming';
    }
    return 'upcoming';
  };

  const getGradientClass = (status: string) => {
    switch (status) {
      case 'active':
        return 'from-green-600 via-emerald-600 to-teal-600';
      case 'completed':
        return 'from-blue-600 via-indigo-600 to-purple-600';
      case 'upcoming':
        return 'from-orange-600 via-amber-600 to-yellow-500';
      default:
        return 'from-slate-600 via-slate-700 to-slate-800';
    }
  };

  const getStatusBadge = (status: string) => {
    const badges = {
      pending: 'bg-yellow-100 text-yellow-800',
      confirmed: 'bg-blue-100 text-blue-800',
      active: 'bg-green-100 text-green-800',
      completed: 'bg-slate-100 text-slate-800',
      cancelled: 'bg-red-100 text-red-800',
    };
    return badges[status as keyof typeof badges] || badges.pending;
  };

  if (!user || !profile || profile.account_type !== 'child') {
    return null;
  }

  if (selectedJob) {
    const selectedJobData = jobs.find(j => j.id === selectedJob);
    if (!selectedJobData) {
      setSelectedJob(null);
      return null;
    }
    
    return (
      <BookingDetails
        booking={selectedJobData as any}
        onClose={() => setSelectedJob(null)}
        onOpenChat={onOpenChat ? () => {
          if (selectedJobData.renter) {
            onOpenChat(
              selectedJobData.id,
              selectedJobData.renter_id || '',
              selectedJobData.renter.full_name || 'Customer',
              selectedJobData.status,
              selectedJobData.listing?.title
            );
          }
        } : undefined}
        onOpenAssignedChat={onOpenChat ? (userId: string, userName: string) => {
          // For child accounts, chat with the renter (client)
          if (selectedJobData.renter_id) {
            onOpenChat(
              selectedJobData.id,
              selectedJobData.renter_id,
              selectedJobData.renter?.full_name || userName,
              selectedJobData.status,
              selectedJobData.listing?.title
            );
          }
        } : undefined}
        onRefresh={fetchJobs}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-900 mb-2">My Jobs</h1>
          <p className="text-slate-600">Jobs assigned to you by your corporate account</p>
        </div>

        <div className="flex gap-3 mb-6 overflow-x-auto">
          <button
            onClick={() => setFilter('all')}
            className={`px-4 py-2 rounded-lg font-medium whitespace-nowrap transition-colors ${
              filter === 'all'
                ? 'bg-slate-900 text-white'
                : 'bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            All Jobs ({jobs.length})
          </button>
          <button
            onClick={() => setFilter('upcoming')}
            className={`px-4 py-2 rounded-lg font-medium whitespace-nowrap transition-colors ${
              filter === 'upcoming'
                ? 'bg-slate-900 text-white'
                : 'bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            Upcoming
          </button>
          <button
            onClick={() => setFilter('active')}
            className={`px-4 py-2 rounded-lg font-medium whitespace-nowrap transition-colors ${
              filter === 'active'
                ? 'bg-slate-900 text-white'
                : 'bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            Active
          </button>
          <button
            onClick={() => setFilter('completed')}
            className={`px-4 py-2 rounded-lg font-medium whitespace-nowrap transition-colors ${
              filter === 'completed'
                ? 'bg-slate-900 text-white'
                : 'bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            Completed
          </button>
        </div>

        {loading ? (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-4 text-slate-600">Loading your jobs...</p>
          </div>
        ) : getFilteredJobs().length === 0 ? (
          <div className="text-center py-12 bg-white rounded-xl shadow-sm">
            <AlertCircle className="w-12 h-12 text-slate-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-slate-900 mb-2">No jobs found</h3>
            <p className="text-slate-600">
              {filter === 'all'
                ? 'You have no jobs assigned yet'
                : `You have no ${filter} jobs`}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {getFilteredJobs().map((job) => {
              const jobStatus = getJobStatus(job);
              const gradientClass = getGradientClass(jobStatus);
              
              return (
                <div
                  key={job.id}
                  className={`bg-gradient-to-br ${gradientClass} rounded-xl shadow-lg hover:shadow-xl transition-all cursor-pointer overflow-hidden group`}
                  onClick={() => setSelectedJob(job.id)}
                >
                  <div className="bg-white/95 backdrop-blur-sm p-4 h-full flex flex-col">
                    {/* Header with image */}
                    <div className="mb-3">
                      {job.listing?.images?.[0] ? (
                        <img
                          src={job.listing.images[0]}
                          alt={job.listing.title}
                          className="w-full h-32 object-cover rounded-lg mb-2"
                        />
                      ) : (
                        <div className="w-full h-32 bg-gradient-to-br from-slate-200 to-slate-300 rounded-lg mb-2 flex items-center justify-center">
                          <Clock className="w-12 h-12 text-slate-400" />
                        </div>
                      )}
                      <h3 className="text-base font-bold text-slate-900 line-clamp-2 mb-1">
                        {job.listing?.title || 'Unknown Equipment'}
                      </h3>
                      <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-semibold ${getStatusBadge(job.status)}`}>
                        {job.status.charAt(0).toUpperCase() + job.status.slice(1)}
                      </span>
                    </div>

                    {/* Job Details */}
                    <div className="flex-1 space-y-2">
                      <div className="flex items-center gap-2 text-sm">
                        <Calendar className="w-4 h-4 text-slate-500 flex-shrink-0" />
                        <p className="text-slate-700 font-medium truncate">
                          {new Date(job.start_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 text-sm">
                        <DollarSign className="w-4 h-4 text-slate-500 flex-shrink-0" />
                        <p className="text-slate-700 font-semibold">£{Number(job.total_amount).toFixed(2)}</p>
                      </div>

                      {job.customer_name && (
                        <div className="flex items-center gap-2 text-sm">
                          <CheckCircle className="w-4 h-4 text-slate-500 flex-shrink-0" />
                          <p className="text-slate-700 truncate">{job.customer_name}</p>
                        </div>
                      )}

                      {job.delivery_address && (
                        <div className="flex items-start gap-2 text-sm">
                          <MapPin className="w-4 h-4 text-slate-500 flex-shrink-0 mt-0.5" />
                          <p className="text-slate-700 line-clamp-2 text-xs">
                            {job.delivery_address}
                            {job.delivery_city && `, ${job.delivery_city}`}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Special Instructions Badge */}
                    {job.special_circumstances && (
                      <div className="mt-2 pt-2 border-t border-slate-200">
                        <p className="text-xs text-amber-700 font-medium flex items-center gap-1">
                          <AlertCircle className="w-3 h-3" />
                          Special Instructions
                        </p>
                      </div>
                    )}

                    {/* Hover effect indicator */}
                    <div className="mt-3 pt-2 border-t border-slate-200">
                      <p className="text-xs text-slate-600 font-medium group-hover:text-slate-900 transition-colors">
                        Click to view details →
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

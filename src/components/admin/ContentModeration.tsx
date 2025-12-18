import { useState, useEffect } from 'react';
import { Flag, CheckCircle, XCircle, Eye, AlertTriangle } from 'lucide-react';
import { supabase } from '../../lib/supabase';

interface FlaggedItem {
  id: string;
  content_type: string;
  content_id: string;
  flagged_by: string;
  reason: string;
  status: string;
  created_at: string;
  flagger?: { email: string; full_name: string };
  content?: any;
}

export default function ContentModeration() {
  const [flaggedItems, setFlaggedItems] = useState<FlaggedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<string>('pending');

  useEffect(() => {
    fetchFlaggedContent();
  }, [filterStatus]);

  const fetchFlaggedContent = async () => {
    try {
      let query = supabase
        .from('flagged_content')
        .select(`
          *,
          flagger:profiles!flagged_content_flagged_by_fkey(email, full_name)
        `)
        .order('created_at', { ascending: false });

      if (filterStatus !== 'all') {
        query = query.eq('status', filterStatus);
      }

      const { data, error } = await query;
      if (error) throw error;
      setFlaggedItems(data || []);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching flagged content:', error);
      setLoading(false);
    }
  };

  const handleReview = async (id: string, action: 'approved' | 'rejected' | 'removed', notes?: string) => {
    try {
      const { error } = await supabase
        .from('flagged_content')
        .update({
          status: action,
          reviewed_by: (await supabase.auth.getUser()).data.user?.id,
          reviewed_at: new Date().toISOString(),
          review_notes: notes
        })
        .eq('id', id);

      if (error) throw error;
      fetchFlaggedContent();
    } catch (error) {
      console.error('Error reviewing content:', error);
      alert('Failed to review content');
    }
  };

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="bg-white rounded-lg shadow-sm p-4">
        <div className="flex gap-2">
          {['all', 'pending', 'reviewed', 'approved', 'rejected', 'removed'].map(status => (
            <button
              key={status}
              onClick={() => setFilterStatus(status)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                filterStatus === status
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {status.charAt(0).toUpperCase() + status.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Flagged Items */}
      {loading ? (
        <div className="text-center py-12"><p className="text-slate-600">Loading...</p></div>
      ) : (
        <div className="space-y-4">
          {flaggedItems.map(item => (
            <div key={item.id} className="bg-white rounded-lg shadow-sm p-6">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <Flag className="w-5 h-5 text-red-600" />
                  <div>
                    <h3 className="font-semibold text-slate-900">
                      {item.content_type.charAt(0).toUpperCase() + item.content_type.slice(1)} Flagged
                    </h3>
                    <p className="text-sm text-slate-600">
                      Flagged by {item.flagger?.full_name || item.flagger?.email || 'Unknown'} on{' '}
                      {new Date(item.created_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>
                <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                  item.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                  item.status === 'approved' ? 'bg-green-100 text-green-800' :
                  item.status === 'rejected' ? 'bg-red-100 text-red-800' :
                  'bg-slate-100 text-slate-800'
                }`}>
                  {item.status}
                </span>
              </div>

              <div className="mb-4">
                <p className="text-sm font-medium text-slate-700 mb-1">Reason:</p>
                <p className="text-slate-900">{item.reason}</p>
              </div>

              {item.status === 'pending' && (
                <div className="flex gap-2">
                  <button
                    onClick={() => handleReview(item.id, 'approved', 'Content approved after review')}
                    className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                  >
                    <CheckCircle className="w-4 h-4" />
                    Approve
                  </button>
                  <button
                    onClick={() => handleReview(item.id, 'rejected', 'Flag rejected - no action needed')}
                    className="flex items-center gap-2 px-4 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 transition-colors"
                  >
                    <XCircle className="w-4 h-4" />
                    Reject Flag
                  </button>
                  <button
                    onClick={() => handleReview(item.id, 'removed', 'Content removed due to violation')}
                    className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                  >
                    <AlertTriangle className="w-4 h-4" />
                    Remove Content
                  </button>
                </div>
              )}
            </div>
          ))}
          {flaggedItems.length === 0 && (
            <div className="text-center py-12">
              <p className="text-slate-600">No flagged content found</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}


import { useState, useEffect } from 'react';
import { Calendar, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import BrandedLoader from './BrandedLoader';

type AvailabilityBlock = {
  id: string;
  start_date: string;
  end_date: string;
  reason?: string;
};

type AvailabilityCalendarProps = {
  listingId: string;
};

export default function AvailabilityCalendar({ listingId }: AvailabilityCalendarProps) {
  const [blocks, setBlocks] = useState<AvailabilityBlock[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    fetchBlocks();
  }, [listingId]);

  const fetchBlocks = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('availability_blocks')
        .select('*')
        .eq('listing_id', listingId)
        .order('start_date', { ascending: true });

      if (error) throw error;
      setBlocks(data || []);
    } catch (err: any) {
      console.error('Error fetching blocks:', err);
    } finally {
      setLoading(false);
    }
  };

  const addBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!startDate || !endDate) {
      setError('Please select both start and end dates');
      return;
    }

    if (new Date(startDate) > new Date(endDate)) {
      setError('End date must be after start date');
      return;
    }

    try {
      setSaving(true);
      const { data, error } = await supabase
        .from('availability_blocks')
        .insert({
          listing_id: listingId,
          start_date: startDate,
          end_date: endDate,
          reason: reason || null,
        })
        .select()
        .single();

      if (error) throw error;

      setBlocks([...blocks, data]);
      setStartDate('');
      setEndDate('');
      setReason('');
    } catch (err: any) {
      setError(err.message || 'Failed to add unavailable period');
    } finally {
      setSaving(false);
    }
  };

  const removeBlock = async (id: string) => {
    if (!confirm('Remove this unavailable period?')) return;

    try {
      const { error } = await supabase
        .from('availability_blocks')
        .delete()
        .eq('id', id);

      if (error) throw error;
      setBlocks(blocks.filter((b) => b.id !== id));
    } catch (err: any) {
      alert('Failed to remove block: ' + err.message);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  const getTodayString = () => {
    const today = new Date();
    return today.toISOString().split('T')[0];
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
      <div className="flex items-center space-x-2 mb-4">
        <Calendar className="w-5 h-5 text-slate-700" />
        <h2 className="text-xl font-semibold text-slate-900">Availability Management</h2>
      </div>

      <p className="text-sm text-slate-600 mb-6">
        Block out dates when this item will be unavailable for hire (maintenance, personal use, etc.)
      </p>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">
          {error}
        </div>
      )}

      <form onSubmit={addBlock} className="mb-6 p-4 bg-slate-50 rounded-lg">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Start Date <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              required
              min={getTodayString()}
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-slate-900"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              End Date <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              required
              min={startDate || getTodayString()}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-slate-900"
            />
          </div>
        </div>

        <div className="mb-4">
          <label className="block text-sm font-medium text-slate-700 mb-2">
            Reason (optional)
          </label>
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g., Maintenance, Personal use"
            className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-slate-900"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full bg-slate-900 text-white px-4 py-2 rounded-lg font-semibold hover:bg-slate-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
        >
          {saving ? (
            <>
              <BrandedLoader show={true} message="Adding unavailable period..." />
              Adding...
            </>
          ) : (
            'Add Unavailable Period'
          )}
        </button>
      </form>

      {loading ? (
        <>
          <BrandedLoader show={true} message="Loading availability..." />
          <div className="py-8" />
        </>
      ) : blocks.length === 0 ? (
        <div className="text-center py-8 text-slate-500">
          <Calendar className="w-12 h-12 mx-auto mb-2 text-slate-300" />
          <p>No unavailable periods set</p>
          <p className="text-sm">This item is available year-round</p>
        </div>
      ) : (
        <div className="space-y-3">
          <h3 className="text-sm font-medium text-slate-700 mb-2">Unavailable Periods</h3>
          {blocks.map((block) => (
            <div
              key={block.id}
              className="flex items-center justify-between p-4 bg-slate-50 rounded-lg border border-slate-200"
            >
              <div className="flex-1">
                <div className="flex items-center space-x-2 text-sm font-medium text-slate-900">
                  <span>{formatDate(block.start_date)}</span>
                  <span className="text-slate-400">→</span>
                  <span>{formatDate(block.end_date)}</span>
                </div>
                {block.reason && (
                  <p className="text-sm text-slate-600 mt-1">{block.reason}</p>
                )}
              </div>
              <button
                onClick={() => removeBlock(block.id)}
                className="ml-4 p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                title="Remove"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

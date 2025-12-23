import { useState } from 'react';
import { Mail, Send, Users, Building2, User, X } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import BrandedLoader from '../BrandedLoader';

export default function EmailBroadcastManager() {
  const [subject, setSubject] = useState('');
  const [content, setContent] = useState('');
  const [recipientType, setRecipientType] = useState<'all' | 'account-type' | 'specific'>('all');
  const [selectedAccountType, setSelectedAccountType] = useState<string>('vendor');
  const [specificEmail, setSpecificEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');

  const handleSend = async () => {
    if (!subject.trim() || !content.trim()) {
      setError('Please fill in both subject and content');
      return;
    }

    setSending(true);
    setError('');
    setSuccess(false);

    try {
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://vcxcrconlsrlfmwhrrqf.supabase.co';
      const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

      // Determine recipient emails based on type
      let recipientEmails: string[] = [];

      if (recipientType === 'all') {
        // Get all user emails
        const { data: profiles, error: profilesError } = await supabase
          .from('profiles')
          .select('email')
          .not('email', 'is', null)
          .eq('is_deleted', false);

        if (profilesError) throw profilesError;
        recipientEmails = profiles?.map(p => p.email).filter(Boolean) || [];
      } else if (recipientType === 'account-type') {
        // Get emails for specific account type
        const { data: profiles, error: profilesError } = await supabase
          .from('profiles')
          .select('email')
          .eq('account_type', selectedAccountType)
          .not('email', 'is', null)
          .eq('is_deleted', false);

        if (profilesError) throw profilesError;
        recipientEmails = profiles?.map(p => p.email).filter(Boolean) || [];
      } else if (recipientType === 'specific') {
        if (!specificEmail.trim()) {
          setError('Please enter an email address');
          setSending(false);
          return;
        }
        recipientEmails = [specificEmail.trim()];
      }

      if (recipientEmails.length === 0) {
        setError('No recipients found');
        setSending(false);
        return;
      }

      // Call Edge Function to send emails
      const { data: { session } } = await supabase.auth.getSession();
      
      const response = await fetch(`${supabaseUrl}/functions/v1/send-bulk-email`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session?.access_token || anonKey}`,
          'apikey': anonKey,
        },
        body: JSON.stringify({
          recipients: recipientEmails,
          subject,
          content,
        }),
      });

      if (!response.ok) {
        const errorData = await response.text();
        throw new Error(errorData || 'Failed to send emails');
      }

      setSuccess(true);
      setSubject('');
      setContent('');
      setSpecificEmail('');
      
      setTimeout(() => {
        setSuccess(false);
      }, 5000);
    } catch (err: any) {
      console.error('Error sending emails:', err);
      setError(err.message || 'Failed to send emails');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl shadow-sm p-4 sm:p-6">
        <h2 className="text-lg sm:text-xl font-bold text-slate-900 mb-4">Email Broadcast</h2>
        
        {success && (
          <div className="mb-4 p-4 bg-green-50 border border-green-200 rounded-lg">
            <p className="text-sm text-green-800">Emails sent successfully!</p>
          </div>
        )}

        {error && (
          <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-sm text-red-800">{error}</p>
          </div>
        )}

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Recipient Type
            </label>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setRecipientType('all')}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
                  recipientType === 'all'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Users className="w-4 h-4" />
                <span>All Users</span>
              </button>
              <button
                type="button"
                onClick={() => setRecipientType('account-type')}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
                  recipientType === 'account-type'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Building2 className="w-4 h-4" />
                <span>Account Type</span>
              </button>
              <button
                type="button"
                onClick={() => setRecipientType('specific')}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
                  recipientType === 'specific'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <User className="w-4 h-4" />
                <span>Specific Email</span>
              </button>
            </div>
          </div>

          {recipientType === 'account-type' && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Account Type
              </label>
              <select
                value={selectedAccountType}
                onChange={(e) => setSelectedAccountType(e.target.value)}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="vendor">Vendor</option>
                <option value="corporate">Corporate</option>
                <option value="pro">Pro</option>
                <option value="client">Client</option>
                <option value="master">Master Admin</option>
              </select>
            </div>
          )}

          {recipientType === 'specific' && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Email Address
              </label>
              <input
                type="email"
                value={specificEmail}
                onChange={(e) => setSpecificEmail(e.target.value)}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="user@example.com"
              />
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Subject <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="Email subject"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Content <span className="text-red-500">*</span>
            </label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={12}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="Enter email content (HTML supported)"
            />
            <p className="text-xs text-slate-500 mt-1">
              You can use HTML tags for formatting. Basic HTML is supported.
            </p>
          </div>

          <button
            onClick={handleSend}
            disabled={sending || !subject.trim() || !content.trim()}
            className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {sending ? (
              <>
                <BrandedLoader show={true} message="Sending..." />
                <span>Sending...</span>
              </>
            ) : (
              <>
                <Send className="w-5 h-5" />
                <span>Send Email</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}


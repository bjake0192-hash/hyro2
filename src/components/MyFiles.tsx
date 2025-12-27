import { useEffect, useState } from 'react';
import { Download, FileText, Calendar, Trash2, Eye } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import BrandedLoader from './BrandedLoader';

type UserFile = {
  id: string;
  file_name: string;
  file_url: string;
  file_type: string;
  related_booking_id?: string;
  created_at: string;
  mime_type?: string;
  file_size?: number;
  booking?: {
    listing?: {
      title?: string;
    };
  };
};

export default function MyFiles() {
  const { user } = useAuth();
  const [files, setFiles] = useState<UserFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'after_action_report' | 'invoice' | 'receipt' | 'contract' | 'other'>('all');
  const [fileLoading, setFileLoading] = useState<string | null>(null);
  const [loadingMessage, setLoadingMessage] = useState('Loading...');

  useEffect(() => {
    if (user) {
      fetchFiles();
    }
  }, [user, filter]);

  const fetchFiles = async () => {
    try {
      setLoading(true);
      let query = supabase
        .from('user_files')
        .select(`
          *,
          booking:bookings(
            listing:listings(title)
          )
        `)
        .eq('user_id', user!.id)
        .order('created_at', { ascending: false });

      if (filter !== 'all') {
        query = query.eq('file_type', filter);
      }

      const { data, error } = await query;

      if (error) {
        console.error('Error fetching files:', error);
        throw error;
      }
      
      console.log('Fetched files:', data?.length || 0, 'files');
      console.log('File types:', data?.map(f => f.file_type) || []);
      console.log('After action reports:', data?.filter(f => f.file_type === 'after_action_report' || f.file_type?.includes('after')).length || 0);
      
      setFiles(data || []);
    } catch (error) {
      console.error('Error fetching files:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async (file: UserFile) => {
    if (!file.file_url) {
      alert('File URL is not available. The file may not exist.');
      return;
    }

    setFileLoading(file.id);
    setLoadingMessage('Downloading file...');

    console.log('[MyFiles] Attempting to download file:', file.file_name);
    console.log('[MyFiles] File URL:', file.file_url);
    console.log('[MyFiles] File type:', file.file_type);

    try {
      // Fetch the file as a blob to force download
      const response = await fetch(file.file_url);
      
      if (!response.ok) {
        console.error('[MyFiles] Download failed:', response.status, response.statusText);
        alert(`Failed to download file: ${response.status} ${response.statusText}. The file may not exist.`);
        return;
      }

      // Get the file as a blob
      const blob = await response.blob();
      console.log('[MyFiles] File fetched successfully, creating download link');

      // Create a temporary URL for the blob
      const blobUrl = window.URL.createObjectURL(blob);
      
      // Create a temporary anchor element and trigger download
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = file.file_name || 'download';
      document.body.appendChild(link);
      link.click();
      
      // Clean up
      document.body.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);
      
      console.log('[MyFiles] Download initiated successfully');
      // Small delay to ensure user sees the loader
      setTimeout(() => {
        setFileLoading(null);
      }, 500);
    } catch (err: any) {
      console.error('[MyFiles] Download error:', err);
      alert(`Failed to download file: ${err.message}. Please check the file URL.`);
      setFileLoading(null);
    }
  };

  const handleView = async (file: UserFile) => {
    if (!file.file_url) {
      alert('File URL is not available.');
      return;
    }

    setFileLoading(file.id);
    setLoadingMessage('Opening file...');

    console.log('[MyFiles] View button clicked');
    console.log('[MyFiles] File name:', file.file_name);
    console.log('[MyFiles] File type:', file.file_type);
    console.log('[MyFiles] File URL:', file.file_url);

    try {
      // Fetch the file as a blob to create a blob URL (works better on mobile)
      const response = await fetch(file.file_url);
      
      if (!response.ok) {
        console.error('[MyFiles] View failed:', response.status, response.statusText);
        alert(`Failed to load PDF: ${response.status} ${response.statusText}. The file may not exist.`);
        return;
      }

      // Get the file as a blob
      const blob = await response.blob();
      console.log('[MyFiles] File fetched successfully, creating blob URL');

      // Create a blob URL that works reliably on mobile
      const blobUrl = window.URL.createObjectURL(blob);
      
      // Open in new window/tab - this works better on mobile than direct URL
      const newWindow = window.open(blobUrl, '_blank', 'noopener,noreferrer');
      
      if (!newWindow) {
        // If popup blocked, try direct URL as fallback
        console.log('[MyFiles] Popup blocked, trying direct URL');
        window.open(file.file_url, '_blank', 'noopener,noreferrer');
      } else {
        // Clean up blob URL after a delay (give time for browser to load it)
        setTimeout(() => {
          window.URL.revokeObjectURL(blobUrl);
        }, 1000);
      }
      
      console.log('[MyFiles] View opened successfully');
      // Small delay to ensure user sees the loader
      setTimeout(() => {
        setFileLoading(null);
      }, 500);
    } catch (err: any) {
      console.error('[MyFiles] View error:', err);
      alert(`Failed to load PDF: ${err.message}. Please check the file URL.`);
      setFileLoading(null);
    }
  };

  const handleDelete = async (fileId: string) => {
    if (!confirm('Are you sure you want to delete this file?')) return;

    try {
      const { error } = await supabase
        .from('user_files')
        .delete()
        .eq('id', fileId);

      if (error) throw error;
      setFiles(files.filter(f => f.id !== fileId));
    } catch (error) {
      console.error('Error deleting file:', error);
      alert('Failed to delete file');
    }
  };

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return 'Unknown size';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const getFileTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      after_action_report: 'After-Action Report',
      invoice: 'Invoice',
      receipt: 'Receipt',
      contract: 'Contract',
      other: 'Other',
    };
    return labels[type] || type;
  };

  const filteredFiles = filter === 'all' ? files : files.filter(f => f.file_type === filter);

  return (
    <>
      <BrandedLoader show={fileLoading !== null} message={loadingMessage} />
      <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">My Files</h2>
          <p className="text-slate-600 mt-1">View and download your saved files</p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex space-x-2 border-b border-slate-200 overflow-x-auto">
        {(['all', 'after_action_report', 'invoice', 'receipt', 'contract', 'other'] as const).map((type) => (
          <button
            key={type}
            onClick={() => setFilter(type)}
            className={`px-4 py-2 font-medium transition-colors border-b-2 whitespace-nowrap ${
              filter === type
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            {type === 'all' ? 'All Files' : getFileTypeLabel(type)}
            {type !== 'all' && (
              <span className="ml-2 text-xs bg-slate-100 px-2 py-0.5 rounded-full">
                {files.filter(f => f.file_type === type).length}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Files List */}
      {loading ? (
        <>
          <BrandedLoader show={true} message="Loading files..." />
          <div className="py-12" />
        </>
      ) : filteredFiles.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-xl border border-slate-200">
          <FileText className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-slate-900 mb-2">No files found</h3>
          <p className="text-slate-600">
            {filter === 'all' 
              ? 'You don\'t have any files yet. Files will appear here after booking completions.'
              : `No ${getFileTypeLabel(filter).toLowerCase()} files found.`}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredFiles.map((file) => (
            <div
              key={file.id}
              className="bg-white rounded-lg border border-slate-200 p-4 hover:shadow-md transition-shadow"
            >
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center flex-shrink-0">
                      <FileText className="w-6 h-6 text-red-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-slate-900 truncate">{file.file_name}</h3>
                      <div className="flex flex-wrap items-center gap-2 sm:gap-4 mt-1 text-sm text-slate-600">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-4 h-4 flex-shrink-0" />
                          {new Date(file.created_at).toLocaleDateString('en-GB', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                        <span className="px-2 py-0.5 bg-slate-100 rounded text-xs whitespace-nowrap">
                          {getFileTypeLabel(file.file_type)}
                        </span>
                        {file.file_size && (
                          <span className="text-xs whitespace-nowrap">{formatFileSize(file.file_size)}</span>
                        )}
                        {file.booking?.listing?.title && (
                          <span className="text-xs text-slate-500 truncate">
                            • {file.booking.listing.title}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  {file.file_type === 'after_action_report' && file.file_url ? (
                    <>
                      <button
                        onClick={() => handleView(file)}
                        disabled={fileLoading === file.id}
                        className="px-2 sm:px-3 py-2 text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors flex items-center gap-1.5 font-medium text-sm whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
                        title="View PDF"
                      >
                        <Eye className="w-4 h-4 flex-shrink-0" />
                        <span className="hidden sm:inline">View</span>
                      </button>
                      <button
                        onClick={() => handleDownload(file)}
                        disabled={fileLoading === file.id}
                        className="px-2 sm:px-3 py-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors flex items-center gap-1.5 font-medium text-sm whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
                        title="Download"
                      >
                        <Download className="w-4 h-4 flex-shrink-0" />
                        <span className="hidden sm:inline">Download</span>
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => handleDownload(file)}
                      disabled={fileLoading === file.id}
                      className="px-2 sm:px-3 py-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors flex items-center gap-1.5 font-medium text-sm whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
                      title="Download"
                    >
                      <Download className="w-4 h-4 flex-shrink-0" />
                      <span className="hidden sm:inline">Download</span>
                    </button>
                  )}
                  <button
                    onClick={() => handleDelete(file.id)}
                    className="p-2 text-red-600 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors flex-shrink-0"
                    title="Delete"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      </div>
    </>
  );
}

 
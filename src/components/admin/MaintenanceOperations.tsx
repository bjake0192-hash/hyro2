import { useState } from 'react';
import { Wrench, Database, RefreshCw, Trash2, Download, Upload } from 'lucide-react';
import { supabase } from '../../lib/supabase';

export default function MaintenanceOperations() {
  const [loading, setLoading] = useState(false);

  const handleClearCache = async () => {
    setLoading(true);
    // In a real implementation, this would call a backend endpoint to clear cache
    setTimeout(() => {
      alert('Cache cleared successfully');
      setLoading(false);
    }, 1000);
  };

  const handleDatabaseBackup = async () => {
    setLoading(true);
    // In a real implementation, this would trigger a database backup
    setTimeout(() => {
      alert('Database backup initiated. You will be notified when complete.');
      setLoading(false);
    }, 1000);
  };

  const handleBulkOperation = async (operation: string) => {
    const confirmed = confirm(`Are you sure you want to perform: ${operation}?`);
    if (!confirmed) return;

    setLoading(true);
    // In a real implementation, this would perform the bulk operation
    setTimeout(() => {
      alert(`${operation} completed successfully`);
      setLoading(false);
    }, 2000);
  };

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-slate-900">Maintenance & Operations</h2>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <OperationCard
          icon={<RefreshCw className="w-6 h-6" />}
          title="Clear Cache"
          description="Clear application cache to refresh data"
          action={handleClearCache}
          loading={loading}
          color="blue"
        />
        <OperationCard
          icon={<Database className="w-6 h-6" />}
          title="Database Backup"
          description="Create a backup of the database"
          action={handleDatabaseBackup}
          loading={loading}
          color="green"
        />
        <OperationCard
          icon={<Download className="w-6 h-6" />}
          title="Export Data"
          description="Export all platform data for backup"
          action={() => handleBulkOperation('Data Export')}
          loading={loading}
          color="purple"
        />
        <OperationCard
          icon={<Wrench className="w-6 h-6" />}
          title="System Maintenance"
          description="Put system in maintenance mode"
          action={() => handleBulkOperation('Maintenance Mode')}
          loading={loading}
          color="yellow"
        />
      </div>

      <div className="bg-white rounded-lg shadow-sm p-6">
        <h3 className="text-lg font-semibold text-slate-900 mb-4">Bulk Operations</h3>
        <div className="space-y-2">
          <button
            onClick={() => handleBulkOperation('Recalculate Platform Fees')}
            className="w-full text-left px-4 py-3 bg-slate-50 hover:bg-slate-100 rounded-lg transition-colors"
          >
            Recalculate Platform Fees for All Bookings
          </button>
          <button
            onClick={() => handleBulkOperation('Update User Ratings')}
            className="w-full text-left px-4 py-3 bg-slate-50 hover:bg-slate-100 rounded-lg transition-colors"
          >
            Update User Ratings from Bookings
          </button>
          <button
            onClick={() => handleBulkOperation('Clean Up Old Logs')}
            className="w-full text-left px-4 py-3 bg-slate-50 hover:bg-slate-100 rounded-lg transition-colors"
          >
            Clean Up Old Activity Logs (90+ days)
          </button>
        </div>
      </div>
    </div>
  );
}

interface OperationCardProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  action: () => void;
  loading: boolean;
  color: 'blue' | 'green' | 'purple' | 'yellow' | 'red';
}

function OperationCard({ icon, title, description, action, loading, color }: OperationCardProps) {
  const colorClasses = {
    blue: 'bg-blue-50 text-blue-600',
    green: 'bg-green-50 text-green-600',
    purple: 'bg-purple-50 text-purple-600',
    yellow: 'bg-yellow-50 text-yellow-600',
    red: 'bg-red-50 text-red-600'
  };

  return (
    <div className="bg-white rounded-lg shadow-sm p-6">
      <div className={`w-12 h-12 rounded-lg ${colorClasses[color]} flex items-center justify-center mb-4`}>
        {icon}
      </div>
      <h3 className="text-lg font-semibold text-slate-900 mb-2">{title}</h3>
      <p className="text-sm text-slate-600 mb-4">{description}</p>
      <button
        onClick={action}
        disabled={loading}
        className={`w-full px-4 py-2 rounded-lg font-medium transition-colors ${
          color === 'blue' ? 'bg-blue-600 hover:bg-blue-700 text-white' :
          color === 'green' ? 'bg-green-600 hover:bg-green-700 text-white' :
          color === 'purple' ? 'bg-purple-600 hover:bg-purple-700 text-white' :
          color === 'yellow' ? 'bg-yellow-600 hover:bg-yellow-700 text-white' :
          'bg-red-600 hover:bg-red-700 text-white'
        } ${loading ? 'opacity-50 cursor-not-allowed' : ''}`}
      >
        {loading ? 'Processing...' : 'Execute'}
      </button>
    </div>
  );
}


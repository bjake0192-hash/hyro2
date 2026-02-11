import { useState, useEffect } from 'react';
import { Settings, Save, RefreshCw, ToggleLeft, ToggleRight } from 'lucide-react';
import { supabase } from '../../lib/supabase';

interface PlatformSetting {
  id: string;
  setting_key: string;
  setting_value: any;
  description: string;
}

export default function PlatformConfiguration() {
  const [settings, setSettings] = useState<PlatformSetting[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editValue, setEditValue] = useState<any>(null);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const { data, error } = await supabase
        .from('platform_settings')
        .select('*')
        .order('setting_key');

      if (error) throw error;
      setSettings(data || []);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching settings:', error);
      setLoading(false);
    }
  };

  const handleSaveSetting = async (key: string, value: any) => {
    try {
      const { error } = await supabase
        .from('platform_settings')
        .upsert({
          setting_key: key,
          setting_value: value,
          updated_by: (await supabase.auth.getUser()).data.user?.id
        }, {
          onConflict: 'setting_key'
        });

      if (error) throw error;
      setEditingKey(null);
      fetchSettings();
    } catch (error) {
      console.error('Error saving setting:', error);
      alert('Failed to save setting');
    }
  };

  const initializeDefaultSettings = async () => {
    const defaults = [
      { key: 'maintenance_mode', value: false, description: 'Enable maintenance mode' },
      { key: 'registration_enabled', value: true, description: 'Allow new user registrations' },
      { key: 'platform_fee_percentage', value: 10, description: 'Platform fee percentage' },
      { key: 'max_listing_images', value: 10, description: 'Maximum images per listing' },
      { key: 'min_booking_days', value: 1, description: 'Minimum booking duration in days' }
    ];

    for (const setting of defaults) {
      await supabase.from('platform_settings').upsert({
        setting_key: setting.key,
        setting_value: setting.value,
        description: setting.description
      }, { onConflict: 'setting_key' });
    }
    fetchSettings();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-slate-900">Platform Configuration</h2>
        <button
          onClick={initializeDefaultSettings}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          <RefreshCw className="w-4 h-4" />
          Initialize Defaults
        </button>
      </div>

      {loading ? (
        <div className="text-center py-12"><p className="text-slate-600">Loading settings...</p></div>
      ) : (
        <div className="bg-white rounded-lg shadow-sm p-6">
          <div className="space-y-4">
            {settings.map(setting => (
              <div key={setting.id} className="flex items-center justify-between p-4 border border-slate-200 rounded-lg">
                <div className="flex-1">
                  <h3 className="font-semibold text-slate-900">{setting.setting_key.replace(/_/g, ' ')}</h3>
                  <p className="text-sm text-slate-600">{setting.description}</p>
                  {editingKey === setting.setting_key ? (
                    <div className="mt-2 flex gap-2">
                      {typeof setting.setting_value === 'boolean' ? (
                        <button
                          onClick={() => {
                            const newValue = !setting.setting_value;
                            handleSaveSetting(setting.setting_key, newValue);
                          }}
                          className="px-4 py-2 bg-blue-600 text-white rounded-lg"
                        >
                          {setting.setting_value ? 'Disable' : 'Enable'}
                        </button>
                      ) : (
                        <>
                          <input
                            type={typeof setting.setting_value === 'number' ? 'number' : 'text'}
                            value={editValue}
                            onChange={(e) => setEditValue(typeof setting.setting_value === 'number' ? Number(e.target.value) : e.target.value)}
                            className="px-3 py-2 border border-slate-300 rounded-lg"
                          />
                          <button
                            onClick={() => handleSaveSetting(setting.setting_key, editValue)}
                            className="px-4 py-2 bg-blue-600 text-white rounded-lg"
                          >
                            Save
                          </button>
                        </>
                      )}
                      <button
                        onClick={() => setEditingKey(null)}
                        className="px-4 py-2 border border-slate-300 rounded-lg"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <div className="mt-2">
                      <span className="text-slate-900 font-medium">
                        {typeof setting.setting_value === 'boolean' 
                          ? (setting.setting_value ? 'Enabled' : 'Disabled')
                          : String(setting.setting_value)}
                      </span>
                    </div>
                  )}
                </div>
                {editingKey !== setting.setting_key && (
                  <button
                    onClick={() => {
                      setEditingKey(setting.setting_key);
                      setEditValue(setting.setting_value);
                    }}
                    className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200"
                  >
                    Edit
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}


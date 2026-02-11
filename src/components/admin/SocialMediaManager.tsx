import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { 
  Share2, Plus, Calendar, BarChart3, History, Image as ImageIcon, 
  Video, Hash, Smile, Settings, Facebook, Instagram, Twitter, Linkedin,
  CheckCircle, XCircle, Clock, TrendingUp, MessageSquare, Heart, Eye, FileText, X
} from 'lucide-react';
import EmojiPicker from './EmojiPicker';
import ImageEditor from './ImageEditor';

type SocialMediaAccount = {
  id: string;
  platform: 'facebook' | 'instagram' | 'twitter' | 'linkedin' | 'tiktok';
  account_name: string;
  is_active: boolean;
};

type SocialMediaPost = {
  id: string;
  content: string;
  optimized_content: Record<string, string>;
  media_urls: string[];
  hashtags: string[];
  status: 'draft' | 'scheduled' | 'published' | 'failed' | 'cancelled';
  scheduled_at: string | null;
  published_at: string | null;
  platforms: string[];
  platform_post_ids: Record<string, string>;
  created_at: string;
};

type PostAnalytics = {
  likes: number;
  comments: number;
  shares: number;
  views: number;
  clicks: number;
};

export default function SocialMediaManager() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'create' | 'history' | 'analytics' | 'accounts' | 'templates'>('create');
  const [accounts, setAccounts] = useState<SocialMediaAccount[]>([]);
  const [posts, setPosts] = useState<SocialMediaPost[]>([]);
  const [loading, setLoading] = useState(false);
  
  // Post creation state
  const [postContent, setPostContent] = useState('');
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>([]);
  const [hashtags, setHashtags] = useState<string[]>([]);
  const [mediaFiles, setMediaFiles] = useState<File[]>([]);
  const [mediaUrls, setMediaUrls] = useState<string[]>([]);
  const [scheduledDate, setScheduledDate] = useState('');
  const [scheduledTime, setScheduledTime] = useState('');
  const [optimizedContent, setOptimizedContent] = useState<Record<string, string>>({});
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showImageEditor, setShowImageEditor] = useState(false);
  const [editingImageIndex, setEditingImageIndex] = useState<number | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);
  const [showConnectModal, setShowConnectModal] = useState(false);
  const [connectingPlatform, setConnectingPlatform] = useState<string | null>(null);

  useEffect(() => {
    fetchAccounts();
    fetchPosts();
  }, []);

  const fetchAccounts = async () => {
    try {
      const { data, error } = await supabase
        .from('social_media_accounts')
        .select('*')
        .eq('user_id', user!.id)
        .order('platform', { ascending: true });

      if (error) throw error;
      setAccounts(data || []);
    } catch (error) {
      console.error('Error fetching accounts:', error);
    }
  };

  const fetchPosts = async () => {
    try {
      const { data, error } = await supabase
        .from('social_media_posts')
        .select('*')
        .eq('user_id', user!.id)
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) throw error;
      setPosts(data || []);
    } catch (error) {
      console.error('Error fetching posts:', error);
    }
  };

  const handleOptimizeContent = async () => {
    if (!postContent) return;

    try {
      const { data, error } = await supabase.functions.invoke('optimize-social-content', {
        body: { content: postContent, platforms: selectedPlatforms },
      });

      if (error) throw error;
      setOptimizedContent(data.optimized || {});
    } catch (error) {
      console.error('Error optimizing content:', error);
    }
  };

  const handleSuggestHashtags = async () => {
    if (!postContent) return;

    try {
      const { data, error } = await supabase.functions.invoke('suggest-hashtags', {
        body: { content: postContent, category: 'equipment' },
      });

      if (error) throw error;
      setHashtags(data.hashtags || []);
    } catch (error) {
      console.error('Error suggesting hashtags:', error);
    }
  };

  const handleMediaUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;

    const newFiles = Array.from(files);
    setMediaFiles([...mediaFiles, ...newFiles]);

    // Upload to Supabase storage
    for (const file of newFiles) {
      try {
        const fileExt = file.name.split('.').pop();
        const fileName = `${user!.id}/${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;
        
        const { data, error } = await supabase.storage
          .from('social-media-media')
          .upload(fileName, file);

        if (error) throw error;

        const { data: { publicUrl } } = supabase.storage
          .from('social-media-media')
          .getPublicUrl(fileName);

        setMediaUrls([...mediaUrls, publicUrl]);
      } catch (error) {
        console.error('Error uploading media:', error);
      }
    }
  };

  const handleCreatePost = async () => {
    if (!postContent || selectedPlatforms.length === 0) {
      alert('Please add content and select at least one platform');
      return;
    }

    setLoading(true);
    try {
      const scheduledAt = scheduledDate && scheduledTime
        ? new Date(`${scheduledDate}T${scheduledTime}`).toISOString()
        : null;

      const { data: post, error } = await supabase
        .from('social_media_posts')
        .insert({
          user_id: user!.id,
          content: postContent,
          optimized_content: optimizedContent,
          media_urls: mediaUrls,
          hashtags: hashtags,
          platforms: selectedPlatforms,
          status: scheduledAt ? 'scheduled' : 'draft',
          scheduled_at: scheduledAt,
        })
        .select()
        .single();

      if (error) throw error;

      // If publishing now, post to platforms
      if (!scheduledAt) {
        await supabase.functions.invoke('post-to-social-media', {
          body: { postId: post.id, platforms: selectedPlatforms, publishNow: true },
        });
      }

      // Reset form
      setPostContent('');
      setSelectedPlatforms([]);
      setHashtags([]);
      setMediaFiles([]);
      setMediaUrls([]);
      setOptimizedContent({});
      setScheduledDate('');
      setScheduledTime('');

      await fetchPosts();
      alert('Post created successfully!');
    } catch (error: any) {
      console.error('Error creating post:', error);
      alert(`Error: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleUseCareersTemplate = async (vacancy: any) => {
    const template = `🚀 We're Hiring!

${vacancy.title}
📍 ${vacancy.location}
💰 ${vacancy.salary_range || 'Competitive'}
📅 ${vacancy.employment_type}

${vacancy.description?.substring(0, 200)}...

Apply now: ${window.location.origin}/careers/${vacancy.id}

#hiring #careers #jobs #nowhiring #${vacancy.department?.toLowerCase().replace(/\s+/g, '') || 'opportunity'}`;

    setPostContent(template);
    setSelectedPlatforms(['linkedin', 'facebook', 'twitter']);
    handleSuggestHashtags();
  };

  const handleConnectAccount = async (platform: string) => {
    try {
      // For now, we'll use a manual token entry flow
      // In production, you'd implement proper OAuth flows
      
      const accountName = prompt(`Enter your ${platform} account name:`);
      if (!accountName) {
        setConnectingPlatform(null);
        return;
      }

      const accessToken = prompt(`Enter your ${platform} access token:\n\n(You can get this from ${platform === 'facebook' ? 'Facebook Graph API Explorer' : platform === 'instagram' ? 'Instagram Basic Display API' : platform === 'twitter' ? 'Twitter Developer Portal' : 'LinkedIn Developer Portal'})`);
      if (!accessToken) {
        setConnectingPlatform(null);
        return;
      }

      const accountId = prompt(`Enter your ${platform} account/page ID:`);
      if (!accountId) {
        setConnectingPlatform(null);
        return;
      }

      // Save the account
      const { data, error } = await supabase
        .from('social_media_accounts')
        .insert({
          user_id: user!.id,
          platform: platform,
          account_name: accountName,
          account_id: accountId,
          access_token: accessToken, // In production, encrypt this
          is_active: true,
        })
        .select()
        .single();

      if (error) throw error;

      await fetchAccounts();
      setShowConnectModal(false);
      setConnectingPlatform(null);
      alert(`${platform.charAt(0).toUpperCase() + platform.slice(1)} account connected successfully!`);
    } catch (error: any) {
      console.error('Error connecting account:', error);
      alert(`Failed to connect account: ${error.message}`);
      setConnectingPlatform(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200">
        <button
          onClick={() => setActiveTab('create')}
          className={`px-4 py-2 font-semibold border-b-2 transition-colors ${
            activeTab === 'create'
              ? 'border-slate-900 text-slate-900'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <Plus className="w-4 h-4 inline mr-2" />
          Create Post
        </button>
        <button
          onClick={() => setActiveTab('history')}
          className={`px-4 py-2 font-semibold border-b-2 transition-colors ${
            activeTab === 'history'
              ? 'border-slate-900 text-slate-900'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <History className="w-4 h-4 inline mr-2" />
          Post History
        </button>
        <button
          onClick={() => setActiveTab('analytics')}
          className={`px-4 py-2 font-semibold border-b-2 transition-colors ${
            activeTab === 'analytics'
              ? 'border-slate-900 text-slate-900'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <BarChart3 className="w-4 h-4 inline mr-2" />
          Analytics
        </button>
        <button
          onClick={() => setActiveTab('accounts')}
          className={`px-4 py-2 font-semibold border-b-2 transition-colors ${
            activeTab === 'accounts'
              ? 'border-slate-900 text-slate-900'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <Settings className="w-4 h-4 inline mr-2" />
          Accounts
        </button>
        <button
          onClick={() => setActiveTab('templates')}
          className={`px-4 py-2 font-semibold border-b-2 transition-colors ${
            activeTab === 'templates'
              ? 'border-slate-900 text-slate-900'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <FileText className="w-4 h-4 inline mr-2" />
          Templates
        </button>
      </div>

      {/* Create Post Tab */}
      {activeTab === 'create' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Editor */}
          <div className="lg:col-span-2 space-y-4">
            {/* Content Editor */}
            <div className="bg-white rounded-xl border border-slate-200 p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold">Post Content</h3>
                <div className="flex gap-2">
                  <button
                    onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                    className="p-2 hover:bg-slate-100 rounded-lg"
                    title="Add Emoji"
                  >
                    <Smile className="w-5 h-5" />
                  </button>
                  <button
                    onClick={handleOptimizeContent}
                    className="px-3 py-1 text-sm bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100"
                  >
                    Optimize
                  </button>
                </div>
              </div>

              {showEmojiPicker && (
                <div className="mb-4">
                  <EmojiPicker
                    onSelect={(emoji) => {
                      setPostContent(postContent + emoji);
                      setShowEmojiPicker(false);
                    }}
                  />
                </div>
              )}

              <textarea
                value={postContent}
                onChange={(e) => setPostContent(e.target.value)}
                placeholder="What's on your mind?"
                className="w-full h-48 p-4 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none"
              />

              {/* Character Count */}
              <div className="mt-2 text-sm text-slate-500">
                {postContent.length} characters
                {selectedPlatforms.includes('twitter') && (
                  <span className={postContent.length > 280 ? 'text-red-600' : ''}>
                    {' '}/ 280 (Twitter limit)
                  </span>
                )}
              </div>

              {/* Optimized Content Preview */}
              {Object.keys(optimizedContent).length > 0 && (
                <div className="mt-4 p-4 bg-blue-50 rounded-lg">
                  <h4 className="font-semibold mb-2">Optimized Content Preview</h4>
                  {selectedPlatforms.map((platform) => (
                    <div key={platform} className="mb-2">
                      <span className="text-xs font-medium text-slate-600 capitalize">{platform}:</span>
                      <p className="text-sm text-slate-700 whitespace-pre-wrap">{optimizedContent[platform]}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Media Upload */}
            <div className="bg-white rounded-xl border border-slate-200 p-6">
              <h3 className="text-lg font-semibold mb-4">Media</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {mediaUrls.map((url, index) => (
                  <div key={index} className="relative group">
                    <img
                      src={url}
                      alt={`Media ${index + 1}`}
                      className="w-full h-32 object-cover rounded-lg"
                    />
                    <button
                      onClick={() => {
                        setEditingImageIndex(index);
                        setShowImageEditor(true);
                      }}
                      className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity rounded-lg"
                    >
                      <ImageIcon className="w-6 h-6 text-white" />
                    </button>
                    <button
                      onClick={() => {
                        setMediaUrls(mediaUrls.filter((_, i) => i !== index));
                        setMediaFiles(mediaFiles.filter((_, i) => i !== index));
                      }}
                      className="absolute top-2 right-2 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100"
                    >
                      <XCircle className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-slate-300 rounded-lg cursor-pointer hover:border-blue-500 transition-colors">
                  <ImageIcon className="w-8 h-8 text-slate-400 mb-2" />
                  <span className="text-sm text-slate-600">Add Media</span>
                  <input
                    type="file"
                    multiple
                    accept="image/*,video/*"
                    onChange={(e) => handleMediaUpload(e.target.files)}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {/* Hashtags */}
            <div className="bg-white rounded-xl border border-slate-200 p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold">Hashtags</h3>
                <button
                  onClick={handleSuggestHashtags}
                  className="px-3 py-1 text-sm bg-green-50 text-green-600 rounded-lg hover:bg-green-100"
                >
                  <Hash className="w-4 h-4 inline mr-1" />
                  Suggest
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {hashtags.map((tag, index) => (
                  <span
                    key={index}
                    className="px-3 py-1 bg-blue-50 text-blue-600 rounded-full text-sm flex items-center gap-2"
                  >
                    {tag}
                    <button
                      onClick={() => setHashtags(hashtags.filter((_, i) => i !== index))}
                      className="hover:text-blue-800"
                    >
                      <XCircle className="w-4 h-4" />
                    </button>
                  </span>
                ))}
                <input
                  type="text"
                  placeholder="Add hashtag..."
                  className="px-3 py-1 border border-slate-300 rounded-full text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  onKeyPress={(e) => {
                    if (e.key === 'Enter') {
                      const value = e.currentTarget.value.trim();
                      if (value && !hashtags.includes(value)) {
                        setHashtags([...hashtags, value.startsWith('#') ? value : `#${value}`]);
                        e.currentTarget.value = '';
                      }
                    }
                  }}
                />
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-4">
            {/* Platform Selection */}
            <div className="bg-white rounded-xl border border-slate-200 p-6">
              <h3 className="text-lg font-semibold mb-4">Select Platforms</h3>
              <div className="space-y-2">
                {['facebook', 'instagram', 'twitter', 'linkedin'].map((platform) => {
                  const account = accounts.find((a) => a.platform === platform && a.is_active);
                  const Icon = platform === 'facebook' ? Facebook : platform === 'instagram' ? Instagram : platform === 'twitter' ? Twitter : Linkedin;
                  
                  return (
                    <label
                      key={platform}
                      className={`flex items-center gap-3 p-3 border rounded-lg cursor-pointer transition-colors ${
                        selectedPlatforms.includes(platform)
                          ? 'border-blue-500 bg-blue-50'
                          : 'border-slate-200 hover:border-slate-300'
                      } ${!account ? 'opacity-50' : ''}`}
                    >
                      <input
                        type="checkbox"
                        checked={selectedPlatforms.includes(platform)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedPlatforms([...selectedPlatforms, platform]);
                          } else {
                            setSelectedPlatforms(selectedPlatforms.filter((p) => p !== platform));
                          }
                        }}
                        disabled={!account}
                        className="w-4 h-4"
                      />
                      <Icon className="w-5 h-5" />
                      <span className="flex-1 capitalize">{platform}</span>
                      {account ? (
                        <CheckCircle className="w-4 h-4 text-green-500" />
                      ) : (
                        <span className="text-xs text-slate-500">Not connected</span>
                      )}
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Schedule */}
            <div className="bg-white rounded-xl border border-slate-200 p-6">
              <h3 className="text-lg font-semibold mb-4">Schedule</h3>
              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Date</label>
                  <input
                    type="date"
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    min={new Date().toISOString().split('T')[0]}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Time</label>
                  <input
                    type="time"
                    value={scheduledTime}
                    onChange={(e) => setScheduledTime(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
                {!scheduledDate && (
                  <button
                    onClick={handleCreatePost}
                    disabled={loading}
                    className="w-full px-4 py-2 bg-slate-900 text-white rounded-lg font-semibold hover:bg-slate-800 disabled:opacity-50"
                  >
                    {loading ? 'Publishing...' : 'Publish Now'}
                  </button>
                )}
                {scheduledDate && (
                  <button
                    onClick={handleCreatePost}
                    disabled={loading}
                    className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 disabled:opacity-50"
                  >
                    {loading ? 'Scheduling...' : 'Schedule Post'}
                  </button>
                )}
              </div>
            </div>

            {/* Careers Template Quick Access */}
            <div className="bg-white rounded-xl border border-slate-200 p-6">
              <h3 className="text-lg font-semibold mb-4">Quick Templates</h3>
              <button
                onClick={async () => {
                  const { data: vacancies } = await supabase
                    .from('vacancies')
                    .select('*')
                    .eq('status', 'active')
                    .limit(5);
                  
                  if (vacancies && vacancies.length > 0) {
                    handleUseCareersTemplate(vacancies[0]);
                  }
                }}
                className="w-full px-4 py-2 bg-green-50 text-green-700 rounded-lg font-medium hover:bg-green-100"
              >
                Use Careers Template
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Post History Tab */}
      {activeTab === 'history' && (
        <div className="bg-white rounded-xl border border-slate-200">
          <div className="p-6">
            <h3 className="text-lg font-semibold mb-4">Post History</h3>
            <div className="space-y-4">
              {posts.map((post) => (
                <div key={post.id} className="border border-slate-200 rounded-lg p-4">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <p className="text-slate-900 mb-2">{post.content.substring(0, 200)}...</p>
                      <div className="flex items-center gap-4 text-sm text-slate-600">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-4 h-4" />
                          {new Date(post.created_at).toLocaleDateString()}
                        </span>
                        <span className={`flex items-center gap-1 ${
                          post.status === 'published' ? 'text-green-600' :
                          post.status === 'failed' ? 'text-red-600' :
                          post.status === 'scheduled' ? 'text-blue-600' : 'text-slate-600'
                        }`}>
                          {post.status === 'published' && <CheckCircle className="w-4 h-4" />}
                          {post.status === 'failed' && <XCircle className="w-4 h-4" />}
                          {post.status === 'scheduled' && <Clock className="w-4 h-4" />}
                          {post.status.charAt(0).toUpperCase() + post.status.slice(1)}
                        </span>
                        <span className="flex items-center gap-1">
                          <Share2 className="w-4 h-4" />
                          {post.platforms.join(', ')}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Analytics Tab */}
      {activeTab === 'analytics' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6">
          <h3 className="text-lg font-semibold mb-4">Analytics</h3>
          <p className="text-slate-600">Analytics data will be displayed here once posts are published.</p>
        </div>
      )}

      {/* Accounts Tab */}
      {activeTab === 'accounts' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6">
          <h3 className="text-lg font-semibold mb-4">Connected Accounts</h3>
          <div className="space-y-3">
            {accounts.map((account) => (
              <div key={account.id} className="flex items-center justify-between p-4 border border-slate-200 rounded-lg">
                <div className="flex items-center gap-3">
                  {account.platform === 'facebook' && <Facebook className="w-5 h-5 text-blue-600" />}
                  {account.platform === 'instagram' && <Instagram className="w-5 h-5 text-pink-600" />}
                  {account.platform === 'twitter' && <Twitter className="w-5 h-5 text-blue-400" />}
                  {account.platform === 'linkedin' && <Linkedin className="w-5 h-5 text-blue-700" />}
                  <span className="font-medium">{account.account_name}</span>
                  <span className="text-sm text-slate-500 capitalize">({account.platform})</span>
                  {account.is_active && (
                    <span className="px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded-full">Active</span>
                  )}
                </div>
                <button 
                  onClick={async () => {
                    if (confirm(`Are you sure you want to disconnect ${account.account_name}?`)) {
                      try {
                        const { error } = await supabase
                          .from('social_media_accounts')
                          .update({ is_active: false })
                          .eq('id', account.id);
                        
                        if (error) throw error;
                        await fetchAccounts();
                      } catch (error: any) {
                        console.error('Error disconnecting account:', error);
                        alert(`Failed to disconnect: ${error.message}`);
                      }
                    }
                  }}
                  className="px-3 py-1 text-sm bg-red-50 text-red-600 rounded-lg hover:bg-red-100"
                >
                  Disconnect
                </button>
              </div>
            ))}
            {accounts.length === 0 && (
              <div className="text-center py-8 text-slate-500">
                <Share2 className="w-12 h-12 mx-auto mb-3 text-slate-400" />
                <p>No accounts connected yet</p>
                <p className="text-sm mt-1">Connect your social media accounts to start posting</p>
              </div>
            )}
            <button 
              type="button"
              onClick={() => {
                console.log('Connect button clicked');
                setShowConnectModal(true);
              }}
              className="w-full px-4 py-2 border-2 border-dashed border-slate-300 rounded-lg text-slate-600 hover:border-blue-500 hover:text-blue-600 transition-colors flex items-center justify-center gap-2"
            >
              <Plus className="w-5 h-5" />
              Connect New Account
            </button>
          </div>
        </div>
      )}

      {/* Connect Account Modal */}
      {showConnectModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-semibold">Connect Social Media Account</h3>
              <button
                onClick={() => {
                  setShowConnectModal(false);
                  setConnectingPlatform(null);
                }}
                className="p-2 hover:bg-slate-100 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <p className="text-sm text-slate-600 mb-4">Select a platform to connect:</p>
              
              {['facebook', 'instagram', 'twitter', 'linkedin'].map((platform) => {
                const isConnected = accounts.some(a => a.platform === platform && a.is_active);
                const Icon = platform === 'facebook' ? Facebook : platform === 'instagram' ? Instagram : platform === 'twitter' ? Twitter : Linkedin;
                
                return (
                  <button
                    key={platform}
                    onClick={async () => {
                      setConnectingPlatform(platform);
                      await handleConnectAccount(platform);
                    }}
                    disabled={isConnected || connectingPlatform === platform}
                    className={`w-full flex items-center gap-3 p-4 border-2 rounded-lg transition-colors ${
                      isConnected
                        ? 'border-green-200 bg-green-50 opacity-50 cursor-not-allowed'
                        : connectingPlatform === platform
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-slate-200 hover:border-blue-500 hover:bg-blue-50'
                    }`}
                  >
                    <Icon className={`w-6 h-6 ${
                      platform === 'facebook' ? 'text-blue-600' :
                      platform === 'instagram' ? 'text-pink-600' :
                      platform === 'twitter' ? 'text-blue-400' :
                      'text-blue-700'
                    }`} />
                    <div className="flex-1 text-left">
                      <div className="font-semibold capitalize">{platform}</div>
                      {isConnected && (
                        <div className="text-xs text-green-600">Already connected</div>
                      )}
                      {connectingPlatform === platform && (
                        <div className="text-xs text-blue-600">Connecting...</div>
                      )}
                    </div>
                    {isConnected ? (
                      <CheckCircle className="w-5 h-5 text-green-600" />
                    ) : (
                      <Plus className="w-5 h-5 text-slate-400" />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-6 p-4 bg-blue-50 rounded-lg">
              <p className="text-xs text-blue-800">
                <strong>Note:</strong> You'll be redirected to authorize the connection. Make sure you have admin access to the account you want to connect.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Templates Tab */}
      {activeTab === 'templates' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6">
          <h3 className="text-lg font-semibold mb-4">Templates</h3>
          <p className="text-slate-600">Template management coming soon.</p>
        </div>
      )}

      {/* Image Editor Modal */}
      {showImageEditor && editingImageIndex !== null && (
        <ImageEditor
          imageUrl={mediaUrls[editingImageIndex]}
          onSave={(editedUrl) => {
            const newUrls = [...mediaUrls];
            newUrls[editingImageIndex] = editedUrl;
            setMediaUrls(newUrls);
            setShowImageEditor(false);
            setEditingImageIndex(null);
          }}
          onClose={() => {
            setShowImageEditor(false);
            setEditingImageIndex(null);
          }}
        />
      )}
    </div>
  );
}


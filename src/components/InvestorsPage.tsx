import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { TrendingUp, Users, Globe, Award, Calendar, ArrowRight, Building2, BarChart3, Target, Mail, X, CheckCircle2, Shield, DollarSign, Activity, Sparkles } from 'lucide-react';
import { usePageTitle } from '../hooks/usePageTitle';

interface InvestorNews {
  id: string;
  title: string;
  content: string;
  html_content?: string;
  image_url?: string;
  published_at: string;
  created_at: string;
}

// Stress tests are stored as a JSON object in platform_settings

export default function InvestorsPage() {
  usePageTitle('Investors');
  const [news, setNews] = useState<InvestorNews[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedArticle, setSelectedArticle] = useState<InvestorNews | null>(null);
  const [stressTests, setStressTests] = useState<Record<string, string>>({
    overview: '',
    browse: '',
    availability: '',
    booking: '',
  });
  const [selectedStressTest, setSelectedStressTest] = useState<string | null>(null);
  const [stats, setStats] = useState({
    listings: 0,
    users: 0,
    vendors: 0,
    satisfactionRate: 95,
    bookings: 0
  });

  useEffect(() => {
    fetchNews();
    fetchStressTests();
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      // Try to fetch from the secure RPC function first (bypasses RLS)
      const { data: publicStats, error: rpcError } = await supabase.rpc('get_public_stats');
      
      if (!rpcError && publicStats) {
        // Use the RPC data if available
        setStats({
          listings: publicStats.active_listings || 0,
          users: publicStats.total_users || 0,
          vendors: publicStats.total_vendors || 0, // Requires updated migration
          satisfactionRate: publicStats.satisfaction_rate || 95, // Requires updated migration
          bookings: publicStats.total_bookings || 0
        });

        // If specific fields are missing (old migration), fetch them manually
        if (publicStats.total_vendors === undefined) {
           fetchManualVendorStats();
        }
        return;
      }

      // Fallback to manual fetching if RPC fails
      console.log('RPC stats failed, falling back to manual fetch:', rpcError);
      await fetchManualStats();
    } catch (err) {
      console.error('Error fetching stats:', err);
      // Ensure we at least show something
      setStats(prev => ({ ...prev }));
    }
  };

  const fetchManualVendorStats = async () => {
     // Vendors
      const { count: vendorsCount } = await supabase
        .from('profiles')
        .select('*', { count: 'exact', head: true })
        .eq('account_type', 'vendor');
        
      // Satisfaction Rate (Average Item Rating)
      const { data: ratings } = await supabase
        .from('bookings')
        .select('item_rating')
        .not('item_rating', 'is', null)
        .limit(1000);

      let satisfaction = 95;
      if (ratings && ratings.length > 0) {
        const total = ratings.reduce((sum, r) => sum + (r.item_rating || 0), 0);
        const avg = total / ratings.length;
        satisfaction = Math.round((avg / 5) * 100);
      }
      
      setStats(prev => ({
        ...prev,
        vendors: vendorsCount || prev.vendors,
        satisfactionRate: satisfaction
      }));
  };

  const fetchManualStats = async () => {
      // Listings
      const { count: listingsCount } = await supabase
        .from('listings')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'active')
        .eq('is_deleted', false);

      // Users
      const { count: usersCount } = await supabase
        .from('profiles')
        .select('*', { count: 'exact', head: true });

      await fetchManualVendorStats();
        
      // Bookings - Note: This often fails for public users due to RLS
      const { count: bookingsCount } = await supabase
        .from('bookings')
        .select('*', { count: 'exact', head: true });

      setStats(prev => ({
        ...prev,
        listings: listingsCount || prev.listings,
        users: usersCount || prev.users,
        bookings: bookingsCount || prev.bookings
      }));
  };

  const fetchNews = async () => {
    try {
      const { data, error } = await supabase
        .from('investor_news')
        .select('*')
        .eq('is_published', true)
        .order('published_at', { ascending: false })
        .limit(6);

      if (error) throw error;
      setNews(data || []);
    } catch (err) {
      console.error('Error fetching investor news:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchStressTests = async () => {
    try {
      const { data, error } = await supabase
        .from('platform_settings')
        .select('setting_value')
        .eq('setting_key', 'stress_tests')
        .single();

      if (error && error.code !== 'PGRST116') {
        console.error('Error fetching stress tests:', error);
        return;
      }
      
      if (data && data.setting_value) {
        setStressTests(data.setting_value as Record<string, string>);
      }
    } catch (err) {
      console.error('Error fetching stress tests:', err);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-GB', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const getTestDisplayName = (testName: string) => {
    return testName.charAt(0).toUpperCase() + testName.slice(1);
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Hero Section */}
      <section className="relative bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-white py-12 sm:py-16 md:py-20 overflow-hidden">
        {/* Subtle luxury background */}
        <div className="absolute inset-0">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(120,119,198,0.1),transparent_50%)]"></div>
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_80%,rgba(59,130,246,0.08),transparent_50%)]"></div>
          <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent"></div>
        </div>
        <div className="relative max-w-6xl mx-auto px-6 sm:px-8 lg:px-12">
          <div className="max-w-4xl">
            <div className="mb-8">
              <div className="inline-flex items-center gap-3 px-4 py-2 bg-white/5 backdrop-blur-sm border border-white/10 rounded-full">
                <div className="w-1.5 h-1.5 rounded-full bg-amber-400"></div>
                <span className="text-xs font-medium tracking-[0.1em] uppercase text-slate-300">Exclusive Investment Opportunity</span>
              </div>
            </div>
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-light mb-6 leading-[1.05] tracking-tight text-white">
              Invest in the Future of
              <span className="block mt-3 font-normal bg-gradient-to-r from-white via-slate-100 to-white bg-clip-text text-transparent">
                Equipment Sharing
              </span>
            </h1>
            <p className="text-lg sm:text-xl text-slate-400 mb-10 max-w-2xl leading-relaxed font-light tracking-wide">
              A proven technology platform transforming how businesses access and share equipment across industries. 
              Backed by scalable infrastructure and demonstrated market traction.
            </p>
            <div className="flex flex-col sm:flex-row items-start gap-4">
              <a
                href="#contact"
                className="group px-6 py-3 bg-white text-slate-950 rounded-lg font-medium text-sm hover:bg-slate-100 transition-all duration-500 flex items-center gap-2 tracking-wide"
              >
                <span>Schedule a Consultation</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform duration-500" />
              </a>
              <a
                href="#overview"
                className="px-6 py-3 border border-white/20 text-white rounded-lg font-medium text-sm hover:bg-white/5 hover:border-white/30 transition-all duration-500 backdrop-blur-sm tracking-wide"
              >
                View Investment Materials
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Section - Luxury Presentation */}
      <section className="py-12 sm:py-16 bg-white relative border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-8 md:gap-12">
            <div className="text-center">
              <div className="inline-flex items-center justify-center w-12 h-12 mb-6">
                <div className="w-full h-full rounded-full border-2 border-slate-300 flex items-center justify-center">
                  <Activity className="w-5 h-5 text-slate-700" />
                </div>
              </div>
              <div className="text-3xl sm:text-4xl md:text-5xl font-light text-slate-900 mb-2 leading-none tracking-tight">{stats.listings}+</div>
              <div className="text-[10px] sm:text-xs text-slate-500 font-medium uppercase tracking-[0.15em]">Listings</div>
            </div>
            <div className="text-center">
              <div className="inline-flex items-center justify-center w-12 h-12 mb-6">
                <div className="w-full h-full rounded-full border-2 border-slate-300 flex items-center justify-center">
                  <Users className="w-5 h-5 text-slate-700" />
                </div>
              </div>
              <div className="text-3xl sm:text-4xl md:text-5xl font-light text-slate-900 mb-2 leading-none tracking-tight">{stats.users}+</div>
              <div className="text-[10px] sm:text-xs text-slate-500 font-medium uppercase tracking-[0.15em]">Active Users</div>
            </div>
            <div className="text-center">
              <div className="inline-flex items-center justify-center w-12 h-12 mb-6">
                <div className="w-full h-full rounded-full border-2 border-slate-300 flex items-center justify-center">
                  <Building2 className="w-5 h-5 text-slate-700" />
                </div>
              </div>
              <div className="text-3xl sm:text-4xl md:text-5xl font-light text-slate-900 mb-2 leading-none tracking-tight">{stats.vendors}+</div>
              <div className="text-[10px] sm:text-xs text-slate-500 font-medium uppercase tracking-[0.15em]">Vendors</div>
            </div>
            <div className="text-center">
              <div className="inline-flex items-center justify-center w-12 h-12 mb-6">
                <div className="w-full h-full rounded-full border-2 border-slate-300 flex items-center justify-center">
                  <CheckCircle2 className="w-5 h-5 text-slate-700" />
                </div>
              </div>
              <div className="text-3xl sm:text-4xl md:text-5xl font-light text-slate-900 mb-2 leading-none tracking-tight">{stats.satisfactionRate}%</div>
              <div className="text-[10px] sm:text-xs text-slate-500 font-medium uppercase tracking-[0.15em]">Satisfaction Rate</div>
            </div>
            <div className="text-center">
              <div className="inline-flex items-center justify-center w-12 h-12 mb-6">
                <div className="w-full h-full rounded-full border-2 border-slate-300 flex items-center justify-center">
                  <Calendar className="w-5 h-5 text-slate-700" />
                </div>
              </div>
              <div className="text-3xl sm:text-4xl md:text-5xl font-light text-slate-900 mb-2 leading-none tracking-tight">{stats.bookings}+</div>
              <div className="text-[10px] sm:text-xs text-slate-500 font-medium uppercase tracking-[0.15em]">Bookings Made</div>
            </div>
          </div>
        </div>
      </section>

      {/* Overview Section - Luxury Grid */}
      <section id="overview" className="py-16 sm:py-24 bg-white relative">
        <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12">
          <div className="mb-12 md:mb-16 text-center max-w-3xl mx-auto">
            <div className="inline-flex items-center gap-2 mb-6">
              <div className="w-px h-6 bg-slate-300"></div>
              <span className="text-[10px] sm:text-xs font-medium text-slate-500 uppercase tracking-[0.2em]">Investment Highlights</span>
              <div className="w-px h-6 bg-slate-300"></div>
            </div>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-light text-slate-900 mb-6 leading-[1.1] tracking-tight">
              Why Invest in <span className="font-normal">Hyro</span>
            </h2>
            <p className="text-base sm:text-lg text-slate-600 leading-relaxed font-light tracking-wide">
              We are building the leading platform for equipment sharing, connecting businesses and creating sustainable value across industries.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-8 md:gap-12">
            <div className="group border-t border-slate-200 pt-8 pb-6 hover:border-slate-300 transition-colors duration-500">
              <div className="w-10 h-10 mb-6 flex items-center justify-center">
                <div className="w-full h-full rounded-full border border-slate-300 flex items-center justify-center group-hover:border-slate-400 transition-colors">
                  <TrendingUp className="w-5 h-5 text-slate-600" />
                </div>
              </div>
              <h3 className="text-xl font-light text-slate-900 mb-3 leading-tight tracking-tight">Rapid Growth</h3>
              <p className="text-slate-600 leading-relaxed text-sm font-light">
                Experiencing consistent month-over-month growth with expanding user base and increasing transaction volume.
              </p>
            </div>

            <div className="group border-t border-slate-200 pt-8 pb-6 hover:border-slate-300 transition-colors duration-500">
              <div className="w-10 h-10 mb-6 flex items-center justify-center">
                <div className="w-full h-full rounded-full border border-slate-300 flex items-center justify-center group-hover:border-slate-400 transition-colors">
                  <Globe className="w-5 h-5 text-slate-600" />
                </div>
              </div>
              <h3 className="text-xl font-light text-slate-900 mb-3 leading-tight tracking-tight">Market Opportunity</h3>
              <p className="text-slate-600 leading-relaxed text-sm font-light">
                Tapping into a multi-billion pound equipment rental market with significant potential for digital transformation.
              </p>
            </div>

            <div className="group border-t border-slate-200 pt-8 pb-6 hover:border-slate-300 transition-colors duration-500">
              <div className="w-10 h-10 mb-6 flex items-center justify-center">
                <div className="w-full h-full rounded-full border border-slate-300 flex items-center justify-center group-hover:border-slate-400 transition-colors">
                  <Users className="w-5 h-5 text-slate-600" />
                </div>
              </div>
              <h3 className="text-xl font-light text-slate-900 mb-3 leading-tight tracking-tight">Strong Team</h3>
              <p className="text-slate-600 leading-relaxed text-sm font-light">
                Led by experienced entrepreneurs and industry experts with deep knowledge of both technology and equipment markets.
              </p>
            </div>

            <div className="group border-t border-slate-200 pt-8 pb-6 hover:border-slate-300 transition-colors duration-500">
              <div className="w-10 h-10 mb-6 flex items-center justify-center">
                <div className="w-full h-full rounded-full border border-slate-300 flex items-center justify-center group-hover:border-slate-400 transition-colors">
                  <BarChart3 className="w-5 h-5 text-slate-600" />
                </div>
              </div>
              <h3 className="text-xl font-light text-slate-900 mb-3 leading-tight tracking-tight">Proven Model</h3>
              <p className="text-slate-600 leading-relaxed text-sm font-light">
                Revenue-generating platform with clear monetization strategy and scalable business model.
              </p>
            </div>

            <div className="group border-t border-slate-200 pt-8 pb-6 hover:border-slate-300 transition-colors duration-500">
              <div className="w-10 h-10 mb-6 flex items-center justify-center">
                <div className="w-full h-full rounded-full border border-slate-300 flex items-center justify-center group-hover:border-slate-400 transition-colors">
                  <Target className="w-5 h-5 text-slate-600" />
                </div>
              </div>
              <h3 className="text-xl font-light text-slate-900 mb-3 leading-tight tracking-tight">Clear Vision</h3>
              <p className="text-slate-600 leading-relaxed text-sm font-light">
                Ambitious roadmap for expansion into new markets and verticals with strong competitive positioning.
              </p>
            </div>

            <div className="group border-t border-slate-200 pt-8 pb-6 hover:border-slate-300 transition-colors duration-500">
              <div className="w-10 h-10 mb-6 flex items-center justify-center">
                <div className="w-full h-full rounded-full border border-slate-300 flex items-center justify-center group-hover:border-slate-400 transition-colors">
                  <Award className="w-5 h-5 text-slate-600" />
                </div>
              </div>
              <h3 className="text-xl font-light text-slate-900 mb-3 leading-tight tracking-tight">Innovation</h3>
              <p className="text-slate-600 leading-relaxed text-sm font-light">
                Cutting-edge technology platform with AI-powered features and seamless user experience.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Hyro Stress Test Section */}
      <section className="py-16 sm:py-24 bg-slate-50 relative border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12">
          <div className="mb-12 md:mb-16 text-center max-w-3xl mx-auto">
            <div className="inline-flex items-center gap-2 mb-6">
              <div className="w-px h-6 bg-slate-300"></div>
              <span className="text-[10px] sm:text-xs font-medium text-slate-500 uppercase tracking-[0.2em]">Performance Metrics</span>
              <div className="w-px h-6 bg-slate-300"></div>
            </div>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-light text-slate-900 mb-6 leading-[1.1] tracking-tight">
              Platform <span className="font-normal">Stress Test</span>
            </h2>
            <p className="text-base sm:text-lg text-slate-600 leading-relaxed font-light tracking-wide">
              Comprehensive performance testing results demonstrating platform reliability and scalability.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 md:gap-8">
            {['overview', 'browse', 'availability', 'booking'].map((testName) => {
              const hasContent = stressTests[testName] && stressTests[testName].trim().length > 0;
              
              // Get metrics for each test
              const getMetrics = (name: string) => {
                switch(name) {
                  case 'browse':
                    return { value: '40', unit: 'R/ps', error: '0%' };
                  case 'availability':
                    return { value: '10', unit: 'R/ps', error: '0%' };
                  case 'booking':
                    return { value: '2', unit: 'B/ps', error: '0%' };
                  default:
                    return null;
                }
              };
              
              const metrics = getMetrics(testName);
              
              return (
                <div
                  key={testName}
                  onClick={() => hasContent && setSelectedStressTest(testName)}
                  className={`group bg-white border-t border-slate-200 pt-8 pb-6 transition-all duration-500 ${
                    hasContent 
                      ? 'hover:border-slate-400 cursor-pointer' 
                      : 'opacity-40 cursor-not-allowed'
                  }`}
                >
                  <div className="text-center">
                    {metrics ? (
                      <div className="mb-6">
                        <div className="flex items-baseline justify-center gap-2 mb-3">
                          <span className={`text-4xl md:text-5xl font-light leading-none tracking-tight ${hasContent ? 'text-slate-900' : 'text-slate-400'}`}>
                            {metrics.value}
                          </span>
                          <span className={`text-[10px] font-medium uppercase tracking-[0.15em] ${hasContent ? 'text-slate-500' : 'text-slate-400'}`}>
                            {metrics.unit}
                          </span>
                        </div>
                        <div className={`inline-flex items-center gap-2 px-3 py-1 border rounded-full text-[10px] font-medium uppercase tracking-[0.1em] ${
                          hasContent 
                            ? 'border-slate-300 text-slate-600 bg-white' 
                            : 'border-slate-200 text-slate-400'
                        }`}>
                          <span className="w-1 h-1 rounded-full bg-current"></span>
                          {metrics.error} Error Rate
                        </div>
                      </div>
                    ) : (
                      <div className={`w-12 h-12 mx-auto mb-6 rounded-full border-2 flex items-center justify-center ${
                        hasContent ? 'border-slate-300' : 'border-slate-200'
                      }`}>
                        <BarChart3 className={`w-6 h-6 ${hasContent ? 'text-slate-600' : 'text-slate-400'}`} />
                      </div>
                    )}
                    <h3 className="text-lg md:text-xl font-light text-slate-900 mb-2 tracking-tight">
                      {getTestDisplayName(testName)}
                    </h3>
                    {hasContent ? (
                      <p className="text-xs text-slate-500 font-light uppercase tracking-[0.1em]">View Results</p>
                    ) : (
                      <p className="text-xs text-slate-400 font-light uppercase tracking-[0.1em]">Coming Soon</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Stress Test Modal */}
      {selectedStressTest && stressTests[selectedStressTest] && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 sm:p-6 md:p-8"
          onClick={() => setSelectedStressTest(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col border-2 border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="sticky top-0 bg-gradient-to-r from-blue-50 to-indigo-50 border-b-2 border-slate-200 px-4 sm:px-6 py-5 flex items-start justify-between z-10">
              <div className="flex-1 pr-4">
                <div className="flex items-center gap-3 mb-1">
                  <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                  <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-slate-900">
                    {getTestDisplayName(selectedStressTest)} Stress Test Results
                  </h2>
                </div>
                <p className="text-sm text-slate-600 mt-2">Performance metrics and test outcomes</p>
              </div>
              <button
                onClick={() => setSelectedStressTest(null)}
                className="flex-shrink-0 p-2 hover:bg-white/80 rounded-lg transition-all duration-200 hover:scale-110"
                aria-label="Close stress test"
              >
                <X className="w-5 h-5 sm:w-6 sm:h-6 text-slate-600" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="flex-1 overflow-y-auto bg-gradient-to-b from-white to-slate-50">
              <div className="p-4 sm:p-6 md:p-8">
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 sm:p-8">
                  <div className="prose prose-slate prose-lg max-w-none">
                    <div 
                      className="text-sm sm:text-base md:text-lg text-slate-700 leading-relaxed"
                      dangerouslySetInnerHTML={{ __html: stressTests[selectedStressTest] }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Latest News Section */}
      <section className="py-16 sm:py-24 bg-white relative">
        <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12">
          <div className="mb-12 md:mb-16 text-center max-w-3xl mx-auto">
            <div className="inline-flex items-center gap-2 mb-6">
              <div className="w-px h-6 bg-slate-300"></div>
              <span className="text-[10px] sm:text-xs font-medium text-slate-500 uppercase tracking-[0.2em]">Company Updates</span>
              <div className="w-px h-6 bg-slate-300"></div>
            </div>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-light text-slate-900 mb-6 leading-[1.1] tracking-tight">
              Latest <span className="font-normal">News</span>
            </h2>
            <p className="text-base sm:text-lg text-slate-600 leading-relaxed font-light tracking-wide">
              Stay updated with our latest developments, milestones, and company news.
            </p>
          </div>

          {loading ? (
            <div className="text-center py-12">
              <div className="inline-block animate-spin rounded-full h-10 w-10 sm:h-12 sm:w-12 border-b-2 border-blue-600"></div>
            </div>
          ) : news.length > 0 ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-8 md:gap-12">
              {news.map((item) => (
                <article
                  key={item.id}
                  onClick={() => setSelectedArticle(item)}
                  className="group border-t border-slate-200 pt-8 pb-6 hover:border-slate-400 transition-colors duration-500 cursor-pointer"
                >
                  <div className="flex items-center gap-2 text-[10px] text-slate-500 mb-4 font-medium uppercase tracking-[0.1em]">
                    <Calendar className="w-3 h-3" />
                    <span>{formatDate(item.published_at || item.created_at)}</span>
                  </div>
                  <h3 className="text-xl font-light text-slate-900 mb-3 line-clamp-2 leading-tight tracking-tight group-hover:text-slate-700 transition-colors">{item.title}</h3>
                  <p className="text-sm text-slate-600 line-clamp-3 mb-6 leading-relaxed font-light">{item.content}</p>
                  <div className="flex items-center gap-2 text-[10px] font-medium text-slate-500 uppercase tracking-[0.1em] group-hover:text-slate-700 transition-colors">
                    <span>Read More</span>
                    <ArrowRight className="w-3 h-3" />
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="text-center py-12 bg-slate-50 rounded-2xl">
              <Building2 className="w-12 h-12 sm:w-16 sm:h-16 text-slate-400 mx-auto mb-4" />
              <p className="text-base sm:text-lg text-slate-600">No news available at this time</p>
              <p className="text-sm sm:text-base text-slate-500 mt-2">Check back soon for updates</p>
            </div>
          )}
        </div>
      </section>

      {/* Article Modal */}
      {selectedArticle && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 sm:p-6 md:p-8"
          onClick={() => setSelectedArticle(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col border-2 border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="sticky top-0 bg-gradient-to-r from-blue-50 to-indigo-50 border-b-2 border-slate-200 px-4 sm:px-6 py-5 flex items-start justify-between z-10">
              <div className="flex-1 pr-4">
                <div className="flex items-center gap-3 mb-1">
                  <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                  <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-slate-900">{selectedArticle.title}</h2>
                </div>
                <div className="flex items-center gap-2 text-sm text-slate-600 mt-2">
                  <Calendar className="w-4 h-4" />
                  <span>{formatDate(selectedArticle.published_at || selectedArticle.created_at)}</span>
                </div>
              </div>
              <button
                onClick={() => setSelectedArticle(null)}
                className="flex-shrink-0 p-2 hover:bg-white/80 rounded-lg transition-all duration-200 hover:scale-110"
                aria-label="Close article"
              >
                <X className="w-5 h-5 sm:w-6 sm:h-6 text-slate-600" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="flex-1 overflow-y-auto bg-gradient-to-b from-white to-slate-50">
              <div className="p-4 sm:p-6 md:p-8">
                {selectedArticle.image_url && (
                  <div className="mb-6 rounded-xl overflow-hidden border-2 border-slate-200 shadow-md">
                    <img
                      src={selectedArticle.image_url}
                      alt={selectedArticle.title}
                      className="w-full h-auto max-h-96 object-cover"
                    />
                  </div>
                )}
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 sm:p-8">
                  <div className="prose prose-slate prose-lg max-w-none">
                    {selectedArticle.html_content ? (
                      <div 
                        className="text-sm sm:text-base md:text-lg text-slate-700 leading-relaxed"
                        dangerouslySetInnerHTML={{ __html: selectedArticle.html_content }}
                      />
                    ) : (
                      <p className="text-sm sm:text-base md:text-lg text-slate-700 whitespace-pre-wrap leading-relaxed">
                        {selectedArticle.content}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Trust Indicators */}
      <section className="py-12 sm:py-16 bg-slate-50 relative border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-16 md:gap-20">
            <div className="text-center">
              <div className="inline-flex items-center justify-center w-12 h-12 mb-6">
                <div className="w-full h-full rounded-full border-2 border-slate-300 flex items-center justify-center">
                  <Shield className="w-5 h-5 text-slate-700" />
                </div>
              </div>
              <h3 className="text-lg font-light text-slate-900 mb-2 tracking-tight">Secure Platform</h3>
              <p className="text-slate-600 font-light text-sm leading-relaxed">Enterprise-grade security and compliance standards.</p>
            </div>
            <div className="text-center">
              <div className="inline-flex items-center justify-center w-12 h-12 mb-6">
                <div className="w-full h-full rounded-full border-2 border-slate-300 flex items-center justify-center">
                  <Sparkles className="w-5 h-5 text-slate-700" />
                </div>
              </div>
              <h3 className="text-lg font-light text-slate-900 mb-2 tracking-tight">Scalable Technology</h3>
              <p className="text-slate-600 font-light text-sm leading-relaxed">Built to handle millions of transactions and users.</p>
            </div>
            <div className="text-center">
              <div className="inline-flex items-center justify-center w-12 h-12 mb-6">
                <div className="w-full h-full rounded-full border-2 border-slate-300 flex items-center justify-center">
                  <TrendingUp className="w-5 h-5 text-slate-700" />
                </div>
              </div>
              <h3 className="text-lg font-light text-slate-900 mb-2 tracking-tight">Proven Track Record</h3>
              <p className="text-slate-600 font-light text-sm leading-relaxed">Consistent growth and strong market traction.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className="py-16 sm:py-24 bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-white relative overflow-hidden border-t border-slate-800">
        <div className="absolute inset-0">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(120,119,198,0.08),transparent_50%)]"></div>
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_80%,rgba(59,130,246,0.06),transparent_50%)]"></div>
          <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent"></div>
        </div>
        <div className="relative max-w-5xl mx-auto px-6 sm:px-8 lg:px-12">
          <div className="mb-8">
            <div className="inline-flex items-center gap-3 px-4 py-2 bg-white/5 backdrop-blur-sm border border-white/10 rounded-full">
              <div className="w-1.5 h-1.5 rounded-full bg-amber-400"></div>
              <span className="text-xs font-medium tracking-[0.1em] uppercase text-slate-300">Get in Touch</span>
            </div>
          </div>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-light mb-6 leading-[1.1] tracking-tight text-white max-w-3xl">
            Interested in <span className="font-normal">Investing?</span>
          </h2>
          <p className="text-base sm:text-lg text-slate-400 mb-10 max-w-2xl leading-relaxed font-light tracking-wide">
            We would welcome the opportunity to discuss how you can be part of Hyro's growth story. Let us explore opportunities together.
          </p>
          <div className="bg-white/5 backdrop-blur-sm border border-white/10 p-8 sm:p-10">
            <div className="space-y-6 text-left max-w-md">
              <div className="flex items-start gap-4 group">
                <div className="flex-shrink-0 w-10 h-10 border border-white/20 rounded-full flex items-center justify-center group-hover:border-white/30 transition-colors">
                  <Mail className="w-4 h-4 text-white" />
                </div>
                <div>
                  <h3 className="font-light text-base mb-2 text-slate-300 uppercase tracking-[0.1em]">Email</h3>
                  <a 
                    href="mailto:investors@usehyro.com" 
                    className="text-white hover:text-slate-200 transition-colors text-lg font-light break-all inline-flex items-center gap-2 group tracking-wide"
                  >
                    investors@usehyro.com
                    <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform duration-500" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}


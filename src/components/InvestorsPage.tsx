import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { TrendingUp, Users, Globe, Award, Calendar, ArrowRight, Building2, BarChart3, Target, Mail, X, CheckCircle2, Zap, Shield, DollarSign, Activity } from 'lucide-react';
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

  useEffect(() => {
    fetchNews();
    fetchStressTests();
  }, []);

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
    <div className="min-h-screen bg-white">
      {/* Hero Section */}
      <section className="relative bg-gradient-to-br from-slate-900 via-blue-900 to-indigo-900 text-white py-16 sm:py-20 md:py-24 overflow-hidden">
        {/* Animated background elements */}
        <div className="absolute inset-0">
          <div className="absolute top-0 left-1/4 w-96 h-96 bg-blue-500/20 rounded-full blur-3xl"></div>
          <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-indigo-500/20 rounded-full blur-3xl"></div>
        </div>
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-4xl mx-auto text-center">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-white/10 backdrop-blur-sm rounded-full border border-white/20 mb-6">
              <Zap className="w-4 h-4 text-yellow-400" />
              <span className="text-sm font-medium">High-Growth Investment Opportunity</span>
            </div>
            <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold mb-6 leading-tight">
              Invest in the Future of
              <span className="block bg-gradient-to-r from-blue-400 via-indigo-300 to-purple-400 bg-clip-text text-transparent">Equipment Sharing</span>
            </h1>
            <p className="text-lg sm:text-xl md:text-2xl text-slate-300 mb-8 max-w-3xl mx-auto leading-relaxed">
              Join us in revolutionizing how businesses access and share equipment across industries. 
              Backed by proven technology and a scalable business model.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <a
                href="#contact"
                className="group px-8 py-4 bg-white text-slate-900 rounded-xl font-semibold hover:bg-blue-50 transition-all duration-300 flex items-center gap-2 shadow-lg hover:shadow-xl hover:scale-105"
              >
                Schedule a Meeting
                <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </a>
              <a
                href="#overview"
                className="px-8 py-4 border-2 border-white/30 text-white rounded-xl font-semibold hover:bg-white/10 hover:border-white/50 transition-all duration-300 backdrop-blur-sm"
              >
                View Investment Deck
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-16 sm:py-20 bg-gradient-to-b from-white to-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 sm:gap-8">
            <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-lg border border-slate-200 hover:shadow-xl transition-all hover:-translate-y-1">
              <div className="flex items-center justify-center w-12 h-12 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl mb-4">
                <DollarSign className="w-6 h-6 text-white" />
              </div>
              <div className="text-4xl sm:text-5xl md:text-6xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent mb-2">£2M+</div>
              <div className="text-sm sm:text-base text-slate-600 font-medium">Equipment Value</div>
            </div>
            <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-lg border border-slate-200 hover:shadow-xl transition-all hover:-translate-y-1">
              <div className="flex items-center justify-center w-12 h-12 bg-gradient-to-br from-indigo-500 to-indigo-600 rounded-xl mb-4">
                <Users className="w-6 h-6 text-white" />
              </div>
              <div className="text-4xl sm:text-5xl md:text-6xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent mb-2">500+</div>
              <div className="text-sm sm:text-base text-slate-600 font-medium">Active Users</div>
            </div>
            <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-lg border border-slate-200 hover:shadow-xl transition-all hover:-translate-y-1">
              <div className="flex items-center justify-center w-12 h-12 bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl mb-4">
                <Building2 className="w-6 h-6 text-white" />
              </div>
              <div className="text-4xl sm:text-5xl md:text-6xl font-bold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent mb-2">50+</div>
              <div className="text-sm sm:text-base text-slate-600 font-medium">Vendors</div>
            </div>
            <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-lg border border-slate-200 hover:shadow-xl transition-all hover:-translate-y-1">
              <div className="flex items-center justify-center w-12 h-12 bg-gradient-to-br from-green-500 to-green-600 rounded-xl mb-4">
                <CheckCircle2 className="w-6 h-6 text-white" />
              </div>
              <div className="text-4xl sm:text-5xl md:text-6xl font-bold bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent mb-2">95%</div>
              <div className="text-sm sm:text-base text-slate-600 font-medium">Satisfaction Rate</div>
            </div>
          </div>
        </div>
      </section>

      {/* Overview Section */}
      <section id="overview" className="py-20 sm:py-24 md:py-28 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16 md:mb-20">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-blue-50 rounded-full border border-blue-100 mb-6">
              <Target className="w-4 h-4 text-blue-600" />
              <span className="text-sm font-semibold text-blue-900">Investment Highlights</span>
            </div>
            <h2 className="text-4xl sm:text-5xl md:text-6xl font-bold text-slate-900 mb-6">
              Why Invest in <span className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">Hyro</span>
            </h2>
            <p className="text-xl sm:text-2xl text-slate-600 max-w-3xl mx-auto leading-relaxed">
              We're building the leading platform for equipment sharing, connecting businesses and creating value across industries
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">
            <div className="group bg-gradient-to-br from-white to-blue-50/30 rounded-3xl p-8 shadow-lg hover:shadow-2xl transition-all duration-300 border border-slate-200 hover:-translate-y-2 hover:border-blue-300">
              <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl flex items-center justify-center mb-6 shadow-lg group-hover:scale-110 transition-transform">
                <TrendingUp className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-2xl font-bold text-slate-900 mb-3">Rapid Growth</h3>
              <p className="text-slate-600 leading-relaxed">
                Experiencing consistent month-over-month growth with expanding user base and increasing transaction volume
              </p>
            </div>

            <div className="group bg-gradient-to-br from-white to-indigo-50/30 rounded-3xl p-8 shadow-lg hover:shadow-2xl transition-all duration-300 border border-slate-200 hover:-translate-y-2 hover:border-indigo-300">
              <div className="w-16 h-16 bg-gradient-to-br from-indigo-500 to-indigo-600 rounded-2xl flex items-center justify-center mb-6 shadow-lg group-hover:scale-110 transition-transform">
                <Globe className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-2xl font-bold text-slate-900 mb-3">Market Opportunity</h3>
              <p className="text-slate-600 leading-relaxed">
                Tapping into a multi-billion pound equipment rental market with significant potential for digital transformation
              </p>
            </div>

            <div className="group bg-gradient-to-br from-white to-purple-50/30 rounded-3xl p-8 shadow-lg hover:shadow-2xl transition-all duration-300 border border-slate-200 hover:-translate-y-2 hover:border-purple-300">
              <div className="w-16 h-16 bg-gradient-to-br from-purple-500 to-purple-600 rounded-2xl flex items-center justify-center mb-6 shadow-lg group-hover:scale-110 transition-transform">
                <Users className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-2xl font-bold text-slate-900 mb-3">Strong Team</h3>
              <p className="text-slate-600 leading-relaxed">
                Led by experienced entrepreneurs and industry experts with deep knowledge of both technology and equipment markets
              </p>
            </div>

            <div className="group bg-gradient-to-br from-white to-teal-50/30 rounded-3xl p-8 shadow-lg hover:shadow-2xl transition-all duration-300 border border-slate-200 hover:-translate-y-2 hover:border-teal-300">
              <div className="w-16 h-16 bg-gradient-to-br from-teal-500 to-teal-600 rounded-2xl flex items-center justify-center mb-6 shadow-lg group-hover:scale-110 transition-transform">
                <BarChart3 className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-2xl font-bold text-slate-900 mb-3">Proven Model</h3>
              <p className="text-slate-600 leading-relaxed">
                Revenue-generating platform with clear monetization strategy and scalable business model
              </p>
            </div>

            <div className="group bg-gradient-to-br from-white to-cyan-50/30 rounded-3xl p-8 shadow-lg hover:shadow-2xl transition-all duration-300 border border-slate-200 hover:-translate-y-2 hover:border-cyan-300">
              <div className="w-16 h-16 bg-gradient-to-br from-cyan-500 to-cyan-600 rounded-2xl flex items-center justify-center mb-6 shadow-lg group-hover:scale-110 transition-transform">
                <Target className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-2xl font-bold text-slate-900 mb-3">Clear Vision</h3>
              <p className="text-slate-600 leading-relaxed">
                Ambitious roadmap for expansion into new markets and verticals with strong competitive positioning
              </p>
            </div>

            <div className="group bg-gradient-to-br from-white to-pink-50/30 rounded-3xl p-8 shadow-lg hover:shadow-2xl transition-all duration-300 border border-slate-200 hover:-translate-y-2 hover:border-pink-300">
              <div className="w-16 h-16 bg-gradient-to-br from-pink-500 to-pink-600 rounded-2xl flex items-center justify-center mb-6 shadow-lg group-hover:scale-110 transition-transform">
                <Award className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-2xl font-bold text-slate-900 mb-3">Innovation</h3>
              <p className="text-slate-600 leading-relaxed">
                Cutting-edge technology platform with AI-powered features and seamless user experience
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Hyro Stress Test Section */}
      <section className="py-20 sm:py-24 md:py-28 bg-gradient-to-b from-slate-50 to-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16 md:mb-20">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-50 rounded-full border border-indigo-100 mb-6">
              <Activity className="w-4 h-4 text-indigo-600" />
              <span className="text-sm font-semibold text-indigo-900">Performance Metrics</span>
            </div>
            <h2 className="text-4xl sm:text-5xl md:text-6xl font-bold text-slate-900 mb-6">
              Platform <span className="bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">Stress Test</span>
            </h2>
            <p className="text-xl sm:text-2xl text-slate-600 max-w-3xl mx-auto leading-relaxed">
              Comprehensive performance testing results demonstrating platform reliability and scalability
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
                  className={`group bg-white rounded-3xl p-8 shadow-xl hover:shadow-2xl transition-all duration-300 border-2 ${
                    hasContent 
                      ? 'border-indigo-200 hover:border-indigo-400 cursor-pointer hover:-translate-y-2' 
                      : 'border-slate-200 opacity-50 cursor-not-allowed'
                  }`}
                >
                  <div className="text-center">
                    {metrics ? (
                      <div className={`mx-auto mb-6 rounded-2xl p-6 border-2 shadow-lg ${
                        hasContent 
                          ? 'bg-gradient-to-br from-indigo-50 via-blue-50 to-purple-50 border-indigo-200 group-hover:border-indigo-300 transition-colors' 
                          : 'bg-slate-50 border-slate-200'
                      }`}>
                        <div className="flex items-baseline justify-center gap-2 mb-2">
                          <span className={`text-5xl md:text-6xl font-bold leading-none ${hasContent ? 'bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent' : 'text-slate-400'}`}>
                            {metrics.value}
                          </span>
                          <span className={`text-sm font-bold uppercase tracking-wider ${hasContent ? 'text-indigo-600' : 'text-slate-400'}`}>
                            {metrics.unit}
                          </span>
                        </div>
                        <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold ${
                          hasContent 
                            ? 'bg-green-100 text-green-700 border border-green-200' 
                            : 'bg-slate-100 text-slate-400'
                        }`}>
                          <span className="w-2 h-2 rounded-full bg-current"></span>
                          {metrics.error} Error Rate
                        </div>
                      </div>
                    ) : (
                      <div className={`w-20 h-20 mx-auto mb-6 rounded-2xl flex items-center justify-center shadow-lg ${
                        hasContent ? 'bg-gradient-to-br from-indigo-500 to-purple-500' : 'bg-slate-200'
                      }`}>
                        <BarChart3 className={`w-10 h-10 ${hasContent ? 'text-white' : 'text-slate-400'}`} />
                      </div>
                    )}
                    <h3 className="text-xl md:text-2xl font-bold text-slate-900 mb-2">
                      {getTestDisplayName(testName)}
                    </h3>
                    {hasContent ? (
                      <p className="text-sm text-slate-600 font-medium">View detailed results →</p>
                    ) : (
                      <p className="text-sm text-slate-400">Coming soon</p>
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
      <section className="py-20 sm:py-24 md:py-28 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16 md:mb-20">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-purple-50 rounded-full border border-purple-100 mb-6">
              <Award className="w-4 h-4 text-purple-600" />
              <span className="text-sm font-semibold text-purple-900">Company Updates</span>
            </div>
            <h2 className="text-4xl sm:text-5xl md:text-6xl font-bold text-slate-900 mb-6">
              Latest <span className="bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">News</span>
            </h2>
            <p className="text-xl sm:text-2xl text-slate-600 max-w-3xl mx-auto leading-relaxed">
              Stay updated with our latest developments, milestones, and company news
            </p>
          </div>

          {loading ? (
            <div className="text-center py-12">
              <div className="inline-block animate-spin rounded-full h-10 w-10 sm:h-12 sm:w-12 border-b-2 border-blue-600"></div>
            </div>
          ) : news.length > 0 ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">
              {news.map((item) => (
                <article
                  key={item.id}
                  onClick={() => setSelectedArticle(item)}
                  className="group bg-white rounded-3xl shadow-xl overflow-hidden hover:shadow-2xl transition-all duration-300 border-2 border-slate-200 hover:border-purple-300 cursor-pointer hover:-translate-y-2"
                >
                  {item.image_url && (
                    <div className="h-48 sm:h-56 overflow-hidden relative">
                      <img
                        src={item.image_url}
                        alt={item.title}
                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent"></div>
                    </div>
                  )}
                  <div className="p-6 sm:p-8">
                    <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-500 mb-4 font-medium">
                      <Calendar className="w-4 h-4" />
                      <span>{formatDate(item.published_at || item.created_at)}</span>
                    </div>
                    <h3 className="text-xl sm:text-2xl font-bold text-slate-900 mb-3 line-clamp-2 group-hover:text-purple-600 transition-colors">{item.title}</h3>
                    <p className="text-sm sm:text-base text-slate-600 line-clamp-3 mb-4 leading-relaxed">{item.content}</p>
                    <div className="flex items-center gap-2 text-sm font-semibold text-purple-600 group-hover:gap-3 transition-all">
                      <span>Read more</span>
                      <ArrowRight className="w-4 h-4" />
                    </div>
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
      <section className="py-16 sm:py-20 bg-slate-50 border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="text-center">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-green-500 to-emerald-600 rounded-2xl mb-4 shadow-lg">
                <Shield className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-2">Secure Platform</h3>
              <p className="text-slate-600">Enterprise-grade security and compliance standards</p>
            </div>
            <div className="text-center">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl mb-4 shadow-lg">
                <Zap className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-2">Scalable Technology</h3>
              <p className="text-slate-600">Built to handle millions of transactions and users</p>
            </div>
            <div className="text-center">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-purple-500 to-pink-600 rounded-2xl mb-4 shadow-lg">
                <TrendingUp className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-2">Proven Track Record</h3>
              <p className="text-slate-600">Consistent growth and strong market traction</p>
            </div>
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className="py-20 sm:py-24 md:py-28 bg-gradient-to-br from-slate-900 via-blue-900 to-indigo-900 text-white relative overflow-hidden">
        <div className="absolute inset-0">
          <div className="absolute top-0 right-0 w-96 h-96 bg-blue-500/20 rounded-full blur-3xl"></div>
          <div className="absolute bottom-0 left-0 w-96 h-96 bg-indigo-500/20 rounded-full blur-3xl"></div>
        </div>
        <div className="relative max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-white/10 backdrop-blur-sm rounded-full border border-white/20 mb-6">
            <Mail className="w-4 h-4" />
            <span className="text-sm font-semibold">Get in Touch</span>
          </div>
          <h2 className="text-4xl sm:text-5xl md:text-6xl font-bold mb-6">
            Interested in <span className="bg-gradient-to-r from-blue-400 to-indigo-300 bg-clip-text text-transparent">Investing?</span>
          </h2>
          <p className="text-xl sm:text-2xl text-slate-300 mb-12 max-w-2xl mx-auto leading-relaxed">
            We'd love to discuss how you can be part of Hyro's growth story. Let's explore opportunities together.
          </p>
          <div className="bg-white/10 backdrop-blur-md rounded-3xl p-8 sm:p-10 md:p-12 border-2 border-white/20 shadow-2xl">
            <div className="space-y-6 text-left max-w-md mx-auto">
              <div className="flex items-start gap-4 group">
                <div className="flex-shrink-0 w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center group-hover:bg-white/30 transition-colors">
                  <Mail className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h3 className="font-bold text-lg mb-2">Email Us</h3>
                  <a 
                    href="mailto:investors@usehyro.com" 
                    className="text-blue-200 hover:text-white transition-colors text-lg font-medium break-all inline-flex items-center gap-2 group"
                  >
                    investors@usehyro.com
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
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


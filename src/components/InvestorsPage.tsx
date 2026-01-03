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
      <section className="relative bg-gradient-to-br from-slate-900 via-blue-900 to-indigo-900 text-white py-20 sm:py-28 md:py-32 overflow-hidden">
        {/* Organic background elements */}
        <div className="absolute inset-0">
          <div className="absolute top-10 left-[15%] w-[500px] h-[500px] bg-blue-500/15 rounded-[60%] blur-3xl rotate-12"></div>
          <div className="absolute bottom-20 right-[20%] w-[400px] h-[400px] bg-indigo-500/15 rounded-[40%] blur-3xl -rotate-12"></div>
          <div className="absolute top-1/2 left-[60%] w-[300px] h-[300px] bg-purple-500/10 rounded-[50%] blur-2xl"></div>
        </div>
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-5xl mx-auto">
            <div className="mb-8">
              <div className="inline-block px-5 py-2.5 bg-white/8 backdrop-blur-md rounded-[20px] border border-white/15 mb-8 transform -rotate-1">
                <div className="flex items-center gap-2.5 transform rotate-1">
                  <Zap className="w-4 h-4 text-yellow-300" />
                  <span className="text-sm font-medium tracking-wide">High-Growth Investment Opportunity</span>
                </div>
              </div>
            </div>
            <h1 className="text-5xl sm:text-6xl md:text-7xl lg:text-8xl font-extrabold mb-8 leading-[1.1] tracking-tight">
              <span className="block mb-2">Invest in the</span>
              <span className="block bg-gradient-to-r from-blue-300 via-indigo-200 to-purple-300 bg-clip-text text-transparent transform -rotate-[0.5deg] inline-block">
                Future of Equipment
              </span>
              <span className="block mt-2 transform rotate-[0.3deg]">Sharing</span>
            </h1>
            <p className="text-xl sm:text-2xl md:text-3xl text-slate-200 mb-12 max-w-3xl leading-relaxed font-light">
              We're revolutionizing how businesses access equipment. 
              <span className="block mt-2 text-slate-300">Proven tech. Scalable model. Real results.</span>
            </p>
            <div className="flex flex-col sm:flex-row items-start gap-5">
              <a
                href="#contact"
                className="group relative px-10 py-5 bg-white text-slate-900 rounded-2xl font-bold text-lg hover:bg-blue-50 transition-all duration-300 flex items-center gap-3 shadow-2xl hover:shadow-blue-500/20 hover:-translate-y-1 transform rotate-[0.5deg] hover:rotate-0"
              >
                <span>Schedule a Meeting</span>
                <ArrowRight className="w-5 h-5 group-hover:translate-x-2 transition-transform" />
              </a>
              <a
                href="#overview"
                className="px-10 py-5 border-2 border-white/40 text-white rounded-2xl font-bold text-lg hover:bg-white/15 hover:border-white/60 transition-all duration-300 backdrop-blur-sm transform -rotate-[0.5deg] hover:rotate-0"
              >
                View Investment Deck
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Section - Asymmetrical Layout */}
      <section className="py-20 sm:py-24 bg-white relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
            <div className="bg-gradient-to-br from-blue-50 to-white rounded-3xl p-6 sm:p-8 shadow-lg border-2 border-blue-100 hover:shadow-2xl transition-all hover:-translate-y-2 transform rotate-[-0.8deg] hover:rotate-0">
              <div className="w-14 h-14 bg-blue-600 rounded-2xl flex items-center justify-center mb-5 shadow-md transform rotate-3">
                <DollarSign className="w-7 h-7 text-white" />
              </div>
              <div className="text-5xl sm:text-6xl md:text-7xl font-black text-blue-700 mb-2 leading-none">£2M+</div>
              <div className="text-sm text-slate-600 font-semibold uppercase tracking-wider">Equipment Value</div>
            </div>
            <div className="bg-gradient-to-br from-indigo-50 to-white rounded-3xl p-6 sm:p-8 shadow-lg border-2 border-indigo-100 hover:shadow-2xl transition-all hover:-translate-y-2 transform rotate-[0.6deg] hover:rotate-0 mt-4 md:mt-0">
              <div className="w-14 h-14 bg-indigo-600 rounded-2xl flex items-center justify-center mb-5 shadow-md transform -rotate-2">
                <Users className="w-7 h-7 text-white" />
              </div>
              <div className="text-5xl sm:text-6xl md:text-7xl font-black text-indigo-700 mb-2 leading-none">500+</div>
              <div className="text-sm text-slate-600 font-semibold uppercase tracking-wider">Active Users</div>
            </div>
            <div className="bg-gradient-to-br from-purple-50 to-white rounded-3xl p-6 sm:p-8 shadow-lg border-2 border-purple-100 hover:shadow-2xl transition-all hover:-translate-y-2 transform rotate-[-0.4deg] hover:rotate-0">
              <div className="w-14 h-14 bg-purple-600 rounded-2xl flex items-center justify-center mb-5 shadow-md transform rotate-2">
                <Building2 className="w-7 h-7 text-white" />
              </div>
              <div className="text-5xl sm:text-6xl md:text-7xl font-black text-purple-700 mb-2 leading-none">50+</div>
              <div className="text-sm text-slate-600 font-semibold uppercase tracking-wider">Vendors</div>
            </div>
            <div className="bg-gradient-to-br from-green-50 to-white rounded-3xl p-6 sm:p-8 shadow-lg border-2 border-green-100 hover:shadow-2xl transition-all hover:-translate-y-2 transform rotate-[0.7deg] hover:rotate-0 mt-4 md:mt-0">
              <div className="w-14 h-14 bg-green-600 rounded-2xl flex items-center justify-center mb-5 shadow-md transform -rotate-1">
                <CheckCircle2 className="w-7 h-7 text-white" />
              </div>
              <div className="text-5xl sm:text-6xl md:text-7xl font-black text-green-700 mb-2 leading-none">95%</div>
              <div className="text-sm text-slate-600 font-semibold uppercase tracking-wider">Satisfaction</div>
            </div>
          </div>
        </div>
      </section>

      {/* Overview Section - Mixed Layout */}
      <section id="overview" className="py-24 sm:py-28 md:py-32 bg-gradient-to-b from-white via-slate-50/30 to-white relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-20 md:mb-24">
            <div className="inline-block mb-8">
              <div className="px-5 py-2.5 bg-blue-100 rounded-[18px] border-2 border-blue-200 transform rotate-[-1deg]">
                <div className="flex items-center gap-2.5 transform rotate-1">
                  <Target className="w-5 h-5 text-blue-700" />
                  <span className="text-sm font-bold text-blue-900 uppercase tracking-wider">Investment Highlights</span>
                </div>
              </div>
            </div>
            <h2 className="text-5xl sm:text-6xl md:text-7xl font-black text-slate-900 mb-8 leading-tight max-w-4xl">
              Why Invest in{' '}
              <span className="relative inline-block">
                <span className="bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 bg-clip-text text-transparent transform -rotate-[0.5deg] inline-block">Hyro</span>
                <span className="absolute -bottom-2 left-0 right-0 h-3 bg-blue-200/40 -skew-x-12 transform rotate-1"></span>
              </span>
            </h2>
            <p className="text-xl sm:text-2xl text-slate-700 max-w-3xl leading-relaxed font-medium">
              Building the leading platform for equipment sharing. Connecting businesses. Creating value.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8 relative">
            <div className="group bg-white rounded-[28px] p-8 sm:p-10 shadow-xl border-2 border-blue-100 hover:shadow-2xl transition-all duration-300 hover:-translate-y-3 transform rotate-[-0.5deg] hover:rotate-0 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-blue-100/30 rounded-full blur-2xl -mr-16 -mt-16"></div>
              <div className="relative">
                <div className="w-18 h-18 bg-blue-600 rounded-[16px] flex items-center justify-center mb-6 shadow-lg transform rotate-2 group-hover:rotate-0 transition-transform">
                  <TrendingUp className="w-9 h-9 text-white" />
                </div>
                <h3 className="text-3xl font-black text-slate-900 mb-4 leading-tight">Rapid Growth</h3>
                <p className="text-slate-700 leading-relaxed text-lg font-medium">
                  Consistent month-over-month growth. Expanding user base. Increasing transaction volume.
                </p>
              </div>
            </div>

            <div className="group bg-white rounded-[28px] p-8 sm:p-10 shadow-xl border-2 border-indigo-100 hover:shadow-2xl transition-all duration-300 hover:-translate-y-3 transform rotate-[0.6deg] hover:rotate-0 relative overflow-hidden mt-8 sm:mt-0">
              <div className="absolute top-0 left-0 w-32 h-32 bg-indigo-100/30 rounded-full blur-2xl -ml-16 -mt-16"></div>
              <div className="relative">
                <div className="w-18 h-18 bg-indigo-600 rounded-[16px] flex items-center justify-center mb-6 shadow-lg transform -rotate-2 group-hover:rotate-0 transition-transform">
                  <Globe className="w-9 h-9 text-white" />
                </div>
                <h3 className="text-3xl font-black text-slate-900 mb-4 leading-tight">Market Opportunity</h3>
                <p className="text-slate-700 leading-relaxed text-lg font-medium">
                  Multi-billion pound equipment rental market. Significant digital transformation potential.
                </p>
              </div>
            </div>

            <div className="group bg-white rounded-[28px] p-8 sm:p-10 shadow-xl border-2 border-purple-100 hover:shadow-2xl transition-all duration-300 hover:-translate-y-3 transform rotate-[-0.3deg] hover:rotate-0 relative overflow-hidden">
              <div className="absolute bottom-0 right-0 w-32 h-32 bg-purple-100/30 rounded-full blur-2xl -mr-16 -mb-16"></div>
              <div className="relative">
                <div className="w-18 h-18 bg-purple-600 rounded-[16px] flex items-center justify-center mb-6 shadow-lg transform rotate-1 group-hover:rotate-0 transition-transform">
                  <Users className="w-9 h-9 text-white" />
                </div>
                <h3 className="text-3xl font-black text-slate-900 mb-4 leading-tight">Strong Team</h3>
                <p className="text-slate-700 leading-relaxed text-lg font-medium">
                  Experienced entrepreneurs. Industry experts. Deep tech and equipment market knowledge.
                </p>
              </div>
            </div>

            <div className="group bg-white rounded-[28px] p-8 sm:p-10 shadow-xl border-2 border-teal-100 hover:shadow-2xl transition-all duration-300 hover:-translate-y-3 transform rotate-[0.4deg] hover:rotate-0 relative overflow-hidden mt-8 sm:mt-0">
              <div className="absolute top-0 right-0 w-32 h-32 bg-teal-100/30 rounded-full blur-2xl -mr-16 -mt-16"></div>
              <div className="relative">
                <div className="w-18 h-18 bg-teal-600 rounded-[16px] flex items-center justify-center mb-6 shadow-lg transform -rotate-1 group-hover:rotate-0 transition-transform">
                  <BarChart3 className="w-9 h-9 text-white" />
                </div>
                <h3 className="text-3xl font-black text-slate-900 mb-4 leading-tight">Proven Model</h3>
                <p className="text-slate-700 leading-relaxed text-lg font-medium">
                  Revenue-generating platform. Clear monetization strategy. Scalable business model.
                </p>
              </div>
            </div>

            <div className="group bg-white rounded-[28px] p-8 sm:p-10 shadow-xl border-2 border-cyan-100 hover:shadow-2xl transition-all duration-300 hover:-translate-y-3 transform rotate-[-0.7deg] hover:rotate-0 relative overflow-hidden">
              <div className="absolute bottom-0 left-0 w-32 h-32 bg-cyan-100/30 rounded-full blur-2xl -ml-16 -mb-16"></div>
              <div className="relative">
                <div className="w-18 h-18 bg-cyan-600 rounded-[16px] flex items-center justify-center mb-6 shadow-lg transform rotate-2 group-hover:rotate-0 transition-transform">
                  <Target className="w-9 h-9 text-white" />
                </div>
                <h3 className="text-3xl font-black text-slate-900 mb-4 leading-tight">Clear Vision</h3>
                <p className="text-slate-700 leading-relaxed text-lg font-medium">
                  Ambitious expansion roadmap. New markets and verticals. Strong competitive positioning.
                </p>
              </div>
            </div>

            <div className="group bg-white rounded-[28px] p-8 sm:p-10 shadow-xl border-2 border-pink-100 hover:shadow-2xl transition-all duration-300 hover:-translate-y-3 transform rotate-[0.5deg] hover:rotate-0 relative overflow-hidden mt-8 sm:mt-0">
              <div className="absolute top-0 left-0 w-32 h-32 bg-pink-100/30 rounded-full blur-2xl -ml-16 -mt-16"></div>
              <div className="relative">
                <div className="w-18 h-18 bg-pink-600 rounded-[16px] flex items-center justify-center mb-6 shadow-lg transform -rotate-2 group-hover:rotate-0 transition-transform">
                  <Award className="w-9 h-9 text-white" />
                </div>
                <h3 className="text-3xl font-black text-slate-900 mb-4 leading-tight">Innovation</h3>
                <p className="text-slate-700 leading-relaxed text-lg font-medium">
                  Cutting-edge technology. AI-powered features. Seamless user experience.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Hyro Stress Test Section */}
      <section className="py-24 sm:py-28 md:py-32 bg-white relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-20 md:mb-24">
            <div className="inline-block mb-8 transform rotate-[0.8deg]">
              <div className="px-5 py-2.5 bg-indigo-100 rounded-[18px] border-2 border-indigo-200">
                <div className="flex items-center gap-2.5 transform -rotate-1">
                  <Activity className="w-5 h-5 text-indigo-700" />
                  <span className="text-sm font-bold text-indigo-900 uppercase tracking-wider">Performance Metrics</span>
                </div>
              </div>
            </div>
            <h2 className="text-5xl sm:text-6xl md:text-7xl font-black text-slate-900 mb-8 leading-tight max-w-4xl">
              Platform{' '}
              <span className="relative inline-block transform -rotate-[0.3deg]">
                <span className="bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">Stress Test</span>
                <span className="absolute -bottom-2 left-0 right-0 h-3 bg-indigo-200/40 -skew-x-12 transform rotate-1"></span>
              </span>
            </h2>
            <p className="text-xl sm:text-2xl text-slate-700 max-w-3xl leading-relaxed font-medium">
              Performance testing results. Platform reliability. Scalability proven.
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
      <section className="py-24 sm:py-28 md:py-32 bg-gradient-to-b from-white via-purple-50/20 to-white relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-20 md:mb-24">
            <div className="inline-block mb-8 transform -rotate-[0.6deg]">
              <div className="px-5 py-2.5 bg-purple-100 rounded-[18px] border-2 border-purple-200">
                <div className="flex items-center gap-2.5 transform rotate-1">
                  <Award className="w-5 h-5 text-purple-700" />
                  <span className="text-sm font-bold text-purple-900 uppercase tracking-wider">Company Updates</span>
                </div>
              </div>
            </div>
            <h2 className="text-5xl sm:text-6xl md:text-7xl font-black text-slate-900 mb-8 leading-tight max-w-4xl">
              Latest{' '}
              <span className="relative inline-block transform rotate-[0.4deg]">
                <span className="bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">News</span>
                <span className="absolute -bottom-2 left-0 right-0 h-3 bg-purple-200/40 -skew-x-12 transform -rotate-1"></span>
              </span>
            </h2>
            <p className="text-xl sm:text-2xl text-slate-700 max-w-3xl leading-relaxed font-medium">
              Latest developments. Key milestones. Company updates.
            </p>
          </div>

          {loading ? (
            <div className="text-center py-12">
              <div className="inline-block animate-spin rounded-full h-10 w-10 sm:h-12 sm:w-12 border-b-2 border-blue-600"></div>
            </div>
          ) : news.length > 0 ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">
              {news.map((item, index) => (
                <article
                  key={item.id}
                  onClick={() => setSelectedArticle(item)}
                  className={`group bg-white rounded-[28px] shadow-xl overflow-hidden hover:shadow-2xl transition-all duration-300 border-2 border-slate-200 hover:border-purple-300 cursor-pointer hover:-translate-y-3 transform ${
                    index % 3 === 1 ? 'rotate-[0.5deg] hover:rotate-0' : index % 3 === 2 ? 'rotate-[-0.4deg] hover:rotate-0' : ''
                  }`}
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

      {/* Trust Indicators - Asymmetrical */}
      <section className="py-20 sm:py-24 bg-white relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-12">
            <div className="text-center transform rotate-[-0.3deg] hover:rotate-0 transition-transform">
              <div className="inline-flex items-center justify-center w-18 h-18 bg-green-600 rounded-[18px] mb-5 shadow-xl transform rotate-2">
                <Shield className="w-9 h-9 text-white" />
              </div>
              <h3 className="text-2xl font-black text-slate-900 mb-3">Secure Platform</h3>
              <p className="text-slate-700 font-medium text-lg">Enterprise-grade security. Compliance standards.</p>
            </div>
            <div className="text-center transform rotate-[0.4deg] hover:rotate-0 transition-transform mt-8 md:mt-0">
              <div className="inline-flex items-center justify-center w-18 h-18 bg-blue-600 rounded-[18px] mb-5 shadow-xl transform -rotate-2">
                <Zap className="w-9 h-9 text-white" />
              </div>
              <h3 className="text-2xl font-black text-slate-900 mb-3">Scalable Technology</h3>
              <p className="text-slate-700 font-medium text-lg">Millions of transactions. Millions of users.</p>
            </div>
            <div className="text-center transform rotate-[-0.5deg] hover:rotate-0 transition-transform">
              <div className="inline-flex items-center justify-center w-18 h-18 bg-purple-600 rounded-[18px] mb-5 shadow-xl transform rotate-1">
                <TrendingUp className="w-9 h-9 text-white" />
              </div>
              <h3 className="text-2xl font-black text-slate-900 mb-3">Proven Track Record</h3>
              <p className="text-slate-700 font-medium text-lg">Consistent growth. Strong market traction.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className="py-24 sm:py-28 md:py-32 bg-gradient-to-br from-slate-900 via-blue-900 to-indigo-900 text-white relative overflow-hidden">
        <div className="absolute inset-0">
          <div className="absolute top-12 right-[10%] w-[500px] h-[500px] bg-blue-500/12 rounded-[50%] blur-3xl rotate-12"></div>
          <div className="absolute bottom-16 left-[15%] w-[450px] h-[450px] bg-indigo-500/12 rounded-[45%] blur-3xl -rotate-12"></div>
        </div>
        <div className="relative max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-10">
            <div className="inline-block transform rotate-[0.7deg]">
              <div className="px-5 py-2.5 bg-white/12 backdrop-blur-md rounded-[20px] border border-white/20">
                <div className="flex items-center gap-2.5 transform -rotate-1">
                  <Mail className="w-5 h-5" />
                  <span className="text-sm font-bold uppercase tracking-wider">Get in Touch</span>
                </div>
              </div>
            </div>
          </div>
          <h2 className="text-5xl sm:text-6xl md:text-7xl font-black mb-8 leading-tight">
            Interested in{' '}
            <span className="relative inline-block transform -rotate-[0.3deg]">
              <span className="bg-gradient-to-r from-blue-300 to-indigo-200 bg-clip-text text-transparent">Investing?</span>
              <span className="absolute -bottom-2 left-0 right-0 h-3 bg-blue-400/30 -skew-x-12 transform rotate-1"></span>
            </span>
          </h2>
          <p className="text-xl sm:text-2xl text-slate-200 mb-14 max-w-2xl leading-relaxed font-medium">
            Let's discuss how you can be part of Hyro's growth story. Explore opportunities together.
          </p>
          <div className="bg-white/12 backdrop-blur-lg rounded-[32px] p-10 sm:p-12 md:p-14 border-2 border-white/25 shadow-2xl transform rotate-[-0.2deg] hover:rotate-0 transition-transform">
            <div className="space-y-6 text-left max-w-md mx-auto">
              <div className="flex items-start gap-5 group">
                <div className="flex-shrink-0 w-14 h-14 bg-white/25 rounded-[14px] flex items-center justify-center group-hover:bg-white/35 transition-colors transform rotate-1 group-hover:rotate-0">
                  <Mail className="w-7 h-7 text-white" />
                </div>
                <div>
                  <h3 className="font-black text-xl mb-3">Email Us</h3>
                  <a 
                    href="mailto:investors@usehyro.com" 
                    className="text-blue-200 hover:text-white transition-colors text-xl font-bold break-all inline-flex items-center gap-3 group"
                  >
                    investors@usehyro.com
                    <ArrowRight className="w-5 h-5 group-hover:translate-x-2 transition-transform" />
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


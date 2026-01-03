import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { TrendingUp, Users, Globe, Award, Calendar, ArrowRight, Building2, BarChart3, Target, Mail, X } from 'lucide-react';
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
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
      {/* Hero Section */}
      <section className="relative bg-gradient-to-br from-blue-900 via-indigo-900 to-purple-900 text-white py-8 sm:py-10 md:py-12 overflow-hidden">
        <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=1920&h=1080&fit=crop')] opacity-20 bg-cover bg-center"></div>
        <div className="absolute inset-0 bg-gradient-to-br from-blue-900/90 via-indigo-900/90 to-purple-900/90"></div>
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold mb-3 sm:mb-4 leading-tight px-2">
              Invest in the Future of Equipment Sharing
            </h1>
            <p className="text-sm sm:text-base md:text-lg text-blue-100 mb-4 sm:mb-6 px-2">
              Join us in revolutionizing how businesses access and share equipment across industries
            </p>
            <div className="flex flex-col sm:flex-row flex-wrap gap-3 sm:gap-4 px-2">
              <a
                href="#contact"
                className="px-5 sm:px-6 py-2 sm:py-3 bg-white text-blue-900 rounded-lg font-semibold hover:bg-blue-50 transition-colors flex items-center justify-center gap-2 text-sm"
              >
                Get in Touch
                <ArrowRight className="w-4 h-4" />
              </a>
              <a
                href="#overview"
                className="px-5 sm:px-6 py-2 sm:py-3 border-2 border-white text-white rounded-lg font-semibold hover:bg-white/10 transition-colors text-sm text-center"
              >
                Learn More
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-12 sm:py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6 md:gap-8">
            <div className="text-center px-2">
              <div className="text-3xl sm:text-4xl md:text-5xl font-bold text-blue-600 mb-1 sm:mb-2">£2M+</div>
              <div className="text-xs sm:text-sm md:text-base text-slate-600 font-medium">Equipment Value</div>
            </div>
            <div className="text-center px-2">
              <div className="text-3xl sm:text-4xl md:text-5xl font-bold text-blue-600 mb-1 sm:mb-2">500+</div>
              <div className="text-xs sm:text-sm md:text-base text-slate-600 font-medium">Active Users</div>
            </div>
            <div className="text-center px-2">
              <div className="text-3xl sm:text-4xl md:text-5xl font-bold text-blue-600 mb-1 sm:mb-2">50+</div>
              <div className="text-xs sm:text-sm md:text-base text-slate-600 font-medium">Vendors</div>
            </div>
            <div className="text-center px-2">
              <div className="text-3xl sm:text-4xl md:text-5xl font-bold text-blue-600 mb-1 sm:mb-2">95%</div>
              <div className="text-xs sm:text-sm md:text-base text-slate-600 font-medium">Satisfaction Rate</div>
            </div>
          </div>
        </div>
      </section>

      {/* Overview Section */}
      <section id="overview" className="py-12 sm:py-16 md:py-20 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-8 sm:mb-12 md:mb-16">
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-slate-900 mb-3 sm:mb-4 px-2">Why Invest in Hyro</h2>
            <p className="text-base sm:text-lg md:text-xl text-slate-600 max-w-3xl mx-auto px-4">
              We're building the leading platform for equipment sharing, connecting businesses and creating value across industries
            </p>
          </div>

          <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-4 sm:gap-6 md:gap-8">
            <div className="bg-white rounded-2xl p-5 sm:p-6 md:p-8 shadow-lg hover:shadow-xl transition-shadow">
              <div className="w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 bg-blue-100 rounded-xl flex items-center justify-center mb-4 sm:mb-6">
                <TrendingUp className="w-6 h-6 sm:w-7 sm:h-7 md:w-8 md:h-8 text-blue-600" />
              </div>
              <h3 className="text-lg sm:text-xl font-bold text-slate-900 mb-2 sm:mb-3">Rapid Growth</h3>
              <p className="text-sm sm:text-base text-slate-600">
                Experiencing consistent month-over-month growth with expanding user base and increasing transaction volume
              </p>
            </div>

            <div className="bg-white rounded-2xl p-5 sm:p-6 md:p-8 shadow-lg hover:shadow-xl transition-shadow">
              <div className="w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 bg-indigo-100 rounded-xl flex items-center justify-center mb-4 sm:mb-6">
                <Globe className="w-6 h-6 sm:w-7 sm:h-7 md:w-8 md:h-8 text-indigo-600" />
              </div>
              <h3 className="text-lg sm:text-xl font-bold text-slate-900 mb-2 sm:mb-3">Market Opportunity</h3>
              <p className="text-sm sm:text-base text-slate-600">
                Tapping into a multi-billion pound equipment rental market with significant potential for digital transformation
              </p>
            </div>

            <div className="bg-white rounded-2xl p-5 sm:p-6 md:p-8 shadow-lg hover:shadow-xl transition-shadow">
              <div className="w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 bg-purple-100 rounded-xl flex items-center justify-center mb-4 sm:mb-6">
                <Users className="w-6 h-6 sm:w-7 sm:h-7 md:w-8 md:h-8 text-purple-600" />
              </div>
              <h3 className="text-lg sm:text-xl font-bold text-slate-900 mb-2 sm:mb-3">Strong Team</h3>
              <p className="text-sm sm:text-base text-slate-600">
                Led by experienced entrepreneurs and industry experts with deep knowledge of both technology and equipment markets
              </p>
            </div>

            <div className="bg-white rounded-2xl p-5 sm:p-6 md:p-8 shadow-lg hover:shadow-xl transition-shadow">
              <div className="w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 bg-teal-100 rounded-xl flex items-center justify-center mb-4 sm:mb-6">
                <BarChart3 className="w-6 h-6 sm:w-7 sm:h-7 md:w-8 md:h-8 text-teal-600" />
              </div>
              <h3 className="text-lg sm:text-xl font-bold text-slate-900 mb-2 sm:mb-3">Proven Model</h3>
              <p className="text-sm sm:text-base text-slate-600">
                Revenue-generating platform with clear monetization strategy and scalable business model
              </p>
            </div>

            <div className="bg-white rounded-2xl p-5 sm:p-6 md:p-8 shadow-lg hover:shadow-xl transition-shadow">
              <div className="w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 bg-cyan-100 rounded-xl flex items-center justify-center mb-4 sm:mb-6">
                <Target className="w-6 h-6 sm:w-7 sm:h-7 md:w-8 md:h-8 text-cyan-600" />
              </div>
              <h3 className="text-lg sm:text-xl font-bold text-slate-900 mb-2 sm:mb-3">Clear Vision</h3>
              <p className="text-sm sm:text-base text-slate-600">
                Ambitious roadmap for expansion into new markets and verticals with strong competitive positioning
              </p>
            </div>

            <div className="bg-white rounded-2xl p-5 sm:p-6 md:p-8 shadow-lg hover:shadow-xl transition-shadow">
              <div className="w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 bg-pink-100 rounded-xl flex items-center justify-center mb-4 sm:mb-6">
                <Award className="w-6 h-6 sm:w-7 sm:h-7 md:w-8 md:h-8 text-pink-600" />
              </div>
              <h3 className="text-lg sm:text-xl font-bold text-slate-900 mb-2 sm:mb-3">Innovation</h3>
              <p className="text-sm sm:text-base text-slate-600">
                Cutting-edge technology platform with AI-powered features and seamless user experience
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Hyro Stress Test Section */}
      <section className="py-12 sm:py-16 md:py-20 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-8 sm:mb-12 md:mb-16">
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-slate-900 mb-3 sm:mb-4 px-2">Hyro Stress Test</h2>
            <p className="text-base sm:text-lg md:text-xl text-slate-600 max-w-3xl mx-auto px-4">
              Comprehensive performance testing results across key platform features
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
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
                  className={`bg-white rounded-2xl p-6 shadow-lg hover:shadow-xl transition-all border-2 ${
                    hasContent ? 'border-blue-500 hover:border-blue-600 cursor-pointer' : 'border-slate-200 opacity-50 cursor-not-allowed'
                  }`}
                >
                  <div className="text-center">
                    {metrics ? (
                      <div className={`mx-auto mb-4 rounded-xl p-4 border-2 ${
                        hasContent 
                          ? 'bg-gradient-to-br from-blue-50 to-indigo-50 border-blue-200' 
                          : 'bg-slate-50 border-slate-200'
                      }`}>
                        <div className="flex items-baseline justify-center gap-1 mb-1">
                          <span className={`text-3xl sm:text-4xl font-bold leading-none ${hasContent ? 'text-blue-700' : 'text-slate-400'}`}>
                            {metrics.value}
                          </span>
                          <span className={`text-xs font-semibold uppercase tracking-wider ${hasContent ? 'text-blue-600' : 'text-slate-400'}`}>
                            {metrics.unit}
                          </span>
                        </div>
                        <div className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
                          hasContent 
                            ? 'bg-green-100 text-green-700' 
                            : 'bg-slate-100 text-slate-400'
                        }`}>
                          <span className="w-1.5 h-1.5 rounded-full bg-current"></span>
                          {metrics.error} Error
                        </div>
                      </div>
                    ) : (
                      <div className={`w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center ${
                        hasContent ? 'bg-blue-100' : 'bg-slate-100'
                      }`}>
                        <BarChart3 className={`w-8 h-8 ${hasContent ? 'text-blue-600' : 'text-slate-400'}`} />
                      </div>
                    )}
                    <h3 className="text-lg sm:text-xl font-bold text-slate-900 mb-2">
                      {getTestDisplayName(testName)}
                    </h3>
                    {hasContent ? (
                      <p className="text-sm text-slate-600">Click to view results</p>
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
      <section className="py-12 sm:py-16 md:py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-8 sm:mb-12 md:mb-16">
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-slate-900 mb-3 sm:mb-4 px-2">Latest News</h2>
            <p className="text-base sm:text-lg md:text-xl text-slate-600 max-w-3xl mx-auto px-4">
              Stay updated with our latest developments, milestones, and company news
            </p>
          </div>

          {loading ? (
            <div className="text-center py-12">
              <div className="inline-block animate-spin rounded-full h-10 w-10 sm:h-12 sm:w-12 border-b-2 border-blue-600"></div>
            </div>
          ) : news.length > 0 ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 md:gap-8">
              {news.map((item) => (
                <article
                  key={item.id}
                  onClick={() => setSelectedArticle(item)}
                  className="bg-white rounded-2xl shadow-lg overflow-hidden hover:shadow-xl transition-shadow border border-slate-200 cursor-pointer"
                >
                  {item.image_url && (
                    <div className="h-40 sm:h-48 overflow-hidden">
                      <img
                        src={item.image_url}
                        alt={item.title}
                        className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                      />
                    </div>
                  )}
                  <div className="p-4 sm:p-6">
                    <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-500 mb-2 sm:mb-3">
                      <Calendar className="w-3 h-3 sm:w-4 sm:h-4" />
                      <span>{formatDate(item.published_at || item.created_at)}</span>
                    </div>
                    <h3 className="text-lg sm:text-xl font-bold text-slate-900 mb-2 sm:mb-3 line-clamp-2">{item.title}</h3>
                    <p className="text-sm sm:text-base text-slate-600 line-clamp-3 mb-3 sm:mb-4">{item.content}</p>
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

      {/* Contact Section */}
      <section id="contact" className="py-12 sm:py-16 md:py-20 bg-gradient-to-br from-blue-900 via-indigo-900 to-purple-900 text-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold mb-4 sm:mb-6 px-2">Interested in Investing?</h2>
          <p className="text-base sm:text-lg md:text-xl text-blue-100 mb-6 sm:mb-8 px-4">
            We'd love to discuss how you can be part of Hyro's growth story
          </p>
          <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-5 sm:p-6 md:p-8 border border-white/20">
            <div className="space-y-4 text-left">
              <div className="flex items-start gap-3 sm:gap-4">
                <Mail className="w-5 h-5 sm:w-6 sm:h-6 text-blue-300 flex-shrink-0 mt-1" />
                <div>
                  <h3 className="font-semibold mb-1 text-sm sm:text-base">Email</h3>
                  <a href="mailto:investors@usehyro.com" className="text-blue-200 hover:text-white transition-colors text-sm sm:text-base break-all">
                    investors@usehyro.com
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


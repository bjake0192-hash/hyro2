import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Search, ChevronDown, ChevronUp, Book, MessageCircle, Phone, Mail, ArrowRight, HelpCircle, FileText, LayoutGrid, List, Menu, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { createSlug } from '../lib/utils';

type KnowledgeBaseItem = {
  id: number;
  category: string;
  topic: string;
  content: string;
};

export default function HelpdeskPage() {
  const [items, setItems] = useState<KnowledgeBaseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  useEffect(() => {
    fetchKnowledgeBase();
  }, []);

  const fetchKnowledgeBase = async () => {
    try {
      const { data, error } = await supabase
        .from('ai_knowledge_base')
        .select('*')
        .eq('language', 'en')
        .eq('is_active', true)
        .order('category')
        .order('priority', { ascending: false });

      if (error) throw error;
      setItems(data || []);
    } catch (error) {
      console.error('Error fetching knowledge base:', error);
    } finally {
      setLoading(false);
    }
  };

  const categories = ['all', ...Array.from(new Set(items.map(item => item.category)))];

  const filteredItems = items.filter(item => {
    const matchesSearch = item.topic.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          item.content.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === 'all' || item.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const groupedItems = filteredItems.reduce((acc, item) => {
    if (!acc[item.category]) {
      acc[item.category] = [];
    }
    acc[item.category].push(item);
    return acc;
  }, {} as Record<string, KnowledgeBaseItem[]>);

  const formatCategory = (category: string) => {
    return category
      .split('_')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      <main className="flex-grow">
        {/* Hero Section */}
        <div className="relative bg-slate-900 text-white overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-blue-600/20 to-purple-600/20 z-0"></div>
          <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1557804506-669a67965ba0?ixlib=rb-4.0.3&auto=format&fit=crop&w=2000&q=80')] opacity-10 bg-cover bg-center mix-blend-overlay z-0"></div>
          
          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24 text-center">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-blue-500/10 border border-blue-400/20 text-blue-300 text-sm font-medium mb-8 animate-fade-in-up">
              <HelpCircle className="w-4 h-4" />
              <span>Help Center & Knowledge Base</span>
            </div>
            
            <h1 className="text-4xl md:text-6xl font-bold mb-6 tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white to-slate-300">
              How can we help you today?
            </h1>
            
            <p className="text-slate-300 text-lg md:text-xl mb-12 max-w-2xl mx-auto leading-relaxed">
              Search our extensive knowledge base for answers to your questions about booking, listing, and managing equipment.
            </p>
            
            <div className="max-w-3xl mx-auto relative group">
              <div className="absolute inset-0 bg-blue-500/20 blur-xl rounded-2xl group-hover:bg-blue-500/30 transition-all duration-500"></div>
              <div className="relative">
                <input
                  type="text"
                  placeholder="Search for answers (e.g. 'how to list item', 'payments')..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-14 pr-6 py-5 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:bg-white/15 shadow-2xl transition-all text-lg"
                />
                <Search className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-300 w-6 h-6 group-hover:text-white transition-colors" />
              </div>
            </div>
          </div>
        </div>

        {/* Content Section */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 -mt-10 relative z-20">
          {loading ? (
            <div className="bg-white rounded-3xl shadow-xl p-12 text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
              <p className="text-slate-500 text-lg">Loading knowledge base...</p>
            </div>
          ) : (
            <div className="bg-white rounded-3xl shadow-xl border border-slate-100 min-h-[600px] overflow-hidden">
              <div className="flex flex-col lg:flex-row h-full">
                
                {/* Sidebar Navigation - Desktop */}
                <div className="hidden lg:block lg:w-80 bg-slate-50 border-b lg:border-b-0 lg:border-r border-slate-100 p-6 lg:p-8">
                  <div className="sticky top-8">
                    <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-6">Categories</h3>
                    
                    <div className="space-y-2">
                      {categories.map(category => (
                        <button
                          key={category}
                          onClick={() => setSelectedCategory(category)}
                          className={`w-full text-left px-4 py-3 rounded-xl transition-all duration-300 flex items-center justify-between group ${
                            selectedCategory === category 
                              ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20 scale-[1.02]' 
                              : 'text-slate-600 hover:bg-white hover:shadow-md hover:text-slate-900'
                          }`}
                        >
                          <span className="font-medium capitalize">
                            {category === 'all' ? 'All Topics' : formatCategory(category)}
                          </span>
                          {selectedCategory === category && (
                            <ChevronUp className="w-4 h-4 rotate-90" />
                          )}
                        </button>
                      ))}
                    </div>

                    <div className="mt-12 pt-8 border-t border-slate-200">
                      <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">Quick Links</h3>
                      <div className="space-y-3">
                        <a href="/contact" className="flex items-center gap-3 text-slate-600 hover:text-blue-600 transition-colors text-sm font-medium">
                          <MessageCircle className="w-4 h-4" />
                          Contact Support
                        </a>
                        <a href="/terms" className="flex items-center gap-3 text-slate-600 hover:text-blue-600 transition-colors text-sm font-medium">
                          <FileText className="w-4 h-4" />
                          Terms of Service
                        </a>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Mobile Filter Toggle */}
                <div className="lg:hidden p-4 border-b border-slate-100 bg-white sticky top-0 z-10 flex justify-between items-center shadow-sm">
                   <button 
                     onClick={() => setShowMobileFilters(!showMobileFilters)}
                     className="flex items-center gap-2 px-4 py-2 bg-slate-100 rounded-lg text-slate-700 font-medium text-sm"
                   >
                     {showMobileFilters ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
                     {selectedCategory === 'all' ? 'All Categories' : formatCategory(selectedCategory)}
                   </button>
                   
                   <div className="flex bg-slate-100 p-1 rounded-lg">
                      <button
                        onClick={() => setViewMode('grid')}
                        className={`p-2 rounded-md transition-all ${
                          viewMode === 'grid' 
                            ? 'bg-white text-blue-600 shadow-sm' 
                            : 'text-slate-500 hover:text-slate-700'
                        }`}
                      >
                        <LayoutGrid className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setViewMode('list')}
                        className={`p-2 rounded-md transition-all ${
                          viewMode === 'list' 
                            ? 'bg-white text-blue-600 shadow-sm' 
                            : 'text-slate-500 hover:text-slate-700'
                        }`}
                      >
                        <List className="w-4 h-4" />
                      </button>
                    </div>
                </div>

                {/* Mobile Sidebar - Slide down */}
                {showMobileFilters && (
                  <div className="lg:hidden bg-slate-50 border-b border-slate-200 p-4 animate-fade-in">
                    <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">Select Category</h3>
                    <div className="grid grid-cols-2 gap-2">
                      {categories.map(category => (
                        <button
                          key={category}
                          onClick={() => {
                            setSelectedCategory(category);
                            setShowMobileFilters(false);
                          }}
                          className={`w-full text-left px-4 py-3 rounded-lg text-sm transition-all ${
                            selectedCategory === category 
                              ? 'bg-blue-600 text-white shadow-md' 
                              : 'bg-white text-slate-600 border border-slate-200'
                          }`}
                        >
                          <span className="font-medium capitalize truncate block">
                            {category === 'all' ? 'All Topics' : formatCategory(category)}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Main Content Area */}
                <div className="flex-1 p-4 md:p-6 lg:p-10 bg-white">
                  {/* Toolbar */}
                  <div className="hidden lg:flex items-center justify-between mb-8 pb-6 border-b border-slate-100">
                    <div>
                      <h2 className="text-2xl font-bold text-slate-900 capitalize">
                        {selectedCategory === 'all' ? 'All Knowledge Base Topics' : formatCategory(selectedCategory)}
                      </h2>
                      <p className="text-slate-500 mt-1">
                        Showing {filteredItems.length} article{filteredItems.length !== 1 ? 's' : ''}
                      </p>
                    </div>
                    
                    <div className="flex bg-slate-100 p-1 rounded-lg">
                      <button
                        onClick={() => setViewMode('grid')}
                        className={`p-2 rounded-md transition-all ${
                          viewMode === 'grid' 
                            ? 'bg-white text-blue-600 shadow-sm' 
                            : 'text-slate-500 hover:text-slate-700'
                        }`}
                      >
                        <LayoutGrid className="w-5 h-5" />
                      </button>
                      <button
                        onClick={() => setViewMode('list')}
                        className={`p-2 rounded-md transition-all ${
                          viewMode === 'list' 
                            ? 'bg-white text-blue-600 shadow-sm' 
                            : 'text-slate-500 hover:text-slate-700'
                        }`}
                      >
                        <List className="w-5 h-5" />
                      </button>
                    </div>
                  </div>

                  {Object.entries(groupedItems).length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 text-center">
                      <div className="w-24 h-24 bg-slate-50 rounded-full flex items-center justify-center mb-6">
                        <Search className="w-10 h-10 text-slate-300" />
                      </div>
                      <h3 className="text-xl font-bold text-slate-900 mb-2">No articles found</h3>
                      <p className="text-slate-500 max-w-md">
                        We couldn't find any articles matching "{searchQuery}". Try using different keywords or browse by category.
                      </p>
                      <button 
                        onClick={() => {
                          setSearchQuery('');
                          setSelectedCategory('all');
                        }}
                        className="mt-6 px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                      >
                        Clear Search
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-10">
                      {Object.entries(groupedItems).map(([category, items]) => (
                        <div key={category} className="animate-fade-in">
                          <div className="flex items-center gap-3 mb-6">
                            <span className="w-8 h-1 bg-gradient-to-r from-blue-600 to-purple-600 rounded-full"></span>
                            <h3 className="text-lg font-bold text-slate-900 uppercase tracking-wide">
                              {formatCategory(category)}
                            </h3>
                          </div>

                          <div className={viewMode === 'grid' ? 'grid grid-cols-1 md:grid-cols-2 gap-4' : 'space-y-3'}>
                            {items.map(item => (
                              <Link
                                key={item.id}
                                to={`/helpdesk/${createSlug(item.topic)}`}
                                className={`group block bg-slate-50 hover:bg-white border border-slate-100 hover:border-blue-100 rounded-2xl transition-all duration-300 ${
                                  viewMode === 'grid' 
                                    ? 'p-6 hover:shadow-lg hover:-translate-y-1' 
                                    : 'p-4 flex items-center justify-between hover:shadow-md'
                                }`}
                              >
                                <div className={viewMode === 'grid' ? 'space-y-3' : 'flex-1 pr-4'}>
                                  <h4 className={`font-semibold text-slate-900 group-hover:text-blue-600 transition-colors ${
                                    viewMode === 'grid' ? 'text-lg' : 'text-base'
                                  }`}>
                                    {item.topic}
                                  </h4>
                                  {viewMode === 'grid' && (
                                    <p className="text-slate-500 text-sm line-clamp-2 leading-relaxed">
                                      {item.content}
                                    </p>
                                  )}
                                </div>
                                <div className={`flex items-center text-blue-600 font-medium text-sm ${
                                  viewMode === 'grid' ? 'mt-4' : 'flex-shrink-0'
                                }`}>
                                  <span className={viewMode === 'grid' ? '' : 'hidden sm:inline mr-2'}>Read Article</span>
                                  <div className="w-8 h-8 rounded-full bg-blue-50 flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-all">
                                    <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                                  </div>
                                </div>
                              </Link>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Contact Support */}
        <div className="bg-slate-900 py-20 mt-20 relative overflow-hidden">
          <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10"></div>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center">
            <h2 className="text-3xl font-bold text-white mb-4">Still can't find what you're looking for?</h2>
            <p className="text-slate-400 mb-12 max-w-2xl mx-auto">
              Our support team is available 24/7 to assist you with any questions or issues you may have.
            </p>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl mx-auto">
              <a href="mailto:support@usehyro.com" className="group bg-white/5 backdrop-blur-sm border border-white/10 p-8 rounded-2xl hover:bg-white/10 hover:border-white/20 transition-all duration-300">
                <div className="w-14 h-14 bg-blue-600/20 rounded-xl flex items-center justify-center mx-auto mb-6 group-hover:scale-110 transition-transform duration-300">
                  <Mail className="w-7 h-7 text-blue-400" />
                </div>
                <h3 className="text-xl font-bold text-white mb-2">Email Support</h3>
                <p className="text-slate-400 text-sm mb-4">For detailed inquiries</p>
                <span className="text-blue-400 font-medium group-hover:text-blue-300 transition-colors">support@usehyro.com</span>
              </a>

              <a href="tel:0800-HYRO-HELP" className="group bg-white/5 backdrop-blur-sm border border-white/10 p-8 rounded-2xl hover:bg-white/10 hover:border-white/20 transition-all duration-300">
                <div className="w-14 h-14 bg-purple-600/20 rounded-xl flex items-center justify-center mx-auto mb-6 group-hover:scale-110 transition-transform duration-300">
                  <Phone className="w-7 h-7 text-purple-400" />
                </div>
                <h3 className="text-xl font-bold text-white mb-2">Phone Support</h3>
                <p className="text-slate-400 text-sm mb-4">Mon-Fri, 9am-6pm</p>
                <span className="text-purple-400 font-medium group-hover:text-purple-300 transition-colors">0800-HYRO-HELP</span>
              </a>

              <div className="group bg-white/5 backdrop-blur-sm border border-white/10 p-8 rounded-2xl hover:bg-white/10 hover:border-white/20 transition-all duration-300 cursor-pointer">
                <div className="w-14 h-14 bg-emerald-600/20 rounded-xl flex items-center justify-center mx-auto mb-6 group-hover:scale-110 transition-transform duration-300">
                  <MessageCircle className="w-7 h-7 text-emerald-400" />
                </div>
                <h3 className="text-xl font-bold text-white mb-2">Live Chat</h3>
                <p className="text-slate-400 text-sm mb-4">Instant answers via AI</p>
                <span className="text-emerald-400 font-medium group-hover:text-emerald-300 transition-colors">Available 24/7</span>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

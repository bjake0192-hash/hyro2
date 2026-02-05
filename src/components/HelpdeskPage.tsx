import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Search, ChevronDown, ChevronUp, Book, MessageCircle, Phone, Mail, ArrowRight } from 'lucide-react';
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
  const [expandedItems, setExpandedItems] = useState<number[]>([]);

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

  const toggleExpand = (id: number) => {
    setExpandedItems(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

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
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <main className="flex-grow">
        {/* Hero Section */}
        <div className="bg-gradient-to-r from-blue-600 to-indigo-700 text-white py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <h1 className="text-4xl md:text-5xl font-bold mb-6">How can we help you?</h1>
            <p className="text-blue-100 text-lg mb-10 max-w-2xl mx-auto">
              Browse our help topics below or search for answers to your questions about booking, listing, and managing equipment.
            </p>
            
            <div className="max-w-2xl mx-auto relative group">
              <input
                type="text"
                placeholder="Search for answers..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-12 pr-4 py-4 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-4 focus:ring-blue-500/30 shadow-lg transition-all group-hover:shadow-xl"
              />
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5 group-hover:text-blue-600 transition-colors" />
            </div>
          </div>
        </div>

        {/* Categories & Content */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-12">
              <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600 mb-4"></div>
              <p className="text-slate-500">Loading help topics...</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
              {/* Sidebar Categories */}
              <div className="hidden lg:block space-y-2">
                <h3 className="font-semibold text-slate-900 mb-4 px-3 text-lg">Categories</h3>
                {categories.map(category => (
                  <button
                    key={category}
                    onClick={() => setSelectedCategory(category)}
                    className={`w-full text-left px-4 py-3 rounded-lg transition-all duration-200 capitalize ${
                      selectedCategory === category 
                        ? 'bg-blue-50 text-blue-700 font-semibold shadow-sm translate-x-1' 
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    {category === 'all' ? 'All Topics' : formatCategory(category)}
                  </button>
                ))}
              </div>

              {/* Mobile Category Select */}
              <div className="lg:hidden mb-8">
                <label className="block text-sm font-medium text-slate-700 mb-2">Browse by Category</label>
                <div className="relative">
                  <select
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    className="w-full p-3 pl-4 pr-10 border border-slate-300 rounded-xl bg-white text-slate-900 appearance-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 shadow-sm"
                  >
                    {categories.map(category => (
                      <option key={category} value={category}>
                        {category === 'all' ? 'All Topics' : formatCategory(category)}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 w-5 h-5 pointer-events-none" />
                </div>
              </div>

              {/* Q&A List */}
              <div className="lg:col-span-3 space-y-8">
                {Object.entries(groupedItems).length === 0 ? (
                  <div className="text-center py-16 bg-white rounded-2xl shadow-sm border border-slate-200">
                    <div className="bg-slate-50 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6">
                      <Book className="w-10 h-10 text-slate-400" />
                    </div>
                    <h3 className="text-xl font-semibold text-slate-900 mb-2">No results found</h3>
                    <p className="text-slate-500 max-w-md mx-auto">We couldn't find any articles matching your search. Try different keywords or browse all categories.</p>
                  </div>
                ) : (
                  Object.entries(groupedItems).map(([category, items]) => (
                    <div key={category} className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                      <div className="px-6 py-4 bg-slate-50/50 border-b border-slate-100">
                        <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                          <span className="w-1.5 h-6 bg-blue-500 rounded-full"></span>
                          {formatCategory(category)}
                        </h2>
                      </div>
                      <div className="divide-y divide-slate-100">
                        {items.map(item => (
                          <div key={item.id} className="group transition-colors hover:bg-slate-50/50">
                            <Link
                              to={`/helpdesk/${createSlug(item.topic)}`}
                              className="w-full px-6 py-5 flex items-center justify-between text-left focus:outline-none"
                            >
                              <span className="font-medium text-slate-900 text-lg pr-4 group-hover:text-blue-700 transition-colors">
                                {item.topic}
                              </span>
                              <ArrowRight className="w-5 h-5 text-slate-300 group-hover:text-blue-600 group-hover:translate-x-1 transition-all" />
                            </Link>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Contact Support */}
        <div className="bg-slate-100 py-12 mt-12 border-t border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <h2 className="text-2xl font-bold text-slate-900 mb-8">Still need help?</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-3xl mx-auto">
              <a href="mailto:support@hyro.com" className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 hover:shadow-md transition-shadow">
                <Mail className="w-8 h-8 text-blue-600 mx-auto mb-4" />
                <h3 className="font-semibold text-slate-900 mb-2">Email Support</h3>
                <p className="text-slate-600 text-sm">support@hyro.com</p>
              </a>
              <a href="tel:0800-HYRO-HELP" className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 hover:shadow-md transition-shadow">
                <Phone className="w-8 h-8 text-blue-600 mx-auto mb-4" />
                <h3 className="font-semibold text-slate-900 mb-2">Phone Support</h3>
                <p className="text-slate-600 text-sm">0800-HYRO-HELP</p>
              </a>
              <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 hover:shadow-md transition-shadow">
                <MessageCircle className="w-8 h-8 text-blue-600 mx-auto mb-4" />
                <h3 className="font-semibold text-slate-900 mb-2">Live Chat</h3>
                <p className="text-slate-600 text-sm">Available via the chatbot</p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

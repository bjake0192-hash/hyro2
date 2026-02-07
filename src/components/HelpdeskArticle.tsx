import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { ChevronLeft, MessageCircle, Phone, Mail, Calendar, Clock, ArrowRight } from 'lucide-react';
import { createSlug } from '../lib/utils';

type KnowledgeBaseItem = {
  id: number;
  category: string;
  topic: string;
  content: string;
  image_url?: string;
  updated_at?: string;
};

export default function HelpdeskArticle() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [article, setArticle] = useState<KnowledgeBaseItem | null>(null);
  const [relatedArticles, setRelatedArticles] = useState<KnowledgeBaseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const contactSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchArticle();
  }, [slug]);
 
  const fetchArticle = async () => {
    try {
      setLoading(true);
      
      // Since we don't store slugs in the DB, we need to find the article by matching the slugified topic
      // This is not ideal for performance but works without DB migration
      const { data: allArticles, error } = await supabase
        .from('ai_knowledge_base')
        .select('*')
        .eq('language', 'en')
        .eq('is_active', true);

      if (error) throw error;

      const foundArticle = allArticles?.find(item => createSlug(item.topic) === slug);

      if (!foundArticle) {
        navigate('/helpdesk');
        return;
      }

      setArticle(foundArticle);

      // Fetch related articles in same category
      const related = allArticles
        ?.filter(item => 
          item.category === foundArticle.category && 
          item.id !== foundArticle.id
        )
        .slice(0, 3) || [];
        
      setRelatedArticles(related);
    } catch (error) {
      console.error('Error fetching article:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatCategory = (category: string) => {
    return category
      .split('_')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  };

  const scrollToContact = () => {
    contactSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!article) return null;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <main className="flex-grow pb-12">
        {/* Header/Breadcrumbs */}
        <div className="bg-white border-b border-slate-200">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
            <Link 
              to="/helpdesk" 
              className="inline-flex items-center text-sm text-slate-500 hover:text-blue-600 transition-colors mb-4"
            >
              <ChevronLeft className="w-4 h-4 mr-1" />
              Back to Help Center
            </Link>
            <div className="flex items-center gap-2 text-sm text-slate-500 mb-2">
              <span className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full text-xs font-medium uppercase tracking-wide">
                {formatCategory(article.category)}
              </span>
            </div>
            <h1 className="text-3xl md:text-4xl font-bold text-slate-900 mb-4">
              {article.topic}
            </h1>
          </div>
        </div>

        {/* Article Content */}
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden p-8 md:p-12 mb-12">
            {article.image_url && (
              <div className="mb-8 rounded-xl overflow-hidden shadow-md">
                <img 
                  src={article.image_url} 
                  alt={article.topic}
                  className="w-full h-auto object-cover max-h-[400px]"
                />
              </div>
            )}
            <div className="prose prose-lg prose-slate max-w-none">
              {article.content.split('\n').map((paragraph, idx) => (
                <p key={idx} className="mb-4 text-slate-700 leading-relaxed">
                  {paragraph}
                </p>
              ))}
            </div>
          </div>

          {/* Related Articles */}
          {relatedArticles.length > 0 && (
            <div className="mb-16">
              <h3 className="text-xl font-bold text-slate-900 mb-6">Related Articles</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {relatedArticles.map(item => (
                  <Link 
                    key={item.id}
                    to={`/helpdesk/${createSlug(item.topic)}`}
                    className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm hover:shadow-md hover:border-blue-300 transition-all group"
                  >
                    <h4 className="font-semibold text-slate-900 mb-2 group-hover:text-blue-600 transition-colors">
                      {item.topic}
                    </h4>
                    <div className="flex items-center text-sm text-blue-600 font-medium">
                      Read article <ArrowRight className="w-4 h-4 ml-1 group-hover:translate-x-1 transition-transform" />
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Still Need Help CTA */}
          <div className="bg-blue-600 rounded-2xl p-8 md:p-12 text-center text-white relative overflow-hidden">
            <div className="relative z-10">
              <h2 className="text-2xl md:text-3xl font-bold mb-4">Still need help?</h2>
              <p className="text-blue-100 text-lg mb-8 max-w-2xl mx-auto">
                If you couldn't find the answer you were looking for, our support team is here to help you.
              </p>
              <button
                onClick={scrollToContact}
                className="px-8 py-3 bg-white text-blue-600 font-bold rounded-lg hover:bg-blue-50 transition-colors shadow-lg"
              >
                Contact Support
              </button>
            </div>
            
            {/* Background decorations */}
            <div className="absolute top-0 left-0 w-64 h-64 bg-white/10 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2"></div>
            <div className="absolute bottom-0 right-0 w-64 h-64 bg-white/10 rounded-full blur-3xl translate-x-1/2 translate-y-1/2"></div>
          </div>
        </div>

        {/* Contact Support Section */}
        <div ref={contactSectionRef} className="bg-slate-100 py-16 border-t border-slate-200 mt-12 scroll-mt-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <h2 className="text-2xl font-bold text-slate-900 mb-8">Get in touch</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-3xl mx-auto">
              <a href="mailto:support@hyro.com" className="bg-white p-8 rounded-xl shadow-sm border border-slate-200 hover:shadow-md transition-shadow group">
                <div className="w-12 h-12 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-6 group-hover:bg-blue-100 transition-colors">
                  <Mail className="w-6 h-6 text-blue-600" />
                </div>
                <h3 className="font-semibold text-slate-900 mb-2 text-lg">Email Support</h3>
                <p className="text-slate-600 mb-4">Best for detailed inquiries</p>
                <span className="text-blue-600 font-medium">support@hyro.com</span>
              </a>
              
              <a href="tel:0800-HYRO-HELP" className="bg-white p-8 rounded-xl shadow-sm border border-slate-200 hover:shadow-md transition-shadow group">
                <div className="w-12 h-12 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-6 group-hover:bg-blue-100 transition-colors">
                  <Phone className="w-6 h-6 text-blue-600" />
                </div>
                <h3 className="font-semibold text-slate-900 mb-2 text-lg">Phone Support</h3>
                <p className="text-slate-600 mb-4">Mon-Fri, 9am-6pm</p>
                <span className="text-blue-600 font-medium">0800-HYRO-HELP</span>
              </a>
              
              <div className="bg-white p-8 rounded-xl shadow-sm border border-slate-200 hover:shadow-md transition-shadow group cursor-pointer">
                <div className="w-12 h-12 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-6 group-hover:bg-blue-100 transition-colors">
                  <MessageCircle className="w-6 h-6 text-blue-600" />
                </div>
                <h3 className="font-semibold text-slate-900 mb-2 text-lg">Live Chat</h3>
                <p className="text-slate-600 mb-4">Instant answers via AI</p>
                <span className="text-blue-600 font-medium">Available 24/7</span>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

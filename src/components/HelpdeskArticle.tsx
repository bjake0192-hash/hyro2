import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { ChevronLeft, MessageCircle, Phone, Mail, Calendar, Clock, ArrowRight, ThumbsUp, ThumbsDown, Share2, Printer } from 'lucide-react';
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
  const [feedback, setFeedback] = useState<'helpful' | 'not-helpful' | null>(null);
  const contactSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchArticle();
    // Reset feedback when article changes
    setFeedback(null);
  }, [slug]);

  const handleFeedback = async (isHelpful: boolean) => {
    if (!article || feedback) return;

    try {
      setFeedback(isHelpful ? 'helpful' : 'not-helpful');
      
      const { error } = await supabase
        .from('ai_knowledge_base_feedback')
        .insert({
          article_id: article.id,
          is_helpful: isHelpful,
        });

      if (error) throw error;
    } catch (error) {
      console.error('Error submitting feedback:', error);
      // Revert state if error
      setFeedback(null);
    }
  };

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
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      <main className="flex-grow pb-12">
        {/* Header/Breadcrumbs */}
        <div className="bg-slate-900 text-white pt-20 pb-24 md:pt-24 md:pb-32 relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-blue-600/20 to-purple-600/20 z-0"></div>
          <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10 z-0"></div>
          
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
            <Link 
              to="/helpdesk" 
              className="inline-flex items-center text-sm text-slate-300 hover:text-white transition-colors mb-6 group"
            >
              <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center mr-3 group-hover:bg-white/20 transition-all">
                <ChevronLeft className="w-4 h-4" />
              </div>
              Back to Help Center
            </Link>
            
            <div className="flex flex-wrap items-center gap-3 text-sm text-slate-300 mb-4 md:mb-6">
              <span className="bg-blue-500/20 border border-blue-400/20 text-blue-200 px-3 py-1 rounded-full text-xs font-medium uppercase tracking-wide">
                {formatCategory(article.category)}
              </span>
              {article.updated_at && (
                <span className="flex items-center gap-1.5 text-slate-400 text-xs md:text-sm">
                  <Clock className="w-3.5 h-3.5" />
                  Updated {new Date(article.updated_at).toLocaleDateString()}
                </span>
              )}
            </div>
            
            <h1 className="text-2xl md:text-4xl lg:text-5xl font-bold text-white mb-6 leading-tight">
              {article.topic}
            </h1>
          </div>
        </div>

        {/* Article Content */}
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 -mt-16 md:-mt-20 relative z-20">
          <div className="bg-white rounded-xl md:rounded-2xl shadow-xl border border-slate-100 overflow-hidden mb-8 md:mb-12">
            {article.image_url && (
              <div className="w-full h-48 sm:h-64 md:h-96 overflow-hidden relative">
                <img 
                  src={article.image_url} 
                  alt={article.topic}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent"></div>
              </div>
            )}
            
            <div className="p-6 md:p-12">
              <div className="prose prose-base md:prose-lg prose-slate max-w-none prose-headings:text-slate-900 prose-headings:font-bold prose-p:text-slate-600 prose-p:leading-relaxed prose-a:text-blue-600 prose-a:no-underline hover:prose-a:underline prose-img:rounded-xl">
                {article.content.split('\n').map((paragraph, idx) => (
                  <p key={idx} className="mb-4">
                    {paragraph}
                  </p>
                ))}
              </div>

              {/* Feedback Section */}
              <div className="mt-8 md:mt-12 pt-8 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-6">
                <div className="flex items-center gap-4">
                  <span className="text-sm font-medium text-slate-500">
                    {feedback ? 'Thank you for your feedback!' : 'Was this article helpful?'}
                  </span>
                  <div className="flex gap-2">
                    <button 
                      onClick={() => handleFeedback(true)}
                      disabled={feedback !== null}
                      className={`p-2 rounded-full transition-colors ${
                        feedback === 'helpful' 
                          ? 'bg-green-100 text-green-600' 
                          : feedback === null
                            ? 'hover:bg-slate-50 text-slate-400 hover:text-green-600'
                            : 'text-slate-300'
                      }`}
                    >
                      <ThumbsUp className={`w-5 h-5 ${feedback === 'helpful' ? 'fill-current' : ''}`} />
                    </button>
                    <button 
                      onClick={() => handleFeedback(false)}
                      disabled={feedback !== null}
                      className={`p-2 rounded-full transition-colors ${
                        feedback === 'not-helpful' 
                          ? 'bg-red-100 text-red-600' 
                          : feedback === null
                            ? 'hover:bg-slate-50 text-slate-400 hover:text-red-600'
                            : 'text-slate-300'
                      }`}
                    >
                      <ThumbsDown className={`w-5 h-5 ${feedback === 'not-helpful' ? 'fill-current' : ''}`} />
                    </button>
                  </div>
                </div>
                
                <div className="flex gap-3">
                  <button 
                    onClick={() => {
                      if (navigator.share) {
                        navigator.share({
                          title: article.topic,
                          text: `Check out this help article: ${article.topic}`,
                          url: window.location.href,
                        }).catch(console.error);
                      } else {
                        navigator.clipboard.writeText(window.location.href);
                        alert('Link copied to clipboard!');
                      }
                    }}
                    className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-50 transition-colors"
                  >
                    <Share2 className="w-4 h-4" />
                    Share
                  </button>
                  <button 
                    onClick={() => window.print()}
                    className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-50 transition-colors"
                  >
                    <Printer className="w-4 h-4" />
                    Print
                  </button>
                </div>
              </div>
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
              <a href="mailto:support@usehyro.com" className="bg-white p-8 rounded-xl shadow-sm border border-slate-200 hover:shadow-md transition-shadow group">
                <div className="w-12 h-12 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-6 group-hover:bg-blue-100 transition-colors">
                  <Mail className="w-6 h-6 text-blue-600" />
                </div>
                <h3 className="font-semibold text-slate-900 mb-2 text-lg">Email Support</h3>
                <p className="text-slate-600 mb-4">Best for detailed inquiries</p>
                <span className="text-blue-600 font-medium">support@usehyro.com</span>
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

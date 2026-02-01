import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { MapPin, Briefcase, DollarSign, Mail, Clock, ArrowLeft, CheckCircle, Users, TrendingUp, Sparkles } from 'lucide-react';
import { usePageTitle } from '../hooks/usePageTitle';
import { getIdFromSlug } from '../lib/utils';
import ApplicationForm from './ApplicationForm';

export type Vacancy = {
  id: string;
  title: string;
  description: string;
  location: string;
  department?: string;
  employment_type: string;
  salary_range?: string;
  requirements?: string;
  responsibilities?: string;
  application_deadline?: string;
  status: 'active' | 'inactive' | 'closed';
  created_at: string;
};

export default function VacancyDetail() {
  const { vacancyId: paramId, slug } = useParams<{ vacancyId: string; slug: string }>();
  const vacancyId = paramId || (slug ? getIdFromSlug(slug) : undefined);
  const navigate = useNavigate();
  const [vacancy, setVacancy] = useState<Vacancy | null>(null);
  const [loading, setLoading] = useState(true);
  const [showApplicationForm, setShowApplicationForm] = useState(false);

  useEffect(() => {
    if (vacancyId) {
      fetchVacancy();
    }
  }, [vacancyId]);

  const fetchVacancy = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('vacancies')
        .select('*')
        .eq('id', vacancyId)
        .eq('status', 'active')
        .single();

      if (error) throw error;
      setVacancy(data);
    } catch (error) {
      console.error('Error fetching vacancy:', error);
      setVacancy(null);
    } finally {
      setLoading(false);
    }
  };

  // Set page title based on vacancy title
  usePageTitle(vacancy?.title, [vacancy?.title]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center">
        <div className="text-center">
          <p className="text-slate-600">Loading vacancy details...</p>
        </div>
      </div>
    );
  }

  if (!vacancy) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-slate-900 mb-4">Vacancy Not Found</h1>
          <p className="text-slate-600 mb-6">This vacancy may have been removed or is no longer available.</p>
          <button
            onClick={() => navigate('/careers')}
            className="px-6 py-3 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors"
          >
            View All Positions
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50">
      {/* Hero Section with Image */}
      <div className="relative h-64 sm:h-80 md:h-96 overflow-hidden">
        {/* Stock Image Background */}
        <div 
          className="absolute inset-0 bg-cover bg-center bg-no-repeat"
          style={{
            backgroundImage: `url('https://images.unsplash.com/photo-1521737604893-d14cc237f11d?ixlib=rb-4.0.3&auto=format&fit=crop&w=2000&q=80')`,
          }}
        >
          <div className="absolute inset-0 bg-gradient-to-r from-blue-900/90 via-indigo-900/80 to-purple-900/90" />
        </div>
        
        {/* Content Overlay */}
        <div className="relative h-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-end pb-12 sm:pb-24">
          <div className="w-full">
            <button
              onClick={() => navigate('/careers')}
              className="flex items-center gap-2 text-white/90 hover:text-white mb-6 transition-colors backdrop-blur-sm bg-white/10 rounded-lg px-4 py-2 w-fit"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Careers
            </button>
            
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-white mb-4 drop-shadow-lg">
              {vacancy.title}
            </h1>
            
            <div className="flex flex-wrap gap-3 sm:gap-4">
              {vacancy.location && (
                <div className="flex items-center gap-2 bg-white/20 backdrop-blur-md text-white px-4 py-2 rounded-full border border-white/30">
                  <MapPin className="w-4 h-4" />
                  <span className="text-sm font-medium">{vacancy.location}</span>
                </div>
              )}
              {vacancy.department && (
                <div className="flex items-center gap-2 bg-white/20 backdrop-blur-md text-white px-4 py-2 rounded-full border border-white/30">
                  <Briefcase className="w-4 h-4" />
                  <span className="text-sm font-medium">{vacancy.department}</span>
                </div>
              )}
              {vacancy.employment_type && (
                <div className="flex items-center gap-2 bg-white/20 backdrop-blur-md text-white px-4 py-2 rounded-full border border-white/30">
                  <Clock className="w-4 h-4" />
                  <span className="text-sm font-medium capitalize">{vacancy.employment_type}</span>
                </div>
              )}
              {vacancy.salary_range && (
                <div className="flex items-center gap-2 bg-white/20 backdrop-blur-md text-white px-4 py-2 rounded-full border border-white/30">
                  <DollarSign className="w-4 h-4" />
                  <span className="text-sm font-medium">{vacancy.salary_range}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 -mt-12 sm:-mt-16">
        {/* Quick Info Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
          {vacancy.salary_range && (
            <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6 hover:shadow-xl transition-shadow">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 bg-green-100 rounded-lg">
                  <DollarSign className="w-5 h-5 text-green-600" />
                </div>
                <h3 className="font-semibold text-slate-900">Salary</h3>
              </div>
              <p className="text-lg font-bold text-slate-900">{vacancy.salary_range}</p>
            </div>
          )}
          
          {vacancy.employment_type && (
            <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6 hover:shadow-xl transition-shadow">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 bg-blue-100 rounded-lg">
                  <Clock className="w-5 h-5 text-blue-600" />
                </div>
                <h3 className="font-semibold text-slate-900">Type</h3>
              </div>
              <p className="text-lg font-bold text-slate-900 capitalize">{vacancy.employment_type}</p>
            </div>
          )}
          
          {vacancy.location && (
            <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6 hover:shadow-xl transition-shadow">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 bg-purple-100 rounded-lg">
                  <MapPin className="w-5 h-5 text-purple-600" />
                </div>
                <h3 className="font-semibold text-slate-900">Location</h3>
              </div>
              <p className="text-lg font-bold text-slate-900">{vacancy.location}</p>
            </div>
          )}
        </div>

        {/* Main Content Area */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
          {/* Left Column - Main Content */}
          <div className="lg:col-span-2 space-y-6">
            {/* Description */}
            <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6 sm:p-8">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg">
                  <Sparkles className="w-5 h-5 text-white" />
                </div>
                <h2 className="text-2xl font-bold text-slate-900">About This Role</h2>
              </div>
              <div className="prose prose-slate max-w-none">
                <p className="text-slate-700 whitespace-pre-line leading-relaxed text-base">
                  {vacancy.description}
                </p>
              </div>
            </div>

            {/* Responsibilities */}
            {vacancy.responsibilities && (
              <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6 sm:p-8">
                <div className="flex items-center gap-3 mb-6">
                  <div className="p-2 bg-gradient-to-br from-green-500 to-emerald-600 rounded-lg">
                    <CheckCircle className="w-5 h-5 text-white" />
                  </div>
                  <h2 className="text-2xl font-bold text-slate-900">Key Responsibilities</h2>
                </div>
                <div className="prose prose-slate max-w-none">
                  <p className="text-slate-700 whitespace-pre-line leading-relaxed text-base">
                    {vacancy.responsibilities}
                  </p>
                </div>
              </div>
            )}

            {/* Requirements */}
            {vacancy.requirements && (
              <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6 sm:p-8">
                <div className="flex items-center gap-3 mb-6">
                  <div className="p-2 bg-gradient-to-br from-purple-500 to-pink-600 rounded-lg">
                    <Users className="w-5 h-5 text-white" />
                  </div>
                  <h2 className="text-2xl font-bold text-slate-900">Requirements</h2>
                </div>
                <div className="prose prose-slate max-w-none">
                  <p className="text-slate-700 whitespace-pre-line leading-relaxed text-base">
                    {vacancy.requirements}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Right Column - Apply Card */}
          <div className="lg:col-span-1">
            <div className="sticky top-8 bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-600 rounded-xl shadow-2xl p-6 sm:p-8 text-white">
              <div className="text-center mb-6">
                <div className="inline-flex items-center justify-center w-16 h-16 bg-white/20 backdrop-blur-sm rounded-full mb-4">
                  <TrendingUp className="w-8 h-8 text-white" />
                </div>
                <h3 className="text-xl font-bold mb-2">Ready to Join Us?</h3>
                <p className="text-blue-100 text-sm">
                  Take the next step in your career journey
                </p>
              </div>

              {vacancy.application_deadline && (
                <div className="bg-white/10 backdrop-blur-sm rounded-lg p-4 mb-6 border border-white/20">
                  <p className="text-sm text-blue-100 mb-1">Application Deadline</p>
                  <p className="text-lg font-bold">
                    {new Date(vacancy.application_deadline).toLocaleDateString('en-GB', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric'
                    })}
                  </p>
                </div>
              )}

              <button
                onClick={() => setShowApplicationForm(true)}
                className="w-full bg-white text-blue-600 px-6 py-4 rounded-lg font-bold hover:bg-blue-50 transition-all transform hover:scale-105 shadow-lg flex items-center justify-center gap-2 text-lg"
              >
                <Mail className="w-5 h-5" />
                Apply Now
              </button>

              <div className="mt-6 pt-6 border-t border-white/20">
                <div className="space-y-3 text-sm">
                  <div className="flex items-center gap-2 text-blue-100">
                    <CheckCircle className="w-4 h-4 flex-shrink-0" />
                    <span>Fast application process</span>
                  </div>
                  <div className="flex items-center gap-2 text-blue-100">
                    <CheckCircle className="w-4 h-4 flex-shrink-0" />
                    <span>Competitive benefits</span>
                  </div>
                  <div className="flex items-center gap-2 text-blue-100">
                    <CheckCircle className="w-4 h-4 flex-shrink-0" />
                    <span>Growth opportunities</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Application Form Modal */}
      {showApplicationForm && vacancy && (
        <ApplicationForm
          vacancy={vacancy}
          open={showApplicationForm}
          onClose={() => setShowApplicationForm(false)}
        />
      )}
    </div>
  );
}


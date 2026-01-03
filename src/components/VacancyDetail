import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { MapPin, Briefcase, DollarSign, Mail, Clock, ArrowLeft } from 'lucide-react';
import { usePageTitle } from '../hooks/usePageTitle';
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
  const { vacancyId } = useParams<{ vacancyId: string }>();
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
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Back Button */}
        <button
          onClick={() => navigate('/careers')}
          className="flex items-center gap-2 text-slate-600 hover:text-slate-900 mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Careers
        </button>

        {/* Vacancy Header */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 sm:p-8 mb-6">
          <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-4">{vacancy.title}</h1>
          
          <div className="flex flex-wrap gap-4 mb-6">
            {vacancy.location && (
              <div className="flex items-center gap-2 text-slate-600">
                <MapPin className="w-5 h-5" />
                <span>{vacancy.location}</span>
              </div>
            )}
            {vacancy.department && (
              <div className="flex items-center gap-2 text-slate-600">
                <Briefcase className="w-5 h-5" />
                <span>{vacancy.department}</span>
              </div>
            )}
            {vacancy.employment_type && (
              <div className="flex items-center gap-2 text-slate-600">
                <Clock className="w-5 h-5" />
                <span className="capitalize">{vacancy.employment_type}</span>
              </div>
            )}
            {vacancy.salary_range && (
              <div className="flex items-center gap-2 text-slate-600">
                <DollarSign className="w-5 h-5" />
                <span>{vacancy.salary_range}</span>
              </div>
            )}
          </div>

          <button
            onClick={() => setShowApplicationForm(true)}
            className="w-full sm:w-auto px-8 py-3 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors flex items-center justify-center gap-2"
          >
            <Mail className="w-5 h-5" />
            Apply Now
          </button>
        </div>

        {/* Vacancy Content */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 sm:p-8 space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 mb-4">Description</h2>
            <p className="text-slate-700 whitespace-pre-line">{vacancy.description}</p>
          </div>

          {vacancy.responsibilities && (
            <div>
              <h2 className="text-2xl font-bold text-slate-900 mb-4">Responsibilities</h2>
              <p className="text-slate-700 whitespace-pre-line">{vacancy.responsibilities}</p>
            </div>
          )}

          {vacancy.requirements && (
            <div>
              <h2 className="text-2xl font-bold text-slate-900 mb-4">Requirements</h2>
              <p className="text-slate-700 whitespace-pre-line">{vacancy.requirements}</p>
            </div>
          )}

          {vacancy.application_deadline && (
            <div className="bg-slate-50 rounded-lg p-4">
              <p className="text-sm text-slate-600">
                <strong>Application Deadline:</strong> {new Date(vacancy.application_deadline).toLocaleDateString()}
              </p>
            </div>
          )}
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


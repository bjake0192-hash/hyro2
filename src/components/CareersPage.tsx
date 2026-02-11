import { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { MapPin, Briefcase, DollarSign, Mail, Clock, Filter, X } from 'lucide-react';
import { usePageTitle } from '../hooks/usePageTitle';
import ApplicationForm from './ApplicationForm';
import { Vacancy } from './VacancyDetail';
import { createSlug } from '../lib/utils';

export default function CareersPage() {
  usePageTitle('Careers');
  const navigate = useNavigate();
  const [vacancies, setVacancies] = useState<Vacancy[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedVacancy, setSelectedVacancy] = useState<Vacancy | null>(null);
  const [showApplicationForm, setShowApplicationForm] = useState(false);
  const [selectedDepartment, setSelectedDepartment] = useState<string | null>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    fetchVacancies();
  }, []);

  const fetchVacancies = async () => {
    try {
      const { data, error } = await supabase
        .from('vacancies')
        .select('*')
        .eq('status', 'active')
        .order('created_at', { ascending: false });

      if (error) throw error;

      setVacancies(data || []);
    } catch (error) {
      console.error('Error fetching vacancies:', error);
    } finally {
      setLoading(false);
    }
  };

  // Get unique departments
  const departments = useMemo(() => {
    const depts = new Set<string>();
    vacancies.forEach(v => {
      if (v.department) {
        depts.add(v.department);
      }
    });
    return Array.from(depts).sort();
  }, [vacancies]);

  // Filter vacancies by department
  const filteredVacancies = useMemo(() => {
    if (!selectedDepartment) return vacancies;
    return vacancies.filter(v => v.department === selectedDepartment);
  }, [vacancies, selectedDepartment]);

  // Group vacancies by department
  const groupedVacancies = useMemo(() => {
    const grouped: { [key: string]: Vacancy[] } = {};
    filteredVacancies.forEach(vacancy => {
      const dept = vacancy.department || 'Other';
      if (!grouped[dept]) {
        grouped[dept] = [];
      }
      grouped[dept].push(vacancy);
    });
    return grouped;
  }, [filteredVacancies]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-4xl md:text-5xl font-bold text-slate-900 mb-4">Careers at Hyro</h1>
          <p className="text-xl text-slate-600 max-w-2xl mx-auto">
            Join our team and help shape the future of equipment sharing. We're looking for talented individuals who share our passion for innovation.
          </p>
        </div>

        {/* Department Filter */}
        {departments.length > 0 && (
          <div className="mb-8">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-2 text-slate-700 font-medium">
                <Filter className="w-5 h-5" />
                <span>Filter by Department:</span>
              </div>
              <button
                onClick={() => setSelectedDepartment(null)}
                className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                  selectedDepartment === null
                    ? 'bg-blue-600 text-white'
                    : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50'
                }`}
              >
                All ({vacancies.length})
              </button>
              {departments.map((dept) => (
                <button
                  key={dept}
                  onClick={() => setSelectedDepartment(dept)}
                  className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                    selectedDepartment === dept
                      ? 'bg-blue-600 text-white'
                      : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {dept} ({vacancies.filter(v => v.department === dept).length})
                </button>
              ))}
              {selectedDepartment && (
                <button
                  onClick={() => setSelectedDepartment(null)}
                  className="ml-auto px-3 py-2 text-slate-600 hover:text-slate-900 flex items-center gap-1"
                >
                  <X className="w-4 h-4" />
                  Clear filter
                </button>
              )}
            </div>
          </div>
        )}

        {/* Vacancies List */}
        {loading ? (
          <div className="text-center py-12">
            <p className="text-slate-600">Loading opportunities...</p>
          </div>
        ) : vacancies.length === 0 ? (
          <div className="text-center py-12">
            <Briefcase className="w-16 h-16 text-slate-400 mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-slate-900 mb-2">No Open Positions</h2>
            <p className="text-slate-600">
              We don't have any open positions at the moment, but we're always looking for great talent.
              Check back soon or send us your resume at{' '}
              <a href="mailto:careers@usehyro.com" className="text-blue-600 hover:underline">
                careers@usehyro.com
              </a>
            </p>
          </div>
        ) : filteredVacancies.length === 0 ? (
          <div className="text-center py-12">
            <Briefcase className="w-16 h-16 text-slate-400 mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-slate-900 mb-2">No Positions in Selected Department</h2>
            <p className="text-slate-600 mb-4">
              There are no open positions in the selected department.
            </p>
            <button
              onClick={() => setSelectedDepartment(null)}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              View All Positions
            </button>
          </div>
        ) : (
          <div className="space-y-8">
            {Object.entries(groupedVacancies).map(([department, deptVacancies]) => {
              const vacancies = deptVacancies as Vacancy[];
              return (
                <div key={department}>
                  <h2 className="text-2xl md:text-3xl font-bold text-slate-900 mb-6 flex items-center gap-3">
                    <Briefcase className="w-6 h-6 md:w-7 md:h-7 text-blue-600" />
                    {department}
                    <span className="text-lg md:text-xl font-normal text-slate-500">
                      ({vacancies.length} {vacancies.length === 1 ? 'position' : 'positions'})
                    </span>
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6 gap-4">
                    {vacancies.map((vacancy) => (
                    <div
                      key={vacancy.id}
                      onClick={() => navigate(`/vacancy/${createSlug(vacancy.title, vacancy.id)}`)}
                      className="group bg-white rounded-xl shadow-sm hover:shadow-md transition-all border border-slate-200 hover:border-blue-300 p-6 cursor-pointer"
                    >
                      <h3 className="text-lg font-bold text-slate-900 mb-2 line-clamp-2">{vacancy.title}</h3>
                      
                      <div className="flex-1 space-y-2 mb-4">
                        {vacancy.location && (
                          <div className="flex items-center gap-1.5 text-sm text-slate-600">
                            <MapPin className="w-4 h-4 flex-shrink-0" />
                            <span className="truncate">{vacancy.location}</span>
                          </div>
                        )}
                        {vacancy.salary_range && (
                          <div className="flex items-center gap-1.5 text-sm text-slate-600">
                            <DollarSign className="w-4 h-4 flex-shrink-0" />
                            <span className="truncate">{vacancy.salary_range}</span>
                          </div>
                        )}
                        
                        {vacancy.employment_type && (
                          <div className="flex items-center gap-1.5 text-sm text-slate-600">
                            <Clock className="w-4 h-4 flex-shrink-0" />
                            <span className="capitalize">{vacancy.employment_type}</span>
                          </div>
                        )}
                      </div>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/vacancy/${createSlug(vacancy.title, vacancy.id)}`);
                        }}
                        className="w-full mt-auto px-4 py-2 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors flex items-center justify-center gap-2 text-sm"
                      >
                        <Mail className="w-4 h-4" />
                        View Details
                      </button>
                    </div>
                  ))}
                </div>
              </div>
              );
            })}
          </div>
        )}

        {/* General Application CTA */}
        {vacancies.length > 0 && (
          <div className="mt-12 text-center">
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-8">
              <h2 className="text-2xl font-bold text-slate-900 mb-2">Don't see a role that fits?</h2>
              <p className="text-slate-600 mb-6">
                We're always interested in hearing from exceptional talent. Send us your resume and we'll keep you in mind for future opportunities.
              </p>
              <a
                href="mailto:careers@usehyro.com?subject=General Application"
                className="inline-flex items-center gap-2 px-6 py-3 bg-slate-900 text-white rounded-lg font-semibold hover:bg-slate-800 transition-colors"
              >
                <Mail className="w-5 h-5" />
                Send General Application
              </a>
            </div>
          </div>
        )}
      </div>

      {/* Application Form Modal */}
      {selectedVacancy && (
        <ApplicationForm
          vacancy={selectedVacancy}
          open={showApplicationForm}
          onClose={() => {
            setShowApplicationForm(false);
            setSelectedVacancy(null);
          }}
        />
      )}
    </div>
  );
}

import { useEffect, useState, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import { MapPin, Briefcase, DollarSign, Mail, Clock, Filter, X } from 'lucide-react';
import Lightbox from './Lightbox';

type Vacancy = {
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

export default function CareersPage() {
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
                      className="bg-white rounded-lg shadow-sm border border-slate-200 p-4 hover:shadow-md transition-shadow flex flex-col"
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
                        onClick={() => {
                          setSelectedVacancy(vacancy);
                          setShowApplicationForm(true);
                        }}
                        className="w-full mt-auto px-4 py-2 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors flex items-center justify-center gap-2 text-sm"
                      >
                        <Mail className="w-4 h-4" />
                        Apply Now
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

// Application Form Component
type ApplicationFormProps = {
  vacancy: Vacancy;
  open: boolean;
  onClose: () => void;
};

function ApplicationForm({ vacancy, open, onClose }: ApplicationFormProps) {
  const [formData, setFormData] = useState({
    applicant_name: '',
    applicant_email: '',
    applicant_phone: '',
    cover_letter: '',
    resume_url: '',
  });
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [uploadingResume, setUploadingResume] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setUploadingResume(true);

    try {
      let resumeUrl = formData.resume_url || null;

      // Upload resume file if provided
      if (resumeFile) {
        const fileExt = resumeFile.name.split('.').pop();
        const sanitizedName = formData.applicant_name.toLowerCase().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-');
        const fileName = `resumes/${vacancy.id}/${Date.now()}-${sanitizedName}.${fileExt}`;
        
        try {
          const { error: uploadError } = await supabase.storage
            .from('business-assets')
            .upload(fileName, resumeFile, {
              cacheControl: '3600',
              upsert: false
            });

          if (uploadError) {
            console.error('Resume upload error:', uploadError);
            // Try creating the resumes folder structure if it doesn't exist
            if (uploadError.message?.includes('not found') || uploadError.message?.includes('Bucket')) {
              throw new Error('Storage bucket not configured. Please contact support.');
            }
            throw new Error(`Failed to upload resume: ${uploadError.message}`);
          }

          const { data: { publicUrl } } = supabase.storage
            .from('business-assets')
            .getPublicUrl(fileName);

          resumeUrl = publicUrl;
        } catch (uploadErr: any) {
          console.error('Resume upload error:', uploadErr);
          throw new Error(`Failed to upload resume: ${uploadErr.message || 'Unknown error'}`);
        }
      }

      const { error } = await supabase
        .from('applications')
        .insert({
          vacancy_id: vacancy.id,
          applicant_name: formData.applicant_name,
          applicant_email: formData.applicant_email,
          applicant_phone: formData.applicant_phone || null,
          cover_letter: formData.cover_letter,
          resume_url: resumeUrl,
        });

      if (error) throw error;

      setSubmitted(true);
      // Don't auto-close - let user close manually
    } catch (error: any) {
      console.error('Error submitting application:', error);
      alert(`Failed to submit application: ${error?.message || 'Unknown error'}`);
    } finally {
      setSubmitting(false);
      setUploadingResume(false);
    }
  };

  return (
    <Lightbox
      title={`Apply for ${vacancy.title}`}
      open={open}
      onClose={onClose}
    >
      <div className="space-y-6">
        {/* Job Description */}
        <div className="bg-slate-50 rounded-lg p-4 space-y-3">
          <h3 className="font-semibold text-slate-900">Job Details</h3>
          <div className="space-y-2 text-sm text-slate-700">
            {vacancy.location && (
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4" />
                <span>{vacancy.location}</span>
              </div>
            )}
            {vacancy.department && (
              <div className="flex items-center gap-2">
                <Briefcase className="w-4 h-4" />
                <span>{vacancy.department}</span>
              </div>
            )}
            {vacancy.employment_type && (
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4" />
                <span className="capitalize">{vacancy.employment_type}</span>
              </div>
            )}
            {vacancy.salary_range && (
              <div className="flex items-center gap-2">
                <DollarSign className="w-4 h-4" />
                <span>{vacancy.salary_range}</span>
              </div>
            )}
          </div>
        </div>

        {/* Full Description */}
        <div className="prose prose-slate max-w-none">
          <h4 className="font-semibold text-slate-900 mb-2">Description</h4>
          <p className="text-slate-700 whitespace-pre-line text-sm mb-4">{vacancy.description}</p>

          {vacancy.responsibilities && (
            <div className="mb-4">
              <h4 className="font-semibold text-slate-900 mb-2">Responsibilities</h4>
              <p className="text-slate-700 whitespace-pre-line text-sm">{vacancy.responsibilities}</p>
            </div>
          )}

          {vacancy.requirements && (
            <div className="mb-4">
              <h4 className="font-semibold text-slate-900 mb-2">Requirements</h4>
              <p className="text-slate-700 whitespace-pre-line text-sm">{vacancy.requirements}</p>
            </div>
          )}
        </div>

        {/* Application Form */}
        {submitted ? (
          <div className="text-center py-8">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h3 className="text-xl font-bold text-slate-900 mb-2">Application Submitted!</h3>
            <p className="text-slate-600 mb-4">Thank you for your interest. We'll be in touch soon.</p>
            <button
              type="button"
              onClick={() => {
                onClose();
                setSubmitted(false);
                setFormData({
                  applicant_name: '',
                  applicant_email: '',
                  applicant_phone: '',
                  cover_letter: '',
                  resume_url: '',
                });
                setResumeFile(null);
              }}
              className="px-6 py-2 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors"
            >
              Close
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Full Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.applicant_name}
                onChange={(e) => setFormData({ ...formData, applicant_name: e.target.value })}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="John Doe"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Email <span className="text-red-500">*</span>
              </label>
              <input
                type="email"
                required
                value={formData.applicant_email}
                onChange={(e) => setFormData({ ...formData, applicant_email: e.target.value })}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="john.doe@example.com"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Phone Number
              </label>
              <input
                type="tel"
                value={formData.applicant_phone}
                onChange={(e) => setFormData({ ...formData, applicant_phone: e.target.value })}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="+44 123 456 7890"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Resume (optional)
              </label>
              <div className="space-y-2">
                <input
                  type="file"
                  accept=".pdf,.doc,.docx"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setResumeFile(file);
                      // Clear manual URL if file is selected
                      setFormData({ ...formData, resume_url: '' });
                    }
                  }}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                />
                {resumeFile && (
                  <div className="text-sm text-slate-600">
                    Selected: {resumeFile.name} ({(resumeFile.size / 1024).toFixed(1)} KB)
                  </div>
                )}
                {!resumeFile && (
                  <div className="text-xs text-slate-500">
                    Or provide a URL:
                    <input
                      type="url"
                      value={formData.resume_url}
                      onChange={(e) => setFormData({ ...formData, resume_url: e.target.value })}
                      className="w-full mt-1 px-3 py-1.5 border border-slate-300 rounded-lg text-sm"
                      placeholder="https://linkedin.com/in/johndoe or Google Drive link"
                    />
                  </div>
                )}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Cover Letter <span className="text-red-500">*</span>
              </label>
              <textarea
                required
                value={formData.cover_letter}
                onChange={(e) => setFormData({ ...formData, cover_letter: e.target.value })}
                rows={6}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="Tell us why you're interested in this position and what makes you a great fit..."
              />
            </div>

            <div className="flex gap-3 pt-4">
              <button
                type="submit"
                disabled={submitting || uploadingResume}
                className="flex-1 px-6 py-3 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {uploadingResume ? 'Uploading Resume...' : submitting ? 'Submitting...' : 'Submit Application'}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-3 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>
    </Lightbox>
  );
}

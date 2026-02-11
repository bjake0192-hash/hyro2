import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { MapPin, Briefcase, DollarSign, Clock } from 'lucide-react';
import Lightbox from './Lightbox';
import { Vacancy } from './VacancyDetail';

type ApplicationFormProps = {
  vacancy: Vacancy;
  open: boolean;
  onClose: () => void;
};

export default function ApplicationForm({ vacancy, open, onClose }: ApplicationFormProps) {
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


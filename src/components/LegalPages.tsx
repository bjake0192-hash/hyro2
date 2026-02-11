import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useEffect } from 'react';
import { usePageTitle } from '../hooks/usePageTitle';

export function TermsPage() {
  const navigate = useNavigate();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  
  usePageTitle('Terms & Conditions');

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <button
          onClick={() => navigate('/')}
          className="flex items-center text-blue-600 hover:text-blue-700 mb-8 transition-colors"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Home
        </button>

        <div className="bg-white rounded-xl shadow-sm p-8">
          <h1 className="text-4xl font-bold text-slate-900 mb-2">Terms & Conditions</h1>
          <p className="text-slate-500 mb-8">Last updated: {new Date().toLocaleDateString()}</p>

          <div className="prose prose-slate max-w-none">
            <h2 className="text-2xl font-bold text-slate-900 mt-8 mb-4">1. Agreement to Terms</h2>
            <p className="text-slate-700 mb-4">
              By accessing and using this equipment hire platform, you accept and agree to be bound by the terms and provision of this agreement. If you do not agree to abide by these terms, please do not use this service.
            </p>

            <h2 className="text-2xl font-bold text-slate-900 mt-8 mb-4">2. Use License</h2>
            <p className="text-slate-700 mb-4">
              Permission is granted to temporarily access the platform for personal, non-commercial transitory viewing only. This license shall automatically terminate if you violate any of these restrictions.
            </p>

            <h2 className="text-2xl font-bold text-slate-900 mt-8 mb-4">3. User Responsibilities</h2>
            <p className="text-slate-700 mb-4">
              Users are responsible for:
            </p>
            <ul className="list-disc pl-6 mb-4 text-slate-700">
              <li>Providing accurate and complete information</li>
              <li>Maintaining the security of their account</li>
              <li>All activities that occur under their account</li>
              <li>Complying with all applicable laws and regulations</li>
              <li>Proper use and care of rented equipment</li>
            </ul>

            <h2 className="text-2xl font-bold text-slate-900 mt-8 mb-4">4. Equipment Rental Terms</h2>
            <p className="text-slate-700 mb-4">
              Renters agree to:
            </p>
            <ul className="list-disc pl-6 mb-4 text-slate-700">
              <li>Use equipment only for its intended purpose</li>
              <li>Return equipment in the same condition as received</li>
              <li>Pay for any damage or loss of equipment</li>
              <li>Adhere to the agreed rental period</li>
              <li>Follow all safety guidelines provided by the owner</li>
            </ul>

            <h2 className="text-2xl font-bold text-slate-900 mt-8 mb-4">5. Owner Responsibilities</h2>
            <p className="text-slate-700 mb-4">
              Equipment owners agree to:
            </p>
            <ul className="list-disc pl-6 mb-4 text-slate-700">
              <li>Provide accurate descriptions of equipment</li>
              <li>Ensure equipment is in safe working condition</li>
              <li>Provide necessary safety instructions and documentation</li>
              <li>Honor confirmed bookings</li>
              <li>Maintain appropriate insurance coverage</li>
            </ul>

            <h2 className="text-2xl font-bold text-slate-900 mt-8 mb-4">6. Payment Terms</h2>
            <p className="text-slate-700 mb-4">
              All payments are processed securely through our platform. Renters are charged at the time of booking confirmation. Owners receive payment after successful completion of the rental period, subject to our service fees.
            </p>

            <h2 className="text-2xl font-bold text-slate-900 mt-8 mb-4">7. Cancellation Policy</h2>
            <p className="text-slate-700 mb-4">
              Cancellations must be made in accordance with the specific listing's cancellation policy. Refunds, if applicable, will be processed according to the terms set by the equipment owner.
            </p>

            <h2 className="text-2xl font-bold text-slate-900 mt-8 mb-4">8. Liability and Insurance</h2>
            <p className="text-slate-700 mb-4">
              The platform acts as a marketplace connecting equipment owners and renters. We are not responsible for the condition, safety, or legality of equipment listed. Users are encouraged to obtain appropriate insurance coverage for their transactions.
            </p>

            <h2 className="text-2xl font-bold text-slate-900 mt-8 mb-4">9. Dispute Resolution</h2>
            <p className="text-slate-700 mb-4">
              In the event of disputes between users, the platform will make reasonable efforts to facilitate resolution. However, the platform is not liable for disputes arising from rental agreements.
            </p>

            <h2 className="text-2xl font-bold text-slate-900 mt-8 mb-4">10. Modifications to Terms</h2>
            <p className="text-slate-700 mb-4">
              We reserve the right to modify these terms at any time. Users will be notified of significant changes, and continued use of the platform constitutes acceptance of modified terms.
            </p>

            <h2 className="text-2xl font-bold text-slate-900 mt-8 mb-4">11. Contact Information</h2>
            <p className="text-slate-700 mb-4">
              For questions about these Terms & Conditions, please contact us through the platform's support system.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function PrivacyPage() {
  const navigate = useNavigate();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  
  usePageTitle('Privacy Policy');

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <button
          onClick={() => navigate('/')}
          className="flex items-center text-blue-600 hover:text-blue-700 mb-8 transition-colors"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Home
        </button>

        <div className="bg-white rounded-xl shadow-sm p-8">
          <h1 className="text-4xl font-bold text-slate-900 mb-2">Privacy Policy</h1>
          <p className="text-slate-500 mb-8">Last updated: {new Date().toLocaleDateString()}</p>

          <div className="prose prose-slate max-w-none">
            <h2 className="text-2xl font-bold text-slate-900 mt-8 mb-4">1. Information We Collect</h2>
            <p className="text-slate-700 mb-4">
              We collect information you provide directly to us, including:
            </p>
            <ul className="list-disc pl-6 mb-4 text-slate-700">
              <li>Account information (name, email, phone number)</li>
              <li>Profile information (business details, addresses)</li>
              <li>Payment information (processed securely through third-party providers)</li>
              <li>Communication data (messages, reviews, ratings)</li>
              <li>Equipment listings and booking information</li>
            </ul>

            <h2 className="text-2xl font-bold text-slate-900 mt-8 mb-4">2. How We Use Your Information</h2>
            <p className="text-slate-700 mb-4">
              We use the information we collect to:
            </p>
            <ul className="list-disc pl-6 mb-4 text-slate-700">
              <li>Provide, maintain, and improve our services</li>
              <li>Process transactions and send related information</li>
              <li>Send you technical notices and support messages</li>
              <li>Respond to your comments and questions</li>
              <li>Facilitate communication between users</li>
              <li>Detect, prevent, and address technical issues or fraud</li>
            </ul>

            <h2 className="text-2xl font-bold text-slate-900 mt-8 mb-4">3. Information Sharing</h2>
            <p className="text-slate-700 mb-4">
              We may share your information:
            </p>
            <ul className="list-disc pl-6 mb-4 text-slate-700">
              <li>With other users as necessary to facilitate bookings</li>
              <li>With service providers who perform services on our behalf</li>
              <li>To comply with legal obligations</li>
              <li>With your consent or at your direction</li>
            </ul>
            <p className="text-slate-700 mb-4">
              We do not sell your personal information to third parties.
            </p>

            <h2 className="text-2xl font-bold text-slate-900 mt-8 mb-4">4. Data Security</h2>
            <p className="text-slate-700 mb-4">
              We implement appropriate technical and organizational measures to protect your personal information. However, no method of transmission over the Internet is 100% secure, and we cannot guarantee absolute security.
            </p>

            <h2 className="text-2xl font-bold text-slate-900 mt-8 mb-4">5. Data Retention</h2>
            <p className="text-slate-700 mb-4">
              We retain your information for as long as your account is active or as needed to provide you services. We will retain and use your information as necessary to comply with legal obligations, resolve disputes, and enforce our agreements.
            </p>

            <h2 className="text-2xl font-bold text-slate-900 mt-8 mb-4">6. Your Rights</h2>
            <p className="text-slate-700 mb-4">
              You have the right to:
            </p>
            <ul className="list-disc pl-6 mb-4 text-slate-700">
              <li>Access your personal information</li>
              <li>Correct inaccurate information</li>
              <li>Request deletion of your information</li>
              <li>Object to processing of your information</li>
              <li>Export your data</li>
            </ul>

            <h2 className="text-2xl font-bold text-slate-900 mt-8 mb-4">7. Cookies and Tracking</h2>
            <p className="text-slate-700 mb-4">
              We use cookies and similar tracking technologies to track activity on our platform and hold certain information. You can instruct your browser to refuse all cookies or to indicate when a cookie is being sent.
            </p>

            <h2 className="text-2xl font-bold text-slate-900 mt-8 mb-4">8. Children's Privacy</h2>
            <p className="text-slate-700 mb-4">
              Our service is not intended for users under 18 years of age. We do not knowingly collect information from children under 18.
            </p>

            <h2 className="text-2xl font-bold text-slate-900 mt-8 mb-4">9. Changes to Privacy Policy</h2>
            <p className="text-slate-700 mb-4">
              We may update our Privacy Policy from time to time. We will notify you of any changes by posting the new Privacy Policy on this page and updating the "Last updated" date.
            </p>

            <h2 className="text-2xl font-bold text-slate-900 mt-8 mb-4">10. Contact Us</h2>
            <p className="text-slate-700 mb-4">
              If you have questions about this Privacy Policy, please contact us through the platform's support system.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function CookiePolicyPage() {
  const navigate = useNavigate();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  
  usePageTitle('Cookie Policy');

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <button
          onClick={() => navigate('/')}
          className="flex items-center text-blue-600 hover:text-blue-700 mb-8 transition-colors"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Home
        </button>

        <div className="bg-white rounded-xl shadow-sm p-8">
          <h1 className="text-4xl font-bold text-slate-900 mb-2">Cookie Policy</h1>
          <p className="text-slate-500 mb-8">Last updated: {new Date().toLocaleDateString()}</p>

          <div className="prose prose-slate max-w-none">
            <h2 className="text-2xl font-bold text-slate-900 mt-8 mb-4">1. What Are Cookies</h2>
            <p className="text-slate-700 mb-4">
              Cookies are small text files that are placed on your device when you visit our platform. They help us provide you with a better experience by remembering your preferences and understanding how you use our service.
            </p>

            <h2 className="text-2xl font-bold text-slate-900 mt-8 mb-4">2. Types of Cookies We Use</h2>

            <h3 className="text-xl font-semibold text-slate-900 mt-6 mb-3">Essential Cookies</h3>
            <p className="text-slate-700 mb-4">
              These cookies are necessary for the platform to function properly. They enable core functionality such as security, authentication, and accessibility features.
            </p>

            <h3 className="text-xl font-semibold text-slate-900 mt-6 mb-3">Performance Cookies</h3>
            <p className="text-slate-700 mb-4">
              These cookies help us understand how visitors interact with our platform by collecting and reporting information anonymously. This helps us improve the platform's functionality.
            </p>

            <h3 className="text-xl font-semibold text-slate-900 mt-6 mb-3">Functional Cookies</h3>
            <p className="text-slate-700 mb-4">
              These cookies enable the platform to provide enhanced functionality and personalization, such as remembering your preferences and choices.
            </p>

            <h2 className="text-2xl font-bold text-slate-900 mt-8 mb-4">3. Managing Cookies</h2>
            <p className="text-slate-700 mb-4">
              Most web browsers allow you to control cookies through their settings. However, if you disable cookies, some features of our platform may not function properly.
            </p>

            <h2 className="text-2xl font-bold text-slate-900 mt-8 mb-4">4. Third-Party Cookies</h2>
            <p className="text-slate-700 mb-4">
              We may use third-party services that also use cookies. These services include payment processors and analytics providers. These third parties have their own privacy policies.
            </p>

            <h2 className="text-2xl font-bold text-slate-900 mt-8 mb-4">5. Updates to This Policy</h2>
            <p className="text-slate-700 mb-4">
              We may update this Cookie Policy from time to time. Any changes will be posted on this page with an updated revision date.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AcceptableUsePage() {
  const navigate = useNavigate();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  
  usePageTitle('Acceptable Use Policy');

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <button
          onClick={() => navigate('/')}
          className="flex items-center text-blue-600 hover:text-blue-700 mb-8 transition-colors"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Home
        </button>

        <div className="bg-white rounded-xl shadow-sm p-8">
          <h1 className="text-4xl font-bold text-slate-900 mb-2">Acceptable Use Policy</h1>
          <p className="text-slate-500 mb-8">Last updated: {new Date().toLocaleDateString()}</p>

          <div className="prose prose-slate max-w-none">
            <h2 className="text-2xl font-bold text-slate-900 mt-8 mb-4">1. Purpose</h2>
            <p className="text-slate-700 mb-4">
              This Acceptable Use Policy outlines the acceptable use of our equipment hire platform. By using our platform, you agree to comply with this policy.
            </p>

            <h2 className="text-2xl font-bold text-slate-900 mt-8 mb-4">2. Prohibited Activities</h2>
            <p className="text-slate-700 mb-4">
              You may not use our platform to:
            </p>
            <ul className="list-disc pl-6 mb-4 text-slate-700">
              <li>Violate any applicable laws or regulations</li>
              <li>Infringe on intellectual property rights</li>
              <li>Post false, misleading, or fraudulent content</li>
              <li>Harass, threaten, or abuse other users</li>
              <li>Transmit malware, viruses, or harmful code</li>
              <li>Attempt to gain unauthorized access to the platform</li>
              <li>Interfere with or disrupt the platform's operation</li>
              <li>Scrape or data mine without permission</li>
              <li>Rent equipment for illegal purposes</li>
              <li>Provide false identification or contact information</li>
            </ul>

            <h2 className="text-2xl font-bold text-slate-900 mt-8 mb-4">3. Listing Requirements</h2>
            <p className="text-slate-700 mb-4">
              Equipment listings must:
            </p>
            <ul className="list-disc pl-6 mb-4 text-slate-700">
              <li>Accurately describe the equipment</li>
              <li>Include current, high-quality photos</li>
              <li>Provide honest condition assessments</li>
              <li>List all known defects or limitations</li>
              <li>Comply with all applicable safety regulations</li>
              <li>Not include prohibited or illegal items</li>
            </ul>

            <h2 className="text-2xl font-bold text-slate-900 mt-8 mb-4">4. User Conduct</h2>
            <p className="text-slate-700 mb-4">
              Users are expected to:
            </p>
            <ul className="list-disc pl-6 mb-4 text-slate-700">
              <li>Treat other users with respect</li>
              <li>Communicate honestly and professionally</li>
              <li>Honor booking commitments</li>
              <li>Report suspicious activity or policy violations</li>
              <li>Resolve disputes in good faith</li>
            </ul>

            <h2 className="text-2xl font-bold text-slate-900 mt-8 mb-4">5. Content Standards</h2>
            <p className="text-slate-700 mb-4">
              All user-generated content must be:
            </p>
            <ul className="list-disc pl-6 mb-4 text-slate-700">
              <li>Appropriate for a professional audience</li>
              <li>Free from offensive, discriminatory, or hateful material</li>
              <li>Truthful and not misleading</li>
              <li>Relevant to equipment rental transactions</li>
            </ul>

            <h2 className="text-2xl font-bold text-slate-900 mt-8 mb-4">6. Enforcement</h2>
            <p className="text-slate-700 mb-4">
              Violations of this policy may result in:
            </p>
            <ul className="list-disc pl-6 mb-4 text-slate-700">
              <li>Removal of listings or content</li>
              <li>Suspension of account privileges</li>
              <li>Permanent account termination</li>
              <li>Legal action if necessary</li>
            </ul>

            <h2 className="text-2xl font-bold text-slate-900 mt-8 mb-4">7. Reporting Violations</h2>
            <p className="text-slate-700 mb-4">
              If you encounter content or behavior that violates this policy, please report it through our platform's support system. We review all reports and take appropriate action.
            </p>

            <h2 className="text-2xl font-bold text-slate-900 mt-8 mb-4">8. Updates to This Policy</h2>
            <p className="text-slate-700 mb-4">
              We reserve the right to modify this Acceptable Use Policy at any time. Continued use of the platform after changes constitutes acceptance of the updated policy.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

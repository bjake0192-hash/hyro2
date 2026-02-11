import React, { useState } from 'react';
import { Handshake, ArrowRight, Mail, Building2, Users, TrendingUp, Shield, Zap, CheckCircle2, Globe, Award, Target } from 'lucide-react';
import { usePageTitle } from '../hooks/usePageTitle';

export default function PartnersPage() {
  usePageTitle('Partners');
  const [formData, setFormData] = useState({
    companyName: '',
    contactName: '',
    email: '',
    phone: '',
    serviceType: '',
    website: '',
    message: '',
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Handle form submission - could send email or create a database entry
    alert('Thank you for your interest! We will contact you soon.');
    setFormData({
      companyName: '',
      contactName: '',
      email: '',
      phone: '',
      serviceType: '',
      website: '',
      message: '',
    });
  };

  const benefits = [
    {
      icon: Users,
      title: 'Access to Our Client Base',
      description: 'Reach thousands of equipment rental clients actively seeking services.',
    },
    {
      icon: TrendingUp,
      title: 'Increased Visibility',
      description: 'Get featured in our partner directory and receive referrals from our platform.',
    },
    {
      icon: Shield,
      title: 'Trusted Partnership',
      description: 'Build credibility through association with Hyro\'s trusted brand.',
    },
    {
      icon: Zap,
      title: 'Easy Integration',
      description: 'Simple onboarding process with dedicated partner support.',
    },
    {
      icon: Globe,
      title: 'Market Expansion',
      description: 'Access new markets and customer segments through our platform.',
    },
    {
      icon: Award,
      title: 'Recognition',
      description: 'Get featured as a preferred partner and build your reputation.',
    },
  ];

  const serviceTypes = [
    'Equipment Maintenance & Repair',
    'Transportation & Logistics',
    'Insurance Services',
    'Equipment Inspection',
    'Training & Certification',
    'Equipment Storage',
    'Legal & Compliance',
    'Financial Services',
    'Other',
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Hero Section */}
      <section className="relative bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-white py-12 sm:py-16 overflow-hidden">
        {/* Subtle luxury background */}
        <div className="absolute inset-0">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(120,119,198,0.1),transparent_50%)]"></div>
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_80%,rgba(59,130,246,0.08),transparent_50%)]"></div>
          <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent"></div>
        </div>
        <div className="relative max-w-6xl mx-auto px-6 sm:px-8 lg:px-12">
          <div className="max-w-4xl">
            <div className="mb-6">
              <div className="inline-flex items-center gap-3 px-4 py-2 bg-white/5 backdrop-blur-sm border border-white/10 rounded-full">
                <div className="w-1.5 h-1.5 rounded-full bg-amber-400"></div>
                <span className="text-xs font-medium tracking-[0.1em] uppercase text-slate-300">Partner Opportunity</span>
              </div>
            </div>
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-light mb-6 leading-[1.1] tracking-tight text-white">
              Partner with the Future of
              <span className="block mt-2 font-normal bg-gradient-to-r from-white via-slate-100 to-white bg-clip-text text-transparent">
                Equipment Sharing
              </span>
            </h1>
            <p className="text-lg text-slate-400 mb-8 max-w-2xl leading-relaxed font-light tracking-wide">
              Join our network of trusted service providers and grow your business by serving our equipment rental community.
            </p>
            <div className="flex flex-col sm:flex-row items-start gap-4">
              <a
                href="#contact"
                className="group px-6 py-3 bg-white text-slate-950 rounded-lg font-medium text-sm hover:bg-slate-100 transition-all duration-500 flex items-center gap-2 tracking-wide"
              >
                <span>Become a Partner</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform duration-500" />
              </a>
              <a
                href="#benefits"
                className="px-6 py-3 border border-white/20 text-white rounded-lg font-medium text-sm hover:bg-white/5 hover:border-white/30 transition-all duration-500 backdrop-blur-sm tracking-wide"
              >
                Learn More
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Section - Compact Presentation */}
      <section className="py-8 sm:py-12 bg-white relative border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 md:gap-12">
            <div className="text-center">
              <div className="inline-flex items-center justify-center w-10 h-10 mb-3">
                <div className="w-full h-full rounded-full border-2 border-slate-300 flex items-center justify-center">
                  <Users className="w-5 h-5 text-slate-700" />
                </div>
              </div>
              <div className="text-2xl sm:text-3xl md:text-4xl font-light text-slate-900 mb-2 leading-none tracking-tight">500+</div>
              <div className="text-[10px] sm:text-xs text-slate-500 font-medium uppercase tracking-[0.15em]">Active Users</div>
            </div>
            <div className="text-center">
              <div className="inline-flex items-center justify-center w-10 h-10 mb-3">
                <div className="w-full h-full rounded-full border-2 border-slate-300 flex items-center justify-center">
                  <Building2 className="w-5 h-5 text-slate-700" />
                </div>
              </div>
              <div className="text-2xl sm:text-3xl md:text-4xl font-light text-slate-900 mb-2 leading-none tracking-tight">50+</div>
              <div className="text-[10px] sm:text-xs text-slate-500 font-medium uppercase tracking-[0.15em]">Vendors</div>
            </div>
            <div className="text-center">
              <div className="inline-flex items-center justify-center w-10 h-10 mb-3">
                <div className="w-full h-full rounded-full border-2 border-slate-300 flex items-center justify-center">
                  <Handshake className="w-5 h-5 text-slate-700" />
                </div>
              </div>
              <div className="text-2xl sm:text-3xl md:text-4xl font-light text-slate-900 mb-2 leading-none tracking-tight">25+</div>
              <div className="text-[10px] sm:text-xs text-slate-500 font-medium uppercase tracking-[0.15em]">Partners</div>
            </div>
            <div className="text-center">
              <div className="inline-flex items-center justify-center w-10 h-10 mb-3">
                <div className="w-full h-full rounded-full border-2 border-slate-300 flex items-center justify-center">
                  <CheckCircle2 className="w-5 h-5 text-slate-700" />
                </div>
              </div>
              <div className="text-2xl sm:text-3xl md:text-4xl font-light text-slate-900 mb-2 leading-none tracking-tight">95%</div>
              <div className="text-[10px] sm:text-xs text-slate-500 font-medium uppercase tracking-[0.15em]">Satisfaction Rate</div>
            </div>
          </div>
        </div>
      </section>

      {/* Benefits Section - Compact Grid */}
      <section id="benefits" className="py-12 sm:py-16 bg-white relative">
        <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12">
          <div className="mb-12 text-center max-w-3xl mx-auto">
            <div className="inline-flex items-center gap-2 mb-6">
              <div className="w-px h-6 bg-slate-300"></div>
              <span className="text-[10px] sm:text-xs font-medium text-slate-500 uppercase tracking-[0.2em]">Partnership Benefits</span>
              <div className="w-px h-6 bg-slate-300"></div>
            </div>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-light text-slate-900 mb-6 leading-[1.1] tracking-tight">
              Why Partner with <span className="font-normal">Hyro</span>
            </h2>
            <p className="text-base sm:text-lg text-slate-600 leading-relaxed font-light tracking-wide">
              Join a growing ecosystem of service providers helping equipment rental clients succeed.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">
            {benefits.map((benefit, index) => {
              const IconComponent = benefit.icon;
              return (
                <div key={index} className="group border-t border-slate-200 pt-8 pb-6 hover:border-slate-300 transition-colors duration-500">
                  <div className="w-10 h-10 mb-6 flex items-center justify-center">
                    <div className="w-full h-full rounded-full border border-slate-300 flex items-center justify-center group-hover:border-slate-400 transition-colors">
                      <IconComponent className="w-5 h-5 text-slate-600" />
                    </div>
                  </div>
                  <h3 className="text-xl font-light text-slate-900 mb-3 leading-tight tracking-tight">{benefit.title}</h3>
                  <p className="text-slate-600 leading-relaxed text-sm font-light">
                    {benefit.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="py-12 sm:py-16 bg-slate-50 relative border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12">
          <div className="mb-12 text-center max-w-3xl mx-auto">
            <div className="inline-flex items-center gap-2 mb-6">
              <div className="w-px h-6 bg-slate-300"></div>
              <span className="text-[10px] sm:text-xs font-medium text-slate-500 uppercase tracking-[0.2em]">Partnership Process</span>
              <div className="w-px h-6 bg-slate-300"></div>
            </div>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-light text-slate-900 mb-6 leading-[1.1] tracking-tight">
              How Partnership <span className="font-normal">Works</span>
            </h2>
            <p className="text-base sm:text-lg text-slate-600 leading-relaxed font-light tracking-wide">
              Simple steps to start partnering with Hyro and serving our clients.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">
            {[
              {
                step: '01',
                title: 'Apply',
                description: 'Fill out our partnership application form with your business details and services.',
              },
              {
                step: '02',
                title: 'Review',
                description: 'Our team reviews your application and verifies your credentials and service quality.',
              },
              {
                step: '03',
                title: 'Partner',
                description: 'Once approved, get listed in our partner directory and start receiving referrals.',
              },
            ].map((item, index) => (
              <div key={index} className="group border-t border-slate-200 pt-8 pb-6 hover:border-slate-300 transition-colors duration-500">
                <div className="text-5xl font-light text-slate-300 mb-4 leading-none tracking-tight">{item.step}</div>
                <h3 className="text-xl font-light text-slate-900 mb-3 leading-tight tracking-tight">{item.title}</h3>
                <p className="text-slate-600 leading-relaxed text-sm font-light">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Contact Form Section */}
      <section id="contact" className="py-12 sm:py-16 bg-white relative">
        <div className="max-w-5xl mx-auto px-6 sm:px-8 lg:px-12">
          <div className="mb-10 text-center max-w-3xl mx-auto">
            <div className="inline-flex items-center gap-2 mb-6">
              <div className="w-px h-6 bg-slate-300"></div>
              <span className="text-[10px] sm:text-xs font-medium text-slate-500 uppercase tracking-[0.2em]">Get Started</span>
              <div className="w-px h-6 bg-slate-300"></div>
            </div>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-light text-slate-900 mb-6 leading-[1.1] tracking-tight">
              Become a <span className="font-normal">Partner</span>
            </h2>
            <p className="text-base sm:text-lg text-slate-600 leading-relaxed font-light tracking-wide">
              Fill out the form below and our partnership team will get in touch with you.
            </p>
          </div>

          <div className="bg-white border-t border-slate-200 pt-8">
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label htmlFor="companyName" className="block text-[10px] font-medium text-slate-500 uppercase tracking-[0.1em] mb-2">
                    Company Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    id="companyName"
                    required
                    value={formData.companyName}
                    onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                    className="w-full px-3 py-2 border-b border-slate-300 focus:border-slate-900 bg-transparent text-slate-900 text-sm font-light focus:outline-none transition-colors"
                    placeholder="Your company name"
                  />
                </div>

                <div>
                  <label htmlFor="contactName" className="block text-[10px] font-medium text-slate-500 uppercase tracking-[0.1em] mb-2">
                    Contact Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    id="contactName"
                    required
                    value={formData.contactName}
                    onChange={(e) => setFormData({ ...formData, contactName: e.target.value })}
                    className="w-full px-3 py-2 border-b border-slate-300 focus:border-slate-900 bg-transparent text-slate-900 text-sm font-light focus:outline-none transition-colors"
                    placeholder="Your name"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label htmlFor="email" className="block text-[10px] font-medium text-slate-500 uppercase tracking-[0.1em] mb-2">
                    Email Address <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    id="email"
                    required
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full px-3 py-2 border-b border-slate-300 focus:border-slate-900 bg-transparent text-slate-900 text-sm font-light focus:outline-none transition-colors"
                    placeholder="your@email.com"
                  />
                </div>

                <div>
                  <label htmlFor="phone" className="block text-[10px] font-medium text-slate-500 uppercase tracking-[0.1em] mb-2">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    id="phone"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full px-3 py-2 border-b border-slate-300 focus:border-slate-900 bg-transparent text-slate-900 text-sm font-light focus:outline-none transition-colors"
                    placeholder="+44 123 456 7890"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="serviceType" className="block text-[10px] font-medium text-slate-500 uppercase tracking-[0.1em] mb-2">
                  Service Type <span className="text-red-500">*</span>
                </label>
                <select
                  id="serviceType"
                  required
                  value={formData.serviceType}
                  onChange={(e) => setFormData({ ...formData, serviceType: e.target.value })}
                  className="w-full px-3 py-2 border-b border-slate-300 focus:border-slate-900 bg-transparent text-slate-900 text-sm font-light focus:outline-none transition-colors"
                >
                  <option value="">Select a service type</option>
                  {serviceTypes.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="website" className="block text-[10px] font-medium text-slate-500 uppercase tracking-[0.1em] mb-2">
                  Website
                </label>
                <input
                  type="url"
                  id="website"
                  value={formData.website}
                  onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                  className="w-full px-3 py-2 border-b border-slate-300 focus:border-slate-900 bg-transparent text-slate-900 text-sm font-light focus:outline-none transition-colors"
                  placeholder="https://yourwebsite.com"
                />
              </div>

              <div>
                <label htmlFor="message" className="block text-[10px] font-medium text-slate-500 uppercase tracking-[0.1em] mb-2">
                  Tell us about your services <span className="text-red-500">*</span>
                </label>
                <textarea
                  id="message"
                  required
                  rows={4}
                  value={formData.message}
                  onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                  className="w-full px-3 py-2 border-b border-slate-300 focus:border-slate-900 bg-transparent text-slate-900 resize-none text-sm font-light focus:outline-none transition-colors"
                  placeholder="Describe your services and how they can benefit our clients..."
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="group px-6 py-3 bg-slate-950 text-white rounded-lg font-medium text-sm hover:bg-slate-900 transition-all duration-500 flex items-center gap-2 tracking-wide"
                >
                  <span>Submit Application</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform duration-500" />
                </button>
              </div>
            </form>
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section className="py-12 sm:py-16 bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-white relative overflow-hidden border-t border-slate-800">
        <div className="absolute inset-0">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(120,119,198,0.08),transparent_50%)]"></div>
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_80%,rgba(59,130,246,0.06),transparent_50%)]"></div>
          <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent"></div>
        </div>
        <div className="relative max-w-5xl mx-auto px-6 sm:px-8 lg:px-12">
          <div className="mb-10">
            <div className="inline-flex items-center gap-3 px-4 py-2 bg-white/5 backdrop-blur-sm border border-white/10 rounded-full">
              <div className="w-1.5 h-1.5 rounded-full bg-amber-400"></div>
              <span className="text-xs font-medium tracking-[0.1em] uppercase text-slate-300">Get in Touch</span>
            </div>
          </div>
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-light mb-6 leading-[1.1] tracking-tight text-white max-w-3xl">
            Ready to Partner with <span className="font-normal">Hyro?</span>
          </h2>
          <p className="text-base sm:text-lg text-slate-400 mb-10 max-w-2xl leading-relaxed font-light tracking-wide">
            We would welcome the opportunity to discuss how you can be part of Hyro's partner network. Let us explore opportunities together.
          </p>
          <div className="bg-white/5 backdrop-blur-sm border border-white/10 p-8 sm:p-10">
            <div className="space-y-6 text-left max-w-md">
              <div className="flex items-start gap-4 group">
                <div className="flex-shrink-0 w-10 h-10 border border-white/20 rounded-full flex items-center justify-center group-hover:border-white/30 transition-colors">
                  <Mail className="w-4 h-4 text-white" />
                </div>
                <div>
                  <h3 className="font-light text-sm mb-2 text-slate-300 uppercase tracking-[0.1em]">Email</h3>
                  <a 
                    href="mailto:partners@usehyro.com" 
                    className="text-white hover:text-slate-200 transition-colors text-base font-light break-all inline-flex items-center gap-2 group tracking-wide"
                  >
                    partners@usehyro.com
                    <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform duration-500" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
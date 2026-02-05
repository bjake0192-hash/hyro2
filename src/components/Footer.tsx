import { Link } from 'react-router-dom';
import { Facebook, Instagram, Linkedin, Mail } from 'lucide-react';

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-slate-900 text-white mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Mobile Layout: 3 columns on mobile, 5 on desktop */}
        <div className="grid grid-cols-3 md:grid-cols-5 gap-6 md:gap-8 mb-8">
          {/* Company Info - Full width on mobile, first column on desktop */}
          <div className="col-span-3 md:col-span-1">
            <h3 className="text-lg font-bold mb-4 text-cyan-400">A Creation by UseHyro</h3>
            <p className="text-slate-400 text-sm">
              Connecting communities through equipment sharing
            </p>
          </div>

          {/* Company Links - Left side on mobile */}
          <div className="col-span-1 md:col-span-1">
            <h4 className="text-sm font-semibold mb-4 text-slate-300">Company</h4>
            <ul className="space-y-2">
              <li>
                <Link to="/about" className="text-slate-400 hover:text-cyan-400 transition-colors text-sm block">
                  About Us
                </Link>
              </li>
              <li>
                <Link to="/how-it-works" className="text-slate-400 hover:text-cyan-400 transition-colors text-sm block">
                  How It Works
                </Link>
              </li>
              <li>
                <Link to="/careers" className="text-slate-400 hover:text-cyan-400 transition-colors text-sm block">
                  Careers
                </Link>
              </li>
              <li>
                <Link to="/contact" className="text-slate-400 hover:text-cyan-400 transition-colors text-sm block">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link to="/helpdesk" className="text-slate-400 hover:text-cyan-400 transition-colors text-sm block">
                  Help Center
                </Link>
              </li>
            </ul>
          </div>

          {/* Legal Links - Right side on mobile, aligned across from Company */}
          <div className="col-span-1 md:col-span-1">
            <h4 className="text-sm font-semibold mb-4 text-slate-300">Legal</h4>
            <ul className="space-y-2">
              <li>
                <Link to="/terms" className="text-slate-400 hover:text-cyan-400 transition-colors text-sm block">
                  Terms & Conditions
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="text-slate-400 hover:text-cyan-400 transition-colors text-sm block">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/cookies" className="text-slate-400 hover:text-cyan-400 transition-colors text-sm block">
                  Cookie Policy
                </Link>
              </li>
              <li>
                <Link to="/acceptable-use" className="text-slate-400 hover:text-cyan-400 transition-colors text-sm block">
                  Acceptable Use Policy
                </Link>
              </li>
            </ul>
          </div>

          {/* Investors & Team Links - New column */}
          <div className="col-span-1 md:col-span-1">
            <h4 className="text-sm font-semibold mb-4 text-slate-300">More</h4>
            <ul className="space-y-2">
              <li>
                <Link to="/investors" className="text-slate-400 hover:text-cyan-400 transition-colors text-sm block">
                  Investors
                </Link>
              </li>
              <li>
                <Link to="/hyro-team" className="text-slate-400 hover:text-cyan-400 transition-colors text-sm block">
                  Hyro Team
                </Link>
              </li>
              <li>
                <Link to="/partners" className="text-slate-400 hover:text-cyan-400 transition-colors text-sm block">
                  Partners
                </Link>
              </li>
            </ul>
          </div>

          {/* Social Links - Full width on mobile, last column on desktop */}
          <div className="col-span-3 md:col-span-1">
            <h4 className="text-sm font-semibold mb-4 text-slate-300">Follow Us</h4>
            <div className="flex flex-row md:flex-col items-center md:items-start gap-4">
              <div className="flex space-x-4">
                <a href="https://facebook.com" target="_blank" rel="noopener noreferrer" className="text-slate-400 hover:text-cyan-400 transition-colors" aria-label="Facebook">
                  <Facebook className="w-5 h-5" />
                </a>
                <a href="https://x.com/usehyro" target="_blank" rel="noopener noreferrer" className="text-slate-400 hover:text-cyan-400 transition-colors" aria-label="X (Twitter)">
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                  </svg>
                </a>
                <a href="https://instagram.com/usehyro" target="_blank" rel="noopener noreferrer" className="text-slate-400 hover:text-cyan-400 transition-colors" aria-label="Instagram">
                  <Instagram className="w-5 h-5" />
                </a>
                <a href="https://linkedin.com/company/usehyro" target="_blank" rel="noopener noreferrer" className="text-slate-400 hover:text-cyan-400 transition-colors" aria-label="LinkedIn">
                  <Linkedin className="w-5 h-5" />
                </a>
                <a href="mailto:info@usehyro.com" className="text-slate-400 hover:text-cyan-400 transition-colors" aria-label="Email">
                  <Mail className="w-5 h-5" />
                </a>
              </div>
              <img 
                src="/logos/white_nobb.png" 
                alt="Hyro Logo" 
                className="h-8 w-auto md:mt-2"
              />
            </div>
          </div>
        </div>

        {/* Footer Bottom */}
        <div className="border-t border-slate-800 pt-8">
          <div className="flex flex-col md:flex-row justify-between items-center space-y-4 md:space-y-0">
            <p className="text-slate-400 text-sm">
              &copy; {currentYear} useHyro. All rights reserved.
            </p>
            <p className="text-slate-500 text-xs">
              Made with care by useHyro
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
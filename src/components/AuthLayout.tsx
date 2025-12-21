import React from "react";

type Props = {
  children: React.ReactNode;
};

export default function AuthLayout({ children }: Props) {
  return (
    <div className="flex flex-col bg-gradient-to-br from-slate-50 to-slate-100">
      {/* MAIN AUTH AREA */}
      <main className="flex items-start justify-center px-3 sm:px-4 pt-3 sm:pt-4 pb-4">
        <div className="w-full max-w-5xl grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-10 items-start pt-2 sm:pt-4 md:pt-8 pb-4 md:pb-8">
          
          {/* LEFT SIDE — Branding */}
          <div className="hidden md:flex flex-col items-start justify-center space-y-6 pl-8">
            <img
              src="/logohyro-removebg-preview.png"
              alt="Hyro"
              className="h-16 w-auto mb-4"
            />

            <h1 className="text-4xl font-extrabold text-slate-900 leading-tight">
              Hyro — Equipment Rentals made effortless
            </h1>

            <p className="text-slate-600 max-w-md">
              Connect with trusted vendors, manage bookings, and grow your business.
              Hyro helps teams rent equipment reliably — fast onboarding, instant availability.
            </p>

            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-cyan-400 rounded-lg shadow-md flex items-center justify-center">
                <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                  <path strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" d="M12 2v20M2 12h20" />
                </svg>
              </div>
              <div className="text-sm text-slate-500">
                Trusted by professionals • Secure payments • 24/7 support
              </div>
            </div>
          </div>

          {/* RIGHT SIDE — Auth Card */}
          <div className="flex items-center justify-center w-full">
            <div className="relative w-full max-w-md">
              <div
                className="absolute -inset-1 rounded-xl md:rounded-2xl blur-xl opacity-30"
                style={{
                  background:
                    "linear-gradient(90deg,#06b6d4,#3b82f6,#7c3aed)",
                }}
                aria-hidden
              />
              <div className="relative bg-white/95 backdrop-blur-md border border-slate-200 rounded-xl md:rounded-2xl shadow-2xl px-4 pt-5 pb-4 sm:px-6 sm:pt-6 md:px-8 md:pt-8 md:pb-6">
                
                {/* Form content injected here */}
                {children}

                <div className="mt-5 sm:mt-6 text-xs text-center text-slate-500 pb-0 leading-relaxed">
                  By continuing you agree to Hyro's{" "}
                  <a className="underline active:text-slate-700">Terms</a> and{" "}
                  <a className="underline active:text-slate-700">Privacy</a>.
                </div>

              </div>
            </div>
          </div>
          
        </div>
      </main>
    </div>
  );
}
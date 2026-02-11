import { useRouteError, isRouteErrorResponse, useNavigate } from 'react-router-dom';
import { AlertCircle, Home, RefreshCw, Mail, ArrowLeft } from 'lucide-react';

export default function BrandedErrorElement() {
  const error = useRouteError();
  const navigate = useNavigate();

  let errorMessage = 'An unexpected error occurred';
  let errorStatus: number | null = null;
  let errorStatusText = '';

  if (isRouteErrorResponse(error)) {
    errorStatus = error.status;
    errorStatusText = error.statusText;
    errorMessage = error.data?.message || error.statusText || `Error ${error.status}`;
  } else if (error instanceof Error) {
    errorMessage = error.message;
  } else if (typeof error === 'string') {
    errorMessage = error;
  }

  const handleGoHome = () => {
    navigate('/');
  };

  const handleGoBack = () => {
    navigate(-1);
  };

  const handleRefresh = () => {
    window.location.reload();
  };

  // Special handling for 404 errors
  if (errorStatus === 404) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100 p-4">
        <div className="max-w-2xl w-full bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
          {/* Header with logo */}
          <div className="bg-gradient-to-r from-blue-600 to-cyan-600 px-6 py-8 text-center">
            <div className="flex justify-center mb-4">
              <img
                src="/logohyro-removebg-preview.png"
                alt="Hyro Logo"
                className="w-20 h-20 object-contain drop-shadow-lg"
              />
            </div>
            <h1 className="text-4xl font-bold text-white mb-2">404</h1>
            <p className="text-blue-100 text-lg">Page Not Found</p>
          </div>

          {/* Content */}
          <div className="p-6 sm:p-8 space-y-6 text-center">
            <p className="text-slate-600 text-lg">
              The page you're looking for doesn't exist or has been moved.
            </p>

            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <button
                onClick={handleGoBack}
                className="flex items-center justify-center gap-2 px-6 py-3 border border-slate-300 text-slate-700 rounded-lg font-semibold hover:bg-slate-50 transition-colors"
              >
                <ArrowLeft className="w-5 h-5" />
                Go Back
              </button>
              <button
                onClick={handleGoHome}
                className="flex items-center justify-center gap-2 px-6 py-3 bg-slate-900 text-white rounded-lg font-semibold hover:bg-slate-800 transition-colors"
              >
                <Home className="w-5 h-5" />
                Go Home
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Generic error page
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100 p-4">
      <div className="max-w-2xl w-full bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
        {/* Header with logo */}
        <div className="bg-gradient-to-r from-blue-600 to-cyan-600 px-6 py-8 text-center">
          <div className="flex justify-center mb-4">
            <img
              src="/logohyro-removebg-preview.png"
              alt="Hyro Logo"
              className="w-20 h-20 object-contain drop-shadow-lg"
            />
          </div>
          <h1 className="text-2xl font-bold text-white mb-2">
            {errorStatus ? `Error ${errorStatus}` : 'Oops! Something went wrong'}
          </h1>
          <p className="text-blue-100 text-sm">
            We're sorry for the inconvenience. Our team has been notified.
          </p>
        </div>

        {/* Error content */}
        <div className="p-6 sm:p-8 space-y-6">
          <div className="flex items-start gap-4 bg-red-50 border border-red-200 rounded-lg p-4">
            <AlertCircle className="w-6 h-6 text-red-600 flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <h2 className="text-lg font-semibold text-red-900 mb-2">Error Details</h2>
              <p className="text-sm text-red-800 break-words">
                {errorMessage}
              </p>
              {errorStatusText && errorStatusText !== errorMessage && (
                <p className="text-xs text-red-600 mt-1">{errorStatusText}</p>
              )}
            </div>
          </div>

          {/* Helpful actions */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-700 uppercase tracking-wide">
              What would you like to do?
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                onClick={handleRefresh}
                className="flex items-center justify-center gap-2 px-4 py-3 bg-slate-900 text-white rounded-lg font-semibold hover:bg-slate-800 transition-colors"
              >
                <RefreshCw className="w-5 h-5" />
                Refresh Page
              </button>
              <button
                onClick={handleGoBack}
                className="flex items-center justify-center gap-2 px-4 py-3 border border-slate-300 text-slate-700 rounded-lg font-semibold hover:bg-slate-50 transition-colors"
              >
                <ArrowLeft className="w-5 h-5" />
                Go Back
              </button>
              <button
                onClick={handleGoHome}
                className="flex items-center justify-center gap-2 px-4 py-3 border border-slate-300 text-slate-700 rounded-lg font-semibold hover:bg-slate-50 transition-colors"
              >
                <Home className="w-5 h-5" />
                Go Home
              </button>
              <a
                href="mailto:support@usehyro.com?subject=Error Report&body=Please describe what you were doing when this error occurred:"
                className="flex items-center justify-center gap-2 px-4 py-3 border border-slate-300 text-slate-700 rounded-lg font-semibold hover:bg-slate-50 transition-colors"
              >
                <Mail className="w-5 h-5" />
                Contact Support
              </a>
            </div>
          </div>

          {/* Additional help */}
          <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
            <p className="text-sm text-slate-600 mb-2">
              <strong>Need more help?</strong>
            </p>
            <ul className="text-sm text-slate-600 space-y-1 list-disc list-inside">
              <li>Try refreshing the page</li>
              <li>Clear your browser cache and cookies</li>
              <li>Check your internet connection</li>
              <li>Contact our support team at{' '}
                <a href="mailto:support@usehyro.com" className="text-blue-600 hover:text-blue-700 underline">
                  support@usehyro.com
                </a>
              </li>
            </ul>
          </div>

          {/* Development info */}
          {process.env.NODE_ENV === 'development' && error instanceof Error && (
            <details className="bg-slate-100 rounded-lg p-4 border border-slate-300">
              <summary className="text-sm font-semibold text-slate-700 cursor-pointer">
                Development Error Details
              </summary>
              <pre className="mt-2 text-xs text-slate-600 bg-white p-3 rounded overflow-auto max-h-60">
                {error.stack || JSON.stringify(error, null, 2)}
              </pre>
            </details>
          )}
        </div>
      </div>
    </div>
  );
}


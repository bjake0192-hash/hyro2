import { useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import BrandedLoader from "../BrandedLoader";
import { usePageTitle } from "../../hooks/usePageTitle";

export default function ForgotPasswordPage() {
  usePageTitle('Forgot Password');
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);

    try {
      const { error } = await resetPassword(email);
      if (error) setError(error.message || "Failed to send reset link");
      else setMessage("If an account exists, we've sent a reset link to that email.");
    } catch (err: any) {
      setError(err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full">
      <div className="flex flex-col gap-1">
        <h2 className="text-2xl md:text-3xl font-bold text-slate-900">Forgot your password?</h2>
        <p className="text-sm text-slate-500">Enter the email associated with your account and we'll send reset instructions.</p>
      </div>

      {message && <div className="mt-4 p-3 bg-green-50 text-green-700 rounded-lg text-sm">{message}</div>}
      {error && <div className="mt-4 p-3 bg-red-50 text-red-700 rounded-lg text-sm">{error}</div>}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <input type="email" required value={email} onChange={(e)=>setEmail(e.target.value)} placeholder="you@example.com" className="w-full px-4 py-3 rounded-lg border border-slate-200 focus:ring-2 focus:ring-blue-500" />

        <button disabled={loading} className="w-full py-3 rounded-lg bg-gradient-to-r from-blue-600 to-cyan-500 text-white flex items-center justify-center">
          {loading ? (
            <>
              <BrandedLoader show={true} message="Sending reset link..." />
              Send reset link
            </>
          ) : "Send reset link"}
        </button>
      </form>
    </div>
  );
}
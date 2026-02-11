import { useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { useSearchParams } from "react-router-dom";
import BrandedLoader from "../BrandedLoader";
import { usePageTitle } from "../../hooks/usePageTitle";

export default function ResetPasswordPage() {
  usePageTitle('Reset Password');
  const { confirmResetPassword } = useAuth(); // adapt to your useAuth API
  const [searchParams] = useSearchParams();
  const token = searchParams.get("oobCode") || searchParams.get("token") || "";

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setMessage("");

    if (!token) {
      setError("Invalid or expired reset link.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match");
      return;
    }

    setLoading(true);
    try {
      const { error } = await confirmResetPassword(token, password);
      if (error) setError(error.message || "Failed to reset password");
      else setMessage("Password reset successful — you can sign in now.");
    } catch (err: any) {
      setError(err?.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full">
      <div className="flex flex-col gap-1">
        <h2 className="text-2xl md:text-3xl font-bold text-slate-900">Set a new password</h2>
        <p className="text-sm text-slate-500">Choose a strong password you don't use elsewhere.</p>
      </div>

      {message && <div className="mt-4 p-3 bg-green-50 text-green-700 rounded-lg text-sm">{message}</div>}
      {error && <div className="mt-4 p-3 bg-red-50 text-red-700 rounded-lg text-sm">{error}</div>}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <input type="password" required value={password} onChange={(e)=>setPassword(e.target.value)} placeholder="New password" className="w-full px-4 py-3 rounded-lg border border-slate-200 focus:ring-2 focus:ring-blue-500" />
        <input type="password" required value={confirm} onChange={(e)=>setConfirm(e.target.value)} placeholder="Confirm password" className="w-full px-4 py-3 rounded-lg border border-slate-200 focus:ring-2 focus:ring-blue-500" />

        <button disabled={loading} className="w-full py-3 rounded-lg bg-gradient-to-r from-blue-600 to-cyan-500 text-white flex items-center justify-center">
          {loading ? (
            <>
              <BrandedLoader show={true} message="Resetting password..." />
              Reset password
            </>
          ) : "Reset password"}
        </button>
      </form>
    </div>
  );
}
import React, { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import useAdminAuth from "../../hooks/useAdminAuth";
import { validateEmail, validateRequired } from "../../utils/validators";
import { authService } from "../../services/authService";
import { AlertCircle, CheckCircle2, Lock, Mail, Shield, Eye, EyeOff } from "lucide-react";
import { motion } from "framer-motion";
import BrandLogo from "../../components/reusable/BrandLogo";
import { FloralOrnament } from "../../components/reusable/FloralOrnament";

export default function AdminLogin() {
  const navigate = useNavigate();
  const location = useLocation();
  const { adminLogin, adminUser, adminRole } = useAdminAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState(null);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [notice, setNotice] = useState(null);

  const rawFrom = location.state?.from?.pathname;
  const from =
    rawFrom && rawFrom.startsWith("/admin") && rawFrom !== "/admin/login" && rawFrom !== "/admin/signup"
      ? rawFrom
      : "/admin";

  useEffect(() => {
    if (adminUser && (adminRole === "admin" || adminRole === "superadmin")) {
      navigate(from, { replace: true });
    }
  }, [adminUser, adminRole, navigate, from]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setNeedsConfirmation(false);
    if (!validateEmail(email)) { setError("Please enter a valid admin email address."); return; }
    if (!validateRequired(password)) { setError("Password is required."); return; }
    
    setLoading(true);
    try {
      await adminLogin(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message || "Invalid admin credentials. Please try again.");
      if (err.code === "EMAIL_NOT_CONFIRMED") {
        setNeedsConfirmation(true);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResendConfirmation = async () => {
    setError(null);
    setNotice(null);
    if (!validateEmail(email)) {
      setError("Please enter a valid admin email address.");
      return;
    }
    setResending(true);
    try {
      await authService.resendAdminConfirmation(email);
      setNotice("Confirmation email sent. Please check your inbox and spam folder, then sign in.");
    } catch (err) {
      setError(err.message || "Could not resend confirmation email.");
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-8 sm:py-16 relative bg-[#090B10] text-[#FFFFFF] font-sans">
      {/* Ambient background glow */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-[#D4AF37]/10 rounded-full blur-[140px] pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7 }}
        className="w-full max-w-md space-y-6 relative z-10"
      >
        <div className="text-center space-y-3">
          {/* Official Brand Logo */}
          <div className="flex justify-center mb-1">
            <BrandLogo size="lg" />
          </div>
          
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-[#D4AF37]/35 bg-[#161B26] text-[#D4AF37] text-[10px] font-bold uppercase tracking-widest">
            <Shield className="w-3.5 h-3.5 text-[#D4AF37]" /> Restricted Admin Portal
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-wide text-[#FFFFFF] font-sans">
            Admin Sign In
          </h1>
          <FloralOrnament />
          <p className="text-xs text-[#A1A1AA] font-light">Enter admin credentials to manage products, orders & customer logs</p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-2xl p-5 sm:p-8 space-y-5 shadow-2xl relative overflow-hidden bg-[#0F131C] border border-[#D4AF37]/30"
        >
          {error && (
            <div className="p-3 rounded-lg space-y-2.5 text-xs font-medium text-red-300 border border-red-500/30 bg-red-950/40">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
              {needsConfirmation && (
                <button
                  type="button"
                  onClick={handleResendConfirmation}
                  disabled={resending}
                  className="w-full py-2 px-3 rounded-md bg-[#161B26] border border-[#D4AF37]/40 text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#090B10] text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-50"
                >
                  {resending ? "Sending Confirmation Email..." : "Resend Confirmation Email"}
                </button>
              )}
            </div>
          )}

          {notice && (
            <div className="p-3 rounded-lg flex items-start gap-2 text-xs font-medium text-emerald-300 border border-emerald-500/30 bg-emerald-950/40">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{notice}</span>
            </div>
          )}

          <div className="space-y-1">
            <label className="block text-xs uppercase font-medium text-[#D4AF37] tracking-widest">Admin Email *</label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-3 w-4 h-4 text-[#D4AF37]/60" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-lg text-xs font-medium text-[#FFFFFF] placeholder:text-[#A1A1AA]/50 bg-[#161B26] border border-[#D4AF37]/30 focus:outline-none focus:border-[#D4AF37] transition-colors"
                placeholder="admin@example.com"
                required
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-xs uppercase font-medium text-[#D4AF37] tracking-widest">Admin Password *</label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3 w-4 h-4 text-[#D4AF37]/60" />
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-10 pr-10 py-2.5 rounded-lg text-xs font-medium text-[#FFFFFF] placeholder:text-[#A1A1AA]/50 bg-[#161B26] border border-[#D4AF37]/30 focus:outline-none focus:border-[#D4AF37] transition-colors"
                placeholder="••••••••"
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3 top-2.5 text-[#D4AF37]/70 hover:text-[#D4AF37] transition-colors cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-lg font-bold text-xs tracking-widest uppercase transition-all disabled:opacity-60 flex items-center justify-center gap-2 bg-gradient-to-r from-[#D4AF37] to-[#B8860B] text-[#090B10] hover:brightness-110 shadow-lg shadow-[#D4AF37]/20 cursor-pointer"
            >
              {loading ? "Authenticating Admin..." : "Sign In to Admin Portal"}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}

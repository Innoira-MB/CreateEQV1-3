import React, { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { Sparkles, ArrowLeft } from "lucide-react";

// REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
export default function Login() {
  const navigate = useNavigate();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (!loading && user) navigate("/dashboard");
  }, [user, loading, navigate]);

  const handleGoogle = () => {
    const redirectUrl = window.location.origin + "/dashboard";
    window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-white">
      <div className="hidden lg:flex flex-col justify-between p-12 bg-[#0B1657] text-white relative overflow-hidden">
        <div className="ceq-grid-bg absolute inset-0 opacity-[0.05]" />
        <button data-testid="login-back-home" onClick={() => navigate("/")} className="relative flex items-center gap-2 text-white/70 hover:text-white text-sm w-fit">
          <ArrowLeft className="h-4 w-4" /> Back to home
        </button>
        <div className="relative">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#2962FF] mb-6">
            <Sparkles className="h-4 w-4" /> Innoira Agentic Suite
          </div>
          <h1 className="font-display text-4xl xl:text-5xl font-extrabold leading-[1.1]">
            One Brief.<br />One AI Creative Team.<br /><span className="ceq-gradient-text">Every Platform.</span>
          </h1>
          <p className="mt-6 text-white/70 text-base max-w-md leading-relaxed">
            Turn a single idea into a complete, branded, publish-ready social campaign in under 10 minutes.
          </p>
        </div>
        <p className="relative text-xs text-white/40">CreateEQ — AI Social Content Studio</p>
      </div>

      <div className="flex items-center justify-center p-8">
        <div className="w-full max-w-sm">
          <div className="flex items-center gap-2 mb-8 lg:hidden">
            <div className="h-9 w-9 rounded-xl bg-[#0B1657] flex items-center justify-center">
              <Sparkles className="h-5 w-5 text-[#2962FF]" />
            </div>
            <span className="font-display font-bold text-lg">CreateEQ</span>
          </div>
          <h2 className="font-display text-3xl font-bold text-slate-900">Welcome</h2>
          <p className="mt-2 text-slate-500 text-sm">Sign in to start creating with your agentic AI creative team.</p>

          <button
            data-testid="google-login-btn"
            onClick={handleGoogle}
            className="mt-8 w-full flex items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 hover:shadow transition-all"
          >
            <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="" className="h-5 w-5" />
            Continue with Google
          </button>

          <p className="mt-6 text-xs text-slate-400 leading-relaxed">
            By continuing you agree to CreateEQ's Terms and Privacy Policy. Your creative work stays private to your workspace.
          </p>
        </div>
      </div>
    </div>
  );
}

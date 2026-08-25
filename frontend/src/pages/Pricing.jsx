import React from "react";
import { useNavigate } from "react-router-dom";
import { Sparkles, ArrowRight } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import PricingSection from "@/components/PricingSection";

export default function Pricing() {
  const navigate = useNavigate();
  const { user } = useAuth();
  return (
    <div className="bg-white min-h-screen">
      <header className="sticky top-0 z-40 backdrop-blur-md bg-white/85 border-b border-slate-200/60">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <button data-testid="pricing-logo" onClick={() => navigate("/")} className="flex items-center gap-2">
            <div className="h-9 w-9 rounded-xl bg-[#0B1657] flex items-center justify-center"><Sparkles className="h-5 w-5 text-[#2962FF]" /></div>
            <div className="text-left leading-none"><span className="font-display font-bold text-lg text-slate-900">CreateEQ</span><span className="block text-[10px] text-slate-400">AI Content & Campaign Studio</span></div>
          </button>
          <button data-testid="pricing-start-trial-top" onClick={() => (user ? navigate("/dashboard") : navigate("/login"))} className="inline-flex items-center gap-1.5 cta-primary px-5 py-2.5 text-sm font-semibold">Start 7-Day Free Trial <ArrowRight className="h-4 w-4" /></button>
        </div>
      </header>
      <section className="pt-20 pb-10 text-center px-6">
        <h1 className="font-display text-4xl sm:text-5xl font-extrabold text-slate-900">One Brief. Your Entire Campaign.</h1>
        <p className="mt-4 text-lg text-slate-600 max-w-2xl mx-auto">Choose the CreateEQ plan that fits your content engine.</p>
      </section>
      <section className="pb-24 px-6"><PricingSection /></section>
    </div>
  );
}

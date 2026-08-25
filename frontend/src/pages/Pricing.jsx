import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { Sparkles, Check, ArrowRight, Loader2, Minus } from "lucide-react";
import api from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

const HIGHLIGHTS = {
  create: ["1 Brand Workspace", "Express Mode", "AI carousels, posts & captions", "100+ industry templates", "HD PNG / JPG / PDF export", "~40 assets & ~30 AI images / mo"],
  grow: ["Everything in Create", "One Brief → Complete Campaign", "Express + Designer Mode", "3 Brand Workspaces · 3 seats", "Repurpose URL/PDF → campaign", "Calendar, scheduling & analytics", "~200 assets & ~150 AI images / mo"],
  scale: ["Everything in Grow", "15 Brand Workspaces · 10 seats", "Client Campaign Generator", "Bulk & batch generation", "Client workspaces & approvals", "White-label + API access", "~500 assets & ~500 AI images / mo"],
};

const COMPARISON = [
  ["Brand Workspaces", "1", "3", "15"],
  ["Team members", "1", "3", "10"],
  ["Content assets / month", "~40", "~200", "~500"],
  ["AI images / month", "~30", "~150", "~500"],
  ["One Brief → Complete Campaign", false, true, true],
  ["Express Mode", true, true, true],
  ["Designer Mode", false, true, true],
  ["Custom templates", false, true, true],
  ["Repurpose (URL/PDF → campaign)", false, true, true],
  ["Content calendar & scheduling", false, true, true],
  ["Client workspaces & approvals", false, false, true],
  ["Bulk / batch generation", false, false, true],
  ["Advanced analytics", false, "Basic", true],
  ["White-label & API access", false, false, true],
  ["Priority support", false, true, true],
];

function Cell({ v }) {
  if (v === true) return <Check className="h-4 w-4 text-[#2962FF] mx-auto" />;
  if (v === false) return <Minus className="h-4 w-4 text-slate-300 mx-auto" />;
  return <span className="text-sm font-semibold text-slate-700">{v}</span>;
}

export default function Pricing() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [plans, setPlans] = useState([]);
  const [trial, setTrial] = useState({ duration_days: 7 });
  const [annual, setAnnual] = useState(false);
  const [busy, setBusy] = useState(null);

  useEffect(() => {
    api.get("/billing/plans").then((r) => {
      setPlans(r.data.plans.filter((p) => p.public));
      setTrial(r.data.trial);
    }).catch(() => {});
  }, []);

  const choose = async (planId) => {
    if (!user) return navigate("/login");
    setBusy(planId);
    try {
      await api.post("/billing/subscribe", { plan: planId, cycle: annual ? "annual" : "monthly" });
      toast.success(`You're on CreateEQ ${planId.charAt(0).toUpperCase() + planId.slice(1)}`);
      navigate("/dashboard");
    } catch (e) { toast.error("Could not start plan"); }
    finally { setBusy(null); }
  };

  const startTrial = () => (user ? navigate("/dashboard") : navigate("/login"));

  return (
    <div className="bg-white min-h-screen">
      <header className="sticky top-0 z-40 backdrop-blur-md bg-white/85 border-b border-slate-200/60">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <button data-testid="pricing-logo" onClick={() => navigate("/")} className="flex items-center gap-2">
            <div className="h-9 w-9 rounded-xl bg-[#0B1657] flex items-center justify-center"><Sparkles className="h-5 w-5 text-[#2962FF]" /></div>
            <div className="text-left leading-none"><span className="font-display font-bold text-lg text-slate-900">CreateEQ</span><span className="block text-[10px] text-slate-400">AI Content & Campaign Studio</span></div>
          </button>
          <button data-testid="pricing-start-trial-top" onClick={startTrial} className="inline-flex items-center gap-1.5 cta-primary px-5 py-2.5 text-sm font-semibold">Start 7-Day Free Trial <ArrowRight className="h-4 w-4" /></button>
        </div>
      </header>

      <section className="pt-20 pb-10 text-center px-6">
        <h1 className="font-display text-4xl sm:text-5xl font-extrabold text-slate-900">One Brief. Your Entire Campaign.</h1>
        <p className="mt-4 text-lg text-slate-600 max-w-2xl mx-auto">Choose the CreateEQ plan that fits your content engine.</p>
        <div className="mt-8 inline-flex items-center gap-3 rounded-full border border-slate-200 bg-white p-1.5">
          <button data-testid="billing-monthly" onClick={() => setAnnual(false)} className={`rounded-full px-5 py-2 text-sm font-semibold transition-colors ${!annual ? "bg-[#0B1657] text-white" : "text-slate-600"}`}>Monthly</button>
          <button data-testid="billing-annual" onClick={() => setAnnual(true)} className={`rounded-full px-5 py-2 text-sm font-semibold transition-colors ${annual ? "bg-[#0B1657] text-white" : "text-slate-600"}`}>Annual</button>
          <span className="pr-3 text-xs font-bold uppercase tracking-wide text-[#0E9F6E]">Save 2 months</span>
        </div>
      </section>

      <section className="pb-16 px-6">
        <div className="max-w-5xl mx-auto grid md:grid-cols-3 gap-6 items-start">
          {plans.map((p) => {
            const price = annual ? p.price_annual : p.price_monthly;
            const suffix = annual ? "/year" : "/month";
            const featured = p.popular;
            return (
              <motion.div key={p.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} data-testid={`plan-card-${p.id}`}
                className={`rounded-3xl p-8 border ${featured ? "border-[#2962FF] bg-white shadow-xl ring-1 ring-[#2962FF]/20 md:-mt-4 md:mb-4" : "border-slate-200 bg-white"}`}>
                {featured && <span className="inline-block mb-3 rounded-full bg-[#F2AE4A] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#0B1657]">Most popular</span>}
                <h3 className="font-display text-xl font-bold text-slate-900">{p.name}</h3>
                <p className="mt-1 text-sm text-slate-500">{p.tagline}</p>
                <p className="mt-5 font-display text-4xl font-extrabold text-slate-900">${price}<span className="text-base font-medium text-slate-400">{suffix}</span></p>
                {annual && <p className="mt-1 text-xs text-slate-400">≈ ${(p.price_annual / 12).toFixed(2)}/mo · ${p.price_monthly} monthly</p>}
                <p className="mt-3 text-sm font-semibold text-[#2962FF]">{p.value}</p>
                <ul className="mt-5 space-y-2.5">
                  {(HIGHLIGHTS[p.id] || []).map((f) => (
                    <li key={f} className="flex items-start gap-2 text-sm text-slate-700"><Check className="h-4 w-4 text-[#2962FF] shrink-0 mt-0.5" /> {f}</li>
                  ))}
                </ul>
                <button data-testid={`plan-cta-${p.id}`} onClick={() => choose(p.id)} disabled={busy === p.id}
                  className={`mt-7 w-full inline-flex items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold transition-colors disabled:opacity-60 ${featured ? "cta-primary" : "bg-[#0B1657] text-white hover:bg-[#16245C]"}`}>
                  {busy === p.id ? <Loader2 className="h-4 w-4 animate-spin" /> : null} {p.cta}
                </button>
              </motion.div>
            );
          })}
        </div>

        {/* Trial banner */}
        <div className="max-w-5xl mx-auto mt-8 rounded-3xl border border-[#B7C2FF] bg-[#F7F8FF] p-8 text-center">
          <h3 className="font-display text-2xl font-bold text-[#0B1657]">Experience the full CreateEQ workflow free for {trial.duration_days} days.</h3>
          <p className="mt-2 text-slate-600">Build your Brand Kit, create your first complete campaign, and experience One Brief → Complete Campaign.</p>
          <button data-testid="pricing-start-trial" onClick={startTrial} className="mt-6 inline-flex items-center gap-2 cta-primary px-7 py-3.5 text-sm font-semibold">Start 7-Day Free Trial <ArrowRight className="h-4 w-4" /></button>
          <p className="mt-3 text-xs text-slate-400">No commitment.{trial.credit_card_required ? "" : " No credit card required."}</p>
        </div>
      </section>

      {/* Comparison table */}
      <section className="pb-20 px-6">
        <div className="max-w-5xl mx-auto">
          <h2 className="font-display text-2xl font-bold text-slate-900 text-center">Compare plans</h2>
          <div className="mt-8 overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full min-w-[560px] text-left" data-testid="comparison-table">
              <thead>
                <tr className="bg-[#F7F8FF] text-sm">
                  <th className="px-4 py-3 font-semibold text-slate-900">Feature</th>
                  <th className="px-4 py-3 text-center font-semibold text-slate-900">Create</th>
                  <th className="px-4 py-3 text-center font-semibold text-[#2962FF]">Grow</th>
                  <th className="px-4 py-3 text-center font-semibold text-slate-900">Scale</th>
                </tr>
              </thead>
              <tbody>
                {COMPARISON.map((row, i) => (
                  <tr key={i} className="border-t border-slate-100 text-sm">
                    <td className="px-4 py-3 text-slate-700">{row[0]}</td>
                    <td className="px-4 py-3 text-center"><Cell v={row[1]} /></td>
                    <td className="px-4 py-3 text-center bg-[#2962FF]/[0.03]"><Cell v={row[2]} /></td>
                    <td className="px-4 py-3 text-center"><Cell v={row[3]} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Enterprise */}
      <section className="pb-24 px-6">
        <div className="max-w-5xl mx-auto rounded-3xl bg-[#0B1657] p-10 text-center relative overflow-hidden">
          <div className="ceq-grid-bg absolute inset-0 opacity-[0.06]" />
          <div className="relative">
            <h2 className="font-display text-3xl font-bold text-white">Need enterprise scale?</h2>
            <p className="mt-3 text-white/70 max-w-2xl mx-auto">Unlimited brands, SSO/SAML, advanced RBAC, governance, dedicated support, custom integrations and invoice billing.</p>
            <a href="mailto:sales@createeq.ai?subject=CreateEQ%20Enterprise" data-testid="enterprise-cta" className="mt-6 inline-flex items-center gap-2 cta-primary px-8 py-3.5 text-sm font-semibold">Talk to Sales <ArrowRight className="h-4 w-4" /></a>
          </div>
        </div>
      </section>
    </div>
  );
}

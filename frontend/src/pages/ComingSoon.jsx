import React from "react";
import { useNavigate } from "react-router-dom";
import { Sparkles, ArrowRight } from "lucide-react";

export default function ComingSoon({ title, description, icon: Icon = Sparkles, features = [] }) {
  const navigate = useNavigate();
  return (
    <div className="max-w-3xl mx-auto px-6 py-16">
      <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center relative overflow-hidden">
        <div className="ceq-grid-bg absolute inset-0 opacity-30" />
        <div className="relative">
          <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[#00193E]">
            <Icon className="h-7 w-7 text-[#3196EF]" />
          </div>
          <span className="mt-5 inline-block rounded-full bg-[#8047F7]/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#8047F7]">Coming soon</span>
          <h1 className="mt-4 font-display text-3xl font-extrabold text-slate-900">{title}</h1>
          <p className="mt-3 text-slate-600 max-w-lg mx-auto">{description}</p>
          {features.length > 0 && (
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {features.map((f) => (
                <span key={f} className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600">{f}</span>
              ))}
            </div>
          )}
          <button data-testid="coming-soon-create-btn" onClick={() => navigate("/create")} className="mt-8 inline-flex items-center gap-2 rounded-full bg-[#3196EF] px-6 py-3 text-sm font-semibold text-white hover:bg-[#2b86d6]">
            Create content now <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

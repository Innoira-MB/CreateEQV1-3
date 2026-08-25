import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { LayoutTemplate, ArrowRight, Sparkles } from "lucide-react";
import { TEMPLATES } from "@/lib/constants";
import { SlideCard } from "@/components/CarouselViewer";

const CATEGORIES = ["All", ...Array.from(new Set(TEMPLATES.map((t) => t.category)))];

export default function Templates() {
  const navigate = useNavigate();
  const [cat, setCat] = useState("All");
  const list = TEMPLATES.filter((t) => cat === "All" || t.category === cat);

  const use = (t) => {
    navigate(`/create?template=${encodeURIComponent(t.style)}&idea=${encodeURIComponent(t.idea)}&format=carousel`);
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-10">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#6A48FF]">
        <LayoutTemplate className="h-4 w-4" /> Template Gallery
      </div>
      <h1 className="mt-2 font-display text-3xl font-extrabold text-[#0B1657]">Industry-ready starting designs</h1>
      <p className="mt-2 text-[#6E7492]">Pick a professionally styled starting point. CreateEQ fills it with your content, on-brand.</p>

      <div className="mt-6 flex flex-wrap gap-2">
        {CATEGORIES.map((c) => (
          <button key={c} data-testid={`template-cat-${c.toLowerCase().replace(/ /g, "-")}`} onClick={() => setCat(c)} className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors ${cat === c ? "border-[#2962FF] bg-[#2962FF]/8 text-[#2962FF]" : "border-[#B7C2FF] text-[#6E7492] hover:border-[#8FA0FF]"}`}>{c}</button>
        ))}
      </div>

      <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {list.map((t, i) => (
          <motion.div
            key={t.id}
            data-testid={`template-card-${t.id}`}
            initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: i * 0.03 }}
            className="ceq-card rounded-2xl overflow-hidden group"
          >
            <div className="p-4 pb-0">
              <div className="max-w-[180px] mx-auto">
                <SlideCard index={i} compact ratio="4/5" accent={t.accent} slide={{ purpose: t.category, headline: t.name, body: t.idea.slice(0, 60) + "…", cta: "Start" }} />
              </div>
            </div>
            <div className="p-5">
              <div className="flex items-center justify-between">
                <p className="font-display font-bold text-[#0B1657]">{t.name}</p>
                <span className="rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide" style={{ background: `${t.accent}18`, color: t.accent }}>{t.category}</span>
              </div>
              <p className="mt-2 text-xs text-[#6E7492] capitalize">{t.tone} tone</p>
              <button data-testid={`template-use-${t.id}`} onClick={() => use(t)} className="mt-4 w-full inline-flex items-center justify-center gap-2 cta-primary px-5 py-2.5 text-sm font-semibold">
                Use template <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

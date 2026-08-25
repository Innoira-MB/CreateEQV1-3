import React, { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { SLIDE_GRADIENTS } from "@/lib/constants";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const resolveImg = (src) => (src && src.startsWith("/api") ? `${BACKEND_URL}${src}` : src);

export function SlideCard({ slide, index, ratio = "4/5", accent = "#2962FF", compact = false }) {
  const bg = slide.bg || SLIDE_GRADIENTS[index % SLIDE_GRADIENTS.length];
  const acc = slide.accent || accent;
  const img = resolveImg(slide.imageAsset);
  return (
    <div
      data-testid={`slide-card-${index}`}
      className="relative w-full overflow-hidden rounded-2xl text-white shadow-lg flex flex-col justify-between"
      style={{ aspectRatio: ratio.replace("/", " / "), background: bg }}
    >
      {img && (
        <>
          <img src={img} alt="" className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(11,22,87,0.35) 0%, rgba(11,22,87,0.82) 100%)" }} />
        </>
      )}
      <div className="ceq-grid-bg absolute inset-0 opacity-[0.06]" />
      <div className="relative p-6 flex items-center justify-between">
        <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/60">
          {slide.purpose || `Slide ${index + 1}`}
        </span>
        <span className="text-xs font-mono text-white/50">{String(index + 1).padStart(2, "0")}</span>
      </div>
      <div className="relative px-6 flex-1 flex flex-col justify-center">
        <h3 className={`font-display font-extrabold leading-tight ${compact ? "text-xl" : "text-2xl sm:text-3xl"}`}>
          {slide.headline}
        </h3>
        {slide.body && (
          <p className={`mt-3 text-white/80 leading-relaxed ${compact ? "text-xs" : "text-sm"}`}>
            {slide.body}
          </p>
        )}
        {slide.bullets && slide.bullets.length > 0 && !compact && (
          <ul className="mt-3 space-y-1.5">
            {slide.bullets.slice(0, 3).map((b, bi) => (
              <li key={bi} className="flex items-start gap-2 text-white/85 text-sm">
                <span className="mt-1.5 h-1.5 w-1.5 rounded-full shrink-0" style={{ background: acc }} /> {b}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="relative p-6 flex items-center justify-between">
        {slide.cta ? (
          <span
            className="inline-flex items-center rounded-full px-4 py-1.5 text-xs font-semibold"
            style={{ background: acc }}
          >
            {slide.cta}
          </span>
        ) : <span />}
        <span className="text-[10px] font-semibold uppercase tracking-widest text-white/40">CreateEQ</span>
      </div>
    </div>
  );
}

export default function CarouselViewer({ slides = [], ratio = "4/5", accent = "#2962FF" }) {
  const [active, setActive] = useState(0);
  if (!slides.length) return null;
  const go = (d) => setActive((a) => Math.min(slides.length - 1, Math.max(0, a + d)));

  return (
    <div className="w-full">
      <div className="relative max-w-sm mx-auto">
        <AnimatePresence mode="wait">
          <motion.div
            key={active}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.25 }}
          >
            <SlideCard slide={slides[active]} index={active} ratio={ratio} accent={accent} />
          </motion.div>
        </AnimatePresence>
        <button
          data-testid="carousel-prev-btn"
          onClick={() => go(-1)}
          disabled={active === 0}
          className="absolute -left-4 top-1/2 -translate-y-1/2 h-9 w-9 rounded-full bg-white shadow-md border border-slate-200 flex items-center justify-center disabled:opacity-30 hover:scale-105 transition-transform"
        >
          <ChevronLeft className="h-5 w-5 text-slate-700" />
        </button>
        <button
          data-testid="carousel-next-btn"
          onClick={() => go(1)}
          disabled={active === slides.length - 1}
          className="absolute -right-4 top-1/2 -translate-y-1/2 h-9 w-9 rounded-full bg-white shadow-md border border-slate-200 flex items-center justify-center disabled:opacity-30 hover:scale-105 transition-transform"
        >
          <ChevronRight className="h-5 w-5 text-slate-700" />
        </button>
      </div>
      <div className="flex items-center justify-center gap-1.5 mt-5">
        {slides.map((_, i) => (
          <button
            key={i}
            data-testid={`carousel-dot-${i}`}
            onClick={() => setActive(i)}
            className={`h-1.5 rounded-full transition-all ${i === active ? "w-6 bg-[#2962FF]" : "w-1.5 bg-slate-300"}`}
          />
        ))}
      </div>
    </div>
  );
}

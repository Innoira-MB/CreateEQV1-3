import React, { useState } from "react";
import { toast } from "sonner";
import { Wand2, Loader2, Download, Sparkles, ImageIcon } from "lucide-react";
import api from "@/lib/api";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;

const STYLES = [
  "Ultra Realistic", "Editorial", "Corporate Photography", "Cinematic", "Luxury",
  "Product Photography", "Modern SaaS", "Lifestyle", "Minimal", "Conceptual",
  "Abstract", "Illustration", "Flat Illustration", "3D", "Isometric", "Futuristic",
];

const SIZES = [
  { id: "1024x1024", label: "Square 1:1" },
  { id: "1024x1536", label: "Portrait 2:3" },
  { id: "1536x1024", label: "Landscape 3:2" },
];

export default function ImageStudio() {
  const [concept, setConcept] = useState("");
  const [style, setStyle] = useState("Modern SaaS");
  const [size, setSize] = useState("1024x1024");
  const [busy, setBusy] = useState(false);
  const [images, setImages] = useState([]);

  const generate = async () => {
    if (concept.trim().length < 4) return toast.error("Describe the image you want");
    setBusy(true);
    try {
      const res = await api.post("/images/generate", { concept, style, size, enhance: true });
      setImages((prev) => [{ ...res.data, url: `${BACKEND_URL}${res.data.url}`, concept, style }, ...prev]);
      toast.success("Image generated!");
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Image generation failed. Please try again.");
    } finally { setBusy(false); }
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-10">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#6A48FF]">
        <Wand2 className="h-4 w-4" /> AI Image Studio
      </div>
      <h1 className="mt-2 font-display text-3xl font-extrabold text-[#0B1657]">Generate brand-styled visuals</h1>
      <p className="mt-2 text-[#6E7492]">Powered by GPT Image 1. Believable, human-centered imagery — no robots or clichés.</p>

      <div className="mt-6 grid lg:grid-cols-5 gap-6">
        <div className="lg:col-span-2 ceq-card rounded-2xl p-6 space-y-5 h-fit">
          <div>
            <label className="text-sm font-semibold text-[#0B1657]">Describe your image</label>
            <textarea data-testid="image-concept-input" value={concept} onChange={(e) => setConcept(e.target.value)} rows={4} placeholder="A confident finance leader reviewing insights on a large screen in a modern office, warm natural light" className="mt-2 w-full rounded-xl border border-[#B7C2FF] p-3 text-sm outline-none focus:border-[#2962FF] resize-none" />
          </div>
          <div>
            <label className="text-sm font-semibold text-[#0B1657]">Style</label>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {STYLES.map((s) => (
                <button key={s} data-testid={`style-${s.toLowerCase().replace(/ /g, "-")}`} onClick={() => setStyle(s)} className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${style === s ? "border-[#6A48FF] bg-[#6A48FF]/8 text-[#6A48FF]" : "border-[#B7C2FF] text-[#6E7492] hover:border-[#8FA0FF]"}`}>{s}</button>
              ))}
            </div>
          </div>
          <div>
            <label className="text-sm font-semibold text-[#0B1657]">Aspect ratio</label>
            <div className="mt-2 flex gap-2">
              {SIZES.map((s) => (
                <button key={s.id} data-testid={`size-${s.id}`} onClick={() => setSize(s.id)} className={`flex-1 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${size === s.id ? "border-[#2962FF] bg-[#2962FF]/6 text-[#2962FF]" : "border-[#B7C2FF] text-[#6E7492]"}`}>{s.label}</button>
              ))}
            </div>
          </div>
          <button data-testid="generate-image-btn" onClick={generate} disabled={busy} className="w-full inline-flex items-center justify-center gap-2 cta-primary px-6 py-3.5 text-sm font-semibold disabled:opacity-60">
            {busy ? <><Loader2 className="h-4 w-4 animate-spin" /> Generating… (up to 60s)</> : <><Sparkles className="h-4 w-4" /> Generate Image</>}
          </button>
        </div>

        <div className="lg:col-span-3">
          {images.length === 0 && !busy && (
            <div className="ceq-card rounded-2xl p-16 text-center h-full flex flex-col items-center justify-center">
              <ImageIcon className="h-10 w-10 text-[#B7C2FF]" />
              <p className="mt-4 text-[#6E7492]">Your generated images will appear here.</p>
            </div>
          )}
          {busy && (
            <div className="ceq-card rounded-2xl p-16 text-center h-full flex flex-col items-center justify-center">
              <Loader2 className="h-8 w-8 text-[#2962FF] animate-spin" />
              <p className="mt-4 text-[#0B1657] font-medium">Creating your visual…</p>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {images.map((img, i) => (
              <div key={i} data-testid={`generated-image-${i}`} className="ceq-card rounded-2xl overflow-hidden">
                <img src={img.url} alt={img.concept} className="w-full aspect-square object-cover" />
                <div className="p-4">
                  <p className="text-xs text-[#6E7492] line-clamp-2">{img.concept}</p>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="rounded-full bg-[#6A48FF]/10 px-2.5 py-0.5 text-[10px] font-semibold text-[#6A48FF]">{img.style}</span>
                    <a data-testid={`download-image-${i}`} href={img.url} download target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-[#2962FF] hover:underline">
                      <Download className="h-3.5 w-3.5" /> Download
                    </a>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

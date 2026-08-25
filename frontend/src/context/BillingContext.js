import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Sparkles, ArrowRight, Check, X } from "lucide-react";
import api from "@/lib/api";
import { Dialog, DialogContent } from "@/components/ui/dialog";

const BillingContext = createContext(null);

const FEATURE_COPY = {
  completeCampaign: { title: "Unlock One Brief → Complete Campaign", body: "Turn a single brief into a full multi-platform campaign — strategy, copy, imagery and a publishing calendar." },
  designerMode: { title: "Unlock Designer Mode", body: "Take full creative control over layouts, images, fonts and campaign variations." },
  repurpose: { title: "Unlock the Repurpose Engine", body: "Turn any URL, PDF, article or post into a fresh multi-channel campaign." },
  maxBrands: { title: "Managing more brands?", body: "Add more Brand Workspaces to run several brands from one workspace." },
  maxContentAssets: { title: "You're on a roll", body: "You've used this period's content assets. Upgrade for a much higher monthly allowance." },
  maxAIImages: { title: "More AI imagery", body: "You've used this period's AI images. Upgrade for a higher monthly image allowance." },
  workspace_locked: { title: "Your workspace is safe", body: "Your campaigns, brand and assets are preserved. Choose a plan to continue creating and exporting." },
};

export function BillingProvider({ children }) {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [upgrade, setUpgrade] = useState(null);

  const refresh = useCallback(async () => {
    try { const r = await api.get("/billing/subscription"); setData(r.data); }
    catch (e) { /* not authed yet */ }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  useEffect(() => {
    const onUpgrade = (e) => setUpgrade(e.detail);
    window.addEventListener("ceq:upgrade", onUpgrade);
    return () => window.removeEventListener("ceq:upgrade", onUpgrade);
  }, []);

  const entitlements = data?.entitlements || {};
  const can = (feature) => !!entitlements[feature];
  const requireFeature = (feature, upgradeTo = "grow") => {
    if (can(feature)) return true;
    setUpgrade({ code: "feature_locked", feature, upgrade_to: upgradeTo });
    return false;
  };

  const detail = upgrade || {};
  const copy = FEATURE_COPY[detail.code === "workspace_locked" ? "workspace_locked" : detail.feature] ||
    { title: "Upgrade your plan", body: detail.message || "Unlock more of CreateEQ." };
  const target = (detail.upgrade_to || "grow").toUpperCase();

  return (
    <BillingContext.Provider value={{
      subscription: data?.subscription, entitlements, usage: data?.usage,
      trialDaysRemaining: data?.trialDaysRemaining, planName: data?.planName,
      can, requireFeature, refresh, openUpgrade: (d) => setUpgrade(d),
    }}>
      {children}
      <Dialog open={!!upgrade} onOpenChange={(o) => !o && setUpgrade(null)}>
        <DialogContent className="max-w-md p-0 overflow-hidden" data-testid="upgrade-dialog">
          <div className="bg-[#0B1657] p-6 text-white relative">
            <div className="ceq-grid-bg absolute inset-0 opacity-[0.08]" />
            <div className="relative">
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-white/10"><Sparkles className="h-5 w-5 text-[#F2AE4A]" /></div>
              <h3 className="mt-4 font-display text-xl font-bold">{copy.title}</h3>
              <p className="mt-2 text-sm text-white/70">{copy.body}</p>
            </div>
          </div>
          <div className="p-6">
            <div className="flex items-center gap-2 text-sm text-slate-700">
              <Check className="h-4 w-4 text-[#2962FF]" /> Included in CreateEQ {target.charAt(0) + target.slice(1).toLowerCase()}
            </div>
            <div className="mt-5 flex gap-2">
              <button data-testid="upgrade-see-plans" onClick={() => { setUpgrade(null); navigate("/pricing"); }} className="flex-1 inline-flex items-center justify-center gap-2 cta-primary px-5 py-3 text-sm font-semibold">
                See plans <ArrowRight className="h-4 w-4" />
              </button>
              <button onClick={() => setUpgrade(null)} className="rounded-full border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50">Not now</button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </BillingContext.Provider>
  );
}

export function useBilling() {
  return useContext(BillingContext) || { entitlements: {}, can: () => false, requireFeature: () => true, refresh: () => {} };
}

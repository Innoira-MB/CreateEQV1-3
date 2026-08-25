import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import { Settings2, Loader2, Save, Tag, Plus } from "lucide-react";
import api from "@/lib/api";

export default function AdminPricing() {
  const [data, setData] = useState(null);
  const [coupons, setCoupons] = useState([]);
  const [saving, setSaving] = useState(false);
  const [overrides, setOverrides] = useState({ plans: {}, trial_config: {} });
  const [coupon, setCoupon] = useState({ code: "", percent_off: 20, duration: "once" });

  const load = async () => {
    const [p, c] = await Promise.all([api.get("/admin/plans"), api.get("/admin/coupons")]);
    setData(p.data); setCoupons(c.data);
    setOverrides({ plans: {}, trial_config: { duration_days: p.data.trial_config.duration_days, credit_card_required: p.data.trial_config.credit_card_required } });
  };
  useEffect(() => { load().catch(() => toast.error("Admin only")); }, []);
  if (!data) return <div className="flex justify-center py-24"><Loader2 className="h-6 w-6 animate-spin text-[#2962FF]" /></div>;

  const setPrice = (pid, field, val) => setOverrides((o) => ({ ...o, plans: { ...o.plans, [pid]: { ...(o.plans[pid] || {}), [field]: Number(val) } } }));
  const setLimit = (pid, key, val) => setOverrides((o) => ({ ...o, plans: { ...o.plans, [pid]: { ...(o.plans[pid] || {}), entitlements: { ...((o.plans[pid] || {}).entitlements || {}), [key]: Number(val) } } } }));

  const save = async () => {
    setSaving(true);
    try { await api.put("/admin/plans", overrides); toast.success("Pricing saved"); await load(); }
    catch (e) { toast.error("Save failed"); } finally { setSaving(false); }
  };
  const addCoupon = async () => {
    if (!coupon.code.trim()) return toast.error("Add a code");
    try { await api.post("/admin/coupons", coupon); toast.success("Coupon created"); setCoupon({ code: "", percent_off: 20, duration: "once" }); load(); }
    catch (e) { toast.error("Failed"); }
  };

  const plans = ["create", "grow", "scale"].map((id) => data.plans[id]);
  const inp = "w-24 rounded-lg border border-[#B7C2FF] px-2 py-1 text-sm outline-none focus:border-[#2962FF]";

  return (
    <div className="max-w-5xl mx-auto px-6 py-10">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#6A48FF]"><Settings2 className="h-4 w-4" /> Admin · Pricing Control</div>
      <h1 className="mt-2 font-display text-3xl font-extrabold text-slate-900">Plans & pricing</h1>

      <div className="mt-6 space-y-4">
        {plans.map((p) => (
          <div key={p.id} className="rounded-2xl border border-slate-200 bg-white p-5" data-testid={`admin-plan-${p.id}`}>
            <p className="font-display font-bold text-slate-900">{p.name}</p>
            <div className="mt-3 flex flex-wrap gap-6 items-end">
              <label className="text-xs text-slate-500">Monthly $<br /><input type="number" data-testid={`price-monthly-${p.id}`} defaultValue={p.price_monthly} onChange={(e) => setPrice(p.id, "price_monthly", e.target.value)} className={`mt-1 ${inp}`} /></label>
              <label className="text-xs text-slate-500">Annual $<br /><input type="number" defaultValue={p.price_annual} onChange={(e) => setPrice(p.id, "price_annual", e.target.value)} className={`mt-1 ${inp}`} /></label>
              <label className="text-xs text-slate-500">Max brands<br /><input type="number" defaultValue={p.entitlements.maxBrands} onChange={(e) => setLimit(p.id, "maxBrands", e.target.value)} className={`mt-1 ${inp}`} /></label>
              <label className="text-xs text-slate-500">Max AI images<br /><input type="number" defaultValue={p.entitlements.maxAIImages} onChange={(e) => setLimit(p.id, "maxAIImages", e.target.value)} className={`mt-1 ${inp}`} /></label>
              <label className="text-xs text-slate-500">Max assets<br /><input type="number" defaultValue={p.entitlements.maxContentAssets} onChange={(e) => setLimit(p.id, "maxContentAssets", e.target.value)} className={`mt-1 ${inp}`} /></label>
            </div>
          </div>
        ))}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-wrap gap-6 items-end">
          <label className="text-xs text-slate-500">Trial days<br /><input type="number" data-testid="trial-days" defaultValue={data.trial_config.duration_days} onChange={(e) => setOverrides((o) => ({ ...o, trial_config: { ...o.trial_config, duration_days: Number(e.target.value) } }))} className={`mt-1 ${inp}`} /></label>
          <label className="text-xs text-slate-500 flex items-center gap-2"><input type="checkbox" data-testid="trial-cc" defaultChecked={data.trial_config.credit_card_required} onChange={(e) => setOverrides((o) => ({ ...o, trial_config: { ...o.trial_config, credit_card_required: e.target.checked } }))} /> Require credit card for trial</label>
        </div>
      </div>
      <button data-testid="admin-save-pricing" onClick={save} disabled={saving} className="mt-5 inline-flex items-center gap-2 cta-primary px-6 py-3 text-sm font-semibold disabled:opacity-60">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save changes</button>

      <h2 className="mt-10 flex items-center gap-2 font-display text-lg font-bold text-slate-900"><Tag className="h-5 w-5 text-[#2962FF]" /> Promo codes</h2>
      <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-5 flex flex-wrap gap-3 items-end">
        <label className="text-xs text-slate-500">Code<br /><input data-testid="coupon-code" value={coupon.code} onChange={(e) => setCoupon((c) => ({ ...c, code: e.target.value.toUpperCase() }))} placeholder="LAUNCH20" className="mt-1 w-40 rounded-lg border border-[#B7C2FF] px-2 py-1 text-sm outline-none focus:border-[#2962FF]" /></label>
        <label className="text-xs text-slate-500">% off<br /><input type="number" value={coupon.percent_off} onChange={(e) => setCoupon((c) => ({ ...c, percent_off: Number(e.target.value) }))} className={`mt-1 ${inp}`} /></label>
        <button data-testid="coupon-add" onClick={addCoupon} className="inline-flex items-center gap-1.5 cta-secondary px-4 py-2 text-sm font-semibold"><Plus className="h-4 w-4" /> Add</button>
      </div>
      {coupons.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {coupons.map((c) => <span key={c.code} className="rounded-full bg-[#2962FF]/10 px-3 py-1 text-xs font-semibold text-[#2962FF]">{c.code} · {c.percent_off || c.amount_off}{c.percent_off ? "%" : "$"} off</span>)}
        </div>
      )}
    </div>
  );
}

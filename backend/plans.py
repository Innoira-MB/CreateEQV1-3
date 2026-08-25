"""CreateEQ plans & entitlement engine (Phase 1).
Central, modular plan configuration + entitlement resolution. DB overrides (plan_config
collection, edited by admin) are merged over these code defaults so pricing/limits can change
without a deploy. -1 means unlimited."""
from datetime import datetime, timezone, timedelta

UNLIMITED = -1

# ---- Plan catalogue (code defaults) ----
PLANS = {
    "create": {
        "id": "create", "name": "Create", "tagline": "For individuals building their brand.",
        "value": "Create professional content fast.", "cta": "Start Creating",
        "price_monthly": 19, "price_annual": 190, "order": 1, "public": True,
        "entitlements": {
            "maxBrands": 1, "maxUsers": 1, "maxContentAssets": 40, "maxAIImages": 30,
            "completeCampaign": False, "designerMode": False, "customTemplates": False,
            "socialScheduling": False, "advancedAnalytics": False, "clientWorkspaces": 0,
            "bulkGeneration": False, "whiteLabel": False, "apiAccess": False,
            "prioritySupport": False, "repurpose": False,
        },
    },
    "grow": {
        "id": "grow", "name": "Grow", "tagline": "For businesses, marketers and growing teams.",
        "value": "Your AI Content Team.", "secondary": "Turn one brief into your complete campaign.",
        "cta": "Start Growing", "price_monthly": 49, "price_annual": 490, "order": 2,
        "popular": True, "public": True,
        "entitlements": {
            "maxBrands": 3, "maxUsers": 3, "maxContentAssets": 200, "maxAIImages": 150,
            "completeCampaign": True, "designerMode": True, "customTemplates": True,
            "socialScheduling": True, "advancedAnalytics": "basic", "clientWorkspaces": 0,
            "bulkGeneration": False, "whiteLabel": False, "apiAccess": False,
            "prioritySupport": True, "repurpose": True,
        },
    },
    "scale": {
        "id": "scale", "name": "Scale", "tagline": "For agencies and teams managing multiple brands.",
        "value": "Run your content engine across multiple brands.", "cta": "Start Scaling",
        "price_monthly": 149, "price_annual": 1490, "order": 3, "public": True,
        "entitlements": {
            "maxBrands": 15, "maxUsers": 10, "maxContentAssets": 500, "maxAIImages": 500,
            "completeCampaign": True, "designerMode": True, "customTemplates": True,
            "socialScheduling": True, "advancedAnalytics": True, "clientWorkspaces": UNLIMITED,
            "bulkGeneration": True, "whiteLabel": True, "apiAccess": True,
            "prioritySupport": True, "repurpose": True,
        },
    },
    "enterprise": {
        "id": "enterprise", "name": "Enterprise", "tagline": "Custom scale, governance and support.",
        "value": "Enterprise-grade content operations.", "cta": "Talk to Sales",
        "price_monthly": None, "price_annual": None, "order": 4, "public": False, "contact_sales": True,
        "entitlements": {
            "maxBrands": UNLIMITED, "maxUsers": UNLIMITED, "maxContentAssets": UNLIMITED,
            "maxAIImages": UNLIMITED, "completeCampaign": True, "designerMode": True,
            "customTemplates": True, "socialScheduling": True, "advancedAnalytics": True,
            "clientWorkspaces": UNLIMITED, "bulkGeneration": True, "whiteLabel": True,
            "apiAccess": True, "prioritySupport": True, "repurpose": True,
        },
    },
}

# Trial mirrors GROW features with sensible anti-abuse limits.
TRIAL_ENTITLEMENTS = {
    "maxBrands": 1, "maxUsers": 1, "maxContentAssets": 20, "maxAIImages": 10,
    "completeCampaign": True, "designerMode": True, "customTemplates": True,
    "socialScheduling": True, "advancedAnalytics": "basic", "clientWorkspaces": 0,
    "bulkGeneration": False, "whiteLabel": False, "apiAccess": False,
    "prioritySupport": True, "repurpose": True, "maxCampaigns": 3,
}

TRIAL_CONFIG = {"duration_days": 7, "credit_card_required": False, "trial_plan": "grow"}

# Optional usage add-ons (surface in Settings → Billing).
ADDONS = [
    {"id": "brand", "name": "Additional Brand Workspace", "price": 7, "unit": "/month", "grants": {"maxBrands": 1}},
    {"id": "images", "name": "Additional 100 AI Images", "price": 10, "unit": "one-time", "grants": {"maxAIImages": 100}},
    {"id": "content", "name": "Additional Content Pack", "price": 10, "unit": "one-time", "grants": {"maxContentAssets": 50}},
    {"id": "user", "name": "Additional Team Member", "price": 8, "unit": "/month", "grants": {"maxUsers": 1}},
    {"id": "client", "name": "Additional Client Workspace", "price": 10, "unit": "/month", "grants": {"clientWorkspaces": 1}},
]


def merge_overrides(overrides: dict | None) -> dict:
    """Deep-merge admin DB overrides over code defaults for plans + trial + config."""
    plans = {k: {**v, "entitlements": dict(v["entitlements"])} for k, v in PLANS.items()}
    trial_ent = dict(TRIAL_ENTITLEMENTS)
    trial_cfg = dict(TRIAL_CONFIG)
    if overrides:
        for pid, patch in (overrides.get("plans") or {}).items():
            if pid in plans:
                ent = patch.pop("entitlements", None)
                plans[pid].update(patch)
                if ent:
                    plans[pid]["entitlements"].update(ent)
        trial_ent.update(overrides.get("trial_entitlements") or {})
        trial_cfg.update(overrides.get("trial_config") or {})
    return {"plans": plans, "trial_entitlements": trial_ent, "trial_config": trial_cfg}


def entitlements_for(sub: dict, overrides: dict | None = None) -> dict:
    """Resolve effective entitlements for a subscription record."""
    merged = merge_overrides(overrides)
    status = (sub or {}).get("status", "none")
    plan = (sub or {}).get("plan", "none")
    if status == "trialing":
        return dict(merged["trial_entitlements"])
    if status in ("active",) and plan in merged["plans"]:
        return dict(merged["plans"][plan]["entitlements"])
    # expired / canceled / none -> read-only (no creation)
    locked = {k: 0 if isinstance(v, int) else False for k, v in merged["plans"]["create"]["entitlements"].items()}
    locked["locked"] = True
    return locked


def trial_days_remaining(sub: dict) -> int | None:
    if not sub or sub.get("status") != "trialing" or not sub.get("trial_end"):
        return None
    end = sub["trial_end"]
    if isinstance(end, str):
        end = datetime.fromisoformat(end)
    if end.tzinfo is None:
        end = end.replace(tzinfo=timezone.utc)
    delta = end - datetime.now(timezone.utc)
    return max(0, delta.days + (1 if delta.seconds > 0 else 0))

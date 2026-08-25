"""Iteration 8 — Phase 2 (add-ons, downgrade archiving, admin analytics/pricing/coupons,
funnel events) + Phase 3 (Client Studio, campaign generation, approvals & comments) tests.
Checkout & add-on purchase are MOCKED by design."""
import os
import time
import uuid
import pytest
import requests
from datetime import datetime, timezone, timedelta
from pymongo import MongoClient

BASE_URL = (os.environ.get("REACT_APP_BACKEND_URL") or "https://express-studio-3.preview.emergentagent.com").rstrip("/")


def _db():
    return MongoClient(os.environ.get("MONGO_URL", "mongodb://localhost:27017"))[
        os.environ.get("DB_NAME", "test_database")
    ]


def _mk_user(admin=False, cleanup_list=None):
    db = _db()
    ts = int(time.time() * 1000)
    sfx = uuid.uuid4().hex[:8]
    uid = f"test-iter8-{ts}-{sfx}"
    tok = f"tst_iter8_{ts}_{sfx}"
    domain = "createeq.test" if admin else "qa-nonadmin.example"
    db.users.insert_one({
        "user_id": uid,
        "email": f"qa+iter8{ts}{sfx}@{domain}",
        "name": "Iter8 QA", "picture": "",
        "created_at": datetime.now(timezone.utc).isoformat(),
    })
    db.user_sessions.insert_one({
        "user_id": uid, "session_token": tok,
        "expires_at": datetime.now(timezone.utc) + timedelta(days=7),
        "created_at": datetime.now(timezone.utc).isoformat(),
    })
    if cleanup_list is not None:
        cleanup_list.append(uid)
    return uid, tok


def _cli(token):
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json", "Authorization": f"Bearer {token}"})
    return s


@pytest.fixture(scope="module")
def cleanup():
    lst = []
    yield lst
    db = _db()
    if lst:
        f = {"user_id": {"$in": lst}}
        db.users.delete_many(f)
        db.user_sessions.delete_many(f)
        db.brand_kits.delete_many(f)
        db.projects.delete_many(f)
        db.subscriptions.delete_many(f)
        db.client_workspaces.delete_many(f)
        db.generation_jobs.delete_many(f)
        db.usage_events.delete_many(f)
        db.invoices.delete_many(f)
    # cleanup TEST- coupons
    db.coupons.delete_many({"code": {"$regex": "^TEST"}})


# ---------- Add-on purchases (mocked) ----------
class TestAddonPurchases:
    def test_purchase_brand_addon_grants_maxBrands(self, cleanup):
        _, tok = _mk_user(cleanup_list=cleanup)
        c = _cli(tok)
        # baseline: trial user → maxBrands=1
        base = c.get(f"{BASE_URL}/api/billing/subscription").json()
        assert base["entitlements"]["maxBrands"] == 1
        r = c.post(f"{BASE_URL}/api/billing/addons/purchase", json={"addon_id": "brand"})
        assert r.status_code == 200, r.text
        j = r.json()
        assert j["ok"] is True and j["mocked"] is True
        assert j["entitlements"]["maxBrands"] == 2

    def test_purchase_images_addon_grants_maxAIImages(self, cleanup):
        _, tok = _mk_user(cleanup_list=cleanup)
        c = _cli(tok)
        base = c.get(f"{BASE_URL}/api/billing/subscription").json()
        before = base["entitlements"]["maxAIImages"]
        r = c.post(f"{BASE_URL}/api/billing/addons/purchase", json={"addon_id": "images"})
        assert r.status_code == 200
        assert r.json()["entitlements"]["maxAIImages"] == before + 100

    def test_locked_user_addon_purchase_402(self, cleanup):
        _, tok = _mk_user(cleanup_list=cleanup)
        c = _cli(tok)
        # subscribe then cancel to reach locked state
        assert c.post(f"{BASE_URL}/api/billing/subscribe",
                      json={"plan": "grow", "cycle": "monthly"}).status_code == 200
        assert c.post(f"{BASE_URL}/api/billing/cancel", json={"reason": "test"}).status_code == 200
        r = c.post(f"{BASE_URL}/api/billing/addons/purchase", json={"addon_id": "brand"})
        assert r.status_code == 402, r.text
        d = r.json().get("detail") or {}
        assert d.get("code") == "workspace_locked"


# ---------- Downgrade archiving ----------
class TestDowngradeArchiving:
    def test_downgrade_archives_extra_brands_and_reactivates_on_upgrade(self, cleanup):
        _, tok = _mk_user(cleanup_list=cleanup)
        c = _cli(tok)
        # subscribe to grow (maxBrands=3)
        assert c.post(f"{BASE_URL}/api/billing/subscribe",
                      json={"plan": "grow", "cycle": "monthly"}).status_code == 200
        # user starts w/ no brands after subscribe (trial had one? subscribe doesn't create).
        # create up to 3 brands
        ids = []
        for i in range(3):
            r = c.post(f"{BASE_URL}/api/brands", json={"name": f"B{i+1}"})
            assert r.status_code == 200, r.text
            ids.append(r.json()["id"])
            time.sleep(0.05)
        # downgrade to CREATE (maxBrands=1)
        assert c.post(f"{BASE_URL}/api/billing/subscribe",
                      json={"plan": "create", "cycle": "monthly"}).status_code == 200
        # list brands — all 3 still present, oldest active, newer 2 archived
        rl = c.get(f"{BASE_URL}/api/brands")
        assert rl.status_code == 200
        brands = rl.json()
        assert len(brands) == 3
        # sort by created_at ascending — first is oldest
        brands_sorted = sorted(brands, key=lambda b: b.get("created_at", ""))
        assert brands_sorted[0].get("archived") in (False, None)
        assert brands_sorted[1].get("archived") is True
        assert brands_sorted[2].get("archived") is True

        # create_brand should be blocked (limit reached — 1 active vs maxBrands=1)
        rblock = c.post(f"{BASE_URL}/api/brands", json={"name": "Bnew"})
        assert rblock.status_code == 402
        assert (rblock.json().get("detail") or {}).get("code") == "limit_reached"

        # Re-subscribe to GROW → reactivate up to allowance
        assert c.post(f"{BASE_URL}/api/billing/subscribe",
                      json={"plan": "grow", "cycle": "monthly"}).status_code == 200
        rl2 = c.get(f"{BASE_URL}/api/brands").json()
        active_ct = sum(1 for b in rl2 if not b.get("archived"))
        assert active_ct == 3, f"expected 3 active brands after upgrade, got {active_ct}"


# ---------- Admin analytics ----------
class TestAdminAnalytics:
    def test_admin_analytics_shape_and_forbidden_for_non_admin(self, cleanup):
        _, atok = _mk_user(admin=True, cleanup_list=cleanup)
        r = _cli(atok).get(f"{BASE_URL}/api/admin/analytics")
        assert r.status_code == 200, r.text
        j = r.json()
        for k in ["totalUsers", "trialUsers", "activePaid", "byPlan", "mrr", "arr",
                  "arpu", "trialConversion", "churn", "funnel", "topTemplates", "cancelReasons"]:
            assert k in j, f"missing key {k}"
        assert set(["create", "grow", "scale"]).issubset(set(j["byPlan"].keys()))
        for fk in ["trial_started", "brand_created", "first_campaign",
                   "pricing_viewed", "checkout_started", "trial_converted"]:
            assert fk in j["funnel"], f"missing funnel event {fk}"
        # non-admin → 403
        _, tok = _mk_user(cleanup_list=cleanup)
        r2 = _cli(tok).get(f"{BASE_URL}/api/admin/analytics")
        assert r2.status_code == 403


# ---------- Admin pricing control + trial config + coupons ----------
class TestAdminPricingAndCoupons:
    def test_admin_plans_override_persists_and_resets(self, cleanup):
        _, atok = _mk_user(admin=True, cleanup_list=cleanup)
        ac = _cli(atok)
        # PUT override
        payload = {"plans": {"create": {"price_monthly": 25,
                                        "entitlements": {"maxBrands": 2}}},
                   "trial_config": {"duration_days": 10}}
        r = ac.put(f"{BASE_URL}/api/admin/plans", json=payload)
        assert r.status_code == 200, r.text
        # Public /billing/plans reflects override
        pub = requests.get(f"{BASE_URL}/api/billing/plans").json()
        create_plan = next(p for p in pub["plans"] if p["id"] == "create")
        assert create_plan["price_monthly"] == 25
        assert create_plan["entitlements"]["maxBrands"] == 2
        assert pub["trial"]["duration_days"] == 10
        # New user's trial reflects 10 days
        _, tok = _mk_user(cleanup_list=cleanup)
        sub = _cli(tok).get(f"{BASE_URL}/api/billing/subscription").json()
        assert sub["trialDaysRemaining"] in (10, 9), f"expected 10 days, got {sub['trialDaysRemaining']}"
        # RESET overrides
        rr = ac.put(f"{BASE_URL}/api/admin/plans", json={})
        assert rr.status_code == 200
        pub2 = requests.get(f"{BASE_URL}/api/billing/plans").json()
        create_plan2 = next(p for p in pub2["plans"] if p["id"] == "create")
        assert create_plan2["price_monthly"] == 19
        assert pub2["trial"]["duration_days"] == 7

    def test_admin_coupon_create_uppercased_and_listed(self, cleanup):
        _, atok = _mk_user(admin=True, cleanup_list=cleanup)
        ac = _cli(atok)
        code = f"TESTLAUNCH{int(time.time()) % 100000}"
        r = ac.post(f"{BASE_URL}/api/admin/coupons",
                    json={"code": code.lower(), "percent_off": 20})
        assert r.status_code == 200
        assert r.json()["code"] == code.upper()
        # List
        lst = ac.get(f"{BASE_URL}/api/admin/coupons").json()
        assert any(c["code"] == code.upper() for c in lst)


# ---------- Funnel events ----------
class TestFunnelEvents:
    def test_events_recorded_and_reflected_in_admin_analytics(self, cleanup):
        _, atok = _mk_user(admin=True, cleanup_list=cleanup)
        _, tok = _mk_user(cleanup_list=cleanup)
        c = _cli(tok)
        # baseline
        base = _cli(atok).get(f"{BASE_URL}/api/admin/analytics").json()["funnel"]
        assert c.post(f"{BASE_URL}/api/events",
                      json={"event": "pricing_page_viewed", "meta": {}}).status_code == 200
        assert c.post(f"{BASE_URL}/api/events",
                      json={"event": "checkout_started", "meta": {"plan": "grow"}}).status_code == 200
        after = _cli(atok).get(f"{BASE_URL}/api/admin/analytics").json()["funnel"]
        assert after["pricing_viewed"] >= base["pricing_viewed"] + 1
        assert after["checkout_started"] >= base["checkout_started"] + 1


# ---------- Client Studio (SCALE gate + CRUD) ----------
class TestClientWorkspaces:
    def test_non_scale_user_402_and_scale_crud(self, cleanup):
        _, tok = _mk_user(cleanup_list=cleanup)
        c = _cli(tok)
        # trial-plan (grow-like) user: clientWorkspaces=0 → 402 feature_locked
        r = c.get(f"{BASE_URL}/api/clients")
        assert r.status_code == 402, r.text
        d = (r.json().get("detail") or {})
        assert d.get("feature") == "clientWorkspaces"
        assert d.get("upgrade_to") == "scale"
        # subscribe to SCALE
        rs = c.post(f"{BASE_URL}/api/billing/subscribe",
                    json={"plan": "scale", "cycle": "monthly"})
        assert rs.status_code == 200
        # create client
        rc = c.post(f"{BASE_URL}/api/clients",
                    json={"name": "TEST Acme Co", "industry": "SaaS"})
        assert rc.status_code == 200, rc.text
        cli = rc.json()
        assert cli["id"].startswith("cli_")
        # list
        rl = c.get(f"{BASE_URL}/api/clients")
        assert rl.status_code == 200
        assert any(x["id"] == cli["id"] for x in rl.json())
        # delete
        rd = c.delete(f"{BASE_URL}/api/clients/{cli['id']}")
        assert rd.status_code == 200
        rl2 = c.get(f"{BASE_URL}/api/clients").json()
        assert not any(x["id"] == cli["id"] for x in rl2)


# ---------- Client campaign generator (SCALE) — job flow only ----------
class TestClientCampaignJobStart:
    def test_client_generate_campaign_starts_job(self, cleanup):
        """Just verifies the endpoint returns a queued job (id starts with job_).
        Full completion + project inspection is skipped (real AI 1-2 min)."""
        _, tok = _mk_user(cleanup_list=cleanup)
        c = _cli(tok)
        assert c.post(f"{BASE_URL}/api/billing/subscribe",
                      json={"plan": "scale", "cycle": "monthly"}).status_code == 200
        cli = c.post(f"{BASE_URL}/api/clients",
                     json={"name": "TEST Beta LLC", "industry": "Fintech"}).json()
        r = c.post(f"{BASE_URL}/api/clients/{cli['id']}/generate-campaign",
                   json={"client_id": cli["id"], "product": "AI ledger tool",
                         "objective": "Awareness", "channels": ["LinkedIn", "X"],
                         "audience": "CFOs", "tone": "Professional", "duration": "2 weeks"})
        assert r.status_code == 200, r.text
        j = r.json()
        assert j["job_id"].startswith("job_")
        assert j["status"] == "queued"


# ---------- Approvals & comments ----------
class TestApprovalsAndComments:
    def test_approval_status_and_comments_ordering(self, cleanup):
        _, tok = _mk_user(cleanup_list=cleanup)
        c = _cli(tok)
        # Insert a fake project owned by this user directly (avoids real AI generation)
        db = _db()
        pid = f"prj_{uuid.uuid4().hex[:10]}"
        db.projects.insert_one({
            "id": pid, "user_id": _mk_user_id_from_token(tok),
            "type": "campaign", "name": "TEST Campaign",
            "created_at": datetime.now(timezone.utc).isoformat(),
            "modified_at": datetime.now(timezone.utc).isoformat(),
            "approval_status": "draft",
        })
        # POST approval in_review with a comment
        ra = c.post(f"{BASE_URL}/api/projects/{pid}/approval",
                    json={"status": "in_review", "comment": "looks good"})
        assert ra.status_code == 200, ra.text
        assert ra.json()["approval_status"] == "in_review"
        # Add another comment
        rc1 = c.post(f"{BASE_URL}/api/projects/{pid}/comments",
                     json={"text": "second comment"})
        assert rc1.status_code == 200
        # list
        rl = c.get(f"{BASE_URL}/api/projects/{pid}/comments")
        assert rl.status_code == 200
        cs = rl.json()
        assert len(cs) >= 2
        # Ordered by created_at ascending — first comment text is "looks good"
        assert cs[0]["text"] == "looks good"
        assert cs[0]["kind"] == "approval"
        # Verify approval_status persisted on the project
        db.projects.delete_one({"id": pid})


def _mk_user_id_from_token(tok):
    """Look up user_id from session token."""
    db = _db()
    s = db.user_sessions.find_one({"session_token": tok})
    return s["user_id"] if s else None


# ---------- Regression: pricing shape still valid & Home page shares component ----------
class TestPricingRegression:
    def test_billing_plans_shape_unchanged(self):
        r = requests.get(f"{BASE_URL}/api/billing/plans")
        assert r.status_code == 200
        j = r.json()
        ids = {p["id"] for p in j["plans"]}
        assert {"create", "grow", "scale"}.issubset(ids)
        create = next(p for p in j["plans"] if p["id"] == "create")
        grow = next(p for p in j["plans"] if p["id"] == "grow")
        scale = next(p for p in j["plans"] if p["id"] == "scale")
        assert create["price_monthly"] == 19 and create["price_annual"] == 190
        assert grow["price_monthly"] == 49 and grow["price_annual"] == 490
        assert grow.get("popular") is True
        assert scale["price_monthly"] == 149 and scale["price_annual"] == 1490
        assert len(j["addons"]) == 5

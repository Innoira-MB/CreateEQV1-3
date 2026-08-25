"""Iteration 7 — Monetization/Billing & Entitlements tests (Phase 1, MOCKED checkout)."""
import os
import time
import uuid
import pytest
import requests
from datetime import datetime, timezone, timedelta
from pymongo import MongoClient

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/")


# ---------- helpers ----------
def _db():
    return MongoClient(os.environ.get("MONGO_URL", "mongodb://localhost:27017"))[
        os.environ.get("DB_NAME", "test_database")
    ]


def _mk_user(admin=False, cleanup_list=None):
    """Insert a fresh user + session, return (user_id, token)."""
    db = _db()
    ts = int(time.time() * 1000)
    sfx = uuid.uuid4().hex[:8]
    uid = f"test-iter7-{ts}-{sfx}"
    tok = f"tst_iter7_{ts}_{sfx}"
    email_domain = "createeq.test" if admin else "qa-nonadmin.example"
    db.users.insert_one({
        "user_id": uid,
        "email": f"qa+iter7{ts}{sfx}@{email_domain}",
        "name": "Iter7 QA", "picture": "",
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
        db.users.delete_many({"user_id": {"$in": lst}})
        db.user_sessions.delete_many({"user_id": {"$in": lst}})
        db.brand_kits.delete_many({"user_id": {"$in": lst}})
        db.projects.delete_many({"user_id": {"$in": lst}})
        db.subscriptions.delete_many({"user_id": {"$in": lst}})
        db.ai_usage.delete_many({"user_id": {"$in": lst}})
        db.invoices.delete_many({"user_id": {"$in": lst}})


# =============================================================
# 1) GET /api/billing/plans (public)
# =============================================================
class TestBillingPlansPublic:
    def test_plans_public_shape(self):
        r = requests.get(f"{BASE_URL}/api/billing/plans")
        assert r.status_code == 200, r.text
        data = r.json()
        assert "plans" in data and "trial" in data and "addons" in data
        by_id = {p["id"]: p for p in data["plans"]}
        for pid in ("create", "grow", "scale", "enterprise"):
            assert pid in by_id, f"missing plan {pid}"
        assert by_id["create"]["price_monthly"] == 19
        assert by_id["create"]["price_annual"] == 190
        assert by_id["grow"]["price_monthly"] == 49
        assert by_id["grow"]["price_annual"] == 490
        assert by_id["grow"].get("popular") is True
        assert by_id["scale"]["price_monthly"] == 149
        assert by_id["scale"]["price_annual"] == 1490
        assert data["trial"]["duration_days"] == 7
        assert data["trial"]["credit_card_required"] is False
        assert len(data["addons"]) == 5


# =============================================================
# 2) Auto-trial for a brand-new user
# =============================================================
class TestAutoTrial:
    def test_new_user_auto_trial(self, cleanup):
        _, tok = _mk_user(cleanup_list=cleanup)
        r = _cli(tok).get(f"{BASE_URL}/api/billing/subscription")
        assert r.status_code == 200, r.text
        body = r.json()
        sub = body["subscription"]
        ent = body["entitlements"]
        assert sub["status"] == "trialing"
        assert sub["plan"] == "grow"
        assert body["trialDaysRemaining"] in (6, 7)  # tolerate rounding
        assert ent["completeCampaign"] is True
        assert ent["maxBrands"] == 1
        assert "usage" in body


# =============================================================
# 3) Entitlement gating (402)
# =============================================================
class TestGating:
    def test_trial_2nd_brand_limit(self, cleanup):
        _, tok = _mk_user(cleanup_list=cleanup)
        c = _cli(tok)
        # trial (auto) -> maxBrands=1 -> 1st ok, 2nd -> 402
        r1 = c.post(f"{BASE_URL}/api/brands", json={"name": "B1"})
        assert r1.status_code == 200, r1.text
        r2 = c.post(f"{BASE_URL}/api/brands", json={"name": "B2"})
        assert r2.status_code == 402, r2.text
        d = r2.json()["detail"]
        assert d["code"] == "limit_reached"
        assert d["feature"] == "maxBrands"

    def _to_create_plan(self, tok):
        r = _cli(tok).post(f"{BASE_URL}/api/billing/subscribe",
                           json={"plan": "create", "cycle": "monthly"})
        assert r.status_code == 200, r.text
        assert r.json()["subscription"]["plan"] == "create"

    def test_create_plan_campaign_generate_locked(self, cleanup):
        _, tok = _mk_user(cleanup_list=cleanup)
        self._to_create_plan(tok)
        r = _cli(tok).post(f"{BASE_URL}/api/campaigns/generate",
                           json={"brief": "Launch", "goal": "Awareness",
                                 "platforms": ["LinkedIn"], "asset_types": []})
        assert r.status_code == 402, r.text
        d = r.json()["detail"]
        assert d["code"] == "feature_locked"
        assert d["feature"] == "completeCampaign"

    def test_create_plan_repurpose_locked(self, cleanup):
        _, tok = _mk_user(cleanup_list=cleanup)
        self._to_create_plan(tok)
        # repurpose is form endpoint
        r = requests.post(f"{BASE_URL}/api/repurpose",
                          headers={"Authorization": f"Bearer {tok}"},
                          data={"target": "carousel", "platform": "LinkedIn", "text": "hi " * 60})
        assert r.status_code == 402, r.text
        d = r.json()["detail"]
        assert d["code"] == "feature_locked"
        assert d["feature"] == "repurpose"

    def test_create_plan_project_images_locked(self, cleanup):
        _, tok = _mk_user(cleanup_list=cleanup)
        self._to_create_plan(tok)
        # enforce_feature fires before ownership lookup — fake id is fine
        r = _cli(tok).post(
            f"{BASE_URL}/api/projects/fake-id/generate-images",
            json={"subject": "x", "lighting": "x", "palette": "x", "style": "x", "slide_indices": [0]},
        )
        assert r.status_code == 402, r.text
        d = r.json()["detail"]
        assert d["code"] == "feature_locked"
        assert d["feature"] == "designerMode"

    def test_create_plan_jobs_campaign_locked(self, cleanup):
        _, tok = _mk_user(cleanup_list=cleanup)
        self._to_create_plan(tok)
        r = _cli(tok).post(f"{BASE_URL}/api/jobs",
                           json={"kind": "campaign-generate", "payload": {}})
        assert r.status_code == 402, r.text
        d = r.json()["detail"]
        assert d["code"] == "feature_locked"
        assert d["feature"] == "completeCampaign"


# =============================================================
# 4) Mocked subscribe/cancel + read-only preservation
# =============================================================
class TestSubscribeCancel:
    def test_subscribe_grow_annual_activates(self, cleanup):
        _, tok = _mk_user(cleanup_list=cleanup)
        c = _cli(tok)
        r = c.post(f"{BASE_URL}/api/billing/subscribe",
                   json={"plan": "grow", "cycle": "annual"})
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["mocked"] is True
        sub = body["subscription"]
        assert sub["status"] == "active"
        assert sub["plan"] == "grow"
        assert sub["billing_cycle"] == "annual"
        # GET verifies persistence + entitlements
        r2 = c.get(f"{BASE_URL}/api/billing/subscription")
        assert r2.status_code == 200
        b2 = r2.json()
        assert b2["subscription"]["status"] == "active"
        assert b2["entitlements"]["completeCampaign"] is True
        assert b2["entitlements"].get("locked") is not True

    def test_cancel_locks_workspace_but_preserves_data(self, cleanup):
        uid, tok = _mk_user(cleanup_list=cleanup)
        c = _cli(tok)
        # subscribe first so cancel transitions active -> canceled
        assert c.post(f"{BASE_URL}/api/billing/subscribe",
                      json={"plan": "grow", "cycle": "monthly"}).status_code == 200
        # create a brand + fake project row we can verify preserved
        br = c.post(f"{BASE_URL}/api/brands", json={"name": "PreCancelBrand"})
        assert br.status_code == 200, br.text
        _db().projects.insert_one({
            "id": f"proj_{uuid.uuid4().hex[:8]}", "user_id": uid, "type": "project",
            "kind": "post", "title": "kept", "content": {},
            "created_at": datetime.now(timezone.utc).isoformat(),
        })
        # cancel
        rc = c.post(f"{BASE_URL}/api/billing/cancel", json={"reason": "testing"})
        assert rc.status_code == 200
        assert rc.json()["status"] == "canceled"
        # locked entitlements
        rsub = c.get(f"{BASE_URL}/api/billing/subscription")
        assert rsub.json()["entitlements"].get("locked") is True
        # creation call returns 402 workspace_locked
        rgen = c.post(f"{BASE_URL}/api/express/generate",
                      json={"idea": "hello", "platform": "LinkedIn", "format": "post",
                            "goal": "Awareness"})
        assert rgen.status_code == 402, rgen.text
        assert rgen.json()["detail"]["code"] == "workspace_locked"
        # data preserved on GET
        rb = c.get(f"{BASE_URL}/api/brands")
        assert rb.status_code == 200
        assert any(b["name"] == "PreCancelBrand" for b in rb.json())
        rp = c.get(f"{BASE_URL}/api/projects")
        assert rp.status_code == 200
        assert any(p.get("title") == "kept" for p in rp.json())


# =============================================================
# 5) Admin pricing control + coupons
# =============================================================
class TestAdmin:
    def test_admin_plans_get_put_and_reset(self, cleanup):
        _, atok = _mk_user(admin=True, cleanup_list=cleanup)
        ac = _cli(atok)
        r = ac.get(f"{BASE_URL}/api/admin/plans")
        assert r.status_code == 200, r.text
        assert "plans" in r.json()

        # override create.price_monthly = 25
        put = ac.put(f"{BASE_URL}/api/admin/plans",
                     json={"plans": {"create": {"price_monthly": 25}}})
        assert put.status_code == 200
        # public reflects it
        pub = requests.get(f"{BASE_URL}/api/billing/plans").json()
        create = next(p for p in pub["plans"] if p["id"] == "create")
        assert create["price_monthly"] == 25, create

        # reset
        reset = ac.put(f"{BASE_URL}/api/admin/plans", json={})
        assert reset.status_code == 200
        pub2 = requests.get(f"{BASE_URL}/api/billing/plans").json()
        create2 = next(p for p in pub2["plans"] if p["id"] == "create")
        assert create2["price_monthly"] == 19

    def test_admin_coupons_create_list(self, cleanup):
        _, atok = _mk_user(admin=True, cleanup_list=cleanup)
        ac = _cli(atok)
        code = f"TEST{uuid.uuid4().hex[:6].upper()}"
        cr = ac.post(f"{BASE_URL}/api/admin/coupons",
                     json={"code": code, "percent_off": 20})
        assert cr.status_code == 200, cr.text
        assert cr.json()["code"] == code.upper()
        lst = ac.get(f"{BASE_URL}/api/admin/coupons")
        assert lst.status_code == 200
        assert any(c["code"] == code.upper() for c in lst.json())
        # cleanup coupon
        _db().coupons.delete_one({"code": code.upper()})

    def test_non_admin_forbidden(self, cleanup):
        _, tok = _mk_user(admin=False, cleanup_list=cleanup)
        c = _cli(tok)
        assert c.get(f"{BASE_URL}/api/admin/plans").status_code == 403
        assert c.put(f"{BASE_URL}/api/admin/plans", json={}).status_code == 403
        assert c.get(f"{BASE_URL}/api/admin/coupons").status_code == 403
        assert c.post(f"{BASE_URL}/api/admin/coupons",
                      json={"code": "NOPE"}).status_code == 403


# =============================================================
# 6) Regression on entitled trial user
# =============================================================
class TestRegressionEntitled:
    def test_auth_me_and_design_meta_ok(self, cleanup):
        _, tok = _mk_user(cleanup_list=cleanup)
        c = _cli(tok)
        assert c.get(f"{BASE_URL}/api/auth/me").status_code == 200
        assert c.get(f"{BASE_URL}/api/design/meta").status_code == 200
        # trial user can list projects/brands (empty ok)
        assert c.get(f"{BASE_URL}/api/projects").status_code == 200
        assert c.get(f"{BASE_URL}/api/brands").status_code == 200

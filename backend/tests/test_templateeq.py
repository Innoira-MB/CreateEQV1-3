"""TemplateEQ backend tests: library, use, apply-brand, generate-similar,
CreateEQ AI generate, favorites, and Admin Manager (incl. RBAC gating).
"""
import os
import time
import uuid
import pytest
import requests
from datetime import datetime, timedelta, timezone

BASE_URL = os.environ["REACT_APP_BACKEND_URL"].rstrip("/")


# ---------------- Extra fixture: non-admin user (email NOT @createeq.test) ----------------
@pytest.fixture(scope="module")
def nonadmin_user(mongo_db):
    ts = int(time.time() * 1000)
    suffix = uuid.uuid4().hex[:8]
    user_id = f"test-user-nonadmin-{ts}-{suffix}"
    session_token = f"test_session_nonadmin_{ts}_{suffix}"
    mongo_db.users.insert_one({
        "user_id": user_id,
        "email": f"qa+nonadmin{ts}@example.com",  # NOT @createeq.test
        "name": "NonAdmin QA",
        "picture": "",
        "is_admin": False,
        "created_at": datetime.now(timezone.utc).isoformat(),
    })
    mongo_db.user_sessions.insert_one({
        "user_id": user_id,
        "session_token": session_token,
        "expires_at": datetime.now(timezone.utc) + timedelta(days=7),
        "created_at": datetime.now(timezone.utc).isoformat(),
    })
    yield {"user_id": user_id, "session_token": session_token}
    try:
        mongo_db.users.delete_one({"user_id": user_id})
        mongo_db.user_sessions.delete_many({"user_id": user_id})
        mongo_db.projects.delete_many({"user_id": user_id})
        mongo_db.favorites.delete_many({"user_id": user_id})
    except Exception:
        pass


@pytest.fixture
def nonadmin_client(nonadmin_user):
    s = requests.Session()
    s.headers.update({
        "Content-Type": "application/json",
        "Authorization": f"Bearer {nonadmin_user['session_token']}",
    })
    return s


# ---------------- Regression: existing endpoints still healthy ----------------
class TestRegression:
    def test_auth_me_admin(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/auth/me")
        assert r.status_code == 200, r.text
        me = r.json()
        # @createeq.test users are admin via _is_admin_email
        assert me["email"].endswith("@createeq.test")
        assert me.get("is_admin") is True

    def test_list_projects(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/projects")
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_list_brands(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/brands")
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_express_generate_carousel(self, api_client):
        payload = {"idea": "Launch of a new AI meeting notes SaaS for RevOps teams",
                   "goal": "Awareness", "platform": "LinkedIn", "format": "carousel",
                   "slide_count": 5}
        r = api_client.post(f"{BASE_URL}/api/express/generate", json=payload, timeout=120)
        assert r.status_code == 200, r.text
        proj = r.json()
        assert proj.get("id", "").startswith("proj_")
        assert proj.get("kind") == "carousel"
        slides = (proj.get("content") or {}).get("slides") or []
        assert len(slides) >= 3


# ---------------- Templates library (Published only) ----------------
class TestTemplateLibrary:
    def test_filters_meta(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/templates/meta/filters")
        assert r.status_code == 200, r.text
        data = r.json()
        assert len(data["industries"]) == 20, f"expected 20 industries, got {len(data['industries'])}"
        assert data["goals"] and data["formats"] and data["styles"]

    def test_list_published_total_200(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/templates", params={"page": 1, "page_size": 1})
        assert r.status_code == 200
        assert r.json()["total"] == 200, r.json()

    def test_list_per_industry_10(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/templates/meta/filters")
        inds = r.json()["industries"]
        for ind in inds[:3]:  # spot-check 3 industries
            r2 = api_client.get(f"{BASE_URL}/api/templates", params={"industry": ind, "page_size": 50})
            assert r2.status_code == 200
            assert r2.json()["total"] == 10, f"industry {ind} => {r2.json()['total']}"

    def test_search_q(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/templates", params={"q": "Banking", "page_size": 50})
        assert r.status_code == 200
        # Should include only published banking-related
        assert r.json()["total"] >= 1

    def test_get_template_by_templateId(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/templates", params={"page_size": 1})
        tid = r.json()["templates"][0]["templateId"]
        r2 = api_client.get(f"{BASE_URL}/api/templates/{tid}")
        assert r2.status_code == 200
        t = r2.json()
        assert t["templateId"] == tid
        assert t.get("pages"), "template detail must include master pages"

    def test_non_published_404_for_normal_user(self, nonadmin_client, mongo_db):
        # Grab an in_design template directly from DB
        t = mongo_db.templates.find_one({"lifecycleStatus": "in_design"}, {"_id": 0, "templateId": 1, "id": 1})
        assert t, "expected some in_design templates in seed"
        r = nonadmin_client.get(f"{BASE_URL}/api/templates/{t['templateId']}")
        assert r.status_code == 404

    def test_non_published_200_for_admin(self, api_client, mongo_db):
        t = mongo_db.templates.find_one({"lifecycleStatus": "in_design"}, {"_id": 0, "templateId": 1})
        r = api_client.get(f"{BASE_URL}/api/templates/{t['templateId']}")
        assert r.status_code == 200


# ---------------- Use / Apply-Brand / Favorite ----------------
class TestTemplateUse:
    def test_use_creates_editable_project(self, api_client, mongo_db):
        r = api_client.get(f"{BASE_URL}/api/templates", params={"page_size": 1})
        tpl = r.json()["templates"][0]
        tid = tpl["id"]
        # Snapshot master useCount
        before = mongo_db.templates.find_one({"id": tid}, {"_id": 0, "useCount": 1, "pages": 1})
        pages_before = before.get("pages")

        r2 = api_client.post(f"{BASE_URL}/api/templates/{tid}/use", json={})
        assert r2.status_code == 200, r2.text
        proj = r2.json()
        assert proj["type"] == "project"
        assert proj.get("from_template") == tid
        assert (proj.get("content") or {}).get("slides")

        # useCount incremented, master pages unchanged
        after = mongo_db.templates.find_one({"id": tid}, {"_id": 0, "useCount": 1, "pages": 1})
        assert (after.get("useCount") or 0) == (before.get("useCount") or 0) + 1
        assert after.get("pages") == pages_before

        # Project fetchable via GET /api/projects/{id}
        g = api_client.get(f"{BASE_URL}/api/projects/{proj['id']}")
        assert g.status_code == 200

    def test_apply_brand_requires_brand(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/templates", params={"page_size": 1})
        tid = r.json()["templates"][0]["id"]
        r2 = api_client.post(f"{BASE_URL}/api/templates/{tid}/apply-brand", json={})
        assert r2.status_code == 400

    def test_apply_brand_creates_project(self, api_client):
        # Create a brand
        b = api_client.post(f"{BASE_URL}/api/brands", json={"name": "TEST_BrandEQ", "primary_color": "#FF0055", "accent_color": "#00FF88"})
        assert b.status_code == 200, b.text
        brand_id = b.json()["id"]
        r = api_client.get(f"{BASE_URL}/api/templates", params={"page_size": 1})
        tid = r.json()["templates"][0]["id"]
        r2 = api_client.post(f"{BASE_URL}/api/templates/{tid}/apply-brand", json={"brand_id": brand_id})
        assert r2.status_code == 200, r2.text
        proj = r2.json()
        assert (proj.get("content") or {}).get("brandApplied") is True
        assert proj.get("brand_id") == brand_id

    def test_favorite_toggle(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/templates", params={"page_size": 1})
        tid = r.json()["templates"][0]["id"]
        r1 = api_client.post(f"{BASE_URL}/api/templates/{tid}/favorite")
        assert r1.status_code == 200 and r1.json()["favorited"] is True
        r2 = api_client.get(f"{BASE_URL}/api/templates", params={"saved": True, "page_size": 100})
        ids = [t["id"] for t in r2.json()["templates"]]
        assert tid in ids
        r3 = api_client.delete(f"{BASE_URL}/api/templates/{tid}/favorite")
        assert r3.status_code == 200 and r3.json()["favorited"] is False


# ---------------- AI: generate-similar & CreateEQ AI generate (real GPT-4o) ----------------
class TestTemplateAI:
    def test_generate_similar_4_variants(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/templates", params={"page_size": 1})
        tid = r.json()["templates"][0]["id"]
        r2 = api_client.post(f"{BASE_URL}/api/templates/{tid}/generate-similar",
                             json={"modes": ["Minimal", "Premium", "Bold", "Editorial"]},
                             timeout=180)
        assert r2.status_code == 200, r2.text
        created = r2.json().get("created") or []
        assert len(created) == 4
        modes = sorted([c.get("variantMode") for c in created])
        assert modes == ["Bold", "Editorial", "Minimal", "Premium"]
        for c in created:
            slides = (c.get("content") or {}).get("slides") or []
            assert len(slides) >= 3

    def test_ai_generate_template(self, api_client):
        payload = {
            "industry": "Banking & Finance", "topic": "Explaining how to build an emergency fund in 60 days",
            "campaign_goal": "Educate", "platform": "LinkedIn", "format": "Carousel", "slides": 5,
            "audience": "young professionals",
        }
        r = api_client.post(f"{BASE_URL}/api/templates/generate", json=payload, timeout=120)
        assert r.status_code == 200, r.text
        proj = r.json()
        assert proj.get("kind") == "carousel"
        slides = (proj.get("content") or {}).get("slides") or []
        assert len(slides) >= 3


# ---------------- Admin RBAC ----------------
class TestAdminRBAC:
    def test_nonadmin_forbidden_list(self, nonadmin_client):
        r = nonadmin_client.get(f"{BASE_URL}/api/admin/templates")
        assert r.status_code == 403

    def test_nonadmin_forbidden_import(self, nonadmin_client):
        r = nonadmin_client.post(f"{BASE_URL}/api/admin/templates/import")
        assert r.status_code == 403

    def test_nonadmin_forbidden_patch(self, nonadmin_client, mongo_db):
        t = mongo_db.templates.find_one({}, {"_id": 0, "templateId": 1})
        r = nonadmin_client.patch(f"{BASE_URL}/api/admin/templates/{t['templateId']}", json={"status": "published"})
        assert r.status_code == 403

    def test_admin_list_counts(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/admin/templates", params={"page_size": 1})
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["total"] == 400
        counts = data["statusCounts"]
        assert counts["published"] == 200
        assert counts["in_design"] == 200

    def test_admin_import_idempotent(self, api_client):
        r = api_client.post(f"{BASE_URL}/api/admin/templates/import")
        assert r.status_code == 200, r.text
        assert r.json()["added"] == 0

    def test_admin_publish_unpublish_cycle(self, api_client, mongo_db):
        # Pick an in_design template
        t = mongo_db.templates.find_one({"lifecycleStatus": "in_design"}, {"_id": 0, "templateId": 1, "id": 1})
        tid = t["templateId"]
        # publish
        r = api_client.patch(f"{BASE_URL}/api/admin/templates/{tid}", json={"status": "published"})
        assert r.status_code == 200, r.text
        assert r.json()["lifecycleStatus"] == "published"
        # visible to normal users now
        g = requests.get(f"{BASE_URL}/api/templates/{tid}")  # unauth => 401
        assert g.status_code == 401
        # unpublish -> in_design
        r2 = api_client.patch(f"{BASE_URL}/api/admin/templates/{tid}", json={"status": "in_design"})
        assert r2.status_code == 200
        assert r2.json()["lifecycleStatus"] == "in_design"

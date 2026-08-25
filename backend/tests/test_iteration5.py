"""Iteration 5 backend tests — Designer Mode meta, expand-campaign job, v4 vivid gradients, template design defaults."""
import os
import time
import pytest

BASE = os.environ.get("REACT_APP_BACKEND_URL", "https://express-studio-3.preview.emergentagent.com").rstrip("/")


# ---------- /api/design/meta ----------
class TestDesignMeta:
    def test_requires_auth(self):
        import requests
        r = requests.get(f"{BASE}/api/design/meta")
        assert r.status_code in (401, 403)

    def test_shape_and_content(self, api_client):
        r = api_client.get(f"{BASE}/api/design/meta")
        assert r.status_code == 200
        d = r.json()
        assert set(["fonts", "sizePresets", "industryRecommendations"]).issubset(d.keys())
        assert isinstance(d["fonts"], list) and len(d["fonts"]) == 8
        assert "Outfit" in d["fonts"] and "Inter" in d["fonts"]
        assert isinstance(d["sizePresets"], list) and len(d["sizePresets"]) == 5
        for p in d["sizePresets"]:
            for k in ("id", "label", "ratio", "platforms", "rec"):
                assert k in p, f"missing {k} in {p}"
            assert isinstance(p["platforms"], list) and len(p["platforms"]) >= 1
        recs = d["industryRecommendations"]
        assert isinstance(recs, dict) and len(recs) >= 6
        for ind in ("Banking & FinTech", "SaaS & AI", "Fashion & Luxury"):
            assert ind in recs
            for k in ("platform", "size", "hint"):
                assert k in recs[ind]


# ---------- Templates v4 gradients + design defaults ----------
class TestTemplatesV4:
    def test_400_published_and_vivid_gradients(self, api_client):
        r = api_client.get(f"{BASE}/api/templates?page_size=1")
        assert r.status_code == 200
        assert r.json()["total"] == 400

        # Fetch a large slice to check gradient variety across and within industries
        r2 = api_client.get(f"{BASE}/api/templates?page_size=200")
        assert r2.status_code == 200
        tpls = r2.json()["templates"]
        assert len(tpls) >= 150

        bgs_by_industry = {}
        for t in tpls:
            preview = t.get("preview") or []
            assert preview, f"template {t.get('templateId')} missing preview"
            bg = preview[0].get("bg") or ""
            assert "gradient" in bg, f"non-gradient bg: {bg}"
            # vivid multi-stop => at least 2 %s + at least 2 hex colours
            hex_count = bg.count("#")
            assert hex_count >= 2, f"expected multi-stop gradient, got {bg}"
            bgs_by_industry.setdefault(t["industry"], set()).add(bg)

        # Cross-industry distinctness (should hold)
        first_bgs = {ind: next(iter(bgs)) for ind, bgs in bgs_by_industry.items()}
        assert len(set(first_bgs.values())) >= max(2, len(first_bgs) - 1), \
            f"industries share bgs: {first_bgs}"

        # Within-industry variation: at least one industry should have >1 distinct bg
        # per review-request "seed-rotated recipes"
        varied = [ind for ind, bgs in bgs_by_industry.items() if len(bgs) > 1]
        assert varied, (
            "BUG: seed-rotated recipes NOT applied within industry — every industry's "
            "20 templates share an identical page[0].bg. Expected recipe index to rotate "
            f"by templateId. Sample: {dict(list(bgs_by_industry.items())[:2])}"
        )

    def test_template_design_defaults_in_content(self, api_client):
        # Design defaults live in project content (from template_to_content). Verify by using template.
        r = api_client.get(f"{BASE}/api/templates?page_size=1")
        tid = r.json()["templates"][0]["templateId"]
        r2 = api_client.get(f"{BASE}/api/templates/{tid}")
        assert r2.status_code == 200
        # Raw template must have pages carrying accent/bg (v4)
        pages = r2.json().get("pages") or []
        assert pages and "bg" in pages[0]

    def test_use_template_carries_design(self, api_client, mongo_db, test_user):
        r = api_client.get(f"{BASE}/api/templates?page_size=1")
        tid = r.json()["templates"][0]["templateId"]
        r2 = api_client.post(f"{BASE}/api/templates/{tid}/use", json={})
        assert r2.status_code == 200, r2.text
        pid = r2.json().get("project_id") or r2.json().get("id")
        assert pid
        # Fetch project
        r3 = api_client.get(f"{BASE}/api/projects/{pid}")
        assert r3.status_code == 200
        proj = r3.json()
        design = (proj.get("content") or {}).get("design")
        assert isinstance(design, dict), f"project design missing: {proj.get('content')}"
        assert "fontFamily" in design and "headlineSize" in design
        # cleanup
        mongo_db.projects.delete_one({"project_id": pid, "user_id": test_user["user_id"]})


# ---------- expand-campaign async job ----------
class TestExpandCampaignJob:
    def test_expand_campaign_completes(self, api_client, mongo_db, test_user):
        r = api_client.get(f"{BASE}/api/templates?page_size=1")
        tid = r.json()["templates"][0]["templateId"]
        r2 = api_client.post(f"{BASE}/api/templates/{tid}/expand-campaign", json={})
        assert r2.status_code == 200, r2.text
        job_id = r2.json().get("job_id")
        assert job_id and r2.json().get("status") == "queued"

        # Poll up to 120s
        deadline = time.time() + 120
        status = None
        result = None
        while time.time() < deadline:
            jr = api_client.get(f"{BASE}/api/jobs/{job_id}")
            assert jr.status_code == 200, jr.text
            j = jr.json()
            status = j["status"]
            if status in ("completed", "failed"):
                result = j.get("result")
                if status == "failed":
                    pytest.fail(f"job failed: {j.get('error')}")
                break
            time.sleep(3)
        assert status == "completed", f"job did not complete in time (last={status})"
        assert result and result.get("project_id"), f"no project_id in result: {result}"
        pid = result["project_id"]

        # Fetch the campaign project
        rp = api_client.get(f"{BASE}/api/projects/{pid}")
        assert rp.status_code == 200
        proj = rp.json()
        assert proj.get("type") == "campaign", f"expected type=campaign got {proj.get('type')}"
        mongo_db.projects.delete_one({"project_id": pid, "user_id": test_user["user_id"]})


# ---------- Regression on key endpoints ----------
class TestRegression:
    def test_auth_me(self, api_client):
        r = api_client.get(f"{BASE}/api/auth/me")
        assert r.status_code == 200
        assert "user_id" in r.json()

    def test_projects_list(self, api_client):
        r = api_client.get(f"{BASE}/api/projects")
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_brand_kits_list(self, api_client):
        r = api_client.get(f"{BASE}/api/brands")
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_templates_filters(self, api_client):
        r = api_client.get(f"{BASE}/api/templates/meta/filters")
        assert r.status_code == 200
        d = r.json()
        assert "industries" in d

    def test_admin_templates_visible(self, api_client):
        r = api_client.get(f"{BASE}/api/admin/templates?page_size=1")
        assert r.status_code == 200
        assert r.json().get("total", 0) >= 400

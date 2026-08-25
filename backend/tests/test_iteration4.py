"""Iteration 4 tests: async job queue, master design pass, brand auto-import."""
import time
import os
import pytest
import requests

BASE_URL = os.environ["REACT_APP_BACKEND_URL"].rstrip("/")


def _poll_job(client, job_id, max_wait=180):
    """Poll job until completed or failed. Returns final job dict."""
    start = time.time()
    last = None
    while time.time() - start < max_wait:
        r = client.get(f"{BASE_URL}/api/jobs/{job_id}")
        assert r.status_code == 200, r.text
        last = r.json()
        if last["status"] in ("completed", "failed"):
            return last
        time.sleep(2)
    return last


# ---------------- Master Design Pass ----------------
class TestMasterDesign:
    def test_templates_400_published(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/templates?page_size=1000")
        assert r.status_code == 200
        data = r.json()
        assert data.get("total") == 400, f"expected 400 published templates, got {data.get('total')}"
        items = data.get("templates") or []
        assert len(items) >= 200

    def test_per_industry_accent_differs(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/templates?page_size=200")
        items = r.json().get("templates") or []
        by_industry = {}
        for t in items:
            ind = t.get("industry")
            if ind and ind not in by_industry:
                by_industry[ind] = t
            if len(by_industry) >= 3:
                break
        assert len(by_industry) >= 2
        accents = set()
        for t in by_industry.values():
            slug = t.get("slug") or t.get("id")
            det = api_client.get(f"{BASE_URL}/api/templates/{slug}")
            assert det.status_code == 200, det.text
            j = det.json()
            pages = j.get("pages") or j.get("content", {}).get("slides") or []
            for p in pages:
                if p.get("accent"):
                    accents.add(p["accent"])
                    break
        # accents from different industries should not all be same
        assert len(accents) >= 2, f"expected varied accents across industries, got {accents}"

    def test_template_pages_have_bg_and_bullets(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/templates?page_size=50")
        items = r.json().get("templates") or []
        assert items
        has_bg = False
        has_bullets = False
        # scan up to 15 templates for bg and bullets
        for t in items[:15]:
            slug = t.get("slug") or t.get("id")
            det = api_client.get(f"{BASE_URL}/api/templates/{slug}").json()
            pages = det.get("pages") or []
            for p in pages:
                if p.get("bg"): has_bg = True
                if p.get("bullets"): has_bullets = True
            if has_bg and has_bullets:
                break
        assert has_bg, "no page has bg gradient across 15 templates"
        assert has_bullets, "no list-type page has bullets across 15 templates"


# ---------------- Async Job Queue ----------------
class TestJobs:
    def test_invalid_kind_400(self, api_client):
        r = api_client.post(f"{BASE_URL}/api/jobs", json={"kind": "bogus", "payload": {}})
        assert r.status_code == 400

    def test_template_generate_job(self, api_client):
        payload = {
            "kind": "template-generate",
            "payload": {
                "industry": "Banking & FinTech",
                "topic": "5 signs your emergency fund is ready",
                "platform": "LinkedIn",
                "format": "Carousel",
                "slides": 5,
                "campaign_goal": "Awareness",
            },
        }
        r = api_client.post(f"{BASE_URL}/api/jobs", json=payload)
        assert r.status_code == 200, r.text
        job_id = r.json()["job_id"]
        assert r.json()["status"] == "queued"
        final = _poll_job(api_client, job_id, max_wait=180)
        assert final["status"] == "completed", f"job final: {final}"
        assert final["progress"] == 100
        assert final.get("result", {}).get("project_id")
        # verify project exists
        pid = final["result"]["project_id"]
        p = api_client.get(f"{BASE_URL}/api/projects/{pid}")
        assert p.status_code == 200

    def test_job_tenant_isolation(self, api_client, other_client):
        # start job as user A
        r = api_client.post(f"{BASE_URL}/api/jobs", json={
            "kind": "template-generate",
            "payload": {"industry": "Fashion & Luxury", "topic": "Winter arrivals", "slides": 3},
        })
        assert r.status_code == 200
        job_id = r.json()["job_id"]
        # user B should not see it
        r2 = other_client.get(f"{BASE_URL}/api/jobs/{job_id}")
        assert r2.status_code == 404

    def test_retry_completed_job(self, api_client):
        # Kick a quick job and retry after completion
        r = api_client.post(f"{BASE_URL}/api/jobs", json={
            "kind": "template-generate",
            "payload": {"industry": "Banking & FinTech", "topic": "Quick take", "slides": 3},
        })
        job_id = r.json()["job_id"]
        final = _poll_job(api_client, job_id, max_wait=180)
        assert final["status"] == "completed"
        # retry
        rr = api_client.post(f"{BASE_URL}/api/jobs/{job_id}/retry")
        assert rr.status_code == 200
        assert rr.json()["status"] == "queued"

    def test_retry_running_job_400(self, api_client):
        r = api_client.post(f"{BASE_URL}/api/jobs", json={
            "kind": "template-generate",
            "payload": {"industry": "Banking & FinTech", "topic": "Slow one", "slides": 3},
        })
        job_id = r.json()["job_id"]
        # Immediately try retry while running -> 400
        # allow a moment for it to move to running
        time.sleep(1)
        rr = api_client.post(f"{BASE_URL}/api/jobs/{job_id}/retry")
        # Could be queued still (200 fails) or running (400). Accept 400 as spec.
        assert rr.status_code in (400,), f"expected 400 for running job, got {rr.status_code}: {rr.text}"


# ---------------- Brand Auto-Import ----------------
class TestBrandImport:
    def test_import_from_stripe(self, api_client):
        r = api_client.post(f"{BASE_URL}/api/brands/import-from-url", json={"url": "https://stripe.com"})
        assert r.status_code == 200, r.text
        sug = r.json().get("suggested")
        assert sug and isinstance(sug, dict)
        assert sug.get("name")
        assert sug.get("website")
        # does NOT commit -- verify no new brand created with that name
        brands = api_client.get(f"{BASE_URL}/api/brands").json()
        assert not any(b.get("name") == sug["name"] and b.get("website") == sug.get("website") for b in brands), \
            "import-from-url should NOT persist a brand kit"

    def test_import_invalid_url(self, api_client):
        r = api_client.post(f"{BASE_URL}/api/brands/import-from-url", json={"url": "notarealdomain-xyzq.invalid"})
        assert r.status_code == 400


# ---------------- Regression ----------------
class TestRegression:
    def test_auth_me(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/auth/me")
        assert r.status_code == 200
        assert r.json().get("email")

    def test_projects_list(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/projects")
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_brands_crud(self, api_client):
        b = api_client.post(f"{BASE_URL}/api/brands", json={"name": "TEST_iter4_brand", "primary_color": "#111"}).json()
        bid = b["id"]
        assert api_client.get(f"{BASE_URL}/api/brands").status_code == 200
        assert api_client.delete(f"{BASE_URL}/api/brands/{bid}").status_code == 200

    def test_templates_meta_filters(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/templates/meta/filters")
        assert r.status_code == 200
        j = r.json()
        assert "industries" in j

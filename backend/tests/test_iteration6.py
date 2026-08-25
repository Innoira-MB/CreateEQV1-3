"""Iteration 6 backend tests — Content Calendar CRUD + tenant isolation, Template Cover endpoint (cached path), Visual Lock project-images kick-off, regression."""
import os
import time
import pytest
import requests

BASE = os.environ.get("REACT_APP_BACKEND_URL", "https://express-studio-3.preview.emergentagent.com").rstrip("/")


# ---------------- Content Calendar CRUD ----------------
class TestScheduleCRUD:
    def test_requires_auth(self):
        r = requests.get(f"{BASE}/api/schedule")
        assert r.status_code in (401, 403)

    def test_create_list_update_delete(self, api_client, mongo_db, test_user):
        payload = {
            "title": "TEST_launch post",
            "platform": "LinkedIn",
            "date": "2026-02-15",
            "time": "09:30",
            "status": "planned",
        }
        r = api_client.post(f"{BASE}/api/schedule", json=payload)
        assert r.status_code == 200, r.text
        doc = r.json()
        assert doc.get("id", "").startswith("sch_")
        assert doc["title"] == payload["title"]
        assert doc["platform"] == "LinkedIn"
        assert doc["date"] == "2026-02-15"
        assert doc["time"] == "09:30"
        assert doc["status"] == "planned"
        assert doc.get("user_id") == test_user["user_id"]
        assert "_id" not in doc
        sid = doc["id"]

        # LIST
        r2 = api_client.get(f"{BASE}/api/schedule")
        assert r2.status_code == 200
        lst = r2.json()
        assert isinstance(lst, list)
        assert any(x["id"] == sid for x in lst)
        for x in lst:
            assert "_id" not in x

        # UPDATE
        upd = {"title": "TEST_updated", "status": "ready", "time": "11:00"}
        r3 = api_client.put(f"{BASE}/api/schedule/{sid}", json=upd)
        assert r3.status_code == 200, r3.text
        updated = r3.json()
        assert updated["title"] == "TEST_updated"
        assert updated["status"] == "ready"
        assert updated["time"] == "11:00"
        assert updated["date"] == "2026-02-15"  # unchanged

        # DELETE
        r4 = api_client.delete(f"{BASE}/api/schedule/{sid}")
        assert r4.status_code == 200
        assert r4.json().get("ok") is True

        # verify gone
        r5 = api_client.get(f"{BASE}/api/schedule")
        assert not any(x["id"] == sid for x in r5.json())

    def test_update_missing_returns_404(self, api_client):
        r = api_client.put(f"{BASE}/api/schedule/sch_doesnotexist", json={"title": "x"})
        assert r.status_code == 404

    def test_tenant_isolation(self, api_client, other_client, mongo_db, test_user):
        # user A creates
        p = {"title": "TEST_isolation", "platform": "Instagram", "date": "2026-03-01", "time": "10:00", "status": "planned"}
        r = api_client.post(f"{BASE}/api/schedule", json=p)
        assert r.status_code == 200
        sid = r.json()["id"]

        # user B list must NOT include user A's post
        r2 = other_client.get(f"{BASE}/api/schedule")
        assert r2.status_code == 200
        assert not any(x["id"] == sid for x in r2.json()), "tenant isolation broken on LIST"

        # user B update must 404
        r3 = other_client.put(f"{BASE}/api/schedule/{sid}", json={"title": "hacked"})
        assert r3.status_code == 404

        # user B delete must be a no-op (still 200 ok, but item survives)
        other_client.delete(f"{BASE}/api/schedule/{sid}")
        r4 = api_client.get(f"{BASE}/api/schedule")
        assert any(x["id"] == sid for x in r4.json()), "tenant isolation broken on DELETE"

        # cleanup by owner
        api_client.delete(f"{BASE}/api/schedule/{sid}")


# ---------------- Template Cover endpoint ----------------
class TestTemplateCover:
    def test_cover_cached_or_queued(self, api_client):
        # Find any template that already has coverImageUrl to hit the cached branch cheaply.
        r = api_client.get(f"{BASE}/api/templates?page_size=200")
        assert r.status_code == 200
        tpls = r.json()["templates"]
        cached_tpl = next((t for t in tpls if t.get("coverImageUrl")), None)
        target = cached_tpl or tpls[0]
        tid = target["templateId"]

        rc = api_client.post(f"{BASE}/api/templates/{tid}/cover", json={})
        assert rc.status_code == 200, rc.text
        j = rc.json()
        if j.get("cached"):
            url = j.get("url")
            assert url and url.startswith("/api/files/"), f"unexpected url: {url}"
            # image serves 200 image/png (endpoint requires auth via cookie/bearer)
            img = api_client.get(f"{BASE}{url}", timeout=30)
            assert img.status_code == 200
            assert "image" in img.headers.get("content-type", "")
        else:
            # Uncached — must be a queued job
            assert j.get("job_id"), f"expected job_id: {j}"
            assert j.get("status") == "queued"

    def test_templates_expose_coverImageUrl_field(self, api_client):
        r = api_client.get(f"{BASE}/api/templates?page_size=50")
        assert r.status_code == 200
        tpls = r.json()["templates"]
        # every template dict includes the coverImageUrl key (may be None)
        assert all("coverImageUrl" in t for t in tpls)
        # curated batch: at least one should be present
        with_cover = [t for t in tpls if t.get("coverImageUrl")]
        assert with_cover, "expected at least one template with coverImageUrl (curated batch)"


# ---------------- Visual Consistency Lock — job kick-off only ----------------
class TestProjectImagesJob:
    def test_start_generate_images_returns_job(self, api_client, mongo_db, test_user):
        # Create a project via template.use (cheap, no AI)
        r = api_client.get(f"{BASE}/api/templates?page_size=1")
        tid = r.json()["templates"][0]["templateId"]
        r0 = api_client.post(f"{BASE}/api/templates/{tid}/use", json={})
        if r0.status_code != 200:
            pytest.skip(f"template/use unavailable: {r0.status_code}")
        pid = r0.json().get("project_id") or r0.json().get("id")
        assert pid

        try:
            r2 = api_client.post(
                f"{BASE}/api/projects/{pid}/generate-images",
                json={
                    "subject": "abstract shapes",
                    "lighting": "soft daylight",
                    "palette": "cool blues",
                    "style": "minimal editorial",
                    "slide_indices": [0],
                },
            )
            assert r2.status_code == 200, r2.text
            j = r2.json()
            assert j.get("job_id") and j.get("status") == "queued"

            # Poll briefly — just verify status transitions or stays running (do NOT wait for full completion cost-wise)
            time.sleep(3)
            jr = api_client.get(f"{BASE}/api/jobs/{j['job_id']}")
            assert jr.status_code == 200
            assert jr.json().get("status") in ("queued", "running", "completed", "failed")
        finally:
            mongo_db.projects.delete_one({"id": pid, "user_id": test_user["user_id"]})

    def test_generate_images_wrong_owner_404(self, api_client, other_client, mongo_db, test_user):
        # Owner user creates a minimal project doc directly to avoid another express cost
        from datetime import datetime, timezone
        pid = f"proj_test_iso_{int(time.time()*1000)}"
        mongo_db.projects.insert_one({
            "id": pid,
            "user_id": test_user["user_id"],
            "type": "carousel",
            "content": {},
            "created_at": datetime.now(timezone.utc).isoformat(),
        })
        try:
            r = other_client.post(
                f"{BASE}/api/projects/{pid}/generate-images",
                json={"subject": "x", "slide_indices": [0]},
            )
            assert r.status_code == 404
        finally:
            mongo_db.projects.delete_one({"id": pid})


# ---------------- Regression ----------------
class TestRegression:
    def test_auth_me(self, api_client):
        r = api_client.get(f"{BASE}/api/auth/me")
        assert r.status_code == 200
        assert "user_id" in r.json()

    def test_projects_list(self, api_client):
        r = api_client.get(f"{BASE}/api/projects")
        assert r.status_code == 200 and isinstance(r.json(), list)

    def test_brands_list(self, api_client):
        r = api_client.get(f"{BASE}/api/brands")
        assert r.status_code == 200 and isinstance(r.json(), list)

    def test_templates_filters(self, api_client):
        r = api_client.get(f"{BASE}/api/templates/meta/filters")
        assert r.status_code == 200
        assert "industries" in r.json()

    def test_design_meta(self, api_client):
        r = api_client.get(f"{BASE}/api/design/meta")
        assert r.status_code == 200
        d = r.json()
        assert len(d["fonts"]) == 8
        assert len(d["sizePresets"]) == 5

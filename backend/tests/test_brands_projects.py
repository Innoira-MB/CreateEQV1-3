"""Brand Kits CRUD, Projects list/get/update/delete, Stats, and tenant isolation."""


class TestBrandKits:
    def test_list_empty(self, base_url, api_client):
        r = api_client.get(f"{base_url}/api/brands")
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_full_crud(self, base_url, api_client):
        payload = {
            "name": "TEST_Brand",
            "tagline": "Test tagline",
            "primary_color": "#111111",
            "accent_color": "#222222",
            "tone": "Professional",
        }
        r = api_client.post(f"{base_url}/api/brands", json=payload)
        assert r.status_code == 200, r.text
        brand = r.json()
        assert brand["name"] == "TEST_Brand"
        assert brand["tagline"] == "Test tagline"
        assert brand["primary_color"] == "#111111"
        assert brand["id"].startswith("brand_")
        brand_id = brand["id"]

        # list
        r = api_client.get(f"{base_url}/api/brands")
        assert any(b["id"] == brand_id for b in r.json())

        # update
        upd = dict(payload)
        upd["name"] = "TEST_Brand_Updated"
        upd["tagline"] = "Updated tagline"
        r = api_client.put(f"{base_url}/api/brands/{brand_id}", json=upd)
        assert r.status_code == 200
        assert r.json()["name"] == "TEST_Brand_Updated"
        assert r.json()["tagline"] == "Updated tagline"

        # verify persistence
        r = api_client.get(f"{base_url}/api/brands")
        found = [b for b in r.json() if b["id"] == brand_id][0]
        assert found["name"] == "TEST_Brand_Updated"

        # delete
        r = api_client.delete(f"{base_url}/api/brands/{brand_id}")
        assert r.status_code == 200

        r = api_client.get(f"{base_url}/api/brands")
        assert not any(b["id"] == brand_id for b in r.json())

    def test_update_missing_returns_404(self, base_url, api_client):
        r = api_client.put(
            f"{base_url}/api/brands/brand_does_not_exist",
            json={"name": "X"},
        )
        assert r.status_code == 404


class TestProjects:
    def test_list(self, base_url, api_client):
        r = api_client.get(f"{base_url}/api/projects")
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_get_missing(self, base_url, api_client):
        r = api_client.get(f"{base_url}/api/projects/proj_does_not_exist")
        assert r.status_code == 404

    def test_delete_missing_is_ok(self, base_url, api_client):
        # Delete of non-existent returns {"ok": true} (idempotent)
        r = api_client.delete(f"{base_url}/api/projects/proj_does_not_exist")
        assert r.status_code == 200

    def test_update_missing_returns_404(self, base_url, api_client):
        r = api_client.put(
            f"{base_url}/api/projects/proj_does_not_exist",
            json={"title": "x"},
        )
        assert r.status_code == 404


class TestStats:
    def test_stats_shape(self, base_url, api_client):
        r = api_client.get(f"{base_url}/api/stats")
        assert r.status_code == 200
        data = r.json()
        for k in ("projects", "campaigns", "brands", "generations"):
            assert k in data
            assert isinstance(data[k], int)


class TestTenantIsolation:
    def test_brand_isolation(self, base_url, api_client, other_client):
        # user A creates a brand
        r = api_client.post(
            f"{base_url}/api/brands",
            json={"name": "TEST_Isolation_Brand"},
        )
        assert r.status_code == 200
        brand_id = r.json()["id"]

        # user B must not see it
        r2 = other_client.get(f"{base_url}/api/brands")
        assert r2.status_code == 200
        assert not any(b["id"] == brand_id for b in r2.json())

        # user B cannot update or delete it (update returns 404)
        r3 = other_client.put(
            f"{base_url}/api/brands/{brand_id}",
            json={"name": "hacked"},
        )
        assert r3.status_code == 404

        # user B delete returns 200 (idempotent no-op scoped to their user_id)
        r4 = other_client.delete(f"{base_url}/api/brands/{brand_id}")
        assert r4.status_code == 200
        # brand still exists for user A
        r5 = api_client.get(f"{base_url}/api/brands")
        assert any(b["id"] == brand_id for b in r5.json())

        # cleanup
        api_client.delete(f"{base_url}/api/brands/{brand_id}")

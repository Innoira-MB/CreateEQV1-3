"""Auth flow tests: /api/auth/me (Bearer + cookie), /api/auth/session, /api/auth/logout."""
import requests


class TestAuth:
    def test_me_bearer(self, base_url, api_client):
        r = api_client.get(f"{base_url}/api/auth/me")
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["email"].startswith("qa+pytest")
        assert data["name"] == "Pytest QA"
        assert "user_id" in data
        assert "_id" not in data

    def test_me_cookie(self, base_url, test_user):
        s = requests.Session()
        s.cookies.set("session_token", test_user["session_token"])
        r = s.get(f"{base_url}/api/auth/me", timeout=15)
        assert r.status_code == 200, r.text
        assert r.json()["user_id"] == test_user["user_id"]

    def test_me_no_auth(self, base_url):
        r = requests.get(f"{base_url}/api/auth/me", timeout=15)
        assert r.status_code == 401

    def test_me_invalid_token(self, base_url):
        r = requests.get(
            f"{base_url}/api/auth/me",
            headers={"Authorization": "Bearer invalid_bogus_token_xyz"},
            timeout=15,
        )
        assert r.status_code == 401

    def test_session_missing_id(self, base_url):
        r = requests.post(f"{base_url}/api/auth/session", json={}, timeout=15)
        assert r.status_code == 400

    def test_session_invalid_id(self, base_url):
        r = requests.post(
            f"{base_url}/api/auth/session",
            json={"session_id": "fake-session-id-that-does-not-exist"},
            timeout=25,
        )
        # Should return 401 from validation
        assert r.status_code == 401

    def test_logout(self, base_url, test_user, mongo_db):
        # Create a throwaway session to logout
        from datetime import datetime, timedelta, timezone
        import time as t
        ts = int(t.time() * 1000)
        token = f"test_logout_{ts}"
        mongo_db.user_sessions.insert_one({
            "user_id": test_user["user_id"],
            "session_token": token,
            "expires_at": datetime.now(timezone.utc) + timedelta(days=7),
            "created_at": datetime.now(timezone.utc).isoformat(),
        })
        s = requests.Session()
        s.cookies.set("session_token", token)
        r = s.post(f"{base_url}/api/auth/logout", timeout=15)
        assert r.status_code == 200
        # session must be deleted from db
        remaining = mongo_db.user_sessions.find_one({"session_token": token})
        assert remaining is None

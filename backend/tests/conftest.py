"""Shared fixtures for CreateEQ backend tests."""
import os
import time
import uuid
import pytest
import requests
from pymongo import MongoClient

BASE_URL = os.environ["REACT_APP_BACKEND_URL"].rstrip("/") if os.environ.get("REACT_APP_BACKEND_URL") else "https://express-studio-3.preview.emergentagent.com"


@pytest.fixture(scope="session")
def base_url():
    return BASE_URL


@pytest.fixture(scope="session")
def mongo_db():
    mongo_url = os.environ.get("MONGO_URL", "mongodb://localhost:27017")
    db_name = os.environ.get("DB_NAME", "test_database")
    client = MongoClient(mongo_url)
    return client[db_name]


@pytest.fixture(scope="session")
def test_user(mongo_db):
    """Create a session-scoped test user + session in MongoDB."""
    ts = int(time.time() * 1000)
    suffix = uuid.uuid4().hex[:8]
    user_id = f"test-user-pytest-{ts}-{suffix}"
    session_token = f"test_session_pytest_{ts}_{suffix}"
    from datetime import datetime, timedelta, timezone
    mongo_db.users.insert_one({
        "user_id": user_id,
        "email": f"qa+pytest{ts}@createeq.test",
        "name": "Pytest QA",
        "picture": "",
        "is_admin": True,
        "created_at": datetime.now(timezone.utc).isoformat(),
    })
    mongo_db.user_sessions.insert_one({
        "user_id": user_id,
        "session_token": session_token,
        "expires_at": datetime.now(timezone.utc) + timedelta(days=7),
        "created_at": datetime.now(timezone.utc).isoformat(),
    })
    yield {"user_id": user_id, "session_token": session_token}
    # teardown
    try:
        mongo_db.users.delete_one({"user_id": user_id})
        mongo_db.user_sessions.delete_many({"user_id": user_id})
        mongo_db.brand_kits.delete_many({"user_id": user_id})
        mongo_db.projects.delete_many({"user_id": user_id})
        mongo_db.ai_usage.delete_many({"user_id": user_id})
    except Exception:
        pass


@pytest.fixture
def api_client(test_user):
    s = requests.Session()
    s.headers.update({
        "Content-Type": "application/json",
        "Authorization": f"Bearer {test_user['session_token']}",
    })
    return s


@pytest.fixture(scope="session")
def other_user(mongo_db):
    """Another user to test tenant isolation."""
    ts = int(time.time() * 1000) + 1
    suffix = uuid.uuid4().hex[:8]
    user_id = f"test-user-other-{ts}-{suffix}"
    session_token = f"test_session_other_{ts}_{suffix}"
    from datetime import datetime, timedelta, timezone
    mongo_db.users.insert_one({
        "user_id": user_id,
        "email": f"qa+other{ts}@createeq.test",
        "name": "Other QA",
        "picture": "",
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
        mongo_db.brand_kits.delete_many({"user_id": user_id})
        mongo_db.projects.delete_many({"user_id": user_id})
    except Exception:
        pass


@pytest.fixture
def other_client(other_user):
    s = requests.Session()
    s.headers.update({
        "Content-Type": "application/json",
        "Authorization": f"Bearer {other_user['session_token']}",
    })
    return s

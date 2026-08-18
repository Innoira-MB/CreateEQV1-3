"""End-to-end AI generation flow tests (real GPT-4o via Emergent Universal LLM key).

These calls are synchronous and can take 20-40s each. Set generous timeouts.
"""
import pytest


AI_TIMEOUT = 120


class TestExpressGenerate:
    def test_carousel_generate(self, base_url, api_client):
        payload = {
            "idea": "How small B2B SaaS teams can win their first 100 customers without ads",
            "goal": "Let CreateEQ Decide",
            "platform": "LinkedIn",
            "format": "carousel",
            "slide_count": 5,
        }
        r = api_client.post(
            f"{base_url}/api/express/generate", json=payload, timeout=AI_TIMEOUT
        )
        assert r.status_code == 200, r.text[:500]
        proj = r.json()
        # Shape assertions
        assert proj["id"].startswith("proj_")
        assert proj["kind"] == "carousel"
        assert proj["platform"] == "LinkedIn"
        assert proj["status"] == "Draft"
        content = proj["content"]
        assert "slides" in content and isinstance(content["slides"], list)
        assert len(content["slides"]) >= 4  # 5 requested, allow small drift
        # Each slide must have real copy
        first = content["slides"][0]
        for k in ("headline", "body"):
            assert first.get(k), f"slide missing {k}: {first}"
        assert isinstance(content.get("caption", ""), str) and len(content["caption"]) > 10
        assert isinstance(content.get("hashtags", []), list)
        score = content.get("createEQScore", {})
        assert "overall" in score and isinstance(score["overall"], int)
        # Content must be about the topic (customers / SaaS / B2B / first 100)
        text_blob = (content.get("caption", "") + " " +
                     " ".join(s.get("headline", "") + " " + s.get("body", "")
                              for s in content["slides"])).lower()
        assert any(k in text_blob for k in ["customer", "saas", "b2b", "team", "100"]), \
            f"Generated content off-topic: {text_blob[:300]}"

        # Persistence: fetch it back
        pid = proj["id"]
        r2 = api_client.get(f"{base_url}/api/projects/{pid}")
        assert r2.status_code == 200
        assert r2.json()["id"] == pid
        assert r2.json()["content"]["slides"][0]["headline"] == first["headline"]

    def test_post_generate(self, base_url, api_client):
        payload = {
            "idea": "Why hiring managers should stop asking about weaknesses",
            "goal": "Awareness",
            "platform": "LinkedIn",
            "format": "post",
        }
        r = api_client.post(
            f"{base_url}/api/express/generate", json=payload, timeout=AI_TIMEOUT
        )
        assert r.status_code == 200, r.text[:500]
        proj = r.json()
        assert proj["kind"] == "post"
        c = proj["content"]
        assert c.get("caption") and len(c["caption"]) > 20
        assert isinstance(c.get("slides", []), list)


class TestCampaignGenerate:
    def test_campaign_multi_platform(self, base_url, api_client):
        payload = {
            "brief": "Launch of a new productivity app called FlowState that helps knowledge workers get 3 hours of deep focus per day",
            "goal": "Awareness",
            "platforms": ["LinkedIn", "Instagram", "X"],
            "asset_types": [],
        }
        r = api_client.post(
            f"{base_url}/api/campaigns/generate", json=payload, timeout=AI_TIMEOUT * 2
        )
        assert r.status_code == 200, r.text[:500]
        camp = r.json()
        assert camp["id"].startswith("camp_")
        assert camp["type"] == "campaign"
        assert camp["kind"] == "campaign"
        content = camp["content"]
        assert "strategy" in content
        strategy = content["strategy"]
        for k in ("positioning", "narrative", "keyMessages"):
            assert k in strategy, f"strategy missing {k}"
        assert isinstance(content.get("assets", []), list)
        assert len(content["assets"]) >= 3
        # per-platform adaptation: at least one asset per platform requested
        platforms_present = {a.get("platform") for a in content["assets"]}
        assert len(platforms_present & {"LinkedIn", "Instagram", "X"}) >= 2, \
            f"Assets not distributed: {platforms_present}"
        assert isinstance(content.get("publishingSequence", []), list)
        # topic check
        blob = (str(content.get("strategy", "")) + " " +
                " ".join(a.get("caption", "") + " " + a.get("headline", "")
                         for a in content["assets"])).lower()
        assert any(k in blob for k in ["flowstate", "focus", "productivity", "deep work"])


class TestSlideAndWriting:
    def test_slide_regenerate(self, base_url, api_client):
        slide = {
            "headline": "Stop wasting your mornings",
            "body": "Most people burn their peak hours on shallow work.",
            "cta": "",
            "visualConcept": "person at desk",
        }
        payload = {
            "slide": slide,
            "instruction": "Make the headline more provocative and add a strong CTA about starting today",
            "platform": "LinkedIn",
        }
        r = api_client.post(
            f"{base_url}/api/slides/regenerate", json=payload, timeout=AI_TIMEOUT
        )
        assert r.status_code == 200, r.text[:500]
        data = r.json()
        assert "headline" in data and data["headline"]
        assert "body" in data and data["body"]
        # The rewrite must actually change something
        assert data["headline"] != slide["headline"] or data["body"] != slide["body"]

    def test_writing_command_shorten(self, base_url, api_client):
        text = ("In today's fast paced world where everyone is constantly on the go "
                "and attention spans are getting shorter every single day, brands "
                "must find creative ways to stand out on social media.")
        r = api_client.post(
            f"{base_url}/api/writing/command",
            json={"text": text, "command": "shorten"},
            timeout=AI_TIMEOUT,
        )
        assert r.status_code == 200, r.text[:500]
        data = r.json()
        assert "result" in data
        assert isinstance(data["result"], str) and len(data["result"]) > 0
        # A "shorten" transformation should produce shorter text (allow some slack)
        assert len(data["result"]) < len(text) * 1.2

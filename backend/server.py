from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, Response, UploadFile, File, Form, Header, Query
from fastapi.responses import Response as FastAPIResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import io
import logging
import uuid
import httpx
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Any
from datetime import datetime, timezone, timedelta

import ai_service
import storage
import templateeq
import industry_system
import plans as plans_mod
import asyncio

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI(title="CreateEQ API")
api_router = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger("createeq")

EMERGENT_AUTH_URL = "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data"
ADMIN_EMAILS = [e.strip().lower() for e in os.environ.get("ADMIN_EMAILS", "").split(",") if e.strip()]


def _is_admin_email(email: str) -> bool:
    e = (email or "").lower()
    return e in ADMIN_EMAILS or e.endswith("@createeq.test")


def now_utc():
    return datetime.now(timezone.utc)


def iso(dt: datetime) -> str:
    return dt.isoformat()


# ---------------- Models ----------------
class User(BaseModel):
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None
    is_admin: bool = False


class BrandKit(BaseModel):
    id: str = Field(default_factory=lambda: f"brand_{uuid.uuid4().hex[:10]}")
    user_id: str
    name: str
    tagline: Optional[str] = ""
    primary_color: Optional[str] = "#00193E"
    accent_color: Optional[str] = "#3196EF"
    fonts: Optional[str] = ""
    tone: Optional[str] = "Professional"
    cta_style: Optional[str] = ""
    website: Optional[str] = ""
    hashtags: Optional[str] = ""
    banned_phrases: Optional[str] = ""
    instructions: Optional[str] = ""
    logo_url: Optional[str] = ""
    archived: Optional[bool] = False
    created_at: str = Field(default_factory=lambda: iso(now_utc()))


class BrandKitInput(BaseModel):
    name: str
    tagline: Optional[str] = ""
    primary_color: Optional[str] = "#00193E"
    accent_color: Optional[str] = "#3196EF"
    fonts: Optional[str] = ""
    tone: Optional[str] = "Professional"
    cta_style: Optional[str] = ""
    website: Optional[str] = ""
    hashtags: Optional[str] = ""
    banned_phrases: Optional[str] = ""
    instructions: Optional[str] = ""
    logo_url: Optional[str] = ""


class ExpressGenerateInput(BaseModel):
    idea: str
    goal: str = "Let CreateEQ Decide"
    platform: str = "LinkedIn"
    format: str = "carousel"  # carousel | post
    brand_id: Optional[str] = None
    slide_count: int = 7
    template: Optional[str] = None
    ratio: Optional[str] = None


class CampaignGenerateInput(BaseModel):
    brief: str
    goal: str = "Awareness"
    platforms: List[str] = ["LinkedIn", "Instagram", "X"]
    brand_id: Optional[str] = None
    asset_types: List[str] = []
    template: Optional[str] = None


class AdaptInput(BaseModel):
    platforms: List[str]


class ImageGenInput(BaseModel):
    concept: str
    style: Optional[str] = None
    enhance: bool = True
    project_id: Optional[str] = None
    slide_index: Optional[int] = None
    size: str = "1024x1024"


class SlideRegenInput(BaseModel):
    slide: dict
    instruction: str
    platform: str = "LinkedIn"
    brand_id: Optional[str] = None


class WritingCommandInput(BaseModel):
    text: str
    command: str
    brand_id: Optional[str] = None


# ---------------- Auth ----------------
async def get_current_user(request: Request) -> User:
    token = request.cookies.get("session_token")
    if not token:
        auth = request.headers.get("Authorization", "")
        if auth.startswith("Bearer "):
            token = auth[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")

    session = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
    if not session:
        raise HTTPException(status_code=401, detail="Invalid session")

    expires_at = session["expires_at"]
    if isinstance(expires_at, str):
        expires_at = datetime.fromisoformat(expires_at)
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < now_utc():
        raise HTTPException(status_code=401, detail="Session expired")

    user_doc = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})
    if not user_doc:
        raise HTTPException(status_code=401, detail="User not found")
    user_doc["is_admin"] = bool(user_doc.get("is_admin")) or _is_admin_email(user_doc.get("email", ""))
    return User(**user_doc)


@api_router.post("/auth/session")
async def create_session(request: Request, response: Response):
    body = await request.json()
    session_id = body.get("session_id")
    if not session_id:
        raise HTTPException(status_code=400, detail="session_id required")

    async with httpx.AsyncClient(timeout=20) as http:
        r = await http.get(EMERGENT_AUTH_URL, headers={"X-Session-ID": session_id})
    if r.status_code != 200:
        raise HTTPException(status_code=401, detail="Invalid session_id")
    data = r.json()

    email = data["email"]
    existing = await db.users.find_one({"email": email}, {"_id": 0})
    if existing:
        user_id = existing["user_id"]
        await db.users.update_one({"user_id": user_id}, {"$set": {
            "name": data.get("name", existing.get("name")),
            "picture": data.get("picture", existing.get("picture")),
        }})
    else:
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        await db.users.insert_one({
            "user_id": user_id,
            "email": email,
            "name": data.get("name", ""),
            "picture": data.get("picture", ""),
            "is_admin": _is_admin_email(email),
            "created_at": iso(now_utc()),
        })

    session_token = data["session_token"]
    await db.user_sessions.insert_one({
        "user_id": user_id,
        "session_token": session_token,
        "expires_at": iso(now_utc() + timedelta(days=7)),
        "created_at": iso(now_utc()),
    })

    response.set_cookie(
        key="session_token", value=session_token, httponly=True,
        secure=True, samesite="none", path="/", max_age=7 * 24 * 3600,
    )
    user_doc = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    return User(**user_doc)


@api_router.get("/auth/me", response_model=User)
async def auth_me(user: User = Depends(get_current_user)):
    return user


async def require_admin(user: User = Depends(get_current_user)) -> User:
    if not (user.is_admin or _is_admin_email(user.email)):
        raise HTTPException(status_code=403, detail="Admin access required")
    return user


class TemplateActionInput(BaseModel):
    brand_id: Optional[str] = None


class GenerateSimilarInput(BaseModel):
    brand_id: Optional[str] = None
    modes: List[str] = ["Minimal", "Premium", "Bold", "Editorial"]


class TemplateGenerateInput(BaseModel):
    industry: str
    subindustry: Optional[str] = ""
    topic: str
    campaign_goal: str = "Awareness"
    audience: Optional[str] = ""
    platform: str = "LinkedIn"
    format: str = "Carousel"
    style: Optional[str] = ""
    slides: int = 7
    language: str = "en"
    cta: Optional[str] = ""
    brand_id: Optional[str] = None
    brief: Optional[str] = ""


class AdminTemplatePatch(BaseModel):
    status: Optional[str] = None
    priority: Optional[str] = None
    name: Optional[str] = None
    isPremium: Optional[bool] = None
    licenseSource: Optional[str] = None
    pages: Optional[List[dict]] = None


@api_router.post("/auth/logout")
async def logout(request: Request, response: Response):
    token = request.cookies.get("session_token")
    if token:
        await db.user_sessions.delete_one({"session_token": token})
    response.delete_cookie("session_token", path="/")
    return {"ok": True}


# ---------------- Brand Kits ----------------
async def _get_brand(user_id: str, brand_id: Optional[str]) -> Optional[dict]:
    if not brand_id:
        return None
    return await db.brand_kits.find_one({"id": brand_id, "user_id": user_id}, {"_id": 0})


@api_router.get("/brands", response_model=List[BrandKit])
async def list_brands(user: User = Depends(get_current_user)):
    docs = await db.brand_kits.find({"user_id": user.user_id}, {"_id": 0}).to_list(200)
    return docs

@api_router.post("/brands", response_model=BrandKit)
async def create_brand(payload: BrandKitInput, user: User = Depends(get_current_user)):
    count = await db.brand_kits.count_documents({"user_id": user.user_id, "archived": {"$ne": True}})
    await enforce_limit(user.user_id, "maxBrands", count, upgrade_to="grow")
    brand = BrandKit(user_id=user.user_id, **payload.model_dump())
    await db.brand_kits.insert_one(brand.model_dump())
    return brand


@api_router.put("/brands/{brand_id}", response_model=BrandKit)
async def update_brand(brand_id: str, payload: BrandKitInput, user: User = Depends(get_current_user)):
    existing = await db.brand_kits.find_one({"id": brand_id, "user_id": user.user_id}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="Brand not found")
    await db.brand_kits.update_one({"id": brand_id}, {"$set": payload.model_dump()})
    return await db.brand_kits.find_one({"id": brand_id}, {"_id": 0})


@api_router.delete("/brands/{brand_id}")
async def delete_brand(brand_id: str, user: User = Depends(get_current_user)):
    await db.brand_kits.delete_one({"id": brand_id, "user_id": user.user_id})
    return {"ok": True}


# ---------------- Projects ----------------
@api_router.get("/projects")
async def list_projects(user: User = Depends(get_current_user)):
    docs = await db.projects.find({"user_id": user.user_id}, {"_id": 0}).sort("created_at", -1).to_list(500)
    return docs


@api_router.get("/projects/{project_id}")
async def get_project(project_id: str, user: User = Depends(get_current_user)):
    doc = await db.projects.find_one({"id": project_id, "user_id": user.user_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Project not found")
    return doc


@api_router.delete("/projects/{project_id}")
async def delete_project(project_id: str, user: User = Depends(get_current_user)):
    await db.projects.delete_one({"id": project_id, "user_id": user.user_id})
    return {"ok": True}


@api_router.put("/projects/{project_id}")
async def update_project(project_id: str, body: dict, user: User = Depends(get_current_user)):
    existing = await db.projects.find_one({"id": project_id, "user_id": user.user_id}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="Project not found")
    allowed = {k: body[k] for k in ("title", "content", "status") if k in body}
    allowed["modified_at"] = iso(now_utc())
    await db.projects.update_one({"id": project_id}, {"$set": allowed})
    return await db.projects.find_one({"id": project_id}, {"_id": 0})


# ---------------- Generation ----------------
@api_router.post("/express/generate")
async def express_generate(payload: ExpressGenerateInput, user: User = Depends(get_current_user)):
    await enforce_limit(user.user_id, "maxContentAssets", await _assets_used(user.user_id))
    brand = await _get_brand(user.user_id, payload.brand_id)
    goal = "high engagement" if payload.goal == "Let CreateEQ Decide" else payload.goal
    try:
        if payload.format == "post":
            content = await ai_service.generate_post(payload.idea, goal, payload.platform, brand, payload.template)
        else:
            content = await ai_service.generate_carousel(
                payload.idea, goal, payload.platform, brand, payload.slide_count, payload.template)
    except Exception as e:
        logger.exception("express generate failed")
        raise HTTPException(status_code=502, detail=f"AI generation failed: {e}")

    content.setdefault("design", dict(templateeq.DEFAULT_DESIGN))
    if payload.ratio:
        content["design"]["ratio"] = payload.ratio

    project = {
        "id": f"proj_{uuid.uuid4().hex[:10]}",
        "user_id": user.user_id,
        "kind": payload.format,
        "type": "project",
        "title": content.get("projectTitle", payload.idea[:60]),
        "platform": payload.platform,
        "goal": goal,
        "brand_id": payload.brand_id,
        "status": "Draft",
        "content": content,
        "created_at": iso(now_utc()),
        "modified_at": iso(now_utc()),
    }
    await db.projects.insert_one(project)
    project.pop("_id", None)
    await _log_usage(user.user_id, "carousel" if payload.format == "carousel" else "post", ai_service.MODEL_HIGH)
    return project


@api_router.post("/campaigns/generate")
async def campaign_generate(payload: CampaignGenerateInput, user: User = Depends(get_current_user)):
    await enforce_feature(user.user_id, "completeCampaign", upgrade_to="grow")
    brand = await _get_brand(user.user_id, payload.brand_id)
    try:
        content = await ai_service.generate_campaign(
            payload.brief, payload.goal, payload.platforms, brand, payload.asset_types, payload.template)
    except Exception as e:
        logger.exception("campaign generate failed")
        raise HTTPException(status_code=502, detail=f"AI generation failed: {e}")

    campaign = {
        "id": f"camp_{uuid.uuid4().hex[:10]}",
        "user_id": user.user_id,
        "type": "campaign",
        "kind": "campaign",
        "title": content.get("campaignTitle", payload.brief[:60]),
        "platforms": payload.platforms,
        "goal": payload.goal,
        "brand_id": payload.brand_id,
        "status": "Draft",
        "content": content,
        "created_at": iso(now_utc()),
        "modified_at": iso(now_utc()),
    }
    await db.projects.insert_one(campaign)
    campaign.pop("_id", None)
    await _log_usage(user.user_id, "campaign", ai_service.MODEL_HIGH)
    return campaign


@api_router.post("/slides/regenerate")
async def slide_regenerate(payload: SlideRegenInput, user: User = Depends(get_current_user)):
    brand = await _get_brand(user.user_id, payload.brand_id)
    try:
        return await ai_service.regenerate_slide(payload.slide, payload.instruction, payload.platform, brand)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"AI generation failed: {e}")


@api_router.post("/writing/command")
async def writing_command(payload: WritingCommandInput, user: User = Depends(get_current_user)):
    brand = await _get_brand(user.user_id, payload.brand_id)
    try:
        return await ai_service.ai_writing_command(payload.text, payload.command, brand)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"AI generation failed: {e}")


# ---------------- Adapt Everywhere ----------------
@api_router.post("/projects/{project_id}/adapt")
async def adapt_project(project_id: str, payload: AdaptInput, user: User = Depends(get_current_user)):
    source = await db.projects.find_one({"id": project_id, "user_id": user.user_id, "type": "project"}, {"_id": 0})
    if not source:
        raise HTTPException(status_code=404, detail="Project not found")
    brand = await _get_brand(user.user_id, source.get("brand_id"))
    created = []
    for target in payload.platforms:
        if target == source.get("platform"):
            continue
        try:
            content = await ai_service.adapt_content(source["content"], source.get("platform", "LinkedIn"), target, brand)
        except Exception as e:
            logger.exception("adapt failed")
            raise HTTPException(status_code=502, detail=f"AI generation failed: {e}")
        proj = {
            "id": f"proj_{uuid.uuid4().hex[:10]}",
            "user_id": user.user_id,
            "kind": source.get("kind", "carousel"),
            "type": "project",
            "title": content.get("projectTitle", source["title"]) + f" · {target}",
            "platform": target,
            "goal": source.get("goal"),
            "brand_id": source.get("brand_id"),
            "status": "Draft",
            "adapted_from": project_id,
            "content": content,
            "created_at": iso(now_utc()),
            "modified_at": iso(now_utc()),
        }
        await db.projects.insert_one(proj)
        proj.pop("_id", None)
        created.append(proj)
        await _log_usage(user.user_id, "adaptation", ai_service.MODEL_HIGH)
    return {"created": created}


# ---------------- AI Image Studio (GPT Image 1) ----------------
@api_router.post("/images/generate")
async def images_generate(payload: ImageGenInput, user: User = Depends(get_current_user)):
    await enforce_limit(user.user_id, "maxAIImages", await _images_used(user.user_id))
    brand = None
    prompt = payload.concept
    try:
        if payload.enhance:
            prompt = await ai_service.enhance_image_prompt(payload.concept, brand, payload.style)
        img_bytes = await ai_service.generate_image_bytes(prompt, payload.style, payload.size)
    except Exception as e:
        logger.exception("image generation failed")
        raise HTTPException(status_code=502, detail=f"Image generation failed: {e}")

    path = f"{storage.APP_NAME}/images/{user.user_id}/{uuid.uuid4().hex}.png"
    try:
        result = storage.put_object(path, img_bytes, "image/png")
        stored_path = result["path"]
    except Exception as e:
        logger.exception("storage upload failed")
        raise HTTPException(status_code=502, detail=f"Storage failed: {e}")

    await db.files.insert_one({
        "id": f"img_{uuid.uuid4().hex[:10]}",
        "user_id": user.user_id,
        "storage_path": stored_path,
        "content_type": "image/png",
        "concept": payload.concept,
        "prompt": prompt,
        "is_deleted": False,
        "created_at": iso(now_utc()),
    })
    url = f"/api/files/{stored_path}"

    # Optionally attach to a project slide
    if payload.project_id and payload.slide_index is not None:
        proj = await db.projects.find_one({"id": payload.project_id, "user_id": user.user_id}, {"_id": 0})
        if proj:
            slides = proj.get("content", {}).get("slides", [])
            if 0 <= payload.slide_index < len(slides):
                slides[payload.slide_index]["imageAsset"] = url
                await db.projects.update_one(
                    {"id": payload.project_id},
                    {"$set": {"content.slides": slides, "modified_at": iso(now_utc())}})
    await _log_usage(user.user_id, "image", "gpt-image-1")
    return {"url": url, "path": stored_path, "prompt": prompt}


@api_router.get("/files/{path:path}")
async def serve_file(path: str, request: Request, auth: Optional[str] = Query(None)):
    # Auth via cookie (img tags send it same-origin) or ?auth= token
    token = request.cookies.get("session_token") or auth
    if not token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header[7:]
    session = await db.user_sessions.find_one({"session_token": token}, {"_id": 0}) if token else None
    if not session:
        raise HTTPException(status_code=401, detail="Not authenticated")
    record = await db.files.find_one({"storage_path": path, "is_deleted": False}, {"_id": 0})
    if not record:
        raise HTTPException(status_code=404, detail="File not found")
    try:
        data, content_type = storage.get_object(path)
    except Exception:
        raise HTTPException(status_code=404, detail="File not found")
    return FastAPIResponse(content=data, media_type=record.get("content_type", content_type))


# ---------------- Repurpose Engine ----------------
def _extract_text_from_bytes(filename: str, data: bytes) -> str:
    name = (filename or "").lower()
    if name.endswith(".pdf"):
        from pypdf import PdfReader
        reader = PdfReader(io.BytesIO(data))
        return "\n".join((p.extract_text() or "") for p in reader.pages)
    if name.endswith(".docx"):
        import docx
        doc = docx.Document(io.BytesIO(data))
        return "\n".join(p.text for p in doc.paragraphs)
    return data.decode("utf-8", errors="ignore")


async def _extract_text_from_url(url: str) -> str:
    from bs4 import BeautifulSoup
    async with httpx.AsyncClient(timeout=25, follow_redirects=True, headers={"User-Agent": "Mozilla/5.0 CreateEQ"}) as http:
        r = await http.get(url)
    soup = BeautifulSoup(r.text, "html.parser")
    for tag in soup(["script", "style", "nav", "footer", "header", "noscript"]):
        tag.decompose()
    title = (soup.title.string if soup.title else "") or ""
    text = " ".join(soup.get_text(separator=" ").split())
    return f"{title}\n\n{text}"


@api_router.post("/repurpose")
async def repurpose(
    user: User = Depends(get_current_user),
    target: str = Form("carousel"),
    platform: str = Form("LinkedIn"),
    platforms: str = Form("LinkedIn,Instagram,X"),
    goal: str = Form("Awareness"),
    brand_id: Optional[str] = Form(None),
    url: Optional[str] = Form(None),
    text: Optional[str] = Form(None),
    file: Optional[UploadFile] = File(None),
):
    await enforce_feature(user.user_id, "repurpose", upgrade_to="grow")
    source_text = ""
    source_label = "content"
    try:
        if file is not None:
            data = await file.read()
            if len(data) > 15 * 1024 * 1024:
                raise HTTPException(status_code=400, detail="File too large (max 15MB)")
            source_text = _extract_text_from_bytes(file.filename, data)
            source_label = file.filename
        elif url:
            source_text = await _extract_text_from_url(url)
            source_label = url
        elif text:
            source_text = text
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Could not read source: {e}")

    source_text = (source_text or "").strip()
    if len(source_text) < 40:
        raise HTTPException(status_code=400, detail="Not enough readable content in the source.")
    source_text = source_text[:9000]
    brand = await _get_brand(user.user_id, brand_id)

    grounded = ("Use ONLY the information below as the source of truth. Do not invent statistics.\n\nSOURCE:\n" + source_text)
    try:
        if target == "campaign":
            plats = [p.strip() for p in platforms.split(",") if p.strip()]
            content = await ai_service.generate_campaign(grounded, goal, plats, brand, [])
            doc = {
                "id": f"camp_{uuid.uuid4().hex[:10]}", "user_id": user.user_id,
                "type": "campaign", "kind": "campaign",
                "title": content.get("campaignTitle", source_label[:60]),
                "platforms": plats, "goal": goal, "brand_id": brand_id, "status": "Draft",
                "content": content, "source": source_label,
                "created_at": iso(now_utc()), "modified_at": iso(now_utc()),
            }
            await _log_usage(user.user_id, "repurpose-campaign", ai_service.MODEL_HIGH)
        else:
            content = await ai_service.generate_carousel(grounded, goal, platform, brand, 7)
            doc = {
                "id": f"proj_{uuid.uuid4().hex[:10]}", "user_id": user.user_id,
                "type": "project", "kind": "carousel",
                "title": content.get("projectTitle", source_label[:60]),
                "platform": platform, "goal": goal, "brand_id": brand_id, "status": "Draft",
                "content": content, "source": source_label,
                "created_at": iso(now_utc()), "modified_at": iso(now_utc()),
            }
            await _log_usage(user.user_id, "repurpose-carousel", ai_service.MODEL_HIGH)
    except Exception as e:
        logger.exception("repurpose failed")
        raise HTTPException(status_code=502, detail=f"AI generation failed: {e}")

    await db.projects.insert_one(doc)
    doc.pop("_id", None)
    return doc


# ---------------- Usage / Stats ----------------
async def _log_usage(user_id: str, gen_type: str, model: str):
    await db.ai_usage.insert_one({
        "id": f"usage_{uuid.uuid4().hex[:10]}",
        "user_id": user_id,
        "gen_type": gen_type,
        "model": model,
        "created_at": iso(now_utc()),
    })


@api_router.get("/stats")
async def stats(user: User = Depends(get_current_user)):
    projects = await db.projects.count_documents({"user_id": user.user_id, "type": "project"})
    campaigns = await db.projects.count_documents({"user_id": user.user_id, "type": "campaign"})
    brands = await db.brand_kits.count_documents({"user_id": user.user_id})
    generations = await db.ai_usage.count_documents({"user_id": user.user_id})
    return {"projects": projects, "campaigns": campaigns, "brands": brands, "generations": generations}


# ---------------- TemplateEQ ----------------
async def _track(user_id: str, event: str, meta: dict | None = None):
    try:
        await db.usage_events.insert_one({
            "id": f"evt_{uuid.uuid4().hex[:10]}", "user_id": user_id, "event": event,
            "meta": meta or {}, "created_at": iso(now_utc())})
    except Exception:
        pass


async def seed_templateeq():
    """Idempotent import of the 400-template catalogue. Never overwrites admin edits."""
    try:
        seed = templateeq.load_seed()
    except Exception as e:
        logger.error(f"TemplateEQ seed load failed: {e}")
        return
    # Industries
    industries = {}
    for t in seed["templates"]:
        industries.setdefault(t["industry"], templateeq.slugify(t["industry"]))
    for i, (name, slug) in enumerate(industries.items()):
        await db.industries.update_one(
            {"slug": slug},
            {"$setOnInsert": {"id": f"ind_{slug}", "name": name, "slug": slug,
                              "code": slug[:4].upper(), "sortOrder": i, "isActive": True}},
            upsert=True)
    # Templates (insert-only; preserves any admin changes)
    inserted = 0
    for t in seed["templates"]:
        exists = await db.templates.find_one({"templateId": t["templateId"]}, {"_id": 1})
        if exists:
            continue
        is_p1 = t.get("priority") == "P1"
        pages = templateeq.build_master_pages(t)
        doc = dict(t)
        doc["id"] = f"tpl_{templateeq.slugify(t['templateId'])}"
        doc["industrySlug"] = templateeq.slugify(t["industry"])
        doc["pages"] = pages
        doc["lifecycleStatus"] = templateeq.STATUS_PUBLISHED if is_p1 else templateeq.STATUS_IN_DESIGN
        doc["qaApproved"] = bool(is_p1)
        doc["isPremium"] = t.get("priority") == "P2"
        doc["useCount"] = 0
        doc["createdAt"] = iso(now_utc())
        doc["updatedAt"] = iso(now_utc())
        await db.templates.insert_one(doc)
        inserted += 1
    total = await db.templates.count_documents({})
    published = await db.templates.count_documents({"lifecycleStatus": templateeq.STATUS_PUBLISHED})
    logger.info(f"TemplateEQ seed: +{inserted} new, {total} total, {published} published")
    await _migrate_master_design_pass()


async def _migrate_master_design_pass():
    """Version-aware: upgrade non-admin-edited templates to the latest richer, industry-themed
    master pages and publish P2. Re-runs when PAGES_VERSION increases."""
    marker_key = f"master_design_pass_v{templateeq.PAGES_VERSION}"
    if await db.app_meta.find_one({"key": marker_key}):
        return
    seed = templateeq.load_seed()
    seed_by_id = {t["templateId"]: t for t in seed["templates"]}
    upgraded = 0
    async for doc in db.templates.find({}, {"_id": 0, "id": 1, "templateId": 1, "adminEdited": 1, "pagesVersion": 1}):
        if doc.get("adminEdited"):
            continue  # preserve admin edits
        if doc.get("pagesVersion") == templateeq.PAGES_VERSION:
            continue
        base = seed_by_id.get(doc["templateId"])
        if not base:
            continue
        pages = templateeq.build_master_pages_v2(base)
        await db.templates.update_one(
            {"id": doc["id"]},
            {"$set": {"pages": pages, "pagesVersion": templateeq.PAGES_VERSION,
                      "coverImage": pages[0].get("bg"),
                      "accent": templateeq.theme_for(base.get("industry", ""), base.get("templateId", ""))["accent"],
                      "lifecycleStatus": templateeq.STATUS_PUBLISHED, "qaApproved": True}})
        upgraded += 1
    await db.app_meta.insert_one({"key": marker_key, "at": iso(now_utc()), "upgraded": upgraded})
    published = await db.templates.count_documents({"lifecycleStatus": templateeq.STATUS_PUBLISHED})
    logger.info(f"Master design pass v{templateeq.PAGES_VERSION}: upgraded {upgraded}, now {published} published")


def _template_card(t: dict) -> dict:
    pages = t.get("pages") or []
    preview = [{"headline": p.get("headline"), "body": p.get("body"), "purpose": p.get("purpose"),
                "cta": p.get("cta"), "layoutType": p.get("layoutType"), "bullets": p.get("bullets"),
                "bg": p.get("bg"), "accent": p.get("accent")} for p in pages[:5]]
    return {
        "id": t["id"], "templateId": t["templateId"], "name": t["name"], "slug": t["slug"],
        "industry": t["industry"], "subindustry": t.get("subindustry"), "campaignGoal": t.get("campaignGoal"),
        "funnelStage": t.get("funnelStage"), "format": t.get("format"), "platforms": t.get("platforms", []),
        "slides": t.get("slides"), "style": t.get("style"), "useCase": t.get("useCase"),
        "defaultCTA": t.get("defaultCTA"), "variationModes": t.get("variationModes", []),
        "language": (t.get("localization") or {}).get("default", "en"), "isPremium": t.get("isPremium", False),
        "lifecycleStatus": t.get("lifecycleStatus"), "priority": t.get("priority"),
        "licenseSource": t.get("licenseSource"), "useCount": t.get("useCount", 0),
        "coverImageUrl": t.get("coverImageUrl"),
        "preview": preview,
    }


@api_router.get("/templates/meta/filters")
async def template_filters(user: User = Depends(get_current_user)):
    q = {"lifecycleStatus": templateeq.STATUS_PUBLISHED}
    inds = await db.templates.distinct("industry", q)
    goals = await db.templates.distinct("campaignGoal", q)
    formats = await db.templates.distinct("format", q)
    styles = await db.templates.distinct("style", q)
    funnels = await db.templates.distinct("funnelStage", q)
    plats = await db.templates.distinct("platforms", q)
    return {"industries": sorted(inds), "goals": sorted(goals), "formats": sorted(formats),
            "styles": sorted(styles), "funnelStages": sorted(funnels), "platforms": sorted(plats)}


@api_router.get("/templates")
async def list_templates(
    user: User = Depends(get_current_user),
    q: Optional[str] = Query(None), industry: Optional[str] = Query(None),
    goal: Optional[str] = Query(None), funnelStage: Optional[str] = Query(None),
    format: Optional[str] = Query(None), platform: Optional[str] = Query(None),
    style: Optional[str] = Query(None), saved: Optional[bool] = Query(False),
    sort: str = Query("recommended"), page: int = Query(1), page_size: int = Query(24),
):
    query = {"lifecycleStatus": templateeq.STATUS_PUBLISHED}
    if industry: query["industry"] = industry
    if goal: query["campaignGoal"] = goal
    if funnelStage: query["funnelStage"] = funnelStage
    if format: query["format"] = format
    if platform: query["platforms"] = platform
    if style: query["style"] = style
    if q:
        query["$or"] = [{"name": {"$regex": q, "$options": "i"}},
                        {"useCase": {"$regex": q, "$options": "i"}},
                        {"industry": {"$regex": q, "$options": "i"}},
                        {"subindustry": {"$regex": q, "$options": "i"}},
                        {"style": {"$regex": q, "$options": "i"}}]
    fav_ids = set()
    if saved:
        favs = await db.favorites.find({"user_id": user.user_id}, {"_id": 0, "template_id": 1}).to_list(1000)
        fav_ids = {f["template_id"] for f in favs}
        query["id"] = {"$in": list(fav_ids)}
    total = await db.templates.count_documents(query)
    sort_field = {"popular": ("useCount", -1), "new": ("createdAt", -1)}.get(sort, ("priority", 1))
    cursor = db.templates.find(query, {"_id": 0}).sort([sort_field]).skip((page - 1) * page_size).limit(page_size)
    docs = await cursor.to_list(page_size)
    if not fav_ids:
        favs = await db.favorites.find({"user_id": user.user_id}, {"_id": 0, "template_id": 1}).to_list(1000)
        fav_ids = {f["template_id"] for f in favs}
    cards = []
    for d in docs:
        c = _template_card(d)
        c["favorited"] = c["id"] in fav_ids
        cards.append(c)
    return {"total": total, "page": page, "page_size": page_size, "templates": cards}


@api_router.get("/templates/{id_or_slug}")
async def get_template(id_or_slug: str, user: User = Depends(get_current_user)):
    is_admin = user.is_admin or _is_admin_email(user.email)
    t = await db.templates.find_one({"$or": [{"id": id_or_slug}, {"slug": id_or_slug}, {"templateId": id_or_slug}]}, {"_id": 0})
    if not t:
        raise HTTPException(status_code=404, detail="Template not found")
    if t.get("lifecycleStatus") != templateeq.STATUS_PUBLISHED and not is_admin:
        raise HTTPException(status_code=404, detail="Template not found")
    await _track(user.user_id, "template_preview", {"templateId": t["templateId"]})
    fav = await db.favorites.find_one({"user_id": user.user_id, "template_id": t["id"]}, {"_id": 1})
    t["favorited"] = bool(fav)
    return t


async def _get_published_template(id_or_slug: str, user: User) -> dict:
    is_admin = user.is_admin or _is_admin_email(user.email)
    t = await db.templates.find_one({"$or": [{"id": id_or_slug}, {"slug": id_or_slug}, {"templateId": id_or_slug}]}, {"_id": 0})
    if not t or (t.get("lifecycleStatus") != templateeq.STATUS_PUBLISHED and not is_admin):
        raise HTTPException(status_code=404, detail="Template not found")
    return t


def _kind_from_format(fmt: str) -> str:
    return "post" if (fmt or "").lower() == "single post" else "carousel"


async def _create_project_from_content(user_id: str, title: str, platform: str, kind: str,
                                        content: dict, brand_id: str | None, extra: dict | None = None) -> dict:
    proj = {
        "id": f"proj_{uuid.uuid4().hex[:10]}", "user_id": user_id, "kind": kind, "type": "project",
        "title": title, "platform": platform, "goal": content.get("campaignObjective"),
        "brand_id": brand_id, "status": "Draft", "content": content,
        "created_at": iso(now_utc()), "modified_at": iso(now_utc()),
    }
    if extra:
        proj.update(extra)
    await db.projects.insert_one(proj)
    proj.pop("_id", None)
    return proj


@api_router.post("/templates/{id_or_slug}/use")
async def use_template(id_or_slug: str, payload: TemplateActionInput, user: User = Depends(get_current_user)):
    await enforce_limit(user.user_id, "maxContentAssets", await _assets_used(user.user_id))
    t = await _get_published_template(id_or_slug, user)
    content = templateeq.template_to_content(t)
    if payload.brand_id:
        brand = await _get_brand(user.user_id, payload.brand_id)
        if brand:
            content = templateeq.apply_brand_to_content(content, brand)
    proj = await _create_project_from_content(
        user.user_id, t["name"], content["platform"], _kind_from_format(t.get("format")),
        content, payload.brand_id, {"from_template": t["id"]})
    await db.templates.update_one({"id": t["id"]}, {"$inc": {"useCount": 1}})
    await _track(user.user_id, "template_use", {"templateId": t["templateId"]})
    return proj


@api_router.post("/templates/{id_or_slug}/apply-brand")
async def apply_brand_template(id_or_slug: str, payload: TemplateActionInput, user: User = Depends(get_current_user)):
    if not payload.brand_id:
        raise HTTPException(status_code=400, detail="brand_id required")
    brand = await _get_brand(user.user_id, payload.brand_id)
    if not brand:
        raise HTTPException(status_code=404, detail="Brand not found")
    t = await _get_published_template(id_or_slug, user)
    content = templateeq.apply_brand_to_content(templateeq.template_to_content(t), brand)
    proj = await _create_project_from_content(
        user.user_id, f"{t['name']} · {brand['name']}", content["platform"],
        _kind_from_format(t.get("format")), content, payload.brand_id, {"from_template": t["id"]})
    await _track(user.user_id, "brand_apply", {"templateId": t["templateId"]})
    return proj


@api_router.post("/templates/{id_or_slug}/generate-similar")
async def generate_similar(id_or_slug: str, payload: GenerateSimilarInput, user: User = Depends(get_current_user)):
    t = await _get_published_template(id_or_slug, user)
    brand = await _get_brand(user.user_id, payload.brand_id) if payload.brand_id else None
    platform = (t.get("platforms") or ["LinkedIn"])[0]
    idea = f"{t.get('name')} — {t.get('useCase')}. Industry: {t.get('industry')} / {t.get('subindustry')}."
    modes = [m for m in payload.modes if m in templateeq.VARIATION_STYLES] or list(templateeq.VARIATION_STYLES.keys())
    slide_count = t.get("slides") or 7

    async def gen(mode):
        return mode, await ai_service.generate_carousel(idea, t.get("campaignGoal", "Awareness"), platform, brand, slide_count, templateeq.VARIATION_STYLES[mode])
    results = await asyncio.gather(*[gen(m) for m in modes], return_exceptions=True)
    created = []
    for res in results:
        if isinstance(res, Exception):
            logger.error(f"generate-similar variant failed: {res}")
            continue
        mode, content = res
        content["style"] = mode
        proj = await _create_project_from_content(
            user.user_id, f"{t['name']} · {mode}", platform, _kind_from_format(t.get("format")),
            content, payload.brand_id, {"from_template": t["id"], "variantMode": mode})
        created.append(proj)
    if not created:
        raise HTTPException(status_code=502, detail="AI generation failed for all variants")
    await _track(user.user_id, "generate_similar", {"templateId": t["templateId"], "count": len(created)})
    return {"created": created}


@api_router.post("/templates/generate")
async def ai_generate_template(payload: TemplateGenerateInput, user: User = Depends(get_current_user)):
    brand = await _get_brand(user.user_id, payload.brand_id) if payload.brand_id else None
    idea = f"{payload.topic}. Industry: {payload.industry}{(' / ' + payload.subindustry) if payload.subindustry else ''}. Audience: {payload.audience or 'general'}."
    if payload.brief:
        idea += f"\nBrief: {payload.brief}"
    if payload.cta:
        idea += f"\nCTA: {payload.cta}"
    style = payload.style or None
    try:
        if _kind_from_format(payload.format) == "post":
            content = await ai_service.generate_post(idea, payload.campaign_goal, payload.platform, brand, style)
        else:
            content = await ai_service.generate_carousel(idea, payload.campaign_goal, payload.platform, brand, payload.slides, style)
    except Exception as e:
        logger.exception("ai template generate failed")
        raise HTTPException(status_code=502, detail=f"AI generation failed: {e}")
    proj = await _create_project_from_content(
        user.user_id, content.get("projectTitle", payload.topic[:60]), payload.platform,
        _kind_from_format(payload.format), content, payload.brand_id,
        {"generatedIndustry": payload.industry, "language": payload.language})
    await _log_usage(user.user_id, "ai-template", ai_service.MODEL_HIGH)
    await _track(user.user_id, "ai_template_generate", {"industry": payload.industry, "goal": payload.campaign_goal})
    return proj


@api_router.post("/templates/{id_or_slug}/favorite")
async def favorite_template(id_or_slug: str, user: User = Depends(get_current_user)):
    t = await _get_published_template(id_or_slug, user)
    await db.favorites.update_one(
        {"user_id": user.user_id, "template_id": t["id"]},
        {"$setOnInsert": {"id": f"fav_{uuid.uuid4().hex[:8]}", "user_id": user.user_id,
                          "template_id": t["id"], "created_at": iso(now_utc())}}, upsert=True)
    await _track(user.user_id, "template_favorite", {"templateId": t["templateId"]})
    return {"ok": True, "favorited": True}


@api_router.delete("/templates/{id_or_slug}/favorite")
async def unfavorite_template(id_or_slug: str, user: User = Depends(get_current_user)):
    t = await db.templates.find_one({"$or": [{"id": id_or_slug}, {"slug": id_or_slug}]}, {"_id": 0, "id": 1})
    if t:
        await db.favorites.delete_one({"user_id": user.user_id, "template_id": t["id"]})
    return {"ok": True, "favorited": False}


# ---------------- Admin Template Manager ----------------
@api_router.get("/admin/templates")
async def admin_list_templates(
    admin: User = Depends(require_admin),
    q: Optional[str] = Query(None), status: Optional[str] = Query(None),
    industry: Optional[str] = Query(None), priority: Optional[str] = Query(None),
    page: int = Query(1), page_size: int = Query(30),
):
    query = {}
    if status: query["lifecycleStatus"] = status
    if industry: query["industry"] = industry
    if priority: query["priority"] = priority
    if q:
        query["$or"] = [{"name": {"$regex": q, "$options": "i"}}, {"templateId": {"$regex": q, "$options": "i"}}]
    total = await db.templates.count_documents(query)
    docs = await db.templates.find(query, {"_id": 0, "pages": 0}).sort([("templateId", 1)]).skip((page - 1) * page_size).limit(page_size).to_list(page_size)
    counts = {}
    for s in [templateeq.STATUS_METADATA, templateeq.STATUS_IN_DESIGN, templateeq.STATUS_QA, templateeq.STATUS_PUBLISHED]:
        counts[s] = await db.templates.count_documents({"lifecycleStatus": s})
    return {"total": total, "page": page, "page_size": page_size, "templates": docs, "statusCounts": counts}


@api_router.patch("/admin/templates/{tid}")
async def admin_patch_template(tid: str, payload: AdminTemplatePatch, admin: User = Depends(require_admin)):
    t = await db.templates.find_one({"$or": [{"id": tid}, {"templateId": tid}]}, {"_id": 0})
    if not t:
        raise HTTPException(status_code=404, detail="Template not found")
    update = {k: v for k, v in payload.model_dump().items() if v is not None}
    # Provenance required before publishing
    if update.get("status") == templateeq.STATUS_PUBLISHED or update.get("lifecycleStatus") == templateeq.STATUS_PUBLISHED:
        lic = update.get("licenseSource") or t.get("licenseSource")
        if not lic:
            raise HTTPException(status_code=400, detail="licenseSource/provenance required before publishing")
        if not (t.get("pages") or update.get("pages")):
            raise HTTPException(status_code=400, detail="Template needs master pages before publishing")
    if "status" in update:
        update["lifecycleStatus"] = update.pop("status")
        update["qaApproved"] = update["lifecycleStatus"] in (templateeq.STATUS_QA, templateeq.STATUS_PUBLISHED)
    if "pages" in update or "name" in update or "licenseSource" in update:
        update["adminEdited"] = True
    update["updatedAt"] = iso(now_utc())
    await db.templates.update_one({"id": t["id"]}, {"$set": update})
    return await db.templates.find_one({"id": t["id"]}, {"_id": 0})


@api_router.post("/admin/templates/import")
async def admin_import(admin: User = Depends(require_admin)):
    before = await db.templates.count_documents({})
    await seed_templateeq()
    after = await db.templates.count_documents({})
    return {"ok": True, "before": before, "after": after, "added": after - before}


# ---------------- Async Job Queue ----------------
class JobStartInput(BaseModel):
    kind: str  # template-generate | generate-similar | campaign-generate
    payload: dict = {}


async def _job_set(job_id: str, **fields):
    fields["updated_at"] = iso(now_utc())
    await db.generation_jobs.update_one({"id": job_id}, {"$set": fields})


async def _run_generation_job(job_id: str):
    job = await db.generation_jobs.find_one({"id": job_id}, {"_id": 0})
    if not job:
        return
    kind, payload, user_id = job["kind"], job["payload"], job["user_id"]
    try:
        await _job_set(job_id, status="running", progress=8, stage="Understanding your brief")
        if kind == "template-generate":
            brand = await _get_brand(user_id, payload.get("brand_id"))
            idea = f"{payload.get('topic','')}. Industry: {payload.get('industry','')}{(' / ' + payload['subindustry']) if payload.get('subindustry') else ''}. Audience: {payload.get('audience') or 'general'}."
            if payload.get("brief"): idea += f"\nBrief: {payload['brief']}"
            if payload.get("cta"): idea += f"\nCTA: {payload['cta']}"
            await _job_set(job_id, progress=35, stage="Writing your content")
            fmt = payload.get("format", "Carousel")
            if _kind_from_format(fmt) == "post":
                content = await ai_service.generate_post(idea, payload.get("campaign_goal", "Awareness"), payload.get("platform", "LinkedIn"), brand, payload.get("style") or None)
            else:
                content = await ai_service.generate_carousel(idea, payload.get("campaign_goal", "Awareness"), payload.get("platform", "LinkedIn"), brand, int(payload.get("slides", 7)), payload.get("style") or None)
            await _job_set(job_id, progress=85, stage="Rendering preview")
            proj = await _create_project_from_content(user_id, content.get("projectTitle", payload.get("topic", "Template")[:60]), payload.get("platform", "LinkedIn"), _kind_from_format(fmt), content, payload.get("brand_id"), {"generatedIndustry": payload.get("industry"), "language": payload.get("language", "en")})
            await _log_usage(user_id, "ai-template", ai_service.MODEL_HIGH)
            await _track(user_id, "ai_template_generate", {"industry": payload.get("industry")})
            result = {"project_id": proj["id"]}

        elif kind == "generate-similar":
            t = await db.templates.find_one({"$or": [{"id": payload.get("template_id")}, {"templateId": payload.get("template_id")}]}, {"_id": 0})
            if not t:
                raise ValueError("Template not found")
            brand = await _get_brand(user_id, payload.get("brand_id")) if payload.get("brand_id") else None
            platform = (t.get("platforms") or ["LinkedIn"])[0]
            idea = f"{t.get('name')} — {t.get('useCase')}. Industry: {t.get('industry')} / {t.get('subindustry')}."
            modes = [m for m in payload.get("modes", list(templateeq.VARIATION_STYLES.keys())) if m in templateeq.VARIATION_STYLES]
            slide_count = t.get("slides") or 7
            created = []

            async def gen(mode):
                return mode, await ai_service.generate_carousel(idea, t.get("campaignGoal", "Awareness"), platform, brand, slide_count, templateeq.VARIATION_STYLES[mode])
            tasks = [asyncio.ensure_future(gen(m)) for m in modes]
            done_count = 0
            for fut in asyncio.as_completed(tasks):
                try:
                    mode, content = await fut
                    content["style"] = mode
                    proj = await _create_project_from_content(user_id, f"{t['name']} · {mode}", platform, _kind_from_format(t.get("format")), content, payload.get("brand_id"), {"from_template": t["id"], "variantMode": mode})
                    created.append(proj["id"])
                except Exception as ve:
                    logger.error(f"variant failed: {ve}")
                done_count += 1
                await _job_set(job_id, progress=10 + int(80 * done_count / max(1, len(modes))), stage=f"Generated {done_count}/{len(modes)} variants")
            if not created:
                raise ValueError("All variants failed")
            await _track(user_id, "generate_similar", {"templateId": t["templateId"], "count": len(created)})
            result = {"created": created}

        elif kind == "campaign-generate":
            brand = await _get_brand(user_id, payload.get("brand_id"))
            await _job_set(job_id, progress=30, stage="Building campaign strategy")
            content = await ai_service.generate_campaign(payload.get("brief", ""), payload.get("goal", "Awareness"), payload.get("platforms", ["LinkedIn"]), brand, payload.get("asset_types", []), payload.get("template"))
            await _job_set(job_id, progress=88, stage="Optimizing per platform")
            camp = {"id": f"camp_{uuid.uuid4().hex[:10]}", "user_id": user_id, "type": "campaign", "kind": "campaign",
                    "title": content.get("campaignTitle", payload.get("brief", "")[:60]), "platforms": payload.get("platforms", []),
                    "goal": payload.get("goal"), "brand_id": payload.get("brand_id"), "status": "Draft", "content": content,
                    "client_id": payload.get("client_id"), "approval_status": "draft" if payload.get("client_id") else None,
                    "created_at": iso(now_utc()), "modified_at": iso(now_utc())}
            await db.projects.insert_one(camp)
            await _log_usage(user_id, "campaign", ai_service.MODEL_HIGH)
            result = {"project_id": camp["id"]}
        elif kind == "template-cover":
            t = await db.templates.find_one({"id": payload.get("template_id")}, {"_id": 0})
            if not t:
                raise ValueError("Template not found")
            await _job_set(job_id, progress=40, stage="Creating cover art")
            url = await _generate_and_store_cover(t, force=payload.get("force", False))
            result = {"url": url}

        elif kind == "project-images":
            proj = await db.projects.find_one({"id": payload.get("project_id")}, {"_id": 0})
            if not proj:
                raise ValueError("Project not found")
            content = proj.get("content", {})
            slides = content.get("slides", [])
            lock = payload.get("visual_lock", {}) or {}
            industry = proj.get("generatedIndustry") or content.get("industry") or ""
            brand = await _get_brand(user_id, proj.get("brand_id"))
            idxs = lock.get("slide_indices")
            targets = idxs if idxs else list(range(len(slides)))
            done = 0
            for i in targets:
                if not (0 <= i < len(slides)):
                    continue
                s = slides[i]
                seed = s.get("imagePrompt") or s.get("visualConcept") or s.get("headline") or ""
                prompt = industry_system.image_prompt_for(industry, "", seed_prompt=seed, brand=brand, visual_lock=lock)
                try:
                    img = await ai_service.generate_image_bytes(prompt)
                    path = f"{storage.APP_NAME}/images/{user_id}/{uuid.uuid4().hex}.png"
                    url = await _store_image_record(path, img, user_id, {"kind": "slide-image", "project_id": proj["id"]})
                    slides[i]["imageAsset"] = url
                    await _log_usage(user_id, "image", "gpt-image-1")
                except Exception as ie:
                    logger.error(f"slide image failed idx {i}: {ie}")
                done += 1
                await _job_set(job_id, progress=5 + int(90 * done / max(1, len(targets))), stage=f"Generated {done}/{len(targets)} images")
            content["slides"] = slides
            content["visualLock"] = lock
            await db.projects.update_one({"id": proj["id"]}, {"$set": {"content": content, "modified_at": iso(now_utc())}})
            result = {"project_id": proj["id"], "generated": done}

        else:
            raise ValueError(f"Unknown job kind: {kind}")

        await _job_set(job_id, status="completed", progress=100, stage="Ready", result=result, error=None)
    except Exception as e:
        logger.exception("generation job failed")
        await _job_set(job_id, status="failed", stage="Failed", error=str(e))


@api_router.post("/jobs")
async def start_job(payload: JobStartInput, user: User = Depends(get_current_user)):
    if payload.kind not in ("template-generate", "generate-similar", "campaign-generate", "template-cover", "project-images"):
        raise HTTPException(status_code=400, detail="Invalid job kind")
    if payload.kind == "campaign-generate":
        await enforce_feature(user.user_id, "completeCampaign", upgrade_to="grow")
    elif payload.kind == "project-images":
        await enforce_feature(user.user_id, "designerMode", upgrade_to="grow")
    elif payload.kind == "template-generate":
        await enforce_limit(user.user_id, "maxContentAssets", await _assets_used(user.user_id))
    job = {"id": f"job_{uuid.uuid4().hex[:12]}", "user_id": user.user_id, "kind": payload.kind,
           "payload": payload.payload, "status": "queued", "progress": 0, "stage": "Queued",
           "result": None, "error": None, "retry_count": 0,
           "created_at": iso(now_utc()), "updated_at": iso(now_utc())}
    await db.generation_jobs.insert_one(job)
    job.pop("_id", None)
    asyncio.create_task(_run_generation_job(job["id"]))
    return {"job_id": job["id"], "status": "queued"}


@api_router.get("/jobs/{job_id}")
async def get_job(job_id: str, user: User = Depends(get_current_user)):
    job = await db.generation_jobs.find_one({"id": job_id, "user_id": user.user_id}, {"_id": 0})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return job


@api_router.post("/jobs/{job_id}/retry")
async def retry_job(job_id: str, user: User = Depends(get_current_user)):
    job = await db.generation_jobs.find_one({"id": job_id, "user_id": user.user_id}, {"_id": 0})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    if job["status"] not in ("failed", "completed"):
        raise HTTPException(status_code=400, detail="Job is still running")
    if job.get("retry_count", 0) >= 3:
        raise HTTPException(status_code=400, detail="Maximum retries reached")
    await _job_set(job_id, status="queued", progress=0, stage="Queued", error=None,
                   retry_count=job.get("retry_count", 0) + 1)
    asyncio.create_task(_run_generation_job(job_id))
    return {"job_id": job_id, "status": "queued"}


# ---------------- Brand Auto-Import ----------------
class BrandImportInput(BaseModel):
    url: str


@api_router.post("/brands/import-from-url")
async def import_brand_from_url(payload: BrandImportInput, user: User = Depends(get_current_user)):
    url = payload.url.strip()
    if not url.startswith("http"):
        url = "https://" + url
    try:
        async with httpx.AsyncClient(timeout=20, follow_redirects=True, headers={"User-Agent": "Mozilla/5.0 CreateEQ"}) as http:
            r = await http.get(url)
        suggested = templateeq.extract_brand_from_html(r.text, str(r.url))
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Could not analyze that site: {e}")
    await _track(user.user_id, "brand_import", {"url": url})
    return {"suggested": suggested}


@api_router.post("/templates/{id_or_slug}/expand-campaign")
async def expand_campaign(id_or_slug: str, payload: TemplateActionInput, user: User = Depends(get_current_user)):
    await enforce_feature(user.user_id, "completeCampaign", upgrade_to="grow")
    t = await _get_published_template(id_or_slug, user)
    brief = f"{t.get('name')}. {t.get('useCase')}. Industry: {t.get('industry')} / {t.get('subindustry')}. Hook: {t.get('hookPattern')}. CTA: {t.get('defaultCTA')}."
    platforms = t.get("platforms") or ["LinkedIn", "Instagram", "X"]
    job = {"id": f"job_{uuid.uuid4().hex[:12]}", "user_id": user.user_id, "kind": "campaign-generate",
           "payload": {"brief": brief, "goal": t.get("campaignGoal", "Awareness"), "platforms": platforms,
                       "brand_id": payload.brand_id, "asset_types": [], "template": t.get("style")},
           "status": "queued", "progress": 0, "stage": "Queued", "result": None, "error": None,
           "retry_count": 0, "created_at": iso(now_utc()), "updated_at": iso(now_utc())}
    await db.generation_jobs.insert_one(job)
    asyncio.create_task(_run_generation_job(job["id"]))
    await _track(user.user_id, "campaign_from_template", {"templateId": t["templateId"]})
    return {"job_id": job["id"], "status": "queued"}


# ---------------- Template Cover Art (industry-aware AI) ----------------
async def _store_image_record(path: str, img_bytes: bytes, user_id: str | None, meta: dict):
    storage.put_object(path, img_bytes, "image/png")
    await db.files.update_one(
        {"storage_path": path},
        {"$set": {"storage_path": path, "content_type": "image/png", "is_deleted": False,
                  "user_id": user_id, "updated_at": iso(now_utc()), **meta}},
        upsert=True)
    return f"/api/files/{path}"


async def _generate_and_store_cover(template: dict, force: bool = False) -> str:
    if template.get("coverImageUrl") and not force:
        return template["coverImageUrl"]
    industry = template.get("industry", "")
    sub = template.get("subindustry", "")
    seed = template.get("imagePromptSeed") or (template.get("pages") or [{}])[0].get("imagePrompt", "")
    prompt = industry_system.image_prompt_for(industry, sub, seed_prompt=seed)
    img = await ai_service.generate_image_bytes(prompt)
    path = f"{storage.APP_NAME}/covers/{template['id']}.png"
    url = await _store_image_record(path, img, None, {"kind": "template-cover", "templateId": template.get("templateId")})
    await db.templates.update_one({"id": template["id"]},
                                  {"$set": {"coverImageUrl": url, "coverGeneratedAt": iso(now_utc())}})
    return url


@api_router.post("/templates/{id_or_slug}/cover")
async def start_template_cover(id_or_slug: str, user: User = Depends(get_current_user)):
    t = await _get_published_template(id_or_slug, user)
    if t.get("coverImageUrl"):
        return {"url": t["coverImageUrl"], "cached": True}
    job = {"id": f"job_{uuid.uuid4().hex[:12]}", "user_id": user.user_id, "kind": "template-cover",
           "payload": {"template_id": t["id"]}, "status": "queued", "progress": 0, "stage": "Queued",
           "result": None, "error": None, "retry_count": 0,
           "created_at": iso(now_utc()), "updated_at": iso(now_utc())}
    await db.generation_jobs.insert_one(job)
    asyncio.create_task(_run_generation_job(job["id"]))
    return {"job_id": job["id"], "status": "queued"}


async def _run_cover_batch(scope: str, force: bool):
    query = {"lifecycleStatus": templateeq.STATUS_PUBLISHED}
    if not force:
        query["coverImageUrl"] = {"$in": [None, ""]}
    if scope == "curated":
        # one hero template per industry (lowest templateId)
        industries = await db.templates.distinct("industry", {"lifecycleStatus": templateeq.STATUS_PUBLISHED})
        picks = []
        for ind in industries:
            q = {"industry": ind, "lifecycleStatus": templateeq.STATUS_PUBLISHED}
            if not force:
                q["coverImageUrl"] = {"$in": [None, ""]}
            doc = await db.templates.find_one(q, {"_id": 0}, sort=[("templateId", 1)])
            if doc:
                picks.append(doc)
        targets = picks
    else:
        targets = await db.templates.find(query, {"_id": 0}).to_list(500)
    done = 0
    for t in targets:
        try:
            await _generate_and_store_cover(t, force=force)
            done += 1
        except Exception as e:
            logger.error(f"cover batch failed for {t.get('templateId')}: {e}")
    await db.app_meta.update_one({"key": "cover_batch"}, {"$set": {"key": "cover_batch", "scope": scope, "done": done, "at": iso(now_utc())}}, upsert=True)
    logger.info(f"Cover batch ({scope}) generated {done} covers")


@api_router.post("/admin/templates/generate-covers")
async def admin_generate_covers(scope: str = Query("curated"), force: bool = Query(False), admin: User = Depends(require_admin)):
    asyncio.create_task(_run_cover_batch(scope, force))
    return {"ok": True, "started": True, "scope": scope}


# ---------------- Visual Consistency Lock (campaign image pack) ----------------
class VisualLockInput(BaseModel):
    subject: Optional[str] = ""
    lighting: Optional[str] = ""
    palette: Optional[str] = ""
    style: Optional[str] = ""
    slide_indices: Optional[List[int]] = None


@api_router.post("/projects/{project_id}/generate-images")
async def start_project_images(project_id: str, payload: VisualLockInput, user: User = Depends(get_current_user)):
    await enforce_feature(user.user_id, "designerMode", upgrade_to="grow")
    proj = await db.projects.find_one({"id": project_id, "user_id": user.user_id}, {"_id": 0})
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found")
    job = {"id": f"job_{uuid.uuid4().hex[:12]}", "user_id": user.user_id, "kind": "project-images",
           "payload": {"project_id": project_id, "visual_lock": payload.model_dump()},
           "status": "queued", "progress": 0, "stage": "Queued", "result": None, "error": None,
           "retry_count": 0, "created_at": iso(now_utc()), "updated_at": iso(now_utc())}
    await db.generation_jobs.insert_one(job)
    asyncio.create_task(_run_generation_job(job["id"]))
    return {"job_id": job["id"], "status": "queued"}


# ---------------- Content Calendar (internal scheduling) ----------------
class ScheduleInput(BaseModel):
    project_id: Optional[str] = None
    title: str
    platform: str = "LinkedIn"
    date: str            # YYYY-MM-DD
    time: str = "09:00"  # HH:MM
    status: str = "planned"   # planned | ready | published
    note: Optional[str] = ""


@api_router.get("/schedule")
async def list_schedule(user: User = Depends(get_current_user)):
    docs = await db.scheduled_posts.find({"user_id": user.user_id}, {"_id": 0}).sort("date", 1).to_list(1000)
    return docs


@api_router.post("/schedule")
async def create_schedule(payload: ScheduleInput, user: User = Depends(get_current_user)):
    doc = {"id": f"sch_{uuid.uuid4().hex[:10]}", "user_id": user.user_id, **payload.model_dump(),
           "created_at": iso(now_utc()), "modified_at": iso(now_utc())}
    await db.scheduled_posts.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api_router.put("/schedule/{sid}")
async def update_schedule(sid: str, payload: dict, user: User = Depends(get_current_user)):
    existing = await db.scheduled_posts.find_one({"id": sid, "user_id": user.user_id}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="Scheduled post not found")
    allowed = {k: payload[k] for k in ("title", "platform", "date", "time", "status", "note", "project_id") if k in payload}
    allowed["modified_at"] = iso(now_utc())
    await db.scheduled_posts.update_one({"id": sid}, {"$set": allowed})
    return await db.scheduled_posts.find_one({"id": sid}, {"_id": 0})


@api_router.delete("/schedule/{sid}")
async def delete_schedule(sid: str, user: User = Depends(get_current_user)):
    await db.scheduled_posts.delete_one({"id": sid, "user_id": user.user_id})
    return {"ok": True}


@api_router.get("/design/meta")
async def design_meta(user: User = Depends(get_current_user)):
    return {
        "fonts": templateeq.FONT_FAMILIES,
        "sizePresets": [
            {"id": "1080x1350", "label": "Portrait 4:5", "ratio": "4/5", "platforms": ["Instagram", "Facebook", "LinkedIn"], "rec": "Best for feed reach — takes the most screen space on mobile."},
            {"id": "1080x1080", "label": "Square 1:1", "ratio": "1/1", "platforms": ["Instagram", "Facebook", "LinkedIn"], "rec": "Safe all-rounder for carousels and grids."},
            {"id": "1080x1920", "label": "Story/Reel 9:16", "ratio": "9/16", "platforms": ["Instagram", "TikTok", "Facebook"], "rec": "Full-screen stories & reels — highest completion rates."},
            {"id": "1200x628", "label": "Landscape 1.91:1", "ratio": "1.91/1", "platforms": ["X", "Facebook", "LinkedIn"], "rec": "Great for link posts and X image cards."},
            {"id": "1000x1500", "label": "Pin 2:3", "ratio": "2/3", "platforms": ["Pinterest"], "rec": "Tall pins get more saves on Pinterest."},
        ],
        "industryRecommendations": {
            "Banking & FinTech": {"platform": "LinkedIn", "size": "1080x1350", "hint": "Carousels with data + a clear CTA drive the strongest B2B engagement."},
            "Fashion & Luxury": {"platform": "Instagram", "size": "1080x1350", "hint": "Editorial 4:5 imagery outperforms — lead with the visual, minimal text."},
            "SaaS & AI": {"platform": "LinkedIn", "size": "1080x1350", "hint": "Educational 'how it works' carousels win saves and shares."},
            "E-commerce & Retail": {"platform": "Instagram", "size": "1080x1920", "hint": "Reels/Stories 9:16 convert best for product drops."},
            "Real Estate": {"platform": "Instagram", "size": "1080x1350", "hint": "Property carousels 4:5 with location + price hook get more DMs."},
            "Recruitment & HR": {"platform": "LinkedIn", "size": "1080x1080", "hint": "'We're hiring' square posts with team faces boost applies."},
        },
    }


# ---------------- Billing, Subscriptions & Entitlements ----------------
async def _plan_overrides() -> dict | None:
    doc = await db.plan_config.find_one({"key": "overrides"}, {"_id": 0})
    return doc.get("data") if doc else None


async def _get_subscription(user_id: str) -> dict:
    sub = await db.subscriptions.find_one({"user_id": user_id}, {"_id": 0})
    if sub:
        # auto-expire trials/periods
        now = now_utc()
        if sub.get("status") == "trialing" and sub.get("trial_end"):
            end = datetime.fromisoformat(sub["trial_end"]) if isinstance(sub["trial_end"], str) else sub["trial_end"]
            if end.tzinfo is None:
                end = end.replace(tzinfo=timezone.utc)
            if end < now:
                await db.subscriptions.update_one({"user_id": user_id}, {"$set": {"status": "expired"}})
                sub["status"] = "expired"
        return sub
    # Lazily start a 7-day trial (GROW experience) so users hit value first.
    ov = await _plan_overrides()
    cfg = plans_mod.merge_overrides(ov)["trial_config"]
    start = now_utc()
    end = start + timedelta(days=int(cfg.get("duration_days", 7)))
    sub = {"user_id": user_id, "plan": cfg.get("trial_plan", "grow"), "status": "trialing",
           "billing_cycle": None, "trial_start": iso(start), "trial_end": iso(end),
           "current_period_end": iso(end), "cancel_reason": None,
           "created_at": iso(start), "updated_at": iso(start)}
    await db.subscriptions.insert_one(dict(sub))
    await _track(user_id, "trial_started", {})
    return sub


def _period_start(sub: dict) -> str:
    if sub.get("status") == "trialing" and sub.get("trial_start"):
        return sub["trial_start"]
    now = now_utc()
    return iso(now.replace(day=1, hour=0, minute=0, second=0, microsecond=0))


async def _usage_counts(user_id: str, sub: dict) -> dict:
    since = _period_start(sub)
    assets = await db.projects.count_documents({"user_id": user_id, "type": "project", "created_at": {"$gte": since}})
    campaigns = await db.projects.count_documents({"user_id": user_id, "type": "campaign", "created_at": {"$gte": since}})
    images = await db.ai_usage.count_documents({"user_id": user_id, "gen_type": "image", "created_at": {"$gte": since}})
    brands = await db.brand_kits.count_documents({"user_id": user_id})
    return {"contentAssets": assets, "campaigns": campaigns, "aiImages": images, "brands": brands,
            "hoursSaved": round((assets + campaigns * 3) * 0.5, 1)}


async def _resolve_entitlements(user_id: str):
    ov = await _plan_overrides()
    sub = await _get_subscription(user_id)
    ent = plans_mod.entitlements_for(sub, ov)
    # Apply purchased add-on grants on top of base plan entitlements.
    for a in (sub.get("addons") or []):
        grants = a.get("grants") or {}
        for k, v in grants.items():
            if isinstance(ent.get(k), int) and ent.get(k) != plans_mod.UNLIMITED:
                ent[k] = ent[k] + v * a.get("qty", 1)
    return sub, ent, ov


async def _assets_used(user_id: str) -> int:
    sub = await _get_subscription(user_id)
    return await db.projects.count_documents({"user_id": user_id, "type": "project", "created_at": {"$gte": _period_start(sub)}})


async def _images_used(user_id: str) -> int:
    sub = await _get_subscription(user_id)
    return await db.ai_usage.count_documents({"user_id": user_id, "gen_type": "image", "created_at": {"$gte": _period_start(sub)}})


def _upgrade_error(code: str, message: str, feature: str = None, upgrade_to: str = "grow", plan: str = None):
    return HTTPException(status_code=402, detail={
        "code": code, "message": message, "feature": feature, "upgrade_to": upgrade_to, "plan": plan})


async def enforce_not_locked(user_id: str):
    sub, ent, _ = await _resolve_entitlements(user_id)
    if ent.get("locked"):
        raise _upgrade_error("workspace_locked",
                             "Your workspace is safe. Choose a plan to continue creating and exporting.",
                             upgrade_to="grow", plan=sub.get("plan"))
    return sub, ent


async def enforce_feature(user_id: str, feature: str, upgrade_to: str = "grow"):
    sub, ent = await enforce_not_locked(user_id)
    if not ent.get(feature):
        raise _upgrade_error("feature_locked",
                             f"This is a {plans_mod.PLANS.get(upgrade_to, {}).get('name','higher')} feature.",
                             feature=feature, upgrade_to=upgrade_to, plan=sub.get("plan"))
    return sub, ent


async def enforce_limit(user_id: str, limit_key: str, current: int, upgrade_to: str = "grow"):
    sub, ent = await enforce_not_locked(user_id)
    cap = ent.get(limit_key)
    if cap is not None and cap != plans_mod.UNLIMITED and current >= cap:
        raise _upgrade_error("limit_reached",
                             f"You've reached your plan's {limit_key} limit ({cap}).",
                             feature=limit_key, upgrade_to=upgrade_to, plan=sub.get("plan"))
    return sub, ent


@api_router.get("/billing/plans")
async def billing_plans():
    ov = await _plan_overrides()
    merged = plans_mod.merge_overrides(ov)
    return {"plans": list(merged["plans"].values()), "trial": merged["trial_config"],
            "trialEntitlements": merged["trial_entitlements"], "addons": plans_mod.ADDONS}


@api_router.get("/billing/subscription")
async def billing_subscription(user: User = Depends(get_current_user)):
    sub, ent, ov = await _resolve_entitlements(user.user_id)
    usage = await _usage_counts(user.user_id, sub)
    return {"subscription": sub, "entitlements": ent, "usage": usage,
            "trialDaysRemaining": plans_mod.trial_days_remaining(sub),
            "planName": plans_mod.PLANS.get(sub.get("plan"), {}).get("name")}


@api_router.get("/billing/usage")
async def billing_usage(user: User = Depends(get_current_user)):
    sub = await _get_subscription(user.user_id)
    return await _usage_counts(user.user_id, sub)


class SubscribeInput(BaseModel):
    plan: str
    cycle: str = "monthly"  # monthly | annual
    coupon: Optional[str] = None


async def _reconcile_brand_archiving(user_id: str):
    """On downgrade, archive (never delete) brands beyond the plan's allowance; on upgrade,
    reactivate archived brands up to the new allowance."""
    _, ent, _ = await _resolve_entitlements(user_id)
    cap = ent.get("maxBrands")
    if cap == plans_mod.UNLIMITED or cap is None:
        cap = 10 ** 6
    brands = await db.brand_kits.find({"user_id": user_id}, {"_id": 0, "id": 1, "archived": 1, "created_at": 1}).sort("created_at", 1).to_list(1000)
    active = [b for b in brands if not b.get("archived")]
    archived = [b for b in brands if b.get("archived")]
    if len(active) > cap:
        for b in active[cap:]:
            await db.brand_kits.update_one({"id": b["id"]}, {"$set": {"archived": True}})
    elif len(active) < cap and archived:
        can_restore = cap - len(active)
        for b in archived[:can_restore]:
            await db.brand_kits.update_one({"id": b["id"]}, {"$set": {"archived": False}})


@api_router.post("/billing/start-trial")
async def start_trial(user: User = Depends(get_current_user)):
    existing = await db.subscriptions.find_one({"user_id": user.user_id}, {"_id": 0})
    if existing and existing.get("status") in ("trialing", "active"):
        return {"ok": True, "subscription": existing}
    ov = await _plan_overrides()
    cfg = plans_mod.merge_overrides(ov)["trial_config"]
    start = now_utc(); end = start + timedelta(days=int(cfg.get("duration_days", 7)))
    sub = {"user_id": user.user_id, "plan": cfg.get("trial_plan", "grow"), "status": "trialing",
           "billing_cycle": None, "trial_start": iso(start), "trial_end": iso(end),
           "current_period_end": iso(end), "cancel_reason": None,
           "created_at": iso(start), "updated_at": iso(start)}
    await db.subscriptions.update_one({"user_id": user.user_id}, {"$set": sub}, upsert=True)
    await _track(user.user_id, "trial_started", {})
    return {"ok": True, "subscription": sub}


@api_router.post("/billing/subscribe")
async def billing_subscribe(payload: SubscribeInput, user: User = Depends(get_current_user)):
    """MOCKED checkout — activates the plan without a real payment gateway (Phase 1)."""
    if payload.plan not in plans_mod.PLANS or payload.plan == "enterprise":
        raise HTTPException(status_code=400, detail="Invalid plan")
    days = 365 if payload.cycle == "annual" else 30
    now = now_utc()
    coupon = None
    if payload.coupon:
        coupon = await db.coupons.find_one({"code": payload.coupon.upper(), "active": True}, {"_id": 0})
    sub = {"user_id": user.user_id, "plan": payload.plan, "status": "active",
           "billing_cycle": payload.cycle, "trial_start": None, "trial_end": None,
           "current_period_end": iso(now + timedelta(days=days)), "coupon": (coupon or {}).get("code"),
           "cancel_reason": None, "mocked": True, "updated_at": iso(now)}
    await db.subscriptions.update_one({"user_id": user.user_id}, {"$set": sub}, upsert=True)
    await _reconcile_brand_archiving(user.user_id)
    await db.invoices.insert_one({"id": f"inv_{uuid.uuid4().hex[:10]}", "user_id": user.user_id,
                                  "plan": payload.plan, "cycle": payload.cycle, "mocked": True,
                                  "created_at": iso(now)})
    await _track(user.user_id, "trial_converted", {"plan": payload.plan, "cycle": payload.cycle})
    return {"ok": True, "subscription": sub, "mocked": True}


class CancelInput(BaseModel):
    reason: Optional[str] = None
    pause: bool = False


@api_router.post("/billing/cancel")
async def billing_cancel(payload: CancelInput, user: User = Depends(get_current_user)):
    status = "paused" if payload.pause else "canceled"
    await db.subscriptions.update_one({"user_id": user.user_id},
                                      {"$set": {"status": status, "cancel_reason": payload.reason,
                                                "updated_at": iso(now_utc())}})
    await _track(user.user_id, "subscription_" + status, {"reason": payload.reason})
    return {"ok": True, "status": status}


# ---- Admin pricing control ----
@api_router.get("/admin/plans")
async def admin_get_plans(admin: User = Depends(require_admin)):
    ov = await _plan_overrides()
    merged = plans_mod.merge_overrides(ov)
    return {"plans": merged["plans"], "trial_config": merged["trial_config"],
            "trial_entitlements": merged["trial_entitlements"], "overrides": ov}


@api_router.put("/admin/plans")
async def admin_put_plans(payload: dict, admin: User = Depends(require_admin)):
    await db.plan_config.update_one({"key": "overrides"},
                                    {"$set": {"key": "overrides", "data": payload, "updated_at": iso(now_utc())}},
                                    upsert=True)
    return {"ok": True}


class CouponInput(BaseModel):
    code: str
    percent_off: Optional[int] = None
    amount_off: Optional[int] = None
    duration: str = "once"
    plan_eligibility: List[str] = []
    max_redemptions: Optional[int] = None
    new_customers_only: bool = False
    expires_at: Optional[str] = None
    active: bool = True


@api_router.get("/admin/coupons")
async def admin_list_coupons(admin: User = Depends(require_admin)):
    return await db.coupons.find({}, {"_id": 0}).to_list(200)


@api_router.post("/admin/coupons")
async def admin_create_coupon(payload: CouponInput, admin: User = Depends(require_admin)):
    doc = {"id": f"cpn_{uuid.uuid4().hex[:8]}", **payload.model_dump(), "code": payload.code.upper(),
           "redemptions": 0, "created_at": iso(now_utc())}
    await db.coupons.update_one({"code": doc["code"]}, {"$set": doc}, upsert=True)
    return doc


# ---------------- Add-ons (mocked purchase) ----------------
class AddonPurchaseInput(BaseModel):
    addon_id: str
    qty: int = 1


@api_router.post("/billing/addons/purchase")
async def purchase_addon(payload: AddonPurchaseInput, user: User = Depends(get_current_user)):
    addon = next((a for a in plans_mod.ADDONS if a["id"] == payload.addon_id), None)
    if not addon:
        raise HTTPException(status_code=400, detail="Unknown add-on")
    sub = await _get_subscription(user.user_id)
    if sub.get("status") not in ("trialing", "active"):
        raise _upgrade_error("workspace_locked", "Choose a plan before adding extras.")
    entry = {"id": addon["id"], "name": addon["name"], "grants": addon["grants"],
             "qty": max(1, payload.qty), "price": addon["price"], "purchased_at": iso(now_utc()), "mocked": True}
    await db.subscriptions.update_one({"user_id": user.user_id}, {"$push": {"addons": entry}})
    await _reconcile_brand_archiving(user.user_id)
    await _track(user.user_id, "addon_purchased", {"addon": addon["id"]})
    _, ent, _ = await _resolve_entitlements(user.user_id)
    return {"ok": True, "mocked": True, "entitlements": ent}


# ---------------- Funnel event tracking ----------------
class EventInput(BaseModel):
    event: str
    meta: dict = {}


@api_router.post("/events")
async def track_event(payload: EventInput, user: User = Depends(get_current_user)):
    await _track(user.user_id, payload.event, payload.meta)
    return {"ok": True}


# ---------------- Admin SaaS analytics ----------------
@api_router.get("/admin/analytics")
async def admin_analytics(admin: User = Depends(require_admin)):
    ov = await _plan_overrides()
    merged = plans_mod.merge_overrides(ov)
    subs = await db.subscriptions.find({}, {"_id": 0}).to_list(100000)
    total_users = await db.users.count_documents({})
    by_status = {}
    by_plan = {"create": 0, "grow": 0, "scale": 0}
    mrr = 0.0
    for s in subs:
        by_status[s.get("status")] = by_status.get(s.get("status"), 0) + 1
        if s.get("status") == "active" and s.get("plan") in by_plan:
            by_plan[s["plan"]] += 1
            p = merged["plans"].get(s["plan"], {})
            price = (p.get("price_annual", 0) / 12) if s.get("billing_cycle") == "annual" else p.get("price_monthly", 0)
            mrr += price or 0
    active_paid = sum(by_plan.values())
    trialing = by_status.get("trialing", 0)
    canceled = by_status.get("canceled", 0) + by_status.get("expired", 0)

    async def ev(event):
        return await db.usage_events.count_documents({"event": event})
    funnel = {
        "trial_started": await ev("trial_started"),
        "brand_created": await db.brand_kits.count_documents({}),
        "first_campaign": await db.projects.count_documents({"type": "campaign"}),
        "first_export": await ev("export") + await ev("content_exported"),
        "pricing_viewed": await ev("pricing_page_viewed"),
        "checkout_started": await ev("checkout_started"),
        "trial_converted": await ev("trial_converted"),
    }
    top_templates = await db.templates.find({}, {"_id": 0, "name": 1, "useCount": 1}).sort("useCount", -1).limit(5).to_list(5)
    cancel_reasons = {}
    for s in subs:
        r = s.get("cancel_reason")
        if r:
            cancel_reasons[r] = cancel_reasons.get(r, 0) + 1
    return {
        "totalUsers": total_users, "trialUsers": trialing, "activePaid": active_paid,
        "byPlan": by_plan, "byStatus": by_status,
        "mrr": round(mrr, 2), "arr": round(mrr * 12, 2),
        "arpu": round(mrr / active_paid, 2) if active_paid else 0,
        "trialConversion": round(funnel["trial_converted"] / trialing * 100, 1) if trialing else 0,
        "churn": canceled,
        "campaignsGenerated": await db.projects.count_documents({"type": "campaign"}),
        "assetsGenerated": await db.projects.count_documents({"type": "project"}),
        "aiImages": await db.ai_usage.count_documents({"gen_type": "image"}),
        "funnel": funnel, "topTemplates": top_templates, "cancelReasons": cancel_reasons,
    }


# ---------------- Client Workspaces + Client Campaign Generator (SCALE) ----------------
class ClientWorkspaceInput(BaseModel):
    name: str
    industry: Optional[str] = ""
    brand_id: Optional[str] = None
    primary_color: Optional[str] = "#0B1657"
    accent_color: Optional[str] = "#2962FF"
    notes: Optional[str] = ""


@api_router.get("/clients")
async def list_clients(user: User = Depends(get_current_user)):
    await enforce_feature(user.user_id, "clientWorkspaces", upgrade_to="scale")
    return await db.client_workspaces.find({"user_id": user.user_id}, {"_id": 0}).sort("created_at", -1).to_list(200)


@api_router.post("/clients")
async def create_client(payload: ClientWorkspaceInput, user: User = Depends(get_current_user)):
    count = await db.client_workspaces.count_documents({"user_id": user.user_id})
    await enforce_limit(user.user_id, "clientWorkspaces", count, upgrade_to="scale")
    doc = {"id": f"cli_{uuid.uuid4().hex[:10]}", "user_id": user.user_id, **payload.model_dump(),
           "created_at": iso(now_utc())}
    await db.client_workspaces.insert_one(doc)
    doc.pop("_id", None)
    await _track(user.user_id, "client_workspace_created", {"client": doc["id"]})
    return doc


@api_router.delete("/clients/{cid}")
async def delete_client(cid: str, user: User = Depends(get_current_user)):
    await db.client_workspaces.delete_one({"id": cid, "user_id": user.user_id})
    return {"ok": True}


class ClientCampaignInput(BaseModel):
    client_id: str
    objective: str = "Awareness"
    product: str
    audience: Optional[str] = ""
    channels: List[str] = ["LinkedIn", "Instagram", "X"]
    tone: Optional[str] = "Professional"
    duration: Optional[str] = "2 weeks"
    brand_id: Optional[str] = None


@api_router.post("/clients/{cid}/generate-campaign")
async def client_generate_campaign(cid: str, payload: ClientCampaignInput, user: User = Depends(get_current_user)):
    await enforce_feature(user.user_id, "completeCampaign", upgrade_to="scale")
    client = await db.client_workspaces.find_one({"id": cid, "user_id": user.user_id}, {"_id": 0})
    if not client:
        raise HTTPException(status_code=404, detail="Client not found")
    brief = (f"Client: {client['name']} ({client.get('industry','')}). Product/service: {payload.product}. "
             f"Audience: {payload.audience or 'general'}. Tone: {payload.tone}. "
             f"Campaign duration: {payload.duration}. Objective: {payload.objective}.")
    job = {"id": f"job_{uuid.uuid4().hex[:12]}", "user_id": user.user_id, "kind": "campaign-generate",
           "payload": {"brief": brief, "goal": payload.objective, "platforms": payload.channels,
                       "brand_id": payload.brand_id or client.get("brand_id"), "asset_types": [],
                       "client_id": cid},
           "status": "queued", "progress": 0, "stage": "Queued", "result": None, "error": None,
           "retry_count": 0, "created_at": iso(now_utc()), "updated_at": iso(now_utc())}
    await db.generation_jobs.insert_one(job)
    asyncio.create_task(_run_generation_job(job["id"]))
    return {"job_id": job["id"], "status": "queued"}


# ---------------- Approvals & Comments ----------------
class ApprovalInput(BaseModel):
    status: str  # draft | in_review | approved | changes_requested
    comment: Optional[str] = ""


@api_router.post("/projects/{project_id}/approval")
async def set_approval(project_id: str, payload: ApprovalInput, user: User = Depends(get_current_user)):
    proj = await db.projects.find_one({"id": project_id, "user_id": user.user_id}, {"_id": 0})
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found")
    await db.projects.update_one({"id": project_id}, {"$set": {"approval_status": payload.status, "modified_at": iso(now_utc())}})
    if payload.comment:
        await db.comments.insert_one({"id": f"cmt_{uuid.uuid4().hex[:8]}", "project_id": project_id,
                                      "user_id": user.user_id, "author": user.name, "text": payload.comment,
                                      "kind": "approval", "status": payload.status, "created_at": iso(now_utc())})
    await _track(user.user_id, "approval_" + payload.status, {"project": project_id})
    return {"ok": True, "approval_status": payload.status}


class CommentInput(BaseModel):
    text: str


@api_router.get("/projects/{project_id}/comments")
async def list_comments(project_id: str, user: User = Depends(get_current_user)):
    return await db.comments.find({"project_id": project_id}, {"_id": 0}).sort("created_at", 1).to_list(500)


@api_router.post("/projects/{project_id}/comments")
async def add_comment(project_id: str, payload: CommentInput, user: User = Depends(get_current_user)):
    doc = {"id": f"cmt_{uuid.uuid4().hex[:8]}", "project_id": project_id, "user_id": user.user_id,
           "author": user.name, "text": payload.text, "kind": "comment", "created_at": iso(now_utc())}
    await db.comments.insert_one(dict(doc))
    return doc


@api_router.get("/")
async def root():
    return {"message": "CreateEQ API", "status": "ok"}


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def startup_event():
    try:
        storage.init_storage()
        logger.info("Object storage initialized")
    except Exception as e:
        logger.error(f"Storage init failed: {e}")
    try:
        await seed_templateeq()
    except Exception as e:
        logger.error(f"TemplateEQ seed failed: {e}")


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()

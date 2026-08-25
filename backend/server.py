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


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()

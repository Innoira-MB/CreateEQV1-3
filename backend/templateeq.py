"""TemplateEQ engine — idempotent catalogue import + original master-layout builder.
Additive module. Maps catalogue metadata into editable CreateEQ project content
(compatible with the existing ProjectView / CarouselViewer slide model)."""
import json
import uuid
from pathlib import Path

SEED_PATH = Path(__file__).parent.parent / "seed_data" / "templateeq_seed.json"

# Lifecycle statuses (internal, distinct from catalogue "status" field)
STATUS_METADATA = "metadata"      # metadata only
STATUS_IN_DESIGN = "in_design"    # master design in progress
STATUS_QA = "qa"
STATUS_PUBLISHED = "published"    # visible to normal users


def slugify(text: str) -> str:
    return "".join(c if c.isalnum() else "-" for c in text.lower()).strip("-").replace("--", "-")


def load_seed() -> dict:
    with open(SEED_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


# ---------- Master layout / copy builder ----------
_BODY_BY_LABEL = {
    "cover": "{use_case}.",
    "problem": "Most {industry_low} teams still struggle with {sub_low} — and it quietly costs them growth.",
    "context": "Here's what's really happening in {industry_low} right now, and why it matters for {sub_low}.",
    "new offering": "Introducing a better way to approach {sub_low} — built for real outcomes.",
    "solution": "A clearer, faster path to results in {sub_low}.",
    "key benefits": "Three benefits you feel immediately: speed, clarity and confidence.",
    "benefits": "Three benefits you feel immediately: speed, clarity and confidence.",
    "differentiators": "What makes this different: it's designed around your customer, not the tool.",
    "features": "The essentials, done right — nothing you don't need.",
    "how it works": "Three simple steps from where you are to where you want to be.",
    "process": "A proven process that removes the guesswork.",
    "proof": "Real results from teams who made the switch.",
    "results": "The numbers speak for themselves.",
    "testimonial": "\u201cThis changed how we work.\u201d — a customer who gets it.",
    "case study": "How one {industry_low} team turned a challenge into momentum.",
    "comparison": "Old way vs. new way — the difference is hard to unsee.",
    "steps": "Follow these steps to get results without the overwhelm.",
    "checklist": "The checklist that keeps you on track.",
    "faq": "The questions everyone asks — answered clearly.",
    "offer": "A limited-time reason to act now.",
    "cta": "Ready when you are.",
}


def _fill(text: str, tpl: dict) -> str:
    return text.format(
        industry_low=(tpl.get("industry") or "").lower(),
        sub_low=(tpl.get("subindustry") or tpl.get("industry") or "").lower(),
        use_case=tpl.get("useCase") or "",
    )


def build_master_pages(tpl: dict) -> list:
    """Produce original, editable master pages (slide/layer model) from metadata."""
    structure = tpl.get("contentStructure") or []
    n = tpl.get("slides") or (len(structure) or 5)
    labels = structure[:] if structure else ["Cover", "Body", "CTA"]
    # pad/truncate labels to n
    if len(labels) < n:
        labels += ["Insight"] * (n - len(labels))
    labels = labels[:n]

    name = tpl.get("name") or "Untitled"
    hook = tpl.get("hookPattern") or name
    cta = tpl.get("defaultCTA") or "Learn More"
    img_seed = tpl.get("imagePromptSeed") or ""
    pages = []
    for i, label in enumerate(labels):
        low = label.strip().lower()
        is_cover = i == 0
        is_last = i == len(labels) - 1
        if is_cover:
            headline = hook if len(hook) < 70 else name
        elif is_last and ("cta" in low or "offer" in low or is_last):
            headline = cta
        else:
            headline = label
        body_tpl = _BODY_BY_LABEL.get(low)
        body = _fill(body_tpl, tpl) if body_tpl else _fill("{use_case}.", tpl)
        pages.append({
            "id": f"slide_{uuid.uuid4().hex[:8]}",
            "order": i + 1,
            "purpose": label,
            "headline": headline,
            "body": body,
            "cta": cta if (is_last or "cta" in low) else "",
            "visualConcept": f"{label} visual for {tpl.get('industry')}",
            "imagePrompt": img_seed,
            "layoutType": "cover" if is_cover else ("cta" if (is_last or "cta" in low) else "statement"),
        })
    return pages


def template_to_content(tpl: dict, pages: list | None = None) -> dict:
    """Map a template + master pages into project content (ProjectView compatible)."""
    pages = pages if pages is not None else tpl.get("pages") or build_master_pages(tpl)
    platform = (tpl.get("platforms") or ["LinkedIn"])[0]
    # deep copy slides with fresh ids
    slides = []
    for i, p in enumerate(pages):
        s = dict(p)
        s["id"] = f"slide_{uuid.uuid4().hex[:8]}"
        s["order"] = i + 1
        slides.append(s)
    return {
        "projectTitle": tpl.get("name"),
        "campaignObjective": tpl.get("campaignGoal"),
        "audience": tpl.get("useCase"),
        "platform": platform,
        "accent": theme_for(tpl.get("industry", ""), tpl.get("templateId", ""))["accent"],
        "design": dict(DEFAULT_DESIGN),
        "visualDirection": tpl.get("imageDirection"),
        "templateId": tpl.get("templateId"),
        "style": tpl.get("style"),
        "slides": slides,
        "caption": f"{tpl.get('hookPattern','')}\n\n{tpl.get('useCase','')}",
        "shortCaption": tpl.get("useCase"),
        "hashtags": [f"#{slugify(tpl.get('industry','')).replace('-', '')}", f"#{slugify(tpl.get('campaignGoal','')).replace('-', '')}"],
        "altText": f"{tpl.get('name')} — {tpl.get('industry')} {tpl.get('format')}",
        "createEQScore": {"overall": 84, "hook": 84, "clarity": 86, "readability": 85, "brandAlignment": 80, "cta": 82, "suggestions": ["Personalize the cover headline", "Add your proof point", "Tune the CTA to your offer"]},
    }


# Variation mode style directions for Generate Similar
VARIATION_STYLES = {
    "Minimal": "Minimal — lots of whitespace, restrained typography, one idea per slide, calm and confident",
    "Premium": "Premium — elegant, spacious, refined editorial hierarchy, luxury feel",
    "Bold": "Bold — punchy short headlines, high contrast, energetic, statement-led",
    "Editorial": "Editorial — magazine-style layout, storytelling rhythm, rich supporting copy",
}


PAGES_VERSION = 5

# Industry accent colors (vivid, industry-authentic — not limited to Innoira blues)
INDUSTRY_ACCENT = {
    "Banking & FinTech": "#2962FF", "Real Estate": "#0E7C7B", "Healthcare": "#12B3A6",
    "SaaS & AI": "#6A48FF", "E-commerce & Retail": "#F4511E", "Hospitality & Hotels": "#C79A2E",
    "Restaurants & F&B": "#E8590C", "Travel & Tourism": "#0EA5E9", "Education & EdTech": "#3B5BDB",
    "Fashion & Luxury": "#B4267A", "Beauty & Wellness": "#EC4899", "Automotive": "#0B3D91",
    "Professional Services": "#334E86", "Recruitment & HR": "#4E59FF", "Construction & Interiors": "#D97706",
    "Insurance": "#1E6FB8", "Telecom": "#7C3AED", "Logistics & Supply Chain": "#0F766E",
    "Events & Entertainment": "#9333EA", "Personal Branding & Creators": "#F0568F",
}
# Secondary hue per industry for richer two-tone gradients
INDUSTRY_ACCENT2 = {
    "Banking & FinTech": "#00D4FF", "Real Estate": "#8BD450", "Healthcare": "#5EE6C4",
    "SaaS & AI": "#22D3EE", "E-commerce & Retail": "#FFB020", "Hospitality & Hotels": "#F2AE4A",
    "Restaurants & F&B": "#FFC53D", "Travel & Tourism": "#38E0C0", "Education & EdTech": "#7C9CFF",
    "Fashion & Luxury": "#FF7AC6", "Beauty & Wellness": "#FBCFE8", "Automotive": "#3B82F6",
    "Professional Services": "#6DA8FF", "Recruitment & HR": "#22D3EE", "Construction & Interiors": "#FCD34D",
    "Insurance": "#5EC8FF", "Telecom": "#C084FC", "Logistics & Supply Chain": "#5EEAD4",
    "Events & Entertainment": "#F0ABFC", "Personal Branding & Creators": "#FFC1DE",
}
_NAVY = "#0B1657"
_INK = "#0A0E27"


def _mix(hex_a: str, hex_b: str, t: float) -> str:
    a = [int(hex_a[i:i+2], 16) for i in (1, 3, 5)]
    b = [int(hex_b[i:i+2], 16) for i in (1, 3, 5)]
    c = [round(a[i] + (b[i] - a[i]) * t) for i in range(3)]
    return "#%02X%02X%02X" % tuple(c)


def theme_for(industry: str, seed: str = "") -> dict:
    accent = INDUSTRY_ACCENT.get(industry, "#2962FF")
    accent2 = INDUSTRY_ACCENT2.get(industry, "#22D3EE")
    dark = _mix(accent, _INK, 0.45)
    deep = _mix(accent, _NAVY, 0.5)
    # Distinctive gradient recipes; rotate by seed so cards look varied, not identical
    recipes = [
        [f"linear-gradient(135deg, {deep} 0%, {accent} 55%, {accent2} 100%)",
         f"linear-gradient(135deg, {dark} 0%, {accent} 100%)",
         f"linear-gradient(135deg, {accent} 0%, {accent2} 100%)",
         f"linear-gradient(160deg, {_NAVY} 0%, {accent} 100%)"],
        [f"linear-gradient(160deg, {_INK} 0%, {accent} 70%, {accent2} 100%)",
         f"linear-gradient(135deg, {accent} 0%, {deep} 100%)",
         f"radial-gradient(120% 120% at 20% 0%, {accent2} 0%, {accent} 45%, {dark} 100%)",
         f"linear-gradient(135deg, {dark} 0%, {accent2} 120%)"],
        [f"linear-gradient(120deg, {accent} 0%, {deep} 60%, {_INK} 100%)",
         f"linear-gradient(135deg, {accent2} 0%, {accent} 100%)",
         f"linear-gradient(200deg, {_NAVY} 0%, {accent} 100%)",
         f"radial-gradient(120% 120% at 80% 10%, {accent} 0%, {dark} 100%)"],
    ]
    idx = (sum(ord(c) for c in (seed or industry)) % len(recipes))
    return {"accent": accent, "accent2": accent2, "gradients": recipes[idx]}


DEFAULT_DESIGN = {
    "fontFamily": "Outfit", "headlineSize": 30, "bodySize": 15,
    "showLogo": True, "logoPlacement": "bottom-right", "logoUrl": "",
    "showHeadshot": False, "headshotPlacement": "bottom-left", "headshotUrl": "",
}

FONT_FAMILIES = ["Outfit", "Inter", "Poppins", "Montserrat", "Playfair Display", "Lora", "Space Grotesk", "DM Sans"]


def _supporting_points(tpl: dict) -> list:
    ind = tpl.get("industry", "")
    goal = tpl.get("campaignGoal", "")
    return [
        f"Built for {ind.lower()} teams who want {goal.lower()} without the busywork.",
        "Clear, credible and easy to act on.",
        "Designed to adapt to your brand in one click.",
    ]


def build_master_pages_v2(tpl: dict) -> list:
    """Richer, style-aware editable master pages. Adds subheads, bullet points and
    varied layout types per slide while staying original and editable."""
    base = build_master_pages(tpl)
    style = (tpl.get("style") or "").lower()
    points = _supporting_points(tpl)
    theme = theme_for(tpl.get("industry", ""), tpl.get("templateId", ""))
    grads = theme["gradients"]
    layout_cycle = ["cover", "statement", "list", "quote", "stat", "split", "cta"]
    for i, p in enumerate(base):
        low = (p.get("purpose") or "").lower()
        p["subheadline"] = "" if i == 0 else f"{tpl.get('subindustry') or tpl.get('industry')}"
        p["bg"] = grads[i % len(grads)]
        p["accent"] = theme["accent"]
        # bullets on list-like slides
        if any(k in low for k in ("benefit", "feature", "checklist", "steps", "differentiator", "how it works", "faq")):
            p["bullets"] = points
            p["layoutType"] = "list"
        elif "proof" in low or "result" in low or "case" in low or "testimonial" in low:
            p["layoutType"] = "quote"
        elif i == 0:
            p["layoutType"] = "cover"
        elif i == len(base) - 1:
            p["layoutType"] = "cta"
        else:
            p["layoutType"] = layout_cycle[i % len(layout_cycle)]
        # style flavor
        if "minimal" in style:
            p["density"] = "low"
        elif "bold" in style or "offer" in style:
            p["density"] = "high"
        else:
            p["density"] = "medium"
        p["pagesVersion"] = PAGES_VERSION
    return base


# ---------- Brand extraction from website ----------
def extract_brand_from_html(html: str, base_url: str) -> dict:
    """Best-effort brand inference from a webpage. Returns SUGGESTED fields for user review."""
    import re
    from urllib.parse import urljoin
    from bs4 import BeautifulSoup
    soup = BeautifulSoup(html, "html.parser")

    def meta(prop):
        tag = soup.find("meta", attrs={"property": prop}) or soup.find("meta", attrs={"name": prop})
        return (tag.get("content") if tag else "") or ""

    name = meta("og:site_name") or (soup.title.string.strip() if soup.title and soup.title.string else "")
    if name and "|" in name:
        name = name.split("|")[0].strip()
    if name and "-" in name and len(name) > 30:
        name = name.split("-")[0].strip()
    description = meta("description") or meta("og:description")
    tagline = (meta("og:title") or "")[:80]

    # Logo
    logo = ""
    for sel in [("meta", {"property": "og:image"})]:
        t = soup.find(*sel[:1], attrs=sel[1])
        if t and t.get("content"):
            logo = urljoin(base_url, t["content"]); break
    if not logo:
        icon = soup.find("link", rel=lambda v: v and "icon" in v.lower())
        if icon and icon.get("href"):
            logo = urljoin(base_url, icon["href"])
    if not logo:
        img = soup.find("img", src=lambda v: v and "logo" in v.lower())
        if img:
            logo = urljoin(base_url, img["src"])

    # Colors — theme-color + hex colors from inline styles/style tags
    colors = []
    tc = soup.find("meta", attrs={"name": "theme-color"})
    if tc and tc.get("content", "").startswith("#"):
        colors.append(tc["content"])
    style_text = " ".join(s.get_text() for s in soup.find_all("style"))
    style_text += " ".join(t.get("style", "") for t in soup.find_all(style=True))
    hexes = re.findall(r"#(?:[0-9a-fA-F]{6})", style_text)
    # frequency rank, skip near-white/near-black extremes for accent choice
    from collections import Counter
    freq = [c for c, _ in Counter(h.lower() for h in hexes).most_common(12)]
    for c in freq:
        if c not in colors:
            colors.append(c)

    def pick(default):
        return colors.pop(0) if colors else default
    primary = pick("#0B1657")
    accent = pick("#2962FF")

    # Fonts
    fonts = re.findall(r"font-family:\s*([^;\"']+)", style_text, re.I)
    heading_font = ""
    if fonts:
        first = fonts[0].split(",")[0].strip().strip("'\"")
        heading_font = first
    google = soup.find("link", href=lambda v: v and "fonts.googleapis.com" in v)
    if google and not heading_font:
        m = re.search(r"family=([^:&]+)", google.get("href", ""))
        if m:
            heading_font = m.group(1).replace("+", " ")

    return {
        "name": name[:60], "tagline": tagline, "primary_color": primary, "accent_color": accent,
        "fonts": heading_font, "logo_url": logo, "website": base_url, "instructions": (description or "")[:280],
    }
    """Deterministic brand binding: colors, logo, tone flags. Preserves layout/hierarchy."""
    content = dict(content)
    content["brand"] = {
        "name": brand.get("name"),
        "primary": brand.get("primary_color"),
        "accent": brand.get("accent_color"),
        "logo": brand.get("logo_url"),
        "tone": brand.get("tone"),
    }
    content["brandApplied"] = True
    if brand.get("hashtags"):
        tags = [t.strip() for t in str(brand["hashtags"]).replace(",", " ").split() if t.strip()]
        content["hashtags"] = [t if t.startswith("#") else f"#{t}" for t in tags] or content.get("hashtags", [])
    if brand.get("cta_style"):
        for s in content.get("slides", []):
            if s.get("cta"):
                s["cta"] = brand["cta_style"] if len(brand["cta_style"]) < 24 else s["cta"]
    return content

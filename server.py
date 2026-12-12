"""
Pathiyara Tiles & Sanitaries — Digital Tile Showroom Server
Serves the static showroom frontend and provides a persistent enquiry API.
"""
from __future__ import annotations

import json
import logging
import uuid
from datetime import datetime, timezone
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

logger = logging.getLogger(__name__)
BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
ENQUIRIES_FILE = DATA_DIR / "enquiries.json"

app = FastAPI(title="Pathiyara Tiles & Sanitaries Showroom API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


class EnquiryRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: str = Field(..., min_length=5, max_length=160)
    phone: str = Field(..., min_length=6, max_length=40)
    selection: str = Field(..., min_length=2, max_length=160)
    message: str = Field(..., min_length=5, max_length=2000)


class ChatMessage(BaseModel):
    role: str
    text: str


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=800)
    history: list[ChatMessage] = []


def _read_enquiries() -> list[dict]:
    if not ENQUIRIES_FILE.exists():
        return []
    try:
        return json.loads(ENQUIRIES_FILE.read_text(encoding="utf-8"))
    except (json.JSONDecodeError, OSError):
        return []


@app.get("/api/health")
def health_check() -> dict:
    return {"status": "ok", "service": "pathiyara-showroom"}


@app.post("/api/enquiry")
def submit_enquiry(payload: EnquiryRequest) -> dict:
    if "@" not in payload.email or "." not in payload.email.split("@")[-1]:
        raise HTTPException(status_code=422, detail="Please provide a valid email address.")

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    record = {
        "referenceId": f"PTH-{uuid.uuid4().hex[:6].upper()}",
        "submittedAt": datetime.now(timezone.utc).isoformat(),
        "name": payload.name.strip(),
        "email": payload.email.strip(),
        "phone": payload.phone.strip(),
        "selection": payload.selection.strip(),
        "message": payload.message.strip(),
    }

    enquiries = _read_enquiries()
    enquiries.append(record)
    ENQUIRIES_FILE.write_text(json.dumps(enquiries, indent=2), encoding="utf-8")

    return {
        "ok": True,
        "referenceId": record["referenceId"],
        "submittedAt": record["submittedAt"],
        "message": "Your enquiry has been recorded by Pathiyara Tiles & Sanitaries.",
    }


# Serve static folders
app.mount("/assets", StaticFiles(directory=BASE_DIR / "assets"), name="assets")
app.mount("/js", StaticFiles(directory=BASE_DIR / "js"), name="js")


@app.get("/catalogues/{filename}")
def serve_catalogue_pdf(filename: str):
    safe_name = Path(filename).name
    pdf_path = BASE_DIR / safe_name
    if not pdf_path.is_file() or pdf_path.suffix.lower() != ".pdf":
        raise HTTPException(status_code=404, detail="Catalogue not found.")
    return FileResponse(
        pdf_path,
        media_type="application/pdf",
        headers={"Content-Disposition": f'inline; filename="{safe_name}"'},
    )


SHOWROOM_SYSTEM_PROMPT = (
    "You are the official AI Showroom Consultant for Pathiyara Tiles & Sanitaries (Since 2001 — 25 Years of Trust). "
    "Locations: (1) Opposite Hotel Savera Park, Urakam, Thrissur, Kerala; (2) Perumbillissery, Thrissur 680561, Kerala. "
    "Phone: +91 91885 49337 | Email: pathiyara123@gmail.com | GSTIN/UIN: 32BZCPS0826G1ZM (Kerala, Code: 32). "
    "Divisions: Tiles, Marbles, Sanitaries, Bath Fittings, Kitchen Sinks, Accessories, Modular Solutions. "
    "Brands: Kajaria (Vitronite 1200x1800mm 15mm, Infinity, Swift, Tokyo Series 600x1200mm), Orientbell (Sahara, Inspir XL, Sparkle), "
    "Luxora-Dora (600x1200mm GVT), Anjani Tek, Simpolo Bathware, CERA, Kerovit (Kajaria), Viora, Gravity, Stylx, Faber, Franke. "
    "Services: Live bathroom & wall mockups, custom glass shower partitions, Bajaj Finserv EMI Finance, 0.05% water-absorption vitrified tiles with spacer & epoxy grouting. "
    "Never invent prices. Keep replies concise, warm, and helpful."
)


def _rule_based_ai_reply(message: str, history: list[ChatMessage]) -> tuple[str, list[dict]]:
    q = message.lower()
    prev_context = " ".join(m.text.lower() for m in history[-4:])

    # Multi-intent scoring
    responses: list[str] = []
    links: list[dict] = []

    if any(k in q for k in ["hi", "hello", "hey", "namaste", "good morning", "good evening"]):
        return (
            "Hello! Welcome to Pathiyara Tiles & Sanitaries (Since 2001 — 25 Years of Trust). "
            "I can help you choose tiles, marbles, sanitaryware, bath fittings, kitchen sinks, or modular solutions, "
            "share our 12 PDF catalogues, or book a showroom visit in Urakam or Perumbillissery. What space are you planning?",
            [{"label": "Watch Showroom Videos", "href": "/videos.html"}, {"label": "Browse 12 Catalogues", "href": "/catalogues.html"}],
        )

    if any(k in q for k in ["gst", "gstin", "uin", "tax", "company", "registered", "since", "2001", "25"]):
        responses.append(
            "Pathiyara Tiles and Sanitaries (Since 2001 — 25 Years of Trust) is registered in Kerala (State Code: 32) "
            "with GSTIN/UIN: 32BZCPS0826G1ZM."
        )
        links.append({"label": "View GSTIN & Contact", "href": "/contact.html"})

    if any(k in q for k in ["address", "location", "where", "urakam", "perumbillissery", "thrissur", "map", "phone", "call", "email", "mail", "instagram"]):
        responses.append(
            "Visit us at Opposite Hotel Savera Park, Urakam, Thrissur or our showroom at Perumbillissery, Thrissur 680561. "
            "Call +91 91885 49337 or email pathiyara123@gmail.com."
        )
        links.append({"label": "Google Map & Contact", "href": "/contact.html"})

    if any(k in q for k in ["emi", "finance", "bajaj", "loan", "installment"]):
        responses.append(
            "Bajaj Finserv EMI Finance is available at our Pathiyara showroom so you can plan your dream home surfaces comfortably."
        )
        links.append({"label": "Visit Showroom", "href": "/contact.html"})

    if any(k in q for k in ["bathroom", "wet", "slip", "anti-skid", "skid", "leak", "epoxy", "shower", "glass", "partition"]):
        responses.append(
            "For bathrooms & wet zones, we recommend vitrified tiles (0.05% water absorption) installed with spacers and epoxy grouting "
            "to prevent seepage, paired with Anti-skid / Matte finishes for barefoot safety. We also measure and install custom glass shower partitions."
        )
        links.extend([{"label": "Bathroom Videos", "href": "/videos.html"}, {"label": "Tile Buying Guide", "href": "/spaces.html"}])

    if any(k in q for k in ["kitchen", "sink", "hob", "chimney", "faber", "franke", "modular"]):
        responses.append(
            "For kitchens, Pathiyara offers Faber Ingranite sinks, hobs & chimneys, Franke Swiss kitchen systems (Mythos, Maris, Fragranite, Tectonite), "
            "and stain-resistant vitrified countertop & backsplash surfaces."
        )
        links.append({"label": "Bathware & Sinks", "href": "/bathware.html"})

    if any(k in q for k in ["living", "bedroom", "small", "dark", "light", "size", "1200", "1800", "600", "kajaria", "orientbell", "luxora", "anjani", "marble"]):
        responses.append(
            "To make compact or low-light rooms feel brighter and larger, choose light ivory/stone shades in large-format sizes "
            "(1200×1800 mm Kajaria Vitronite 15 mm or 600×1200 mm GVT from Kajaria Tokyo Series, Orientbell, Luxora-Dora, and Anjani Tek)."
        )
        links.append({"label": "Open Tile Catalogues", "href": "/catalogues.html"})

    if any(k in q for k in ["bathware", "sanitary", "wc", "basin", "faucet", "simpolo", "cera", "kerovit", "viora", "gravity"]):
        responses.append(
            "Our sanitaryware & bath fittings gallery features Simpolo Bathware, CERA, Kerovit by Kajaria, Viora (eco-friendly matte & coloured WCs), "
            "Gravity Water Luxury, and Stylx vanities—many visible in our live Urakam showroom mockups."
        )
        links.append({"label": "Explore Bathware", "href": "/bathware.html"})

    if any(k in q for k in ["video", "tour", "mockup", "reel", "watch"]):
        responses.append(
            "You can watch all 12 showroom videos—including our Urakam tour, Akam by Pathiyara bathroom projects, and live mockup zones."
        )
        links.append({"label": "Watch 12 Videos", "href": "/videos.html"})

    if any(k in q for k in ["catalogue", "catalog", "pdf", "download", "brochure"]):
        responses.append(
            "All 12 official PDF catalogues (Kajaria, Luxora-Dora, Dora, Anjani Tek, Simpolo, CERA, Kerovit, Faber, Franke) are ready to view or download."
        )
        links.append({"label": "Open 12 Catalogues", "href": "/catalogues.html"})

    if any(k in q for k in ["price", "cost", "rate", "quote", "enquir", "sample", "visit"]):
        responses.append(
            "For current showroom pricing, stock availability, or sample requests, please submit an enquiry or call +91 91885 49337."
        )
        links.append({"label": "Send Enquiry", "href": "/contact.html"})

    if not responses:
        # Context-aware follow-up
        if "bathroom" in prev_context or "tile" in prev_context:
            responses.append(
                "Would you like to view our 12 official PDF catalogues, watch our live bathroom mockup videos, or speak with our Thrissur showroom team at +91 91885 49337?"
            )
            links = [{"label": "Catalogues (12)", "href": "/catalogues.html"}, {"label": "Videos (12)", "href": "/videos.html"}, {"label": "Contact Us", "href": "/contact.html"}]
        else:
            responses.append(
                "At Pathiyara Tiles & Sanitaries (Since 2001), everything for your dream home is under one roof: Tiles, Marbles, Sanitaries, "
                "Bath Fittings, Kitchen Sinks, Accessories, and Modular Solutions. Ask me about any room, brand, video, catalogue, or our Urakam & Perumbillissery showrooms!"
            )
            links = [{"label": "Watch Videos", "href": "/videos.html"}, {"label": "Browse Catalogues", "href": "/catalogues.html"}, {"label": "Contact Us", "href": "/contact.html"}]

    # Deduplicate links while preserving order
    seen = set()
    unique_links = []
    for l in links:
        if l["href"] not in seen:
            seen.add(l["href"])
            unique_links.append(l)

    return " ".join(responses), unique_links[:3]


@app.post("/api/chat")
def showroom_chat(payload: ChatRequest) -> dict:
    import urllib.error
    import os
    import urllib.request

    api_key = os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY")
    if api_key:
        try:
            convo = "\n".join(f"{m.role}: {m.text}" for m in payload.history[-6:])
            prompt_text = f"{SHOWROOM_SYSTEM_PROMPT}\n\nConversation:\n{convo}\nuser: {payload.message}\nassistant:"
            req_body = json.dumps({
                "model": "gemini-4-hydrogen",
                "input": prompt_text,
            }).encode("utf-8")
            req = urllib.request.Request(
                "https://generativelanguage.googleapis.com/v1beta/interactions",
                data=req_body,
                headers={
                    "Content-Type": "application/json",
                    "x-goog-api-key": api_key,
                    "Api-Revision": "2026-05-20",
                },
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=12) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                steps = data.get("steps", []) if isinstance(data, dict) else []
                text = "\n".join(
                    segment["text"]
                    for step in steps
                    if isinstance(step, dict) and step.get("type") == "model_output"
                    for segment in step.get("content", [])
                    if isinstance(segment, dict)
                    and segment.get("type") == "text"
                    and isinstance(segment.get("text"), str)
                ).strip()
                if not text:
                    raise ValueError("Gemini returned no text.")
                _, links = _rule_based_ai_reply(payload.message, payload.history)
                return {"reply": text, "links": links, "mode": "gemini-ai"}
        except (
            urllib.error.URLError,
            TimeoutError,
            json.JSONDecodeError,
            KeyError,
            IndexError,
            TypeError,
            ValueError,
        ) as error:
            logger.warning(
                "Gemini request failed; using showroom answers (%s).",
                type(error).__name__,
            )

    reply, links = _rule_based_ai_reply(payload.message, payload.history)
    return {"reply": reply, "links": links, "mode": "showroom-ai"}


@app.get("/videos/{filename}")
def serve_video(filename: str):
    safe_name = Path(filename).name
    vid_path = BASE_DIR / safe_name
    if not vid_path.is_file() or vid_path.suffix.lower() != ".mp4":
        raise HTTPException(status_code=404, detail="Video not found.")
    return FileResponse(vid_path, media_type="video/mp4")


@app.get("/")
def serve_index():
    return FileResponse(BASE_DIR / "index.html", headers={"Cache-Control": "no-store"})


@app.get("/{page_name}.html")
def serve_html_page(page_name: str):
    allowed = {"index", "videos", "catalogues", "bathware", "spaces", "contact", "admin"}
    if page_name not in allowed:
        raise HTTPException(status_code=404, detail="Page not found.")
    return FileResponse(BASE_DIR / f"{page_name}.html", headers={"Cache-Control": "no-store"})


@app.get("/styles.css")
def serve_styles():
    return FileResponse(BASE_DIR / "styles.css", media_type="text/css")


@app.get("/admin.css")
def serve_admin_styles():
    return FileResponse(BASE_DIR / "admin.css", media_type="text/css")


@app.get("/admin.js")
def serve_admin_script():
    return FileResponse(BASE_DIR / "admin.js", media_type="text/javascript")


@app.get("/FIREBASE_SETUP.md")
def serve_firebase_setup():
    return FileResponse(BASE_DIR / "FIREBASE_SETUP.md", media_type="text/markdown")


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("server:app", host="127.0.0.1", port=8000, reload=False)

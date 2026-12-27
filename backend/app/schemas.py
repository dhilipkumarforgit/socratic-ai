from __future__ import annotations

from typing import Literal, Optional
from pydantic import BaseModel, EmailStr, Field

Lang = Literal["en", "ta", "tanglish", "hi", "ml", "kn", "te"]
Level = Literal["beginner", "intermediate", "advanced"]
Mode = Literal["learn", "practice", "hint", "revision", "explain", "free"]
Theme = Literal["light", "dark"]
TutorAction = Literal["answer", "hint", "explain", "check_understanding", "end"]
MsgKind = Literal["question", "hint", "explain", "feedback", "check", "summary", "chat"]
Evaluation = Literal["correct", "partial", "incorrect", "unclear", "neutral"]


class HealthResponse(BaseModel):
    status: str = "ok"
    app: str = "Socratic AI Backend"
    version: str = "2.5.0"
    active_provider: str
    gemini_configured: bool
    groq_configured: bool = False
    openai_configured: bool
    supabase_configured: bool
    supabase_host: str = ""
    supabase_key_format: str = "missing"
    auth_mode: str
    rate_limit_per_minute: int = 20
    rate_limit_per_day: int = 500
    chat_is_free: bool = True
    analysis_credits_per_day: int = 10
    supported_languages: list[str] = Field(default_factory=lambda: ["en", "ta", "tanglish", "hi", "ml", "kn", "te"])


class CreditsResponse(BaseModel):
    chat_is_free: bool = True
    analysis_credits_used: int
    analysis_credits_remaining: int
    analysis_credits_limit: int
    resets_at_utc: str


class MediaAttachment(BaseModel):
    kind: Literal["image", "audio", "document"]
    mime_type: str = Field(min_length=3, max_length=160)
    # Base64 string without data: URL prefix (~5 MB max raw file size)
    data_base64: str = Field(min_length=8, max_length=7_000_000)
    filename: Optional[str] = Field(default=None, max_length=180)


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    display_name: str = Field(default="Student", min_length=1, max_length=80)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class UserProfileOut(BaseModel):
    id: str
    email: str
    display_name: str
    lang: Lang = "en"
    level: Level = "beginner"
    theme: Theme = "dark"
    auth_mode: str = "local_demo"


class AuthResponse(BaseModel):
    token: str
    user: UserProfileOut
    auth_mode: str = "local_demo"


class ChatMessageIn(BaseModel):
    role: Literal["student", "ai"]
    text: str = Field(min_length=1, max_length=4000)
    kind: Optional[MsgKind] = None


class DiagramNode(BaseModel):
    label: str = Field(min_length=1, max_length=80)
    detail: str = Field(default="", max_length=140)


class ConceptDiagramData(BaseModel):
    title: str = Field(min_length=1, max_length=100)
    style: Literal["flow", "cycle", "cards"] = "flow"
    nodes: list[DiagramNode] = Field(default_factory=list)


class TutorSummary(BaseModel):
    topic: str
    subject: str
    concept: str
    points: list[str] = Field(default_factory=list)
    understood: list[str] = Field(default_factory=list)
    weak_areas: list[str] = Field(default_factory=list)
    practice: str
    mastery_label: str = "Developing"
    score: int = 0
    diagram: Optional[ConceptDiagramData] = None


class TutorStartRequest(BaseModel):
    question: str = Field(default="", max_length=4000)
    mode: Mode = "learn"
    level: Level = "beginner"
    language: Lang = "en"
    session_id: Optional[str] = None
    media: Optional[MediaAttachment] = None


class TutorMessageRequest(BaseModel):
    session_id: Optional[str] = None
    question: str = Field(min_length=1, max_length=4000)
    topic: str = Field(default="", max_length=160)
    subject: str = Field(default="General", max_length=120)
    mode: Mode = "learn"
    level: Level = "beginner"
    language: Lang = "en"
    user_message: str = Field(default="", max_length=4000)
    action: TutorAction = "answer"
    history: list[ChatMessageIn] = Field(default_factory=list)
    hint_level: int = Field(default=0, ge=0, le=3)
    hints_used: int = Field(default=0, ge=0, le=100)
    misses: int = Field(default=0, ge=0, le=50)
    streak: int = Field(default=0, ge=0, le=50)
    step_idx: int = Field(default=0, ge=0, le=50)
    concepts_covered: list[str] = Field(default_factory=list)
    weak_concepts: list[str] = Field(default_factory=list)
    understanding_score: int = Field(default=50, ge=0, le=100)
    media: Optional[MediaAttachment] = None


class TutorResponse(BaseModel):
    session_id: str
    topic: str
    subject: str
    reply: str
    kind: MsgKind
    evaluation: Evaluation = "neutral"
    hint_level: int = 0
    hints_used: int = 0
    misses: int = 0
    streak: int = 0
    step_idx: int = 0
    understanding_score: int = 50
    concepts_covered: list[str] = Field(default_factory=list)
    weak_concepts: list[str] = Field(default_factory=list)
    suggestions: list[str] = Field(default_factory=list)
    summary: Optional[TutorSummary] = None
    diagram: Optional[ConceptDiagramData] = None
    provider: str
    model: str
    done: bool = False
    credit_cost: int = 0
    analysis_credits_remaining: Optional[int] = None
    analysis_credits_limit: int = 10


class ProfileUpdateRequest(BaseModel):
    lang: Optional[Lang] = None
    level: Optional[Level] = None
    theme: Optional[Theme] = None
    display_name: Optional[str] = Field(default=None, min_length=1, max_length=80)


class SessionUpsertRequest(BaseModel):
    topic: str = Field(default="", max_length=160)
    subject: str = Field(default="General", max_length=120)
    question: str = Field(default="", max_length=4000)
    mode: Mode = "learn"
    completed: bool = False
    hints_used: int = Field(default=0, ge=0)
    understanding_score: int = Field(default=0, ge=0, le=100)
    weak_concepts: list[str] = Field(default_factory=list)
    messages: list[dict] = Field(default_factory=list)
    tutor_state: Optional[dict] = None

from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field
import uuid


Priority = Literal["High", "Medium", "Normal"]
TaskStatus = Literal["todo", "in_progress", "completed"]


class Task(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    description: str = ""
    priority: Priority = "Normal"
    status: TaskStatus = "todo"
    due_date: str
    category: str = "Operations"
    created_at: str = Field(default_factory=lambda: datetime.utcnow().isoformat())
    source: str = "Manual"


class TaskCreate(BaseModel):
    title: str
    description: str = ""
    priority: Priority = "Normal"
    due_date: str
    category: str = "Operations"
    source: str = "Manual"


class TaskUpdate(BaseModel):
    status: TaskStatus | None = None
    priority: Priority | None = None
    due_date: str | None = None


class CalendarEvent(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    date: str
    start_time: str
    end_time: str
    location: str = "Internal workspace"
    attendees: list[str] = Field(default_factory=list)
    notes: str = ""
    created_at: str = Field(default_factory=lambda: datetime.utcnow().isoformat())
    source: str = "Manual"


class CalendarEventCreate(BaseModel):
    title: str
    date: str
    start_time: str
    end_time: str = ""
    location: str = "Internal workspace"
    attendees: list[str] = Field(default_factory=list)
    notes: str = ""
    source: str = "Manual"


class FollowUp(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    person: str
    subject: str
    due_date: str
    status: Literal["pending", "completed"] = "pending"
    notes: str = ""
    created_at: str = Field(default_factory=lambda: datetime.utcnow().isoformat())
    source: str = "Manual"


class FollowUpCreate(BaseModel):
    person: str
    subject: str
    due_date: str
    notes: str = ""
    source: str = "Manual"


class Email(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    sender: str
    sender_role: str = ""
    subject: str
    preview: str
    body: str
    received_at: str
    is_read: bool = False
    is_starred: bool = False
    category: str = "General"


class Activity(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    action: str
    detail: str
    created_at: str = Field(default_factory=lambda: datetime.utcnow().isoformat())
    source: str = "Staff AI"


class DashboardData(BaseModel):
    today: str
    tasks_today: list[Task]
    upcoming_events: list[CalendarEvent]
    pending_followups: list[FollowUp]
    recent_activities: list[Activity]
    unread_emails: int
    counts: dict[str, int]


class AssistantRequest(BaseModel):
    message: str


class AssistantResponse(BaseModel):
    message: str
    intent: str
    execution: dict | None = None
    data: list[dict] = Field(default_factory=list)

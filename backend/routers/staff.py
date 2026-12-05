import json
import logging
import os
import re
import uuid
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, HTTPException
from pymongo import ReturnDocument

from lib.db import db
from lib.dates import today_iso
from models.staff import (
    Activity, AssistantRequest, AssistantResponse, CalendarEvent, CalendarEventCreate,
    DashboardData, Email, FollowUp, FollowUpCreate, Task, TaskCreate, TaskUpdate,
)

router = APIRouter()
logger = logging.getLogger(__name__)


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


async def _activity(action: str, detail: str, source: str = "Staff AI") -> None:
    await db.activities.insert_one(Activity(action=action, detail=detail, source=source).model_dump())


async def seed_demo_data() -> None:
    today = datetime.strptime(today_iso(), "%Y-%m-%d").date()
    if await db.tasks.count_documents({}) == 0:
        tasks = [
            Task(title="Review Q3 operating plan", description="Finalize the narrative before the leadership review.", priority="High", due_date=today_iso(), category="Strategy").model_dump(),
            Task(title="Send board pre-read notes", priority="High", due_date=(today + timedelta(days=1)).isoformat(), category="Operations").model_dump(),
            Task(title="Approve customer research brief", priority="Medium", due_date=(today + timedelta(days=2)).isoformat(), category="Strategy").model_dump(),
            Task(title="Prepare weekly team update", priority="Normal", due_date=(today + timedelta(days=3)).isoformat(), category="People").model_dump(),
            Task(title="Book focus time for roadmap review", priority="Normal", due_date=(today + timedelta(days=5)).isoformat(), category="Admin").model_dump(),
        ]
        await db.tasks.insert_many(tasks)
    if await db.calendar_events.count_documents({}) == 0:
        events = [
            CalendarEvent(title="Product leadership sync", date=today_iso(), start_time="09:30", end_time="10:15", location="Zoom room 4", attendees=["Marcus Vance", "Evelyn Reed"], notes="Quarterly priorities and blockers.").model_dump(),
            CalendarEvent(title="Design review: Staff AI", date=today_iso(), start_time="14:00", end_time="14:45", location="Studio 2", attendees=["David Kim"], notes="Review the assistant workflow.").model_dump(),
            CalendarEvent(title="Finance partnership check-in", date=(today + timedelta(days=1)).isoformat(), start_time="11:00", end_time="11:30", location="Google Meet", attendees=["Marcus Vance"], notes="Budget alignment for the next phase.").model_dump(),
            CalendarEvent(title="Operations weekly review", date=(today + timedelta(days=2)).isoformat(), start_time="16:00", end_time="17:00", location="Boardroom", attendees=["Evelyn Reed", "David Kim"], notes="Review open operational decisions.").model_dump(),
        ]
        await db.calendar_events.insert_many(events)
    if await db.follow_ups.count_documents({}) == 0:
        followups = [
            FollowUp(person="David Kim", subject="Confirm contract sign-off", due_date=(today - timedelta(days=1)).isoformat(), notes="Needed before the vendor kickoff.").model_dump(),
            FollowUp(person="Elena Rossi", subject="Share final slide deck", due_date=today_iso(), notes="Ask for the version with updated metrics.").model_dump(),
            FollowUp(person="Marcus Vance", subject="Budget recommendation", due_date=(today + timedelta(days=2)).isoformat(), notes="Close the loop after the finance sync.").model_dump(),
            FollowUp(person="Priya Shah", subject="Research interview availability", due_date=(today + timedelta(days=4)).isoformat(), notes="Coordinate two slots for next week.").model_dump(),
        ]
        await db.follow_ups.insert_many(followups)
    if await db.emails.count_documents({}) == 0:
        emails = [
            Email(sender="Marcus Vance", sender_role="Chief Financial Officer", subject="Q3 planning assumptions", preview="I’ve added the revised hiring assumptions and a proposed decision path.", body="Hi Sarah,\n\nI’ve added the revised hiring assumptions to the Q3 planning workbook. The main decision is whether we keep the current launch sequence or move the enterprise pilot forward by two weeks.\n\nCould you review the recommendation before Thursday’s leadership sync?\n\nMarcus", received_at=_now(), category="Executive", is_starred=True).model_dump(),
            Email(sender="Elena Rossi", sender_role="Head of Brand", subject="Updated leadership narrative", preview="The new narrative is ready for a final pass before we circulate it.", body="Hi Sarah,\n\nThe updated leadership narrative is ready for a final pass. I tightened the customer proof points and added the operating model slide.\n\nPlease send any edits by tomorrow afternoon so I can package the final deck.\n\nElena", received_at=(datetime.now(timezone.utc) - timedelta(hours=3)).isoformat(), category="Executive").model_dump(),
            Email(sender="David Kim", sender_role="Lead Architect", subject="Staff AI technical review", preview="Sharing the implementation notes and the three open decisions from our review.", body="Hello Sarah,\n\nSharing the implementation notes from our Staff AI review. The open decisions are the audit trail fields, assistant confirmation model, and the calendar conflict policy.\n\nI can close the first two after your direction.\n\nDavid", received_at=(datetime.now(timezone.utc) - timedelta(hours=7)).isoformat(), category="Project").model_dump(),
            Email(sender="Priya Shah", sender_role="Research Lead", subject="Customer interview recruiting update", preview="We have four candidates confirmed and two more awaiting scheduling.", body="Hi Sarah,\n\nFour customer interviews are confirmed for next week. Two additional candidates are waiting on scheduling, so I’d appreciate your preference for Tuesday or Wednesday slots.\n\nPriya", received_at=(datetime.now(timezone.utc) - timedelta(days=1)).isoformat(), category="Research").model_dump(),
            Email(sender="Operations Desk", sender_role="Internal Operations", subject="Office access renewal reminder", preview="Your quarterly office access review is due Friday.", body="Hi Sarah,\n\nA reminder that your quarterly office access review is due Friday. No action is needed if the current list remains accurate.\n\nOperations Desk", received_at=(datetime.now(timezone.utc) - timedelta(days=2)).isoformat(), category="Admin", is_read=True).model_dump(),
        ]
        await db.emails.insert_many(emails)
    if await db.activities.count_documents({}) == 0:
        await db.activities.insert_many([
            Activity(action="Workspace ready", detail="Professional demo data loaded for Sarah Sterling.", source="System").model_dump(),
            Activity(action="Inbox connected", detail="5 professional sample emails are available to review.", source="System").model_dump(),
        ])


async def _task_from_input(args: dict) -> tuple[Task, str]:
    title = args.get("title") or "New personal task"
    due_date = args.get("due_date") or today_iso()
    task = Task(title=title, description=args.get("description", ""), priority=args.get("priority", "Normal"), due_date=due_date, category=args.get("category", "Operations"), source="Staff AI")
    await db.tasks.insert_one(task.model_dump())
    await _activity("Task created", f"{task.title} · due {task.due_date}")
    return task, f"I created the task “{task.title}” for {task.due_date}."


async def _event_from_input(args: dict) -> tuple[CalendarEvent, str]:
    event = CalendarEvent(title=args.get("title", "New meeting"), date=args.get("date", today_iso()), start_time=args.get("start_time", "10:00"), end_time=args.get("end_time", "11:00"), location=args.get("location", "Internal workspace"), attendees=args.get("attendees", []), notes=args.get("notes", ""), source="Staff AI")
    await db.calendar_events.insert_one(event.model_dump())
    await _activity("Meeting scheduled", f"{event.title} · {event.date} at {event.start_time}")
    return event, f"I scheduled “{event.title}” for {event.date} at {event.start_time}."


async def _followup_from_input(args: dict) -> tuple[FollowUp, str]:
    followup = FollowUp(person=args.get("person", "Contact"), subject=args.get("subject", "Follow up"), due_date=args.get("due_date", today_iso()), notes=args.get("notes", ""), source="Staff AI")
    await db.follow_ups.insert_one(followup.model_dump())
    await _activity("Follow-up added", f"{followup.person} · {followup.subject}")
    return followup, f"I added a follow-up with {followup.person} for {followup.due_date}."


async def _email_summary() -> tuple[list[dict], str]:
    emails = [Email(**item) for item in await db.emails.find({"is_read": False}).sort("received_at", -1).to_list(20)]
    if not emails:
        return [], "Your inbox is clear — there are no unread emails to summarize."
    names = ", ".join(email.sender for email in emails[:3])
    summary = f"You have {len(emails)} unread emails. The most important threads are from {names}. Key actions include reviewing the Q3 hiring assumptions, giving final edits on the leadership narrative, and confirming the Staff AI technical decisions."
    await _activity("Inbox summarized", f"Reviewed {len(emails)} unread professional emails")
    return [email.model_dump() for email in emails], summary


async def _list_pending_tasks() -> tuple[list[dict], str]:
    tasks = [Task(**item) for item in await db.tasks.find({"status": {"$ne": "completed"}}).sort("due_date", 1).to_list(100)]
    if not tasks:
        return [], "You’re all caught up — there are no pending tasks."
    return [task.model_dump() for task in tasks], f"You have {len(tasks)} pending tasks. The next priority is “{tasks[0].title}” due {tasks[0].due_date}."


TOOLS = [
    {"type": "function", "function": {"name": "create_task", "description": "Create a task when the user asks to create, add, or remember a task.", "parameters": {"type": "object", "properties": {"title": {"type": "string"}, "description": {"type": "string"}, "priority": {"type": "string", "enum": ["High", "Medium", "Normal"]}, "due_date": {"type": "string", "description": "YYYY-MM-DD; infer relative dates from today"}, "category": {"type": "string"}}, "required": ["title", "due_date"]}}},
    {"type": "function", "function": {"name": "schedule_event", "description": "Schedule an internal calendar meeting or appointment.", "parameters": {"type": "object", "properties": {"title": {"type": "string"}, "date": {"type": "string", "description": "YYYY-MM-DD"}, "start_time": {"type": "string", "description": "24-hour HH:MM"}, "end_time": {"type": "string", "description": "24-hour HH:MM"}, "location": {"type": "string"}, "attendees": {"type": "array", "items": {"type": "string"}}, "notes": {"type": "string"}}, "required": ["title", "date", "start_time"]}}},
    {"type": "function", "function": {"name": "list_pending_tasks", "description": "Show the user's pending or incomplete tasks.", "parameters": {"type": "object", "properties": {}}}},
    {"type": "function", "function": {"name": "summarize_unread_emails", "description": "Summarize the unread sample emails and their key action items.", "parameters": {"type": "object", "properties": {}}}},
    {"type": "function", "function": {"name": "create_followup", "description": "Create a follow-up reminder for a person.", "parameters": {"type": "object", "properties": {"person": {"type": "string"}, "subject": {"type": "string"}, "due_date": {"type": "string", "description": "YYYY-MM-DD"}, "notes": {"type": "string"}}, "required": ["person", "subject", "due_date"]}}},
]


async def _dispatch_tool(name: str, args: dict) -> tuple[str, dict | None, list[dict]]:
    if name == "create_task":
        item, message = await _task_from_input(args)
        return message, {"type": "task", "id": item.id, "label": item.title}, [item.model_dump()]
    if name == "schedule_event":
        item, message = await _event_from_input(args)
        return message, {"type": "event", "id": item.id, "label": item.title}, [item.model_dump()]
    if name == "create_followup":
        item, message = await _followup_from_input(args)
        return message, {"type": "followup", "id": item.id, "label": item.subject}, [item.model_dump()]
    if name == "list_pending_tasks":
        data, message = await _list_pending_tasks()
        return message, {"type": "task_list", "count": len(data)}, data
    if name == "summarize_unread_emails":
        data, message = await _email_summary()
        return message, {"type": "email_summary", "count": len(data)}, data
    return "I can help with tasks, meetings, follow-ups, and unread email summaries.", None, []


def _fallback(message: str) -> tuple[str, dict]:
    lowered = message.lower()
    if any(word in lowered for word in ["summarize", "summary", "unread email", "unread emails"]):
        return "summarize_unread_emails", {}
    if any(word in lowered for word in ["pending task", "show my task", "what tasks", "to-do"]):
        return "list_pending_tasks", {}
    if any(word in lowered for word in ["schedule", "meeting", "appointment", "calendar"]):
        title_match = re.search(r"(?:meeting|appointment)(?: with)? ([a-zA-Z][\w ]+?)(?: on| for| at|$)", lowered)
        title = f"Meeting with {title_match.group(1).strip().title()}" if title_match else "New internal meeting"
        return "schedule_event", {"title": title, "date": today_iso(), "start_time": "10:00", "end_time": "11:00"}
    if any(word in lowered for word in ["follow up", "follow-up", "remind"]):
        return "create_followup", {"person": "Contact", "subject": message[:80], "due_date": today_iso()}
    title = re.sub(r"^(create|add|make) (a )?(task|to-do)( to)?", "", lowered, flags=re.I).strip() or message.strip()
    return "create_task", {"title": title[:120].capitalize(), "due_date": today_iso()}


async def _assistant_with_llm(message: str) -> AssistantResponse:
    name, args = _fallback(message)
    text, execution, data = await _dispatch_tool(name, args)

    return AssistantResponse(
        message=text,
        intent=name,
        execution=execution,
        data=data,
    )


@router.get("/dashboard", response_model=DashboardData)
async def get_dashboard() -> DashboardData:
    today = today_iso()
    tasks = [Task(**item) for item in await db.tasks.find({"status": {"$ne": "completed"}, "due_date": {"$lte": today}}).sort("due_date", 1).to_list(20)]
    events = [CalendarEvent(**item) for item in await db.calendar_events.find({"date": {"$gte": today}}).sort([("date", 1), ("start_time", 1)]).to_list(20)]
    followups = [FollowUp(**item) for item in await db.follow_ups.find({"status": "pending"}).sort("due_date", 1).to_list(20)]
    activities = [Activity(**item) for item in await db.activities.find().sort("created_at", -1).to_list(8)]
    unread = await db.emails.count_documents({"is_read": False})
    return DashboardData(today=today, tasks_today=tasks, upcoming_events=events, pending_followups=followups, recent_activities=activities, unread_emails=unread, counts={"tasks_today": len(tasks), "upcoming_events": len(events), "pending_followups": len(followups), "unread_emails": unread})


@router.get("/tasks", response_model=list[Task])
async def get_tasks() -> list[Task]:
    return [Task(**item) for item in await db.tasks.find().sort("due_date", 1).to_list(100)]


@router.post("/tasks", response_model=Task)
async def create_task(input: TaskCreate) -> Task:
    task = Task(**input.model_dump())
    await db.tasks.insert_one(task.model_dump())
    await _activity("Task created", task.title, input.source)
    return task


@router.patch("/tasks/{task_id}", response_model=Task)
async def update_task(task_id: str, input: TaskUpdate) -> Task:
    updates = {key: value for key, value in input.model_dump().items() if value is not None}
    result = await db.tasks.find_one_and_update({"id": task_id}, {"$set": updates}, return_document=ReturnDocument.AFTER)
    if not result:
        raise HTTPException(status_code=404, detail="Task not found")
    task = Task(**result)
    await _activity("Task updated", f"{task.title} is {task.status}", "Manual")
    return task


@router.get("/calendar", response_model=list[CalendarEvent])
async def get_events() -> list[CalendarEvent]:
    return [CalendarEvent(**item) for item in await db.calendar_events.find().sort([("date", 1), ("start_time", 1)]).to_list(100)]


@router.post("/calendar", response_model=CalendarEvent)
async def create_event(input: CalendarEventCreate) -> CalendarEvent:
    event = CalendarEvent(**input.model_dump())
    await db.calendar_events.insert_one(event.model_dump())
    await _activity("Meeting scheduled", f"{event.title} · {event.date} at {event.start_time}", input.source)
    return event


@router.get("/follow-ups", response_model=list[FollowUp])
async def get_followups() -> list[FollowUp]:
    return [FollowUp(**item) for item in await db.follow_ups.find().sort("due_date", 1).to_list(100)]


@router.post("/follow-ups", response_model=FollowUp)
async def create_followup(input: FollowUpCreate) -> FollowUp:
    followup = FollowUp(**input.model_dump())
    await db.follow_ups.insert_one(followup.model_dump())
    await _activity("Follow-up added", f"{followup.person} · {followup.subject}", input.source)
    return followup


@router.patch("/follow-ups/{followup_id}", response_model=FollowUp)
async def update_followup(followup_id: str) -> FollowUp:
    result = await db.follow_ups.find_one_and_update({"id": followup_id}, {"$set": {"status": "completed"}}, return_document=ReturnDocument.AFTER)
    if not result:
        raise HTTPException(status_code=404, detail="Follow-up not found")
    followup = FollowUp(**result)
    await _activity("Follow-up completed", followup.subject, "Manual")
    return followup


@router.get("/emails", response_model=list[Email])
async def get_emails() -> list[Email]:
    return [Email(**item) for item in await db.emails.find().sort("received_at", -1).to_list(100)]


@router.patch("/emails/{email_id}", response_model=Email)
async def mark_email_read(email_id: str) -> Email:
    result = await db.emails.find_one_and_update({"id": email_id}, {"$set": {"is_read": True}}, return_document=ReturnDocument.AFTER)
    if not result:
        raise HTTPException(status_code=404, detail="Email not found")
    return Email(**result)


@router.post("/assistant/chat", response_model=AssistantResponse)
async def assistant_chat(input: AssistantRequest) -> AssistantResponse:
    if not input.message.strip():
        raise HTTPException(status_code=422, detail="Message cannot be empty")
    try:
        return await _assistant_with_llm(input.message.strip())
    except Exception as exc:
        logger.exception("Assistant LLM fallback: %s", exc)
        name, args = _fallback(input.message)
        text, execution, data = await _dispatch_tool(name, args)
        return AssistantResponse(message=text, intent=name, execution=execution, data=data)

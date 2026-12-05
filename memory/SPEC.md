Personal Staff AI Living Spec
Workspace and auth
Local/demo workspace only. No login, roles, or seeded credentials.
User persona shown in the UI: Sarah Sterling, VP of Product Strategy.
Data model
tasks: title, description, priority, status, due_date, category, created_at, source.
calendar_events: title, date, start_time, end_time, location, attendees, notes, created_at, source.
follow_ups: person, subject, due_date, status, notes, created_at, source.
emails: sender, sender_role, subject, preview, body, received_at, is_read, is_starred, category.
activities: action, detail, created_at, source.
Key flows
Dashboard shows counts, due tasks, upcoming internal events, pending follow-ups, unread email count, and activities.
Task Manager can add tasks and mark tasks complete.
Calendar can add internal events.
Follow-ups can add and complete reminders.
Email Manager can select sample email threads, mark them read, and request an unread summary.
AI Assistant accepts natural language and executes persistent task, event, follow-up, pending-task, or unread-email-summary actions.
Integrations
Emergent Universal LLM key with OpenAI gpt-5.6-terra through emergentintegrations.
No external email, calendar, or identity provider.
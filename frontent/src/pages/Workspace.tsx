import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState, type ComponentType, type FormEvent, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  ArrowUpRight, Bell, Bot, CalendarDays, Check, CheckCircle2, CheckSquare, ChevronRight,
  Clock3, Inbox, LayoutDashboard, Mail, Menu, Moon, Plus, Search, Send, Settings,
  Sparkles, Sun, Users, X,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { apiGet, apiPatch, apiPost } from "@/lib/api";
import type { Activity, AssistantResponse, CalendarEvent, DashboardData, Email, FollowUp, Task, TaskPriority } from "@/lib/types";

type Icon = ComponentType<{ className?: string; size?: number }>;
type ChatMessage = { role: "user" | "assistant"; text: string };

const navItems: Array<{ label: string; path: string; icon: Icon; testId: string }> = [
  { label: "Dashboard", path: "/", icon: LayoutDashboard, testId: "sidebar-nav-dashboard" },
  { label: "AI Assistant", path: "/assistant", icon: Bot, testId: "sidebar-nav-assistant" },
  { label: "Email Manager", path: "/emails", icon: Mail, testId: "sidebar-nav-emails" },
  { label: "Calendar", path: "/calendar", icon: CalendarDays, testId: "sidebar-nav-calendar" },
  { label: "Task Manager", path: "/tasks", icon: CheckSquare, testId: "sidebar-nav-tasks" },
  { label: "Follow-ups", path: "/follow-ups", icon: Clock3, testId: "sidebar-nav-followups" },
  { label: "Settings", path: "/settings", icon: Settings, testId: "sidebar-nav-settings" },
];

const assistantSuggestions = [
  "Create a task to review the Q3 plan tomorrow",
  "Schedule a meeting for Friday at 10 AM",
  "Show my pending tasks",
  "Summarize my unread emails",
];

function formatDate(date: string) {
  if (!date) return "No date";
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(new Date(`${date}T12:00:00`));
}

function formatTime(time: string) {
  if (!time) return "";
  const [hour, minute] = time.split(":").map(Number);
  const suffix = hour >= 12 ? "PM" : "AM";
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${suffix}`;
}

function relativeTime(value: string) {
  const diff = Math.max(0, Date.now() - new Date(value).getTime());
  const minutes = Math.floor(diff / 60000);
  if (minutes < 2) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function PriorityBadge({ priority }: { priority: TaskPriority }) {
  const styles: Record<TaskPriority, string> = {
    High: "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-400/20 dark:bg-rose-400/10 dark:text-rose-300",
    Medium: "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-300",
    Normal: "border-slate-200 bg-slate-50 text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300",
  };
  return <Badge data-testid={`task-priority-${priority.toLowerCase()}-badge`} variant="outline" className={styles[priority]}>{priority}</Badge>;
}

function PageHeading({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: ReactNode }) {
  return (
    <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        <p data-testid="page-eyebrow" className="mb-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-emerald-600 dark:text-emerald-400">{eyebrow}</p>
        <h1 data-testid="page-title" className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">{title}</h1>
        <p data-testid="page-description" className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{description}</p>
      </div>
      {action}
    </div>
  );
}

function StatCard({ label, value, note, icon: IconComponent, tone, testId }: { label: string; value: number; note: string; icon: Icon; tone: string; testId: string }) {
  return (
    <Card data-testid={testId} className="group overflow-hidden border-border/70 bg-card/90 shadow-[0_12px_35px_rgba(15,23,42,0.04)] transition-transform duration-200 hover:-translate-y-0.5 dark:shadow-none">
      <CardContent className="relative p-5">
        <div className={`mb-6 flex h-10 w-10 items-center justify-center rounded-2xl ${tone}`}><IconComponent size={18} /></div>
        <p data-testid={`${testId}-label`} className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
        <p data-testid={`${testId}-value`} className="mt-2 text-3xl font-semibold tracking-tight text-foreground">{value}</p>
        <p data-testid={`${testId}-note`} className="mt-1 text-xs text-muted-foreground">{note}</p>
      </CardContent>
    </Card>
  );
}

function TaskRow({ task, onComplete }: { task: Task; onComplete: (task: Task) => void }) {
  return (
    <div data-testid="task-item" className="flex items-center gap-3 border-b border-border/60 py-3 last:border-0">
      <button data-testid="task-item-checkbox" aria-label={`Complete ${task.title}`} onClick={() => onComplete(task)} className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-border text-transparent transition-colors hover:border-emerald-500 hover:bg-emerald-50 hover:text-emerald-600 dark:hover:bg-emerald-400/10">
        <Check size={12} strokeWidth={3} />
      </button>
      <div className="min-w-0 flex-1">
        <p data-testid="task-item-title" className="truncate text-sm font-medium text-foreground">{task.title}</p>
        <p data-testid="task-item-meta" className="mt-1 text-xs text-muted-foreground">{formatDate(task.due_date)} · {task.category}</p>
      </div>
      <PriorityBadge priority={task.priority} />
    </div>
  );
}

function EventRow({ event }: { event: CalendarEvent }) {
  return (
    <div data-testid="calendar-event-item" className="flex gap-3 border-b border-border/60 py-3 last:border-0">
      <div className="w-14 shrink-0 pt-0.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400" data-testid="calendar-event-time">{formatTime(event.start_time)}</div>
      <div className="min-w-0 flex-1 border-l border-border pl-3">
        <p data-testid="calendar-event-title" className="truncate text-sm font-medium text-foreground">{event.title}</p>
        <p data-testid="calendar-event-location" className="mt-1 truncate text-xs text-muted-foreground">{event.location} · {formatDate(event.date)}</p>
      </div>
    </div>
  );
}

function AssistantCard({ onSend, compact = false }: { onSend: (message: string) => void; compact?: boolean }) {
  const [input, setInput] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!input.trim()) return;
    onSend(input.trim());
    setInput("");
  };
  return (
    <Card data-testid={compact ? "dashboard-ai-card" : "assistant-chat-container"} className="overflow-hidden border-slate-800 bg-slate-950 text-white shadow-[0_24px_60px_rgba(15,23,42,0.18)] dark:border-white/10">
      <CardContent className={compact ? "p-5" : "p-6 sm:p-8"}>
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <div className="mb-3 flex items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-400/15 text-emerald-300"><Sparkles size={16} /></span><p data-testid="assistant-card-label" className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-300">Staff AI</p></div>
            <h2 data-testid="assistant-card-title" className="text-xl font-semibold tracking-tight">What should I take care of?</h2>
            <p data-testid="assistant-card-description" className="mt-1 text-sm text-slate-400">Turn a thought into a completed action across your workspace.</p>
          </div>
          <span data-testid="assistant-status" className="hidden rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-emerald-300 sm:inline-flex">Online</span>
        </div>
        <form onSubmit={submit} className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.06] p-2 focus-within:border-emerald-400/50">
          <Input data-testid={compact ? "dashboard-ai-input" : "assistant-chat-input"} value={input} onChange={(event) => setInput(event.target.value)} placeholder="Ask Staff AI to create, schedule, or summarize…" className="border-0 bg-transparent text-white placeholder:text-slate-500 focus-visible:ring-0" />
          <Button data-testid={compact ? "dashboard-ai-submit-button" : "assistant-send-button"} type="submit" size="icon" className="shrink-0 rounded-xl bg-emerald-400 text-slate-950 hover:bg-emerald-300"><Send size={16} /></Button>
        </form>
        <div className="mt-4 flex flex-wrap gap-2">
          {assistantSuggestions.slice(0, compact ? 3 : 4).map((suggestion) => <button data-testid="assistant-suggestion-chip" key={suggestion} onClick={() => onSend(suggestion)} className="rounded-full border border-white/10 px-3 py-1.5 text-left text-xs text-slate-300 transition-colors duration-200 hover:border-emerald-400/40 hover:bg-emerald-400/10 hover:text-emerald-200">{suggestion}</button>)}
        </div>
      </CardContent>
    </Card>
  );
}

function Dashboard({ dashboard, onSend, onComplete }: { dashboard?: DashboardData; onSend: (message: string) => void; onComplete: (task: Task) => void }) {
  const today = dashboard?.today ? new Date(`${dashboard.today}T12:00:00`) : new Date();
  const greeting = today.getHours() < 12 ? "Good morning" : today.getHours() < 18 ? "Good afternoon" : "Good evening";
  return (
    <div className="animate-rise-in space-y-6">
      <div data-testid="dashboard-welcome-banner" className="relative overflow-hidden rounded-[28px] border border-border/70 bg-white p-6 shadow-[0_18px_55px_rgba(15,23,42,0.06)] dark:bg-card sm:p-8">
        <div className="relative z-10 max-w-2xl"><p data-testid="dashboard-eyebrow" className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-emerald-600 dark:text-emerald-400">Executive briefing · {dashboard?.today ? formatDate(dashboard.today) : "Today"}</p><h1 data-testid="dashboard-welcome-title" className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">{greeting}, Sarah.</h1><p data-testid="dashboard-welcome-copy" className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">You have <strong className="text-foreground">{dashboard?.counts.tasks_today ?? 0} priority actions</strong> and <strong className="text-foreground">{dashboard?.counts.upcoming_events ?? 0} upcoming meetings</strong> on your radar. Let’s make the next move feel easy.</p></div>
        <div className="absolute -right-10 -top-16 h-56 w-56 rounded-full border-[26px] border-emerald-100/70 dark:border-emerald-400/10" />
      </div>
      <AssistantCard compact onSend={onSend} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard testId="dashboard-stat-tasks-today" label="Today's tasks" value={dashboard?.counts.tasks_today ?? 0} note="Needs your attention" icon={CheckSquare} tone="bg-indigo-50 text-indigo-600 dark:bg-indigo-400/10 dark:text-indigo-300" />
        <StatCard testId="dashboard-stat-upcoming-events" label="Upcoming meetings" value={dashboard?.counts.upcoming_events ?? 0} note="Next 7 days" icon={CalendarDays} tone="bg-emerald-50 text-emerald-600 dark:bg-emerald-400/10 dark:text-emerald-300" />
        <StatCard testId="dashboard-stat-pending-followups" label="Pending follow-ups" value={dashboard?.counts.pending_followups ?? 0} note="Relationships to close" icon={Clock3} tone="bg-amber-50 text-amber-600 dark:bg-amber-400/10 dark:text-amber-300" />
        <StatCard testId="dashboard-stat-unread-emails" label="Unread emails" value={dashboard?.counts.unread_emails ?? 0} note="Professional inbox" icon={Inbox} tone="bg-rose-50 text-rose-600 dark:bg-rose-400/10 dark:text-rose-300" />
      </div>
      <div className="grid gap-6 lg:grid-cols-7">
        <Card data-testid="dashboard-tasks-card" className="border-border/70 lg:col-span-4"><CardHeader className="flex-row items-center justify-between space-y-0"><div><p data-testid="dashboard-tasks-eyebrow" className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Priority queue</p><CardTitle data-testid="dashboard-tasks-title" className="mt-1 text-lg">Today’s tasks</CardTitle></div><Link data-testid="dashboard-tasks-view-link" to="/tasks" className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400">View all <ArrowUpRight className="ml-1 inline" size={14} /></Link></CardHeader><CardContent>{dashboard?.tasks_today.length ? dashboard.tasks_today.slice(0, 4).map((task) => <TaskRow key={task.id} task={task} onComplete={onComplete} />) : <p data-testid="dashboard-empty-tasks" className="py-6 text-sm text-muted-foreground">Your priority queue is clear.</p>}</CardContent></Card>
        <Card data-testid="dashboard-appointments-card" className="border-border/70 lg:col-span-3"><CardHeader><p data-testid="dashboard-appointments-eyebrow" className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Agenda</p><CardTitle data-testid="dashboard-appointments-title" className="mt-1 text-lg">Upcoming appointments</CardTitle></CardHeader><CardContent>{dashboard?.upcoming_events.length ? dashboard.upcoming_events.slice(0, 4).map((event) => <EventRow key={event.id} event={event} />) : <p data-testid="dashboard-empty-events" className="py-6 text-sm text-muted-foreground">No upcoming appointments.</p>}</CardContent></Card>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card data-testid="dashboard-followups-card" className="border-border/70"><CardHeader><p data-testid="dashboard-followups-eyebrow" className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Relationship desk</p><CardTitle data-testid="dashboard-followups-title" className="mt-1 text-lg">Pending follow-ups</CardTitle></CardHeader><CardContent className="space-y-3">{dashboard?.pending_followups.slice(0, 3).map((followup) => <div data-testid="dashboard-followup-item" key={followup.id} className="flex items-center gap-3 rounded-2xl bg-muted/50 p-3"><div className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-100 text-xs font-semibold text-amber-700 dark:bg-amber-400/10 dark:text-amber-300">{followup.person.split(" ").map((part) => part[0]).join("")}</div><div className="min-w-0 flex-1"><p data-testid="dashboard-followup-person" className="text-sm font-medium text-foreground">{followup.person}</p><p data-testid="dashboard-followup-subject" className="truncate text-xs text-muted-foreground">{followup.subject}</p></div><span data-testid="dashboard-followup-due" className="text-xs font-medium text-amber-600 dark:text-amber-300">{formatDate(followup.due_date)}</span></div>)}</CardContent></Card>
        <Card data-testid="dashboard-activities-card" className="border-border/70"><CardHeader><p data-testid="dashboard-activities-eyebrow" className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Audit trail</p><CardTitle data-testid="dashboard-activities-title" className="mt-1 text-lg">Recent staff activity</CardTitle></CardHeader><CardContent className="space-y-4">{dashboard?.recent_activities.slice(0, 4).map((activity) => <div data-testid="dashboard-activity-item" key={activity.id} className="flex gap-3"><div className="mt-1 h-2 w-2 shrink-0 rounded-full bg-emerald-400" /><div><p data-testid="dashboard-activity-action" className="text-sm font-medium text-foreground">{activity.action}</p><p data-testid="dashboard-activity-detail" className="mt-0.5 text-xs text-muted-foreground">{activity.detail} · {relativeTime(activity.created_at)}</p></div></div>)}</CardContent></Card>
      </div>
    </div>
  );
}

function AssistantPage({ messages, onSend }: { messages: ChatMessage[]; onSend: (message: string) => void }) {
  const [input, setInput] = useState("");
  const submit = (event: FormEvent) => { event.preventDefault(); if (input.trim()) { onSend(input.trim()); setInput(""); } };
  return <div className="animate-rise-in"><PageHeading eyebrow="Your digital staff member" title="AI Assistant" description="Give Staff AI a natural-language instruction and it will take the next action inside your workspace." /><div className="grid gap-6 lg:grid-cols-[1fr_300px]"><Card data-testid="assistant-conversation-card" className="overflow-hidden border-border/70"><CardHeader className="border-b border-border/60 bg-muted/30"><div className="flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-slate-950 text-emerald-300 dark:bg-white dark:text-slate-950"><Bot size={19} /></div><div><CardTitle data-testid="assistant-conversation-title" className="text-base">Staff AI conversation</CardTitle><p data-testid="assistant-conversation-status" className="mt-1 text-xs text-muted-foreground">Connected to your local demo workspace</p></div></div></CardHeader><CardContent className="min-h-[390px] space-y-4 p-5 sm:p-7">{messages.map((message, index) => <div data-testid={`assistant-message-${message.role}`} key={`${message.role}-${index}`} className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}><div className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-6 ${message.role === "user" ? "rounded-br-md bg-slate-950 text-white dark:bg-white dark:text-slate-950" : "rounded-bl-md bg-muted text-foreground"}`}><p data-testid={`assistant-message-text-${index}`}>{message.text}</p></div></div>)}<form onSubmit={submit} className="mt-8 flex gap-2 border-t border-border/60 pt-5"><Input data-testid="assistant-chat-input" value={input} onChange={(event) => setInput(event.target.value)} placeholder="Try: summarize my unread emails" /><Button data-testid="assistant-send-button" type="submit" className="shrink-0 bg-slate-950 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-950"><Send size={16} /></Button></form></CardContent></Card><Card data-testid="assistant-suggestions-card" className="h-fit border-border/70"><CardHeader><CardTitle data-testid="assistant-suggestions-title" className="text-base">Try asking</CardTitle></CardHeader><CardContent className="space-y-2">{assistantSuggestions.map((suggestion) => <button data-testid="assistant-suggestion-chip" key={suggestion} onClick={() => onSend(suggestion)} className="w-full rounded-xl border border-border/70 p-3 text-left text-xs leading-5 text-muted-foreground transition-colors duration-200 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 dark:hover:border-emerald-400/30 dark:hover:bg-emerald-400/10 dark:hover:text-emerald-200">{suggestion}</button>)}</CardContent></Card></div></div>;
}

function TasksPage({ tasks, today, onComplete, onCreate }: { tasks: Task[]; today: string; onComplete: (task: Task) => void; onCreate: (input: { title: string; priority: TaskPriority; due_date: string; category: string }) => void }) {
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("Normal");
  const submit = (event: FormEvent) => { event.preventDefault(); if (title.trim()) { onCreate({ title: title.trim(), priority, due_date: today, category: "Operations" }); setTitle(""); } };
  return <div className="animate-rise-in"><PageHeading eyebrow="Execution system" title="Task Manager" description="Keep the work visible, prioritized, and moving forward." action={<Button data-testid="task-manager-new-button" onClick={() => document.getElementById("task-manager-new-input")?.focus()} className="bg-slate-950 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-950"><Plus size={16} /> New task</Button>} /><Card data-testid="task-manager-create-card" className="mb-6 border-border/70"><CardContent className="p-4"><form onSubmit={submit} className="flex flex-col gap-2 sm:flex-row"><Input id="task-manager-new-input" data-testid="task-manager-new-input" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Add a task for today…" /><select data-testid="task-manager-priority-select" value={priority} onChange={(event) => setPriority(event.target.value as TaskPriority)} className="h-9 rounded-xl border border-input bg-background px-3 text-sm"><option>Normal</option><option>Medium</option><option>High</option></select><Button data-testid="task-manager-add-button" type="submit" className="bg-emerald-500 text-white hover:bg-emerald-600"><Plus size={16} /> Add task</Button></form></CardContent></Card><Card data-testid="task-manager-list" className="border-border/70"><CardHeader><CardTitle data-testid="task-manager-list-title" className="text-lg">All tasks <span className="text-muted-foreground">· {tasks.length}</span></CardTitle></CardHeader><CardContent>{tasks.map((task) => <div data-testid="task-manager-row" key={task.id} className={`flex items-center gap-3 border-b border-border/60 py-4 last:border-0 ${task.status === "completed" ? "opacity-50" : ""}`}><button data-testid="task-item-checkbox" aria-label={`Complete ${task.title}`} disabled={task.status === "completed"} onClick={() => onComplete(task)} className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-border text-transparent transition-colors hover:border-emerald-500 hover:bg-emerald-50 hover:text-emerald-600 disabled:bg-emerald-500 disabled:text-white"><Check size={12} strokeWidth={3} /></button><div className="min-w-0 flex-1"><p data-testid="task-manager-row-title" className={`text-sm font-medium text-foreground ${task.status === "completed" ? "line-through" : ""}`}>{task.title}</p><p data-testid="task-manager-row-meta" className="mt-1 text-xs text-muted-foreground">{formatDate(task.due_date)} · {task.category} · {task.source}</p></div><PriorityBadge priority={task.priority} /></div>)}</CardContent></Card></div>;
}

function CalendarPage({ events, today, onCreate }: { events: CalendarEvent[]; today: string; onCreate: (input: { title: string; date: string; start_time: string; end_time: string; location: string; attendees: string[] }) => void }) {
  const [title, setTitle] = useState(""); const [date, setDate] = useState(today); const [start, setStart] = useState("10:00"); const [location, setLocation] = useState("Internal workspace");
  const submit = (event: FormEvent) => { event.preventDefault(); if (title.trim()) { onCreate({ title: title.trim(), date, start_time: start, end_time: "11:00", location, attendees: [] }); setTitle(""); } };
  return <div className="animate-rise-in"><PageHeading eyebrow="Time architecture" title="Calendar" description="A focused internal agenda for the meetings and decisions that matter." action={<Button data-testid="calendar-new-event-button" onClick={() => document.getElementById("calendar-new-event-title")?.focus()} className="bg-slate-950 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-950"><Plus size={16} /> New event</Button>} /><Card data-testid="calendar-create-card" className="mb-6 border-border/70"><CardContent className="p-4"><form onSubmit={submit} className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5"><Input id="calendar-new-event-title" data-testid="calendar-new-event-title" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Event title" /><Input data-testid="calendar-event-date-input" type="date" value={date} onChange={(event) => setDate(event.target.value)} /><Input data-testid="calendar-event-time-input" type="time" value={start} onChange={(event) => setStart(event.target.value)} /><Input data-testid="calendar-event-location-input" value={location} onChange={(event) => setLocation(event.target.value)} placeholder="Location" /><Button data-testid="calendar-event-add-button" type="submit" className="bg-emerald-500 text-white hover:bg-emerald-600"><Plus size={16} /> Add event</Button></form></CardContent></Card><div data-testid="calendar-view-grid" className="grid gap-4 md:grid-cols-2">{events.map((event) => <Card data-testid="calendar-event-card" key={event.id} className="border-border/70"><CardContent className="p-5"><div className="mb-5 flex items-start justify-between"><div className="rounded-2xl bg-emerald-50 px-3 py-2 text-center text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300"><p data-testid="calendar-event-month" className="text-[10px] font-bold uppercase">{new Date(`${event.date}T12:00:00`).toLocaleDateString("en-US", { month: "short" })}</p><p data-testid="calendar-event-day" className="text-xl font-semibold">{new Date(`${event.date}T12:00:00`).getDate()}</p></div><Badge data-testid="calendar-event-source" variant="outline">{event.source}</Badge></div><p data-testid="calendar-event-item-title" className="text-base font-semibold text-foreground">{event.title}</p><p data-testid="calendar-event-item-time" className="mt-2 text-sm text-emerald-600 dark:text-emerald-400">{formatTime(event.start_time)} – {formatTime(event.end_time)}</p><p data-testid="calendar-event-item-location" className="mt-2 text-xs text-muted-foreground">{event.location}{event.attendees.length ? ` · ${event.attendees.join(", ")}` : ""}</p></CardContent></Card>)}</div></div>;
}

function FollowUpsPage({ followups, onCreate, onComplete }: { followups: FollowUp[]; onCreate: (input: { person: string; subject: string; due_date: string; notes: string }) => void; onComplete: (followup: FollowUp) => void }) {
  const [person, setPerson] = useState(""); const [subject, setSubject] = useState(""); const [date, setDate] = useState("");
  const submit = (event: FormEvent) => { event.preventDefault(); if (person.trim() && subject.trim()) { onCreate({ person: person.trim(), subject: subject.trim(), due_date: date, notes: "" }); setPerson(""); setSubject(""); } };
  return <div className="animate-rise-in"><PageHeading eyebrow="Relationship desk" title="Follow-ups" description="Keep promises warm and open loops from slipping through the cracks." action={<Button data-testid="followup-add-button" onClick={() => document.getElementById("followup-person-input")?.focus()} className="bg-slate-950 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-950"><Plus size={16} /> New follow-up</Button>} /><Card data-testid="followup-create-card" className="mb-6 border-border/70"><CardContent className="p-4"><form onSubmit={submit} className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4"><Input id="followup-person-input" data-testid="followup-person-input" value={person} onChange={(event) => setPerson(event.target.value)} placeholder="Person" /><Input data-testid="followup-subject-input" value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="What needs a follow-up?" /><Input data-testid="followup-date-input" type="date" value={date} onChange={(event) => setDate(event.target.value)} /><Button data-testid="followup-create-submit" type="submit" className="bg-emerald-500 text-white hover:bg-emerald-600"><Plus size={16} /> Add follow-up</Button></form></CardContent></Card><Card data-testid="followup-manager-list" className="border-border/70"><CardHeader><CardTitle data-testid="followup-list-title" className="text-lg">Open loops</CardTitle></CardHeader><CardContent className="space-y-3">{followups.map((followup) => <div data-testid="followup-list-item" key={followup.id} className={`flex flex-col gap-3 rounded-2xl border border-border/60 p-4 sm:flex-row sm:items-center ${followup.status === "completed" ? "opacity-50" : ""}`}><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-50 text-sm font-semibold text-amber-700 dark:bg-amber-400/10 dark:text-amber-300">{followup.person.split(" ").map((part) => part[0]).join("")}</div><div className="min-w-0 flex-1"><p data-testid="followup-person" className="text-sm font-semibold text-foreground">{followup.person}</p><p data-testid="followup-subject" className="mt-1 text-sm text-muted-foreground">{followup.subject}</p><p data-testid="followup-due" className="mt-2 text-xs text-amber-600 dark:text-amber-300">Due {formatDate(followup.due_date)}</p></div>{followup.status === "pending" && <Button data-testid="followup-complete-button" size="sm" variant="outline" onClick={() => onComplete(followup)}><Check size={14} /> Mark done</Button>}</div>)}</CardContent></Card></div>;
}

function EmailsPage({ emails, onRead, onSummarize }: { emails: Email[]; onRead: (email: Email) => void; onSummarize: () => void }) {
  const [selectedId, setSelectedId] = useState(emails[0]?.id); const selected = emails.find((email) => email.id === selectedId) ?? emails[0];
  return <div className="animate-rise-in"><PageHeading eyebrow="Inbox intelligence" title="Email Manager" description="A professional sample inbox with fast context and Staff AI action support." action={<Button data-testid="email-summarize-button" onClick={onSummarize} variant="outline"><Sparkles size={15} /> Summarize unread</Button>} /><div className="grid min-h-[560px] overflow-hidden rounded-3xl border border-border/70 bg-card shadow-[0_18px_55px_rgba(15,23,42,0.04)] lg:grid-cols-[330px_1fr]"><div data-testid="email-manager-list" className="border-b border-border/70 bg-muted/20 lg:border-b-0 lg:border-r">{emails.map((email) => <button data-testid="email-manager-item" key={email.id} onClick={() => { setSelectedId(email.id); if (!email.is_read) onRead(email); }} className={`w-full border-b border-border/60 p-4 text-left transition-colors duration-200 hover:bg-muted/60 ${email.id === selected?.id ? "bg-card" : ""}`}><div className="flex items-start gap-3"><div className={`mt-1 h-2 w-2 shrink-0 rounded-full ${email.is_read ? "bg-transparent" : "bg-emerald-500"}`} /><div className="min-w-0 flex-1"><div className="flex items-center justify-between gap-2"><p data-testid="email-manager-sender" className="truncate text-sm font-semibold text-foreground">{email.sender}</p><span data-testid="email-manager-time" className="text-[10px] text-muted-foreground">{relativeTime(email.received_at)}</span></div><p data-testid="email-manager-subject" className="mt-1 truncate text-sm text-foreground">{email.subject}</p><p data-testid="email-manager-preview" className="mt-1 truncate text-xs text-muted-foreground">{email.preview}</p></div></div></button>)}</div><div data-testid="email-manager-detail-pane" className="p-6 sm:p-8">{selected ? <><div className="mb-8 flex items-start justify-between gap-4"><div><Badge data-testid="email-manager-category" variant="outline">{selected.category}</Badge><h2 data-testid="email-manager-detail-subject" className="mt-4 text-2xl font-semibold tracking-tight text-foreground">{selected.subject}</h2><p data-testid="email-manager-detail-sender" className="mt-2 text-sm text-muted-foreground">From {selected.sender} · {selected.sender_role}</p></div><Button data-testid="email-manager-detail-action" variant="outline" size="icon"><ArrowUpRight size={16} /></Button></div><p data-testid="email-manager-detail-body" className="max-w-2xl whitespace-pre-line text-sm leading-7 text-muted-foreground">{selected.body}</p><div className="mt-10 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-400/20 dark:bg-emerald-400/10"><div className="flex gap-3"><Sparkles className="mt-0.5 text-emerald-600 dark:text-emerald-300" size={17} /><div><p data-testid="email-manager-ai-tip-title" className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">Staff AI can help</p><p data-testid="email-manager-ai-tip-copy" className="mt-1 text-xs leading-5 text-emerald-800/80 dark:text-emerald-200/70">Summarize the unread inbox or turn any message into a task with a natural-language request.</p></div></div></div></> : <p data-testid="email-manager-empty" className="text-sm text-muted-foreground">Select an email to read it.</p>}</div></div></div>;
}

function SettingsPage({ dark, onToggleTheme }: { dark: boolean; onToggleTheme: () => void }) {
  return <div className="animate-rise-in"><PageHeading eyebrow="Workspace controls" title="Settings" description="Tune the executive workspace for how you prefer to work." /><div className="max-w-3xl space-y-4"><Card data-testid="settings-appearance-card" className="border-border/70"><CardHeader><CardTitle data-testid="settings-appearance-title" className="text-lg">Appearance</CardTitle></CardHeader><CardContent className="flex items-center justify-between gap-4"><div><p data-testid="settings-theme-label" className="text-sm font-medium text-foreground">Theme mode</p><p data-testid="settings-theme-description" className="mt-1 text-xs text-muted-foreground">Switch between a bright studio and focused dark workspace.</p></div><Button data-testid="settings-theme-toggle" variant="outline" onClick={onToggleTheme}>{dark ? <Sun size={16} /> : <Moon size={16} />}{dark ? "Light mode" : "Dark mode"}</Button></CardContent></Card><Card data-testid="settings-persona-card" className="border-border/70"><CardHeader><CardTitle data-testid="settings-persona-title" className="text-lg">Assistant persona</CardTitle></CardHeader><CardContent><div className="rounded-2xl bg-muted/50 p-4"><p data-testid="settings-persona-name" className="text-sm font-semibold text-foreground">High Executive</p><p data-testid="settings-persona-copy" className="mt-1 text-xs leading-5 text-muted-foreground">Staff AI takes initiative across the demo workspace and keeps responses concise.</p></div></CardContent></Card><Card data-testid="settings-workspace-card" className="border-border/70"><CardHeader><CardTitle data-testid="settings-workspace-title" className="text-lg">Demo workspace</CardTitle></CardHeader><CardContent><p data-testid="settings-workspace-copy" className="text-sm leading-6 text-muted-foreground">This local workspace uses professional sample emails and an internal calendar. External account connections are intentionally off in v1.</p></CardContent></Card></div></div>;
}

export default function Workspace() {
  const location = useLocation(); const navigate = useNavigate(); const queryClient = useQueryClient();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dark, setDark] = useState(() => localStorage.getItem("staff-ai-theme") === "dark");
  const [messages, setMessages] = useState<ChatMessage[]>([{ role: "assistant", text: "Good to see you, Sarah. I can create tasks, schedule internal meetings, track follow-ups, or summarize your unread inbox." }]);
  useEffect(() => { document.documentElement.classList.toggle("dark", dark); localStorage.setItem("staff-ai-theme", dark ? "dark" : "light"); }, [dark]);
  const dashboardQuery = useQuery({ queryKey: ["dashboard"], queryFn: () => apiGet<DashboardData>("/dashboard") });
  const tasksQuery = useQuery({ queryKey: ["tasks"], queryFn: () => apiGet<Task[]>("/tasks") });
  const eventsQuery = useQuery({ queryKey: ["calendar"], queryFn: () => apiGet<CalendarEvent[]>("/calendar") });
  const followupsQuery = useQuery({ queryKey: ["follow-ups"], queryFn: () => apiGet<FollowUp[]>("/follow-ups") });
  const emailsQuery = useQuery({ queryKey: ["emails"], queryFn: () => apiGet<Email[]>("/emails") });
  const invalidate = () => { void queryClient.invalidateQueries(); };
  const assistantMutation = useMutation({ mutationFn: (message: string) => apiPost<AssistantResponse>("/assistant/chat", { message }), onSuccess: (response) => { setMessages((current) => [...current, { role: "assistant", text: response.message }]); invalidate(); toast.success(response.execution ? "Action completed by Staff AI" : "Staff AI is ready"); }, onError: () => toast.error("Staff AI could not complete that request") });
  const sendAssistant = (message: string) => { setMessages((current) => [...current, { role: "user", text: message }]); assistantMutation.mutate(message); if (location.pathname !== "/assistant") navigate("/assistant"); };
  const taskMutation = useMutation({ mutationFn: (input: Record<string, unknown>) => apiPost<Task>("/tasks", input), onSuccess: () => { invalidate(); toast.success("Task added to your queue"); } });
  const taskComplete = useMutation({ mutationFn: (task: Task) => apiPatch<Task>(`/tasks/${task.id}`, { status: "completed" }), onSuccess: () => { invalidate(); toast.success("Task marked complete"); } });
  const eventMutation = useMutation({ mutationFn: (input: Record<string, unknown>) => apiPost<CalendarEvent>("/calendar", input), onSuccess: () => { invalidate(); toast.success("Meeting added to your calendar"); } });
  const followupMutation = useMutation({ mutationFn: (input: Record<string, unknown>) => apiPost<FollowUp>("/follow-ups", input), onSuccess: () => { invalidate(); toast.success("Follow-up added"); } });
  const followupComplete = useMutation({ mutationFn: (followup: FollowUp) => apiPatch<FollowUp>(`/follow-ups/${followup.id}`, {}), onSuccess: () => { invalidate(); toast.success("Follow-up closed"); } });
  const emailRead = useMutation({ mutationFn: (email: Email) => apiPatch<Email>(`/emails/${email.id}`, {}), onSuccess: invalidate });
  const active = navItems.find((item) => item.path === location.pathname) ?? navItems[0];
  const dashboard = dashboardQuery.data; const today = dashboard?.today ?? "";
  const page = useMemo(() => {
    if (location.pathname === "/assistant") return <AssistantPage messages={messages} onSend={sendAssistant} />;
    if (location.pathname === "/emails") return <EmailsPage emails={emailsQuery.data ?? []} onRead={(email) => emailRead.mutate(email)} onSummarize={() => sendAssistant("Summarize my unread emails")} />;
    if (location.pathname === "/calendar") return <CalendarPage events={eventsQuery.data ?? []} today={today} onCreate={(input) => eventMutation.mutate(input)} />;
    if (location.pathname === "/tasks") return <TasksPage tasks={tasksQuery.data ?? []} today={today} onComplete={(task) => taskComplete.mutate(task)} onCreate={(input) => taskMutation.mutate(input)} />;
    if (location.pathname === "/follow-ups") return <FollowUpsPage followups={followupsQuery.data ?? []} onCreate={(input) => followupMutation.mutate(input)} onComplete={(followup) => followupComplete.mutate(followup)} />;
    if (location.pathname === "/settings") return <SettingsPage dark={dark} onToggleTheme={() => setDark((value) => !value)} />;
    return <Dashboard dashboard={dashboard} onSend={sendAssistant} onComplete={(task) => taskComplete.mutate(task)} />;
  }, [location.pathname, messages, dashboard, tasksQuery.data, eventsQuery.data, followupsQuery.data, emailsQuery.data, today, dark]);
  return <div data-testid="workspace-shell" className="min-h-svh bg-background text-foreground"><aside className={`fixed inset-y-0 left-0 z-40 w-64 border-r border-border/70 bg-card/95 p-4 backdrop-blur-xl transition-transform duration-200 lg:translate-x-0 ${mobileOpen ? "translate-x-0" : "-translate-x-full"}`}><div className="flex h-full flex-col"><div className="mb-8 flex items-center justify-between px-2"><Link data-testid="sidebar-brand-link" to="/" className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-950 text-emerald-300 dark:bg-white dark:text-slate-950"><Sparkles size={17} /></span><span><strong data-testid="sidebar-brand-name" className="block text-sm tracking-tight text-foreground">Personal Staff</strong><span data-testid="sidebar-brand-subtitle" className="block text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">AI workspace</span></span></Link><button data-testid="sidebar-mobile-close" onClick={() => setMobileOpen(false)} className="text-muted-foreground lg:hidden"><X size={18} /></button></div><div data-testid="sidebar-workspace-badge" className="mb-5 rounded-2xl border border-emerald-200/70 bg-emerald-50/70 p-3 dark:border-emerald-400/15 dark:bg-emerald-400/10"><p data-testid="sidebar-workspace-label" className="text-[10px] font-semibold uppercase tracking-[0.14em] text-emerald-700 dark:text-emerald-300">Workspace</p><p data-testid="sidebar-workspace-name" className="mt-1 text-xs font-medium text-emerald-900 dark:text-emerald-100">Executive Demo · Local</p><div className="mt-2 flex items-center gap-1.5 text-[10px] text-emerald-700 dark:text-emerald-300"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Staff AI online</div></div><nav data-testid="sidebar-navigation" className="space-y-1">{navItems.map((item) => { const ItemIcon = item.icon; const isActive = active.path === item.path; return <Link data-testid={item.testId} key={item.path} to={item.path} onClick={() => setMobileOpen(false)} className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors duration-200 ${isActive ? "bg-slate-950 font-medium text-white shadow-sm dark:bg-white dark:text-slate-950" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}><ItemIcon size={17} /><span data-testid={`${item.testId}-label`}>{item.label}</span>{item.path === "/assistant" && <span data-testid="sidebar-assistant-active-badge" className={`ml-auto h-1.5 w-1.5 rounded-full ${isActive ? "bg-emerald-300" : "bg-emerald-500"}`} />}{item.path === "/emails" && dashboard?.unread_emails ? <span data-testid="sidebar-email-unread-count" className="ml-auto rounded-full bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700 dark:bg-rose-400/10 dark:text-rose-300">{dashboard.unread_emails}</span> : null}</Link>; })}</nav><div className="mt-auto border-t border-border/70 pt-4"><div className="mb-3 flex items-center gap-3 px-2"><img data-testid="sidebar-profile-avatar" className="h-9 w-9 rounded-full object-cover" src="https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA1OTV8MHwxfHNlYXJjaHwyfHxwcm9mZXNzaW9uYWwlMjBleGVjdXRpdmUlMjBwb3J0cmFpdHxlbnwwfHx8fDE3OTYzOTMzMjl8MA&ixlib=rb-4.1.0&q=85" alt="Sarah Sterling" /><div><p data-testid="sidebar-profile-name" className="text-xs font-semibold text-foreground">Sarah Sterling</p><p data-testid="sidebar-profile-role" className="text-[10px] text-muted-foreground">VP Product Strategy</p></div></div><button data-testid="sidebar-theme-toggle" onClick={() => setDark((value) => !value)} className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"><span className="flex items-center gap-2">{dark ? <Moon size={15} /> : <Sun size={15} />} {dark ? "Dark mode" : "Light mode"}</span><span data-testid="sidebar-theme-toggle-hint" className="text-[10px]">Switch</span></button></div></div></aside>{mobileOpen && <button data-testid="sidebar-mobile-scrim" aria-label="Close navigation" onClick={() => setMobileOpen(false)} className="fixed inset-0 z-30 bg-slate-950/40 lg:hidden" />}<main className="min-h-svh lg:pl-64"><header data-testid="topbar" className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-border/70 bg-background/85 px-4 backdrop-blur-xl sm:px-8"><div className="flex items-center gap-3"><button data-testid="topbar-mobile-menu" onClick={() => setMobileOpen(true)} className="rounded-xl p-2 text-muted-foreground hover:bg-muted lg:hidden"><Menu size={19} /></button><div className="hidden items-center gap-2 text-xs text-muted-foreground sm:flex"><span className="font-medium text-foreground">{active.label}</span><ChevronRight size={13} /><span data-testid="topbar-status" className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Staff AI online</span></div></div><div className="flex items-center gap-2"><button data-testid="topbar-command-button" onClick={() => navigate("/assistant")} className="hidden items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-xs text-muted-foreground transition-colors hover:border-emerald-300 hover:text-foreground md:flex"><Search size={14} /> Ask Staff AI <kbd className="rounded bg-muted px-1.5 py-0.5 text-[10px]">⌘ K</kbd></button><button data-testid="topbar-notification-button" className="relative rounded-xl p-2 text-muted-foreground hover:bg-muted hover:text-foreground"><Bell size={17} /><span data-testid="topbar-notification-badge" className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-emerald-500" /></button><Button data-testid="topbar-new-item-button" size="sm" onClick={() => navigate("/tasks")} className="hidden bg-slate-950 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-950 sm:flex"><Plus size={15} /> New item</Button><button data-testid="topbar-theme-toggle" onClick={() => setDark((value) => !value)} className="rounded-xl p-2 text-muted-foreground hover:bg-muted hover:text-foreground">{dark ? <Sun size={17} /> : <Moon size={17} />}</button></div></header><div className="mx-auto max-w-[1440px] p-4 sm:p-8">{page}</div></main></div>;
}
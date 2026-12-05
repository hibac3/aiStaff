export type TaskPriority = "High" | "Medium" | "Normal";
export type TaskStatus = "todo" | "in_progress" | "completed";

export interface Task {
  id: string;
  title: string;
  description: string;
  priority: TaskPriority;
  status: TaskStatus;
  due_date: string;
  category: string;
  created_at: string;
  source: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string;
  start_time: string;
  end_time: string;
  location: string;
  attendees: string[];
  notes: string;
  created_at: string;
  source: string;
}

export interface FollowUp {
  id: string;
  person: string;
  subject: string;
  due_date: string;
  status: "pending" | "completed";
  notes: string;
  created_at: string;
  source: string;
}

export interface Email {
  id: string;
  sender: string;
  sender_role: string;
  subject: string;
  preview: string;
  body: string;
  received_at: string;
  is_read: boolean;
  is_starred: boolean;
  category: string;
}

export interface Activity {
  id: string;
  action: string;
  detail: string;
  created_at: string;
  source: string;
}

export interface DashboardData {
  today: string;
  tasks_today: Task[];
  upcoming_events: CalendarEvent[];
  pending_followups: FollowUp[];
  recent_activities: Activity[];
  unread_emails: number;
  counts: Record<string, number>;
}

export interface AssistantResponse {
  message: string;
  intent: string;
  execution: { type: string; id?: string; label?: string; count?: number } | null;
  data: Array<Record<string, unknown>>;
}
const DEMO_USER = "demo";

async function req<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      "X-Demo-User": DEMO_USER,
      ...(init.headers || {}),
    },
  });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  if (res.status === 204) return undefined as T;
  return res.json();
}

export type Task = {
  id: number;
  title: string;
  tags: string;
  estimated_pomodoros: number;
  completed: boolean;
  created_at: string;
  sessions: FocusSession[];
};

export type FocusSession = {
  id: number;
  task_id: number;
  started_at: string;
  ended_at: string | null;
  planned_duration_sec: number;
  duration_sec: number | null;
  completed: boolean;
};

export type Stats = {
  total_focus_seconds: number;
  completed_pomodoros: number;
  total_sessions: number;
  total_tasks: number;
  completed_tasks: number;
};

export const api = {
  me: () => req<{ id: number; username: string; display_name: string }>("/api/me"),
  listTasks: () => req<Task[]>("/api/tasks"),
  createTask: (body: { title: string; tags?: string; estimated_pomodoros?: number }) =>
    req<Task>("/api/tasks", { method: "POST", body: JSON.stringify(body) }),
  getTask: (id: number) => req<Task>(`/api/tasks/${id}`),
  patchTask: (id: number, body: Partial<Task>) =>
    req<Task>(`/api/tasks/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  deleteTask: (id: number) => req<void>(`/api/tasks/${id}`, { method: "DELETE" }),
  startSession: (taskId: number, planned_duration_sec = 1500) =>
    req<FocusSession>(`/api/tasks/${taskId}/start-session`, {
      method: "POST",
      body: JSON.stringify({ planned_duration_sec }),
    }),
  stopSession: (sessionId: number) =>
    req<FocusSession>(`/api/sessions/${sessionId}/stop`, { method: "POST" }),
  listSessions: () => req<FocusSession[]>("/api/sessions"),
  stats: () => req<Stats>("/api/stats"),
};

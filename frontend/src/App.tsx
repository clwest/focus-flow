import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, FocusSession, Stats, Task } from "./api";

const PRESETS = [
  { label: "25 min", seconds: 1500 },
  { label: "50 min", seconds: 3000 },
  { label: "1 min (demo)", seconds: 60 },
];

function fmt(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
}

export default function App() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [preset, setPreset] = useState(PRESETS[0].seconds);
  const [activeSession, setActiveSession] = useState<FocusSession | null>(null);
  const [remaining, setRemaining] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const tickRef = useRef<number | null>(null);

  const refresh = useCallback(async () => {
    try {
      const [t, s] = await Promise.all([api.listTasks(), api.stats()]);
      setTasks(t);
      setStats(s);
      if (selectedId == null && t.length) setSelectedId(t[0].id);
    } catch (e: any) {
      setError(e.message);
    }
  }, [selectedId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const selected = useMemo(
    () => tasks.find((t) => t.id === selectedId) ?? null,
    [tasks, selectedId],
  );

  useEffect(() => {
    if (!activeSession) return;
    tickRef.current = window.setInterval(() => {
      setRemaining((r) => {
        if (r <= 1) {
          window.clearInterval(tickRef.current!);
          stopSession();
          return 0;
        }
        return r - 1;
      });
    }, 1000);
    return () => {
      if (tickRef.current) window.clearInterval(tickRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSession]);

  async function addTask() {
    if (!newTitle.trim()) return;
    await api.createTask({ title: newTitle.trim(), estimated_pomodoros: 1 });
    setNewTitle("");
    refresh();
  }

  async function startSession() {
    if (!selected) return;
    const s = await api.startSession(selected.id, preset);
    setActiveSession(s);
    setRemaining(preset);
  }

  async function stopSession() {
    if (!activeSession) return;
    await api.stopSession(activeSession.id);
    setActiveSession(null);
    setRemaining(0);
    refresh();
  }

  async function toggleComplete(t: Task) {
    await api.patchTask(t.id, { completed: !t.completed });
    refresh();
  }

  async function removeTask(t: Task) {
    await api.deleteTask(t.id);
    if (selectedId === t.id) setSelectedId(null);
    refresh();
  }

  return (
    <div className="min-h-screen max-w-5xl mx-auto p-8">
      <header className="flex items-baseline justify-between mb-8">
        <h1 className="text-3xl font-bold tracking-tight">
          Focus Flow <span className="text-indigo-400">⏱</span>
        </h1>
        {stats && (
          <div className="text-sm text-slate-400 space-x-4">
            <span>{stats.completed_pomodoros} poms</span>
            <span>{Math.round(stats.total_focus_seconds / 60)} min focused</span>
            <span>
              {stats.completed_tasks}/{stats.total_tasks} done
            </span>
          </div>
        )}
      </header>

      {error && (
        <div className="mb-4 rounded border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <section className="md:col-span-1 space-y-4">
          <div className="flex gap-2">
            <input
              className="flex-1 rounded bg-slate-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              placeholder="New task…"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addTask()}
            />
            <button
              onClick={addTask}
              className="rounded bg-indigo-500 px-3 py-2 text-sm font-medium hover:bg-indigo-400"
            >
              Add
            </button>
          </div>
          <ul className="space-y-2">
            {tasks.map((t) => (
              <li
                key={t.id}
                onClick={() => setSelectedId(t.id)}
                className={`cursor-pointer rounded border px-3 py-2 transition ${
                  selectedId === t.id
                    ? "border-indigo-400 bg-indigo-500/10"
                    : "border-slate-800 bg-slate-900 hover:border-slate-700"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={t.completed ? "line-through text-slate-500" : ""}>
                    {t.title}
                  </span>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleComplete(t);
                      }}
                      className="hover:text-emerald-400"
                    >
                      ✓
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        removeTask(t);
                      }}
                      className="hover:text-red-400"
                    >
                      ✕
                    </button>
                  </div>
                </div>
                {t.tags && (
                  <div className="mt-1 text-xs text-slate-500">{t.tags}</div>
                )}
              </li>
            ))}
          </ul>
        </section>

        <section className="md:col-span-2 space-y-6">
          {selected ? (
            <>
              <div className="rounded-xl border border-slate-800 bg-slate-900 p-6">
                <h2 className="text-lg font-semibold mb-2">{selected.title}</h2>
                <div className="text-xs text-slate-500 mb-6">
                  {selected.estimated_pomodoros} pom estimate · {selected.tags || "no tags"}
                </div>

                <div className="flex items-center justify-center py-10">
                  <div className="text-7xl font-mono tabular-nums">
                    {activeSession ? fmt(remaining) : fmt(preset)}
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex gap-2">
                    {PRESETS.map((p) => (
                      <button
                        key={p.label}
                        disabled={!!activeSession}
                        onClick={() => setPreset(p.seconds)}
                        className={`rounded px-3 py-1 text-xs border ${
                          preset === p.seconds
                            ? "border-indigo-400 bg-indigo-500/10"
                            : "border-slate-700"
                        } ${activeSession ? "opacity-50" : ""}`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                  {activeSession ? (
                    <button
                      onClick={stopSession}
                      className="rounded bg-red-500 px-4 py-2 font-medium hover:bg-red-400"
                    >
                      Stop
                    </button>
                  ) : (
                    <button
                      onClick={startSession}
                      className="rounded bg-emerald-500 px-4 py-2 font-medium text-slate-900 hover:bg-emerald-400"
                    >
                      Start Pomodoro
                    </button>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900 p-6">
                <h3 className="mb-3 text-sm font-semibold text-slate-300">Session history</h3>
                {selected.sessions.length === 0 ? (
                  <div className="text-sm text-slate-500">No sessions yet.</div>
                ) : (
                  <ul className="space-y-1 text-sm">
                    {selected.sessions.map((s) => (
                      <li key={s.id} className="flex justify-between text-slate-400">
                        <span>{new Date(s.started_at).toLocaleString()}</span>
                        <span>
                          {s.duration_sec != null
                            ? `${Math.round(s.duration_sec / 60)}m`
                            : "in progress"}
                          {s.completed && " ✓"}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-700 p-10 text-center text-slate-500">
              Select or add a task to start.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

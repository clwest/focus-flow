# Focus Flow ⏱

Lightweight Pomodoro + task manager for deep work. Built for the Claude–Rigby App Jam.

**Stack:** FastAPI + SQLite (demo) · React + Vite + Tailwind · No auth (seeded demo user via `X-Demo-User` header)

## Run locally

### Backend

```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8765
```

Seeds a `demo` user + 3 sample tasks on first boot. SQLite file: `backend/focus_flow.db`.

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Opens at `http://localhost:5173` with `/api` proxied to `http://127.0.0.1:8765`.

## Demo flow (acceptance criteria)

1. Open `http://localhost:5173` — see seeded tasks and stats header.
2. Add a new task (e.g. "Write app jam demo script").
3. Select a task, pick a preset (25m / 50m / 1m demo), click **Start Pomodoro**.
4. Timer counts down in the main panel.
5. Click **Stop** — session appears in history, stats header updates (poms, minutes, completed count).
6. Toggle tasks complete with ✓, delete with ✕.

## API surface

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | health probe |
| GET | `/api/me` | demo user profile |
| GET | `/api/tasks` | list tasks (with session history) |
| POST | `/api/tasks` | create task |
| GET | `/api/tasks/{id}` | task detail + sessions |
| PATCH | `/api/tasks/{id}` | update fields |
| DELETE | `/api/tasks/{id}` | delete task + sessions |
| POST | `/api/tasks/{id}/start-session` | start a Pomodoro session |
| POST | `/api/sessions/{id}/stop` | finalize a session |
| GET | `/api/sessions` | list recent sessions |
| GET | `/api/stats` | aggregate focus stats |

All endpoints accept `X-Demo-User: demo` (default if omitted).

### cURL examples

```bash
curl http://127.0.0.1:8765/api/tasks -H "X-Demo-User: demo"
curl -X POST http://127.0.0.1:8765/api/tasks/1/start-session \
  -H "X-Demo-User: demo" -H "Content-Type: application/json" \
  -d '{"planned_duration_sec": 60}'
curl -X POST http://127.0.0.1:8765/api/sessions/1/stop -H "X-Demo-User: demo"
curl http://127.0.0.1:8765/api/stats -H "X-Demo-User: demo"
```

## Seeded demo

- **User:** `demo` / "Demo Operator"
- **Tasks:** Draft Focus Flow README · Wire Pomodoro timer UI · Ship app-jam demo

## Layout

```
focus-flow/
├── backend/
│   ├── app/
│   │   ├── db.py        # SQLModel engine + session
│   │   ├── models.py    # User, Task, FocusSession
│   │   ├── schemas.py   # pydantic IO models
│   │   ├── seed.py      # demo user + sample tasks
│   │   └── main.py      # FastAPI routes
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── api.ts       # typed client
    │   ├── App.tsx      # Dashboard + Timer + History
    │   ├── main.tsx
    │   └── index.css
    ├── index.html
    ├── package.json
    └── vite.config.ts
```

## Acceptance checklist

- [x] Backend boots, seeds demo user + tasks
- [x] Task CRUD endpoints functional
- [x] Start/stop session persists timestamps + duration
- [x] `/api/stats` aggregates focus time + completed poms
- [x] Frontend lists tasks and stats on load
- [x] Client-side countdown tied to active session
- [x] Stop session records history and updates stats
- [x] `npm run build` produces clean production bundle
- [ ] 60-second demo recording (pending)
- [ ] Deployed preview (optional, post-jam)

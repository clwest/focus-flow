from datetime import datetime
from typing import List

from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlmodel import Session, select

from .db import get_session, init_db
from .models import FocusSession, Task, User
from .schemas import (
    SessionOut,
    StartSessionIn,
    StatsOut,
    TaskIn,
    TaskOut,
    TaskPatch,
    UserOut,
)
from .seed import seed_demo

app = FastAPI(title="Focus Flow API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup() -> None:
    init_db()
    seed_demo()


def current_user(
    x_demo_user: str | None = Header(default=None),
    session: Session = Depends(get_session),
) -> User:
    username = x_demo_user or "demo"
    user = session.exec(select(User).where(User.username == username)).first()
    if not user:
        raise HTTPException(status_code=404, detail="demo user not seeded")
    return user


def _task_to_out(task: Task, sessions: List[FocusSession]) -> TaskOut:
    return TaskOut(
        id=task.id,
        title=task.title,
        tags=task.tags,
        estimated_pomodoros=task.estimated_pomodoros,
        completed=task.completed,
        created_at=task.created_at,
        sessions=[SessionOut.model_validate(s) for s in sessions],
    )


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok", "service": "focus-flow"}


@app.get("/api/me", response_model=UserOut)
def me(user: User = Depends(current_user)) -> UserOut:
    return UserOut.model_validate(user)


@app.get("/api/tasks", response_model=List[TaskOut])
def list_tasks(
    user: User = Depends(current_user),
    session: Session = Depends(get_session),
) -> List[TaskOut]:
    tasks = session.exec(
        select(Task).where(Task.user_id == user.id).order_by(Task.created_at.desc())
    ).all()
    out = []
    for t in tasks:
        fs = session.exec(
            select(FocusSession).where(FocusSession.task_id == t.id).order_by(FocusSession.started_at.desc())
        ).all()
        out.append(_task_to_out(t, fs))
    return out


@app.post("/api/tasks", response_model=TaskOut, status_code=201)
def create_task(
    payload: TaskIn,
    user: User = Depends(current_user),
    session: Session = Depends(get_session),
) -> TaskOut:
    task = Task(user_id=user.id, **payload.model_dump())
    session.add(task)
    session.commit()
    session.refresh(task)
    return _task_to_out(task, [])


@app.get("/api/tasks/{task_id}", response_model=TaskOut)
def get_task(
    task_id: int,
    user: User = Depends(current_user),
    session: Session = Depends(get_session),
) -> TaskOut:
    task = session.get(Task, task_id)
    if not task or task.user_id != user.id:
        raise HTTPException(status_code=404, detail="task not found")
    fs = session.exec(
        select(FocusSession).where(FocusSession.task_id == task.id).order_by(FocusSession.started_at.desc())
    ).all()
    return _task_to_out(task, fs)


@app.patch("/api/tasks/{task_id}", response_model=TaskOut)
def update_task(
    task_id: int,
    patch: TaskPatch,
    user: User = Depends(current_user),
    session: Session = Depends(get_session),
) -> TaskOut:
    task = session.get(Task, task_id)
    if not task or task.user_id != user.id:
        raise HTTPException(status_code=404, detail="task not found")
    for field, value in patch.model_dump(exclude_unset=True).items():
        setattr(task, field, value)
    session.add(task)
    session.commit()
    session.refresh(task)
    fs = session.exec(
        select(FocusSession).where(FocusSession.task_id == task.id).order_by(FocusSession.started_at.desc())
    ).all()
    return _task_to_out(task, fs)


@app.delete("/api/tasks/{task_id}", status_code=204)
def delete_task(
    task_id: int,
    user: User = Depends(current_user),
    session: Session = Depends(get_session),
) -> None:
    task = session.get(Task, task_id)
    if not task or task.user_id != user.id:
        raise HTTPException(status_code=404, detail="task not found")
    session.exec(FocusSession.__table__.delete().where(FocusSession.task_id == task.id))
    session.delete(task)
    session.commit()


@app.post("/api/tasks/{task_id}/start-session", response_model=SessionOut)
def start_session(
    task_id: int,
    payload: StartSessionIn = StartSessionIn(),
    user: User = Depends(current_user),
    session: Session = Depends(get_session),
) -> SessionOut:
    task = session.get(Task, task_id)
    if not task or task.user_id != user.id:
        raise HTTPException(status_code=404, detail="task not found")
    fs = FocusSession(
        task_id=task.id,
        user_id=user.id,
        planned_duration_sec=max(60, payload.planned_duration_sec),
    )
    session.add(fs)
    session.commit()
    session.refresh(fs)
    return SessionOut.model_validate(fs)


@app.post("/api/sessions/{session_id}/stop", response_model=SessionOut)
def stop_session(
    session_id: int,
    user: User = Depends(current_user),
    session: Session = Depends(get_session),
) -> SessionOut:
    fs = session.get(FocusSession, session_id)
    if not fs or fs.user_id != user.id:
        raise HTTPException(status_code=404, detail="session not found")
    if fs.ended_at is not None:
        return SessionOut.model_validate(fs)
    fs.ended_at = datetime.utcnow()
    fs.duration_sec = int((fs.ended_at - fs.started_at).total_seconds())
    fs.completed = fs.duration_sec >= fs.planned_duration_sec
    session.add(fs)
    session.commit()
    session.refresh(fs)
    return SessionOut.model_validate(fs)


@app.get("/api/sessions", response_model=List[SessionOut])
def list_sessions(
    user: User = Depends(current_user),
    session: Session = Depends(get_session),
) -> List[SessionOut]:
    rows = session.exec(
        select(FocusSession)
        .where(FocusSession.user_id == user.id)
        .order_by(FocusSession.started_at.desc())
    ).all()
    return [SessionOut.model_validate(r) for r in rows]


@app.get("/api/stats", response_model=StatsOut)
def stats(
    user: User = Depends(current_user),
    session: Session = Depends(get_session),
) -> StatsOut:
    sessions = session.exec(
        select(FocusSession).where(FocusSession.user_id == user.id)
    ).all()
    tasks = session.exec(select(Task).where(Task.user_id == user.id)).all()
    total_focus = sum((s.duration_sec or 0) for s in sessions)
    completed_poms = sum(1 for s in sessions if s.completed)
    return StatsOut(
        total_focus_seconds=total_focus,
        completed_pomodoros=completed_poms,
        total_sessions=len(sessions),
        total_tasks=len(tasks),
        completed_tasks=sum(1 for t in tasks if t.completed),
    )

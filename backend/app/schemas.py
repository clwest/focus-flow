from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field


class UserOut(BaseModel):
    id: int
    username: str
    display_name: str

    class Config:
        from_attributes = True


class TaskIn(BaseModel):
    title: str
    tags: str = ""
    estimated_pomodoros: int = 1


class TaskPatch(BaseModel):
    title: Optional[str] = None
    tags: Optional[str] = None
    estimated_pomodoros: Optional[int] = None
    completed: Optional[bool] = None


class SessionOut(BaseModel):
    id: int
    task_id: int
    started_at: datetime
    ended_at: Optional[datetime]
    planned_duration_sec: int
    duration_sec: Optional[int]
    completed: bool

    class Config:
        from_attributes = True


class TaskOut(BaseModel):
    id: int
    title: str
    tags: str
    estimated_pomodoros: int
    completed: bool
    created_at: datetime
    sessions: List[SessionOut] = Field(default_factory=list)

    class Config:
        from_attributes = True


class StartSessionIn(BaseModel):
    planned_duration_sec: int = 1500


class StatsOut(BaseModel):
    total_focus_seconds: int
    completed_pomodoros: int
    total_sessions: int
    total_tasks: int
    completed_tasks: int

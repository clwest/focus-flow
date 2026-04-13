from sqlmodel import Session, select

from .db import ENGINE
from .models import Task, User

DEMO_USERNAME = "demo"


def seed_demo() -> User:
    with Session(ENGINE) as session:
        user = session.exec(select(User).where(User.username == DEMO_USERNAME)).first()
        if not user:
            user = User(username=DEMO_USERNAME, display_name="Demo Operator")
            session.add(user)
            session.commit()
            session.refresh(user)

        existing = session.exec(select(Task).where(Task.user_id == user.id)).all()
        if not existing:
            samples = [
                Task(user_id=user.id, title="Draft Focus Flow README", tags="docs", estimated_pomodoros=2),
                Task(user_id=user.id, title="Wire Pomodoro timer UI", tags="frontend,ux", estimated_pomodoros=3),
                Task(user_id=user.id, title="Ship app-jam demo", tags="demo", estimated_pomodoros=2),
            ]
            session.add_all(samples)
            session.commit()
        return user

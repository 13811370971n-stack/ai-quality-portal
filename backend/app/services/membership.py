"""
会员身份判定（VIP 门禁用）。

effective_role() 以数据库为准，并顺手处理订阅到期降级，规则与
billing.my_subscription 一致：有 active 订阅且已过期 → 订阅置 expired、vip 降为 user。
没有订阅记录的 vip（后台手动授予）保持 vip。
"""
from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.models.user import User, UserRole
from app.models.billing import Subscription

VIP_ROLES = ("vip", "admin")


def role_value(role) -> str:
    return str(getattr(role, "value", role) or "guest")


def _as_utc(dt):
    if dt is None:
        return None
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def effective_role(user: User, db: Session) -> str:
    role = role_value(user.role)
    if role != "vip":
        return role
    sub = db.query(Subscription).filter(
        Subscription.user_id == user.id, Subscription.status == "active"
    ).order_by(Subscription.id.desc()).first()
    if sub and sub.expires_at and _as_utc(sub.expires_at) < datetime.now(timezone.utc):
        sub.status = "expired"
        user.role = UserRole.user
        db.commit()
        return "user"
    return role


def is_vip(user: User, db: Session) -> bool:
    return effective_role(user, db) in VIP_ROLES

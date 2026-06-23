from jose import jwt
from sqlalchemy.future import select

from app.core.config import settings
from app.db.session import async_session_maker
from app.db.models import User, Broker


async def get_user_from_token(token: str) -> User:
    """
    Decodes the JWT token parameter and queries for the corresponding database user record.
    """
    try:
        payload = jwt.decode(
            token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM]
        )
        user_id: str = payload.get("sub")
        token_type: str = payload.get("type")
        if user_id is None or token_type != "access":
            return None
    except Exception:
        return None

    async with async_session_maker() as session:
        result = await session.execute(select(User).filter(User.id == user_id))
        return result.scalars().first()


async def get_broker_config(broker_id: str, user_id: str) -> Broker:
    """
    Retrieves the broker configuration from database.
    """
    async with async_session_maker() as session:
        result = await session.execute(
            select(Broker).filter(Broker.id == broker_id, Broker.user_id == user_id)
        )
        return result.scalars().first()

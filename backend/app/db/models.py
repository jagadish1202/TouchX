from sqlalchemy import (
    Column,
    String,
    Boolean,
    ForeignKey,
    DateTime,
    Text,
    Integer,
    Float,
    JSON,
)
from sqlalchemy.orm import relationship
from app.db.session import Base
import uuid
from datetime import datetime, timezone


def generate_user_id() -> str:
    return f"usr_{uuid.uuid4().hex[:8]}"


def generate_broker_id() -> str:
    return f"brk_{uuid.uuid4().hex[:8]}"


def generate_order_id() -> str:
    return f"ord_{uuid.uuid4().hex[:8]}"


def generate_position_id() -> str:
    return f"pos_{uuid.uuid4().hex[:8]}"


def generate_holding_id() -> str:
    return f"hld_{uuid.uuid4().hex[:8]}"


def generate_fund_id() -> str:
    return f"fnd_{uuid.uuid4().hex[:8]}"


def generate_basket_id() -> str:
    return f"bsk_{uuid.uuid4().hex[:8]}"


def generate_paper_order_id() -> str:
    return f"pord_{uuid.uuid4().hex[:8]}"


def generate_paper_position_id() -> str:
    return f"ppos_{uuid.uuid4().hex[:8]}"


def generate_auto_trade_id() -> str:
    return f"atd_{uuid.uuid4().hex[:8]}"


class User(Base):
    __tablename__ = "users"

    id = Column(String(50), primary_key=True, default=generate_user_id)
    email = Column(String(255), unique=True, nullable=False, index=True)
    full_name = Column(String(255), nullable=False)
    mobile_number = Column(String(50), nullable=True)
    hashed_password = Column(String(255), nullable=False)
    role = Column(String(50), default="TRADER", nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)

    # Relationship
    brokers = relationship(
        "Broker", back_populates="owner", cascade="all, delete-orphan"
    )


class Broker(Base):
    __tablename__ = "brokers"

    id = Column(String(50), primary_key=True, default=generate_broker_id)
    user_id = Column(
        String(50),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    broker_name = Column(String(100), nullable=False)
    client_id = Column(String(255), nullable=False)
    api_key = Column(Text, nullable=False)
    api_secret = Column(Text, nullable=False)
    access_token = Column(Text, nullable=True)
    data_access_token = Column(Text, nullable=True)
    data_api_key = Column(Text, nullable=True)
    redirect_url = Column(String(500), nullable=True)
    dhan_pin = Column(
        String(10), nullable=True
    )  # 6-digit Dhan PIN for token generation
    account_tag = Column(String(255), nullable=True)
    bind_ip = Column(String(50), nullable=True)
    status = Column(String(50), default="active", nullable=False)
    token_generated_at = Column(DateTime, nullable=True)
    token_expires_at = Column(DateTime, nullable=True)
    created_at = Column(
        DateTime, default=lambda: datetime.now(timezone.utc).replace(tzinfo=None), nullable=False
    )
    updated_at = Column(
        DateTime,
        default=lambda: datetime.now(timezone.utc).replace(tzinfo=None),
        onupdate=lambda: datetime.now(timezone.utc).replace(tzinfo=None),
        nullable=False,
    )

    # Relationship
    owner = relationship("User", back_populates="brokers")


class Order(Base):
    __tablename__ = "orders"

    id = Column(String(50), primary_key=True, default=generate_order_id)
    user_id = Column(
        String(50),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    broker_id = Column(
        String(50),
        ForeignKey("brokers.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    symbol = Column(String(100), nullable=False)
    exchange = Column(String(50), nullable=False)
    product = Column(String(50), nullable=False)
    type = Column(String(50), nullable=False)  # BUY, SELL
    qty = Column(Integer, nullable=False)
    price = Column(Float, nullable=False)
    status = Column(
        String(50), default="COMPLETE", nullable=False
    )  # COMPLETE, PENDING, CANCELLED
    time = Column(String(50), nullable=False)  # E.g. "12:30:15 PM"
    message = Column(Text, nullable=True)
    security_id = Column(String(50), nullable=True)
    order_type = Column(String(50), nullable=True)
    filled_qty = Column(Integer, default=0, nullable=True)
    remaining_qty = Column(Integer, default=0, nullable=True)
    traded_price = Column(Float, default=0.0, nullable=True)
    trigger_price = Column(Float, default=0.0, nullable=True)
    created_at = Column(
        DateTime, default=lambda: datetime.now(timezone.utc).replace(tzinfo=None), nullable=False
    )


class Position(Base):
    __tablename__ = "positions"

    id = Column(String(50), primary_key=True, default=generate_position_id)
    user_id = Column(
        String(50),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    broker_id = Column(
        String(50),
        ForeignKey("brokers.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    symbol = Column(String(100), nullable=False)
    exchange = Column(String(50), nullable=False)
    type = Column(String(50), nullable=False)  # BUY, SELL
    qty = Column(Integer, nullable=False)
    avg_price = Column(Float, nullable=False)
    current_price = Column(Float, nullable=False)
    pnl = Column(Float, default=0.0, nullable=False)
    buy_qty = Column(Integer, default=0, nullable=True)
    sell_qty = Column(Integer, default=0, nullable=True)
    buy_avg = Column(Float, default=0.0, nullable=True)
    sell_avg = Column(Float, default=0.0, nullable=True)
    realized_pnl = Column(Float, default=0.0, nullable=True)
    unrealized_pnl = Column(Float, default=0.0, nullable=True)
    product = Column(String(50), default="MARGIN", nullable=True)
    sl_price = Column(Float, default=0.0, nullable=True)
    target_price = Column(Float, default=0.0, nullable=True)
    trailing_sl = Column(Float, default=0.0, nullable=True)


class Holding(Base):
    __tablename__ = "holdings"

    id = Column(String(50), primary_key=True, default=generate_holding_id)
    user_id = Column(
        String(50),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    broker_id = Column(
        String(50),
        ForeignKey("brokers.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    symbol = Column(String(100), nullable=False)
    exchange = Column(String(50), nullable=False)
    qty = Column(Integer, nullable=False)
    avg_price = Column(Float, nullable=False)
    current_price = Column(Float, nullable=False)
    pnl = Column(Float, default=0.0, nullable=False)
    security_id = Column(String(50), nullable=True)



class Fund(Base):
    __tablename__ = "funds"

    id = Column(String(50), primary_key=True, default=generate_fund_id)
    user_id = Column(
        String(50),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    broker_id = Column(
        String(50),
        ForeignKey("brokers.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    cash = Column(Float, nullable=False)
    collateral = Column(Float, nullable=False)
    utilised = Column(Float, nullable=False)
    available = Column(Float, nullable=False)


class BasketOrder(Base):
    __tablename__ = "basket_orders"

    id = Column(String(50), primary_key=True, default=generate_basket_id)
    user_id = Column(
        String(50),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    name = Column(String(255), nullable=False)
    orders = Column(JSON, nullable=False)  # Stored as JSON list
    created_at = Column(
        DateTime, default=lambda: datetime.now(timezone.utc).replace(tzinfo=None), nullable=False
    )


class AutoTrade(Base):
    __tablename__ = "auto_trades"

    id = Column(String(50), primary_key=True, default=generate_auto_trade_id)
    user_id = Column(
        String(50),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    broker_id = Column(
        String(50),
        ForeignKey("brokers.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    strategy_name = Column(String(100), nullable=False)  # e.g. "Nifty Straddle"
    symbol = Column(String(100), nullable=False)
    exchange = Column(String(50), nullable=False)
    transaction_type = Column(String(50), nullable=False)  # BUY, SELL
    order_type = Column(String(50), nullable=True)
    product = Column(String(50), nullable=True)
    qty = Column(Integer, default=0, nullable=False)
    price = Column(Float, default=0.0, nullable=False)
    status = Column(String(50), nullable=False)  # STARTED, COMPLETE, REJECTED, FAILED
    message = Column(Text, nullable=True)
    time = Column(String(50), nullable=False)  # IST formatted string
    trade_mode = Column(String(20), default="LIVE", nullable=False)  # PAPER or LIVE
    created_at = Column(
        DateTime, default=lambda: datetime.now(timezone.utc).replace(tzinfo=None), nullable=False
    )


class DhanInstrument(Base):
    __tablename__ = "dhan_instruments"

    security_id = Column(String(50), primary_key=True)
    exchange = Column(String(50), nullable=False, index=True)
    trading_symbol = Column(String(100), nullable=False, index=True)
    symbol_name = Column(String(100), nullable=False, index=True)
    lot_size = Column(Integer, nullable=False)
    instrument_type = Column(String(50), nullable=True)
    expiry_date = Column(String(50), nullable=True, index=True)


class ZebuInstrument(Base):
    __tablename__ = "zebu_instruments"

    security_id = Column(String(50), primary_key=True)
    exchange = Column(String(50), nullable=False, index=True)
    trading_symbol = Column(String(100), nullable=False, index=True)
    symbol_name = Column(String(100), nullable=False, index=True)
    lot_size = Column(Integer, nullable=False)
    instrument_type = Column(String(50), nullable=True)
    expiry_date = Column(String(50), nullable=True, index=True)


class UpstoxInstrument(Base):
    __tablename__ = "upstox_instruments"

    security_id = Column(String(50), primary_key=True)
    exchange = Column(String(50), nullable=False, index=True)
    trading_symbol = Column(String(100), nullable=False, index=True)
    symbol_name = Column(String(100), nullable=False, index=True)
    lot_size = Column(Integer, nullable=False)
    instrument_type = Column(String(50), nullable=True)
    expiry_date = Column(String(50), nullable=True, index=True)


def get_instrument_model(broker_name: str):
    name = str(broker_name).upper() if broker_name else "DHAN"
    if "ZEBU" in name:
        return ZebuInstrument
    elif "UPSTOX" in name:
        return UpstoxInstrument
    return DhanInstrument


class PaperOrder(Base):
    __tablename__ = "paper_orders"

    id = Column(String(50), primary_key=True, default=generate_paper_order_id)
    user_id = Column(
        String(50),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    broker_id = Column(String(50), nullable=True, index=True)
    symbol = Column(String(100), nullable=False)
    exchange = Column(String(50), default="NSE", nullable=False)
    product = Column(String(50), nullable=False)
    type = Column(String(50), nullable=False)  # BUY, SELL
    qty = Column(Integer, nullable=False)
    price = Column(Float, default=0.0, nullable=False)
    status = Column(
        String(50), default="COMPLETE", nullable=False
    )  # COMPLETE, PENDING, CANCELLED, REJECTED
    time = Column(String(50), nullable=False)
    time_iso = Column(String(50), nullable=True)
    message = Column(Text, nullable=True)
    security_id = Column(String(50), nullable=True)
    order_type = Column(String(50), nullable=True)
    filled_qty = Column(Integer, default=0, nullable=True)
    remaining_qty = Column(Integer, default=0, nullable=True)
    traded_price = Column(Float, default=0.0, nullable=True)
    trigger_price = Column(Float, default=0.0, nullable=True)
    sl_limit = Column(Float, default=0.0, nullable=True)
    sl_trigger = Column(Float, default=0.0, nullable=True)
    sl = Column(Float, default=0.0, nullable=True)
    target = Column(Float, default=0.0, nullable=True)
    initial_ltp = Column(Float, default=0.0, nullable=True)
    is_rat = Column(Boolean, default=False, nullable=False)
    created_at = Column(
        DateTime, default=lambda: datetime.now(timezone.utc).replace(tzinfo=None), nullable=False
    )


class PaperPosition(Base):
    __tablename__ = "paper_positions"

    id = Column(String(50), primary_key=True, default=generate_paper_position_id)
    user_id = Column(
        String(50),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    broker_id = Column(String(50), nullable=True, index=True)
    symbol = Column(String(100), nullable=False)
    exchange = Column(String(50), default="NSE", nullable=False)
    type = Column(String(50), nullable=False)  # BUY, SELL
    qty = Column(Integer, nullable=False)
    avg_price = Column(Float, nullable=False)
    current_price = Column(Float, default=0.0, nullable=False)
    pnl = Column(Float, default=0.0, nullable=False)
    buy_qty = Column(Integer, default=0, nullable=True)
    sell_qty = Column(Integer, default=0, nullable=True)
    buy_avg = Column(Float, default=0.0, nullable=True)
    sell_avg = Column(Float, default=0.0, nullable=True)
    realized_pnl = Column(Float, default=0.0, nullable=True)
    unrealized_pnl = Column(Float, default=0.0, nullable=True)
    product = Column(String(50), default="MARGIN", nullable=True)
    sl = Column(Float, default=0.0, nullable=True)
    target = Column(Float, default=0.0, nullable=True)
    trailing_sl = Column(Float, default=0.0, nullable=True)
    security_id = Column(String(50), nullable=True)
    created_at = Column(
        DateTime, default=lambda: datetime.now(timezone.utc).replace(tzinfo=None), nullable=False
    )
    updated_at = Column(
        DateTime, default=lambda: datetime.now(timezone.utc).replace(tzinfo=None), nullable=False
    )


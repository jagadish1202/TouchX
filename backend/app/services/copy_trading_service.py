import logging

logger = logging.getLogger("copy_trading_service")

class CopyTradingService:
    @classmethod
    def replicate_order_bg(
        cls,
        user_id: str,
        master_broker_id: str,
        symbol: str,
        exchange: str,
        side: str,
        qty: int,
        price: float,
        order_type: str,
        security_id: str,
        sl: float = 0.0,
        target: float = 0.0,
        is_paper: bool = True
    ):
        logger.info(
            f"[MOCK_COPY_TRADING] Replicating order: User={user_id}, MasterBroker={master_broker_id}, "
            f"Symbol={symbol}, Exchange={exchange}, Side={side}, Qty={qty}, Price={price}, "
            f"Type={order_type}, SecID={security_id}, SL={sl}, Target={target}, IsPaper={is_paper}"
        )

    @classmethod
    def replicate_position_exit_bg(cls, user_id: str, master_broker_id: str, symbol: str):
        logger.info(
            f"[MOCK_COPY_TRADING] Replicating position exit: User={user_id}, MasterBroker={master_broker_id}, Symbol={symbol}"
        )

    @classmethod
    def replicate_square_off_all_bg(cls, user_id: str, master_broker_id: str):
        logger.info(
            f"[MOCK_COPY_TRADING] Replicating square off all: User={user_id}, MasterBroker={master_broker_id}"
        )

    @classmethod
    def replicate_limits_update_bg(
        cls,
        user_id: str,
        master_broker_id: str,
        symbol: str,
        sl: float,
        target: float,
        tsl: float
    ):
        logger.info(
            f"[MOCK_COPY_TRADING] Replicating limits update: User={user_id}, MasterBroker={master_broker_id}, "
            f"Symbol={symbol}, SL={sl}, Target={target}, TSL={tsl}"
        )

from app.api import deps
from typing import Dict, List, Any
import httpx
import json
import time
import logging
from datetime import datetime
import asyncio
from app.core.http_client import HttpClient

logger = logging.getLogger("app.services.broker_gateway")

# Lightweight in-memory gateway cache for live broker API responses to bypass rate limits
BROKER_GATEWAY_CACHE = {}
DHAN_SECURITY_ID_CACHE = {}

def get_gateway_cached_data(key: str, ttl_seconds: float):
    now = time.time()
    if key in BROKER_GATEWAY_CACHE:
        entry = BROKER_GATEWAY_CACHE[key]
        allowed_ttl = entry.get("custom_ttl") if entry.get("custom_ttl") is not None else ttl_seconds
        if now - entry["timestamp"] < allowed_ttl:
            return entry["data"]
    return None


def set_gateway_cached_data(key: str, data: Any, custom_ttl: float = None):
    now = time.time()
    BROKER_GATEWAY_CACHE[key] = {
        "timestamp": now,
        "data": data,
        "custom_ttl": custom_ttl,
        "first_cached_at": now
    }


class BrokerGatewayException(Exception):
    def __init__(self, message: str, status_code: int = 400):
        self.message = message
        self.status_code = status_code
        super().__init__(self.message)


class BrokerGateway:
    """
    Gateway Adapter Pattern resolving executions to distinct broker API targets.
    Delegates all implementation specifics to DhanService and ZerodhaService.
    """
    _invalid_tokens = set()

    @classmethod
    async def validate_session(
        cls, broker_name: str, client_id: str, access_token: str
    ) -> bool:
        if access_token in cls._invalid_tokens:
            return False
        is_valid = not (
            not access_token or len(access_token) < 10
        )
        print(
            f"[BROKER_GATEWAY] Session validation for {broker_name}:{client_id} - Token: {'Present' if access_token else 'None'}, Valid: {is_valid}"
        )
        return is_valid

    @classmethod
    def invalidate_token(cls, token: str):
        if token and len(token) >= 10:
            cls._invalid_tokens.add(token)
            logger.warning(f"[BROKER_GATEWAY] Token invalidated: {token[:5]}...{token[-5:]}")
    @classmethod
    def clear_cache(cls, client_id: str):
        global BROKER_GATEWAY_CACHE
        keys_to_delete = [k for k in BROKER_GATEWAY_CACHE.keys() if client_id in k]
        for k in keys_to_delete:
            if k in BROKER_GATEWAY_CACHE:
                del BROKER_GATEWAY_CACHE[k]
        print(f"[BROKER_GATEWAY] Invalidated cache keys for client: {client_id}")

    @classmethod
    async def _get_zerodha_api_key(cls, client_id: str) -> str:
        from app.services.zerodha_service import ZerodhaService
        return await ZerodhaService._get_zerodha_api_key(client_id)

    @classmethod
    async def resolve_zerodha_instrument_token(
        cls, symbol: str, expiry_date_str: str = None
    ) -> str:
        from app.services.zerodha_service import ZerodhaService
        return await ZerodhaService.resolve_zerodha_instrument_token(symbol, expiry_date_str)

    @classmethod
    async def resolve_dhan_security_id(
        cls, symbol: str, access_token: str, client_id: str
    ) -> str:
        from app.services.dhan_service import DhanService
        return await DhanService.resolve_dhan_security_id(symbol, access_token, client_id)

    @staticmethod
    def map_symbol_to_dhan_info(symbol: str):
        from app.services.dhan_service import DhanService
        return DhanService.map_symbol_to_dhan_info(symbol)


    @staticmethod
    async def fetch_funds(
        broker_name: str, client_id: str, access_token: str
    ) -> Dict[str, Any]:
        """
        Retrieves unified margin and liquidity balances from target broker.
        """
        if not await BrokerGateway.validate_session(
            broker_name, client_id, access_token
        ):
            return {
                "broker": broker_name,
                "client_id": client_id,
                "cash": 0.0,
                "collateral": 0.0,
                "utilised": 0.0,
                "available": 0.0,
            }

        broker_upper = broker_name.upper()
        if broker_upper == "DHAN":
            from app.services.dhan_service import DhanService
            return await DhanService.fetch_funds(client_id, access_token)
        elif broker_upper == "ZERODHA":
            from app.services.zerodha_service import ZerodhaService
            return await ZerodhaService.fetch_funds(client_id, access_token)
        elif broker_upper == "UPSTOX":
            from app.services.upstox_service import UpstoxService
            return await UpstoxService.fetch_funds(client_id, access_token)
        elif broker_upper == "ANGELONE":
            from app.services.angelone_service import AngelOneService
            return await AngelOneService.fetch_funds(client_id, access_token)
        elif broker_upper in ["FIVEPAISA", "5PAISA"]:
            from app.services.fivepaisa_service import FivePaisaService
            return await FivePaisaService.fetch_funds(client_id, access_token)
        elif broker_upper == "ZEBU":
            from app.services.zebu_service import ZebuService
            return await ZebuService.fetch_funds(client_id, access_token)
        elif broker_upper == "FYERS":
            from app.services.fyers_service import FyersService
            return await FyersService.fetch_funds(client_id, access_token)
        elif broker_upper == "KOTAKNEO":
            from app.services.kotakneo_service import KotakNeoService
            return await KotakNeoService.fetch_funds(client_id, access_token)

        return {
            "broker": broker_name,
            "client_id": client_id,
            "cash": 0.0,
            "collateral": 0.0,
            "utilised": 0.0,
            "available": 0.0,
        }

    @classmethod
    async def fetch_positions(
        cls, broker_name: str, client_id: str, access_token: str
    ) -> List[Dict[str, Any]]:
        """
        Retrieves current active intraday / derivatives positions.
        """
        if not await cls.validate_session(broker_name, client_id, access_token):
            return []

        broker_upper = broker_name.upper()
        if broker_upper == "DHAN":
            from app.services.dhan_service import DhanService
            return await DhanService.fetch_positions(client_id, access_token)
        elif broker_upper == "ZERODHA":
            from app.services.zerodha_service import ZerodhaService
            return await ZerodhaService.fetch_positions(client_id, access_token)
        elif broker_upper == "UPSTOX":
            from app.services.upstox_service import UpstoxService
            return await UpstoxService.fetch_positions(client_id, access_token)
        elif broker_upper == "ANGELONE":
            from app.services.angelone_service import AngelOneService
            return await AngelOneService.fetch_positions(client_id, access_token)
        elif broker_upper in ["FIVEPAISA", "5PAISA"]:
            from app.services.fivepaisa_service import FivePaisaService
            return await FivePaisaService.fetch_positions(client_id, access_token)
        elif broker_upper == "ZEBU":
            from app.services.zebu_service import ZebuService
            return await ZebuService.fetch_positions(client_id, access_token)
        elif broker_upper == "FYERS":
            from app.services.fyers_service import FyersService
            return await FyersService.fetch_positions(client_id, access_token)
        elif broker_upper == "KOTAKNEO":
            from app.services.kotakneo_service import KotakNeoService
            return await KotakNeoService.fetch_positions(client_id, access_token)

        return []

    @classmethod
    async def fetch_holdings(
        cls, broker_name: str, client_id: str, access_token: str
    ) -> List[Dict[str, Any]]:
        """
        Retrieves current equity investment holdings.
        """
        if not await cls.validate_session(broker_name, client_id, access_token):
            return []

        broker_upper = broker_name.upper()
        if broker_upper == "DHAN":
            from app.services.dhan_service import DhanService
            return await DhanService.fetch_holdings(client_id, access_token)
        elif broker_upper == "ZERODHA":
            from app.services.zerodha_service import ZerodhaService
            return await ZerodhaService.fetch_holdings(client_id, access_token)
        elif broker_upper == "UPSTOX":
            from app.services.upstox_service import UpstoxService
            return await UpstoxService.fetch_holdings(client_id, access_token)
        elif broker_upper == "ANGELONE":
            from app.services.angelone_service import AngelOneService
            return await AngelOneService.fetch_holdings(client_id, access_token)
        elif broker_upper in ["FIVEPAISA", "5PAISA"]:
            from app.services.fivepaisa_service import FivePaisaService
            return await FivePaisaService.fetch_holdings(client_id, access_token)
        elif broker_upper == "ZEBU":
            from app.services.zebu_service import ZebuService
            return await ZebuService.fetch_holdings(client_id, access_token)
        elif broker_upper == "FYERS":
            from app.services.fyers_service import FyersService
            return await FyersService.fetch_holdings(client_id, access_token)
        elif broker_upper == "KOTAKNEO":
            from app.services.kotakneo_service import KotakNeoService
            return await KotakNeoService.fetch_holdings(client_id, access_token)

        return []

    @classmethod
    async def fetch_orders(
        cls, broker_name: str, client_id: str, access_token: str
    ) -> List[Dict[str, Any]]:
        """
        Retrieves live orders from the broker.
        """
        if not await cls.validate_session(broker_name, client_id, access_token):
            return []

        broker_upper = broker_name.upper()
        if broker_upper == "DHAN":
            from app.services.dhan_service import DhanService
            return await DhanService.fetch_orders(client_id, access_token)
        elif broker_upper == "ZERODHA":
            from app.services.zerodha_service import ZerodhaService
            return await ZerodhaService.fetch_orders(client_id, access_token)
        elif broker_upper == "UPSTOX":
            from app.services.upstox_service import UpstoxService
            return await UpstoxService.fetch_orders(client_id, access_token)
        elif broker_upper == "ANGELONE":
            from app.services.angelone_service import AngelOneService
            return await AngelOneService.fetch_orders(client_id, access_token)
        elif broker_upper in ["FIVEPAISA", "5PAISA"]:
            from app.services.fivepaisa_service import FivePaisaService
            return await FivePaisaService.fetch_orders(client_id, access_token)
        elif broker_upper == "ZEBU":
            from app.services.zebu_service import ZebuService
            return await ZebuService.fetch_orders(client_id, access_token)
        elif broker_upper == "FYERS":
            from app.services.fyers_service import FyersService
            return await FyersService.fetch_orders(client_id, access_token)
        elif broker_upper == "KOTAKNEO":
            from app.services.kotakneo_service import KotakNeoService
            return await KotakNeoService.fetch_orders(client_id, access_token)

        return []

    @classmethod
    async def cancel_order(
        cls, broker_name: str, client_id: str, access_token: str, order_id: str
    ) -> Dict[str, Any]:
        """
        Cancels a pending order via the broker API.
        """
        cls.clear_cache(client_id)

        broker_upper = broker_name.upper()
        if broker_upper == "DHAN":
            from app.services.dhan_service import DhanService
            return await DhanService.cancel_order(client_id, access_token, order_id)
        elif broker_upper == "ZERODHA":
            from app.services.zerodha_service import ZerodhaService
            return await ZerodhaService.cancel_order(client_id, access_token, order_id)
        elif broker_upper == "UPSTOX":
            from app.services.upstox_service import UpstoxService
            return await UpstoxService.cancel_order(client_id, access_token, order_id)
        elif broker_upper == "ANGELONE":
            from app.services.angelone_service import AngelOneService
            return await AngelOneService.cancel_order(client_id, access_token, order_id)
        elif broker_upper in ["FIVEPAISA", "5PAISA"]:
            from app.services.fivepaisa_service import FivePaisaService
            return await FivePaisaService.cancel_order(client_id, access_token, order_id)
        elif broker_upper == "ZEBU":
            from app.services.zebu_service import ZebuService
            return await ZebuService.cancel_order(client_id, access_token, order_id)
        elif broker_upper == "FYERS":
            from app.services.fyers_service import FyersService
            return await FyersService.cancel_order(client_id, access_token, order_id)
        elif broker_upper == "KOTAKNEO":
            from app.services.kotakneo_service import KotakNeoService
            return await KotakNeoService.cancel_order(client_id, access_token, order_id)

        return {"success": True, "message": "Order cancelled successfully."}

    @classmethod
    async def exit_all_positions(
        cls, broker_name: str, client_id: str, access_token: str
    ) -> Dict[str, Any]:
        """
        Exits all active positions and cancels all open orders at the broker natively.
        """
        cls.clear_cache(client_id)

        broker_upper = broker_name.upper()
        if broker_upper == "DHAN":
            from app.services.dhan_service import DhanService
            return await DhanService.exit_all_positions(client_id, access_token)
        elif broker_upper == "ZERODHA":
            from app.services.zerodha_service import ZerodhaService
            return await ZerodhaService.exit_all_positions(client_id, access_token)
        elif broker_upper == "ANGELONE":
            from app.services.angelone_service import AngelOneService
            return await AngelOneService.exit_all_positions(client_id, access_token)
        elif broker_upper in ["FIVEPAISA", "5PAISA"]:
            from app.services.fivepaisa_service import FivePaisaService
            return await FivePaisaService.exit_all_positions(client_id, access_token)
        elif broker_upper == "ZEBU":
            from app.services.zebu_service import ZebuService
            return await ZebuService.exit_all_positions(client_id, access_token)
        elif broker_upper == "FYERS":
            from app.services.fyers_service import FyersService
            return await FyersService.exit_all_positions(client_id, access_token)
        elif broker_upper == "KOTAKNEO":
            from app.services.kotakneo_service import KotakNeoService
            return await KotakNeoService.exit_all_positions(client_id, access_token)

        return {"success": False, "message": "Native exit-all not supported by this broker."}

    @classmethod
    async def execute_order(
        cls,
        broker_name: str,
        client_id: str,
        access_token: str,
        order_data: Dict[str, Any],
    ) -> Dict[str, Any]:
        """
        Routes purchase/sell orders to target stock broker APIs.
        """
        cls.clear_cache(client_id)
        broker_upper = broker_name.upper()

        start_time = time.perf_counter()
        success = False
        reason = "unknown"
        res = None
        try:
            if broker_upper == "DHAN":
                from app.services.dhan_service import DhanService
                res = await DhanService.execute_order(client_id, access_token, order_data)
            elif broker_upper == "ZERODHA":
                from app.services.zerodha_service import ZerodhaService
                res = await ZerodhaService.execute_order(client_id, access_token, order_data)
            elif broker_upper == "UPSTOX":
                from app.services.upstox_service import UpstoxService
                res = await UpstoxService.execute_order(client_id, access_token, order_data)
            elif broker_upper == "ANGELONE":
                from app.services.angelone_service import AngelOneService
                res = await AngelOneService.execute_order(client_id, access_token, order_data)
            elif broker_upper in ["FIVEPAISA", "5PAISA"]:
                from app.services.fivepaisa_service import FivePaisaService
                res = await FivePaisaService.execute_order(client_id, access_token, order_data)
            elif broker_upper == "ZEBU":
                from app.services.zebu_service import ZebuService
                res = await ZebuService.execute_order(client_id, access_token, order_data)
            elif broker_upper == "FYERS":
                from app.services.fyers_service import FyersService
                res = await FyersService.execute_order(client_id, access_token, order_data)
            elif broker_upper == "KOTAKNEO":
                from app.services.kotakneo_service import KotakNeoService
                res = await KotakNeoService.execute_order(client_id, access_token, order_data)
            else:
                raise BrokerGatewayException(
                    f"Live order placement not available for broker: {broker_name}.",
                    status_code=400,
                )
            success = res and res.get("success", False)
            if not success:
                reason = res.get("message", "Order failed") if res else "Order failed"
            return res
        except Exception as e:
            reason = str(e)
            raise e
        finally:
            duration_ms = (time.perf_counter() - start_time) * 1000.0
            try:
                from app.core.monitoring import (
                    ORDERS_EXECUTED_TOTAL,
                    ORDERS_FAILED_TOTAL,
                    ORDER_LATENCY_MS,
                    BROKER_LATENCY_MS,
                    PROMETHEUS_AVAILABLE
                )
                from app.core.config import settings
                if settings.ENABLE_PROMETHEUS and PROMETHEUS_AVAILABLE:
                    if ORDER_LATENCY_MS:
                        ORDER_LATENCY_MS.labels(broker=broker_upper).observe(duration_ms)
                    if BROKER_LATENCY_MS:
                        BROKER_LATENCY_MS.labels(broker=broker_upper, operation="ExecuteOrder").observe(duration_ms)
                    
                    if success:
                        if ORDERS_EXECUTED_TOTAL:
                            ORDERS_EXECUTED_TOTAL.labels(broker=broker_upper).inc()
                    else:
                        if ORDERS_FAILED_TOTAL:
                            clean_reason = reason[:50]
                            ORDERS_FAILED_TOTAL.labels(broker=broker_upper, reason=clean_reason).inc()
            except Exception:
                pass

    @classmethod
    async def bulk_fetch_prices(
        cls,
        broker_name: str,
        client_id: str,
        access_token: str,
        symbols_info: List[Any],
        bind_ip: str = None,
    ) -> Dict[str, float]:
        """
        Delegates bulk fetching quote prices to target broker services.
        """
        broker_upper = broker_name.upper()
        if broker_upper == "DHAN":
            from app.services.dhan_service import DhanService
            return await DhanService.bulk_fetch_prices(
                client_id=client_id,
                access_token=access_token,
                symbols_info=symbols_info,
                bind_ip=bind_ip
            )
        elif broker_upper == "ZERODHA":
            from app.services.zerodha_service import ZerodhaService
            return await ZerodhaService.bulk_fetch_prices(
                client_id=client_id,
                access_token=access_token,
                symbols_info=symbols_info
            )
        elif broker_upper == "ANGELONE":
            from app.services.angelone_service import AngelOneService
            return await AngelOneService.bulk_fetch_prices(
                client_id=client_id,
                access_token=access_token,
                symbols_info=symbols_info
            )
        elif broker_upper == "UPSTOX":
            from app.services.upstox_service import UpstoxService
            return await UpstoxService.bulk_fetch_prices(
                client_id=client_id,
                access_token=access_token,
                symbols_info=symbols_info
            )
        elif broker_upper == "ZEBU":
            from app.services.zebu_service import ZebuService
            return await ZebuService.bulk_fetch_prices(
                client_id=client_id,
                access_token=access_token,
                symbols_info=symbols_info
            )
        return {}

    @classmethod
    async def resolve_zebu_security_id(
        cls, symbol: str, exchange: str, access_token: str, client_id: str
    ) -> str:
        from app.services.zebu_service import ZebuService
        return await ZebuService.resolve_zebu_security_id(
            symbol, exchange, access_token, client_id
        )

    @classmethod
    async def resolve_zebu_symbol_and_token(
        cls, symbol: str, exchange: str, access_token: str, client_id: str, db: Any
    ) -> tuple[str, str]:
        from app.services.zebu_service import ZebuService
        return await ZebuService.resolve_zebu_symbol_and_token(
            symbol, exchange, access_token, client_id, db
        )

    @classmethod
    async def resolve_security_id(
        cls,
        broker_name: str,
        symbol: str,
        exchange: str,
        access_token: str,
        client_id: str,
        db: Any = None,
    ) -> str:
        """
        Unified resolver for broker security IDs/instrument tokens.
        """
        broker_upper = str(broker_name).upper().strip()
        try:
            if broker_upper == "DHAN":
                from app.services.dhan_service import DhanService
                return await DhanService.resolve_dhan_security_id(symbol, access_token, client_id)
            elif broker_upper == "ZEBU":
                from app.services.zebu_service import ZebuService
                _, sec_id = await ZebuService.resolve_zebu_symbol_and_token(
                    symbol, exchange, access_token, client_id, db
                )
                return sec_id
            elif broker_upper == "ZERODHA":
                from app.services.zerodha_service import ZerodhaService
                return await ZerodhaService.resolve_zerodha_instrument_token(symbol)
            elif broker_upper == "UPSTOX":
                from app.services.upstox_service import UpstoxService
                token, _, _ = await UpstoxService.resolve_instrument_token(symbol, access_token)
                return token
            elif broker_upper == "ANGELONE":
                from app.services.angelone_instruments import AngelOneInstrumentManager
                t, _, _, _ = await AngelOneInstrumentManager.resolve_symbol_to_token_and_lot(symbol)
                return t
            elif broker_upper in ["FIVEPAISA", "5PAISA"]:
                from app.services.fivepaisa_service import FivePaisaService
                scrip_code, _, _, _ = await FivePaisaService.resolve_fivepaisa_scrip_code(symbol)
                return scrip_code
            elif broker_upper == "KOTAKNEO":
                from app.services.kotakneo_instruments import KotakNeoInstrumentManager
                is_option = any(term in symbol.upper() for term in [" CE", " PE"])
                exchange_segment = "nse_fo" if is_option else "nse_cm"
                if exchange and exchange.upper() == "BSE":
                    exchange_segment = "bse_cm"
                return KotakNeoInstrumentManager.resolve_kotakneo_token(exchange_segment, symbol)
            elif broker_upper == "FYERS":
                return symbol
        except Exception as e:
            logger.error(f"[resolve_security_id] Error resolving for {broker_name} {symbol}: {e}")
        return None


DefinitionName = "Broker Gateway Adapter"

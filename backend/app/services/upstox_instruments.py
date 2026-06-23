import logging
from sqlalchemy import select, text
from app.db.session import async_session_maker
from app.db.models import UpstoxInstrument, DhanInstrument

logger = logging.getLogger("app.services.upstox_instruments")

class UpstoxInstrumentManager:
    _is_syncing = False

    @classmethod
    async def sync_instruments_background(cls):
        """Asynchronously synchronizes Upstox instruments by copying from Dhan database master."""
        if cls._is_syncing:
            return
        cls._is_syncing = True
        
        try:
            import asyncio
            from app.services.dhan_instruments import DhanInstrumentManager
            
            # Wait for DhanInstrumentManager to complete synchronization
            while not DhanInstrumentManager._sync_completed:
                await asyncio.sleep(1)

            async with async_session_maker() as session:
                # Check if dhan_instruments has any records to copy
                q_dhan_count = select(text("count(*)")).select_from(DhanInstrument)
                res_dhan = await session.execute(q_dhan_count)
                dhan_count = res_dhan.scalar() or 0
                
                if dhan_count == 0:
                    logger.warning("[UPSTOX_INSTRUMENTS] dhan_instruments table is empty. Cannot copy.")
                    cls._is_syncing = False
                    return
                
                # Truncate and copy from dhan_instruments
                logger.info(f"[UPSTOX_INSTRUMENTS] Synchronizing {dhan_count} instruments from dhan_instruments master...")
                await session.execute(text("DELETE FROM upstox_instruments"))
                await session.execute(
                    text("INSERT INTO upstox_instruments (security_id, exchange, trading_symbol, symbol_name, lot_size, instrument_type, expiry_date) "
                         "SELECT security_id, exchange, trading_symbol, symbol_name, lot_size, instrument_type, expiry_date FROM dhan_instruments")
                )
                await session.commit()
                logger.info(f"[UPSTOX_INSTRUMENTS] Successfully synchronized {dhan_count} instruments.")
        except Exception as e:
            logger.error(f"[UPSTOX_INSTRUMENTS] Error occurred during CSV background sync: {e}")
        finally:
            cls._is_syncing = False

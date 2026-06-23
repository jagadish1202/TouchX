import { useEffect, useRef } from 'react';

export function useTerminalSounds(orders, positions) {
  const isInitialOrdersLoadedRef = useRef(false);
  const playedCompletedOrderIdsRef = useRef(new Set());

  const isInitialPositionsLoadedRef = useRef(false);
  const activePositionIdsRef = useRef(new Set());

  const playOrderExecutionSound = () => {
    try {
      const audio = new Audio('/order_execute.mp3');
      audio.volume = 1.0; // Customize volume (0.0 to 1.0)
      audio.play();
    } catch (e) {
      console.warn('Failed to play order execution sound:', e);
    }
  };

  const playPositionCloseSound = () => {
    try {
      const audio = new Audio('/position_close.mp3');
      audio.volume = 1.0; // Customize volume (0.0 to 1.0)
      audio.play();
    } catch (e) {
      console.warn('Failed to play position close sound:', e);
    }
  };

  // Monitor orders for execution sound
  useEffect(() => {
    if (!orders || orders.length === 0) return;

    if (!isInitialOrdersLoadedRef.current) {
      orders.forEach(o => {
        if (o.status === 'COMPLETE') {
          playedCompletedOrderIdsRef.current.add(o.id);
        }
      });
      isInitialOrdersLoadedRef.current = true;
      return;
    }

    let hasNewCompletion = false;
    orders.forEach(o => {
      if (o.status === 'COMPLETE') {
        if (!playedCompletedOrderIdsRef.current.has(o.id)) {
          playedCompletedOrderIdsRef.current.add(o.id);
          hasNewCompletion = true;
        }
      }
    });

    if (hasNewCompletion) {
      playOrderExecutionSound();
    }
  }, [orders]);

  // Monitor positions for closure sound
  useEffect(() => {
    if (!positions) return;

    const currentActiveIds = new Set(
      positions
        .filter(p => p.qty && Number(p.qty) !== 0)
        .map(p => p.id)
    );

    if (!isInitialPositionsLoadedRef.current) {
      activePositionIdsRef.current = currentActiveIds;
      isInitialPositionsLoadedRef.current = true;
      return;
    }

    let hasClosedPosition = false;
    activePositionIdsRef.current.forEach(id => {
      if (!currentActiveIds.has(id)) {
        hasClosedPosition = true;
      }
    });

    activePositionIdsRef.current = currentActiveIds;

    if (hasClosedPosition) {
      playPositionCloseSound();
    }
  }, [positions]);
}

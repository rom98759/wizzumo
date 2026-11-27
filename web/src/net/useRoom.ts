import { useEffect, useRef, useState } from 'react';
import type { CloseReason, HostView, PlayerView } from '../../../shared/protocol.ts';
import type { KClient } from './client.ts';

export type RoomState<V> = { view: V | null; closed: CloseReason | null; connected: boolean };

/**
 * Follows the room's views. `onConnect` runs on every (re)connection: the server forgets a socket's role
 * when it drops, so the caller re-attaches there.
 */
export function useRoom<V extends HostView | PlayerView>(socket: KClient | null, onConnect: () => void): RoomState<V> & { reset(): void } {
  const [view, setView] = useState<V | null>(null);
  const [closed, setClosed] = useState<CloseReason | null>(null);
  const [connected, setConnected] = useState(socket?.connected ?? false);
  const onConnectRef = useRef(onConnect);
  onConnectRef.current = onConnect;

  useEffect(() => {
    if (!socket) return;
    const handleView = (v: HostView | PlayerView) => setView(v as V);
    const handleClosed = ({ reason }: { reason: CloseReason }) => setClosed(reason);
    const up = () => {
      setConnected(true);
      onConnectRef.current();
    };
    const down = () => setConnected(false);
    socket.on('view', handleView);
    socket.on('closed', handleClosed);
    socket.on('connect', up);
    socket.on('disconnect', down);
    if (socket.connected) up();
    return () => {
      socket.off('view', handleView);
      socket.off('closed', handleClosed);
      socket.off('connect', up);
      socket.off('disconnect', down);
    };
  }, [socket]);

  return {
    view,
    closed,
    connected,
    reset: () => {
      setView(null);
      setClosed(null);
    },
  };
}

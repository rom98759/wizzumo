import { createContext } from 'react';

/**
 * On the TV the countdown sits in the control bar at the very bottom, between the icons and « Suivant »,
 * rather than in a row of its own above it. Without a bar (editor, preview) it is drawn in the same band.
 */
export const TimerSlot = createContext<HTMLElement | null>(null);

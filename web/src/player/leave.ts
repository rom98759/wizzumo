import { createContext } from 'react';

/** Set while the player may quit from the footer (never while choosing an answer: a stray tap must not cost a question). */
export const LeaveContext = createContext<(() => void) | null>(null);

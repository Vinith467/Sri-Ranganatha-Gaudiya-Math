import { createContext, useContext } from 'react';

export const LiveTrackerContext = createContext(null);

export function useLiveTracker() {
  const ctx = useContext(LiveTrackerContext);
  if (!ctx) {
    throw new Error('useLiveTracker must be used within a LiveTrackerProvider');
  }
  return ctx;
}

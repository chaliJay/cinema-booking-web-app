// src/checkoutTimer.js
// Keeps the 15-minute booking session in sessionStorage so it survives page changes and refreshes.

const KEY = "rioCheckoutTimer";
export const SESSION_MS = 15 * 60 * 1000; // 15 minutes

function read() {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) || "null");
  } catch {
    return null;
  }
}

// deadline (ms) of the running session for this show, or null
export function getDeadline(showId) {
  const t = read();
  return t && t.showId === showId ? t.deadline : null;
}

// starts the timer once; calling it again keeps the same deadline
export function startTimer(showId) {
  const existing = getDeadline(showId);
  if (existing) return existing;
  const deadline = Date.now() + SESSION_MS;
  sessionStorage.setItem(KEY, JSON.stringify({ showId, deadline }));
  return deadline;
}

// call this when the payment succeeded, or when the customer starts over
export function clearTimer() {
  sessionStorage.removeItem(KEY);
}
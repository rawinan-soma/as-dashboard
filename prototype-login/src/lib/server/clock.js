// PROTOTYPE: fake clock so 8h / 7d / 72h / 15m can be tested without waiting.
let offsetMs = 0;
export const now = () => Date.now() + offsetMs;
export const advance = (ms) => (offsetMs += ms);
export const resetClock = () => (offsetMs = 0);

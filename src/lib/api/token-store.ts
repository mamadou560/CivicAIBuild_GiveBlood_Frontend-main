export const TOKEN_STORAGE_KEY = "giveblood.donor.token";
const STORAGE_KEY = TOKEN_STORAGE_KEY;

let inMemoryToken: string | null = null;
let listeners: Array<(token: string | null) => void> = [];

function readFromSession(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeToSession(token: string | null) {
  if (typeof window === "undefined") return;
  try {
    if (token) {
      window.sessionStorage.setItem(STORAGE_KEY, token);
    } else {
      window.sessionStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    /* storage unavailable (e.g. SSR or private mode) */
  }
}

export function getToken(): string | null {
  if (inMemoryToken) return inMemoryToken;
  const fromSession = readFromSession();
  if (fromSession) inMemoryToken = fromSession;
  return inMemoryToken;
}

export function setToken(token: string | null): void {
  inMemoryToken = token;
  writeToSession(token);
  for (const listener of listeners) listener(token);
}

export function subscribeToToken(listener: (token: string | null) => void): () => void {
  listeners.push(listener);
  return () => {
    listeners = listeners.filter((l) => l !== listener);
  };
}

import { generatePersonaState } from "@/demo/generator";

const STORAGE_PREFIX = "kinesis:demo:v1";
const SESSION_KEY = `${STORAGE_PREFIX}:session`;

function personaKey(username) {
  return `${STORAGE_PREFIX}:persona:${String(username).toLowerCase()}`;
}

export function loadPersonaState(username) {
  if (!username) return null;
  const key = personaKey(username);
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.username && Array.isArray(parsed.sleepSessions)) {
        return parsed;
      }
    }
  } catch {
    // Fall through to clean regeneration
  }

  const fresh = generatePersonaState(username);
  if (fresh) savePersonaState(username, fresh);
  return fresh;
}

export function savePersonaState(username, state) {
  if (!username || !state) return;
  try {
    localStorage.setItem(personaKey(username), JSON.stringify(state));
  } catch (err) {
    console.warn("[DemoStorage] Could not persist demo state:", err);
  }
}

export function resetPersonaState(username) {
  if (!username) return null;
  const fresh = generatePersonaState(username);
  if (fresh) savePersonaState(username, fresh);
  return fresh;
}

export function getDemoSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function setDemoSession(username) {
  if (!username) return;
  try {
    localStorage.setItem(
      SESSION_KEY,
      JSON.stringify({ username, signedInAt: Date.now() }),
    );
  } catch {
    // Ignore storage errors
  }
}

export function clearDemoSession() {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore storage errors
  }
}

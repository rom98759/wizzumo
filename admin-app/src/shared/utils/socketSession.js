const PREFIX = 'kahoot-local:session:';

// sessionStorage (pas localStorage) : survit à un refresh de l'onglet mais pas
// à sa fermeture, ce qui correspond à la durée de vie voulue d'une partie.
export function saveSession(role, data) {
  sessionStorage.setItem(PREFIX + role, JSON.stringify(data));
}

export function loadSession(role) {
  const raw = sessionStorage.getItem(PREFIX + role);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function clearSession(role) {
  sessionStorage.removeItem(PREFIX + role);
}

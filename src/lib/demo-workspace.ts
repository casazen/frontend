// Session storage is tab-local. Only send a choice after checking the server's list.
const key = 'cz-workspace';
let active: string | undefined;

export function currentDemoWorkspace() {
  return active;
}

export function savedWorkspace() {
  try { return sessionStorage.getItem(key); } catch { return null; }
}

export function selectWorkspace(choice?: { id: string; primary: boolean }) {
  active = choice && !choice.primary ? choice.id : undefined;
  try {
    if (choice) sessionStorage.setItem(key, choice.id);
    else sessionStorage.removeItem(key);
  } catch { /* The choice remains valid until reload. */ }
}

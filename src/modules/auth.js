const SESSION_KEY = "unilibrary.session.v1";

export const ROLE_PERMISSIONS = {
  super_admin: ["view_dashboard", "manage_attendance", "manage_books", "manage_users", "manage_settings", "manage_admins"],
  admin: ["view_dashboard", "manage_attendance", "manage_books", "manage_users", "manage_settings"]
};

export function login(username, password, admins) {
  const admin = admins.find((item) => item.username === username && item.password === password && item.status === "Active");
  if (!admin) return null;
  const session = { id: admin.id, username: admin.username, role: admin.role, name: admin.name };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

export function logout() {
  localStorage.removeItem(SESSION_KEY);
}

export function getSession() {
  const raw = localStorage.getItem(SESSION_KEY);
  return raw ? JSON.parse(raw) : null;
}

export function hasPermission(session, permission) {
  if (!permission) return true;
  if (!session) return false;
  return (ROLE_PERMISSIONS[session.role] || []).includes(permission);
}

export function canCreateAdmin(session) {
  return hasPermission(session, "manage_admins");
}

export const qs = (selector, scope = document) => scope.querySelector(selector);
export const qsa = (selector, scope = document) => [...scope.querySelectorAll(selector)];

export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

export function badge(label, className = "badge-gray") {
  return `<span class="badge ${className}">${escapeHtml(label)}</span>`;
}

export function typeBadge(type) {
  return badge(type, `type-${String(type).toLowerCase()}`);
}

export function showToast(message) {
  qs("#toastMsg").textContent = message;
  const toast = qs("#toast");
  toast.classList.add("show");
  window.clearTimeout(showToast.timeout);
  showToast.timeout = window.setTimeout(() => toast.classList.remove("show"), 2800);
}

export function openModal(id) {
  qs(`#${id}`).classList.add("open");
}

export function closeModal(modal) {
  modal.classList.remove("open");
  const form = modal.querySelector("form");
  if (form) form.reset();
}

export function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export function timeNow() {
  return new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
}

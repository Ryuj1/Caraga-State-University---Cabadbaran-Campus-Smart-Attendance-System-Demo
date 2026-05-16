import { loadLibraryData, databaseAdapter, STORAGE_KEY } from "./storage.js";
import { canCreateAdmin, getSession, hasPermission, login, logout } from "./auth.js";
import { badge, closeModal, escapeHtml, openModal, qs, qsa, showToast, timeNow, todayIso, typeBadge } from "./ui.js";

let data;
let session;
let currentPage = "dashboard";
let pendingFaceUserId = null;
let lastDataSnapshot = "";
const charts = {};

init();

async function init() {
  data = await loadLibraryData();
  lastDataSnapshot = localStorage.getItem(STORAGE_KEY) || JSON.stringify(data);
  session = getSession();
  bindEvents();
  applyAuthState();
  renderAll();
  startLiveDataSync();
}

function bindEvents() {
  qs("#loginForm").addEventListener("submit", handleLogin);
  qs("#registerForm").addEventListener("submit", handleRegister);
  qsa("[data-auth-tab]").forEach((button) => button.addEventListener("click", () => setAuthTab(button.dataset.authTab)));
  qs("#logoutBtn").addEventListener("click", () => {
    logout();
    session = null;
    applyAuthState();
  });
  qs("#sidebarNav").addEventListener("click", (event) => {
    const button = event.target.closest("[data-page]");
    if (button) navigate(button.dataset.page);
  });
  qsa("[data-open-modal]").forEach((button) => button.addEventListener("click", () => openModal(button.dataset.openModal)));
  qsa("[data-close-modal]").forEach((button) => button.addEventListener("click", () => closeModal(button.closest(".modal-overlay"))));
  qsa(".modal-overlay").forEach((overlay) => overlay.addEventListener("click", (event) => {
    if (event.target === overlay) closeModal(overlay);
  }));
  qs("#attendanceSearch").addEventListener("input", renderAttendance);
  qs("#attendanceTypeFilter").addEventListener("change", renderAttendance);
  qs("#bookSearch").addEventListener("input", renderBooks);
  qs("#userSearch").addEventListener("input", renderUsers);
  qs("#userTypeFilter").addEventListener("change", renderUsers);
  qs("#exportAttendanceBtn").addEventListener("click", exportAttendance);
  qs("#bookForm").addEventListener("submit", addBook);
  qs("#userForm").addEventListener("submit", addUser);
  qs("#usersTbody").addEventListener("click", handleUserAction);
  qs("#facePhotoInput").addEventListener("change", enrollExistingUserFace);
  qs("#adminForm").addEventListener("submit", addAdmin);
  qs("#saveSettingsBtn").addEventListener("click", saveSettings);
  qs("#adminsTbody").addEventListener("click", handleAdminAction);
}

function handleLogin(event) {
  event.preventDefault();
  const username = qs("#loginUsername").value.trim();
  const password = qs("#loginPassword").value;
  const nextSession = login(username, password, data.admins);
  if (!nextSession) {
    qs("#loginMessage").textContent = "Invalid admin username or password.";
    return;
  }
  session = nextSession;
  qs("#loginForm").reset();
  qs("#loginMessage").textContent = "";
  applyAuthState();
  renderAll();
}

async function handleRegister(event) {
  event.preventDefault();
  const form = new FormData(event.target);
  const username = form.get("username").trim();
  if (data.admins.some((admin) => admin.username === username)) {
    qs("#registerMessage").textContent = "That username is already registered or waiting for approval.";
    return;
  }
  data.admins.push({
    id: `ADM-${String(data.admins.length + 1).padStart(3, "0")}`,
    name: form.get("name").trim(),
    username,
    password: form.get("password"),
    role: "admin",
    status: "Pending",
    createdAt: todayIso()
  });
  await persist();
  event.target.reset();
  qs("#registerMessage").textContent = "Registration submitted. A super admin must approve it before login.";
  showToast("Admin registration request submitted.");
}

function setAuthTab(tabName) {
  qsa("[data-auth-tab]").forEach((button) => button.classList.toggle("active", button.dataset.authTab === tabName));
  qs("#loginForm").classList.toggle("is-hidden", tabName !== "login");
  qs("#registerForm").classList.toggle("is-hidden", tabName !== "register");
  qs("#loginMessage").textContent = "";
  qs("#registerMessage").textContent = "";
}

function applyAuthState() {
  qs("#authScreen").classList.toggle("is-hidden", Boolean(session));
  qs("#adminApp").classList.toggle("is-hidden", !session);
  if (!session) return;

  qs("#currentAdminName").textContent = session.name;
  qs("#currentAdminRole").textContent = session.role === "super_admin" ? "Super Admin" : "Admin";
  qs("#userAvatar").textContent = session.name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();
  qsa("[data-permission]").forEach((element) => {
    element.classList.toggle("is-hidden", !hasPermission(session, element.dataset.permission));
  });
  if (currentPage === "admins" && !hasPermission(session, "manage_admins")) navigate("dashboard");
}

function navigate(page) {
  const target = qs(`#page-${page}`);
  if (!target || !hasPermission(session, target.dataset.permission)) {
    showToast("You do not have permission to open that page.");
    return;
  }
  currentPage = page;
  qsa(".nav-item").forEach((item) => item.classList.toggle("active", item.dataset.page === page));
  qsa(".page").forEach((item) => item.classList.toggle("active", item.id === `page-${page}`));
  renderAll();
}

function renderAll() {
  renderSettings();
  renderCounters();
  renderRecentEntries();
  renderAttendance();
  renderBooks();
  renderUsers();
  renderAdmins();
  renderCharts();
}

function renderCounters() {
  const inside = data.attendance.filter((row) => row.status === "Inside").length;
  const borrowed = data.books.reduce((sum, book) => sum + Number(book.borrowed || 0), 0);
  const copies = data.books.reduce((sum, book) => sum + Number(book.copies || 0), 0);
  const userCounts = countBy(data.users, "type");

  setText("#dashTotalUsers", data.users.length);
  setText("#dashInside", inside);
  setText("#dashTotalBooks", copies);
  setText("#dashBorrowed", borrowed);
  setText("#attTotal", data.attendance.length);
  setText("#attInside", inside);
  setText("#attManual", data.attendance.filter((row) => row.source === "manual").length);
  setText("#booksTotal", copies);
  setText("#booksBorrowed", borrowed);
  setText("#booksAvailable", copies - borrowed);
  setText("#usersStudents", userCounts.Student || 0);
  setText("#usersFaculty", userCounts.Faculty || 0);
  setText("#usersVisitors", userCounts.Visitor || 0);
}

function renderRecentEntries() {
  qs("#recentEntriesTbody").innerHTML = data.attendance.slice(0, 5).map((row) => `
    <tr>
      <td>${escapeHtml(row.id)}</td>
      <td>${escapeHtml(row.name)}</td>
      <td>${typeBadge(row.type)}</td>
      <td>${escapeHtml(row.timeIn)}</td>
      <td>${badge(row.status, row.status === "Inside" ? "inside-badge" : "out-badge")}</td>
    </tr>
  `).join("");
}

function renderAttendance() {
  const search = qs("#attendanceSearch").value.toLowerCase();
  const type = qs("#attendanceTypeFilter").value;
  const rows = data.attendance.filter((row) => {
    const matchesSearch = row.name.toLowerCase().includes(search) || row.id.toLowerCase().includes(search);
    const matchesType = type === "all" || row.type === type;
    return matchesSearch && matchesType;
  });
  qs("#attendanceTbody").innerHTML = rows.map((row) => `
    <tr>
      <td>${escapeHtml(row.id)}</td>
      <td>${escapeHtml(row.name)}</td>
      <td>${typeBadge(row.type)}</td>
      <td>${escapeHtml(row.date)}</td>
      <td>${badge(row.timeIn, "badge-green")}</td>
      <td>${row.timeOut ? badge(row.timeOut, "badge-red") : badge("Still Inside", "inside-badge")}</td>
      <td>${badge(row.status, row.status === "Inside" ? "inside-badge" : "out-badge")}</td>
    </tr>
  `).join("");
  qs("#attendanceCount").textContent = `Showing ${rows.length} record${rows.length === 1 ? "" : "s"}`;
}

function renderBooks() {
  const search = qs("#bookSearch").value.toLowerCase();
  const rows = data.books.filter((book) => [book.isbn, book.title, book.author, book.category].join(" ").toLowerCase().includes(search));
  qs("#booksTbody").innerHTML = rows.map((book) => {
    const available = Number(book.copies) - Number(book.borrowed);
    const status = available === 0 ? badge("All Borrowed", "badge-red") : book.borrowed > 0 ? badge(`${book.borrowed} Borrowed`, "badge-amber") : badge("Available", "badge-green");
    return `
      <tr>
        <td>${escapeHtml(book.isbn)}</td>
        <td>${escapeHtml(book.title)}</td>
        <td>${escapeHtml(book.author)}</td>
        <td>${badge(book.category, book.category === "Engineering" ? "badge-purple" : book.category === "Social Science" ? "badge-gray" : "badge-blue")}</td>
        <td>${book.copies}</td>
        <td>${status}</td>
        <td><div class="action-btns"><button class="act-btn" disabled>Edit</button><button class="act-btn danger" disabled>Delete</button></div></td>
      </tr>`;
  }).join("");
}

function renderUsers() {
  const search = qs("#userSearch").value.toLowerCase();
  const type = qs("#userTypeFilter").value;
  const rows = data.users.filter((user) => {
    const matchesSearch = [user.id, user.name, user.email].join(" ").toLowerCase().includes(search);
    const matchesType = type === "all" || user.type === type;
    return matchesSearch && matchesType;
  });
  qs("#usersTbody").innerHTML = rows.map((user) => `
    <tr>
      <td>${escapeHtml(user.id)}</td>
      <td>${escapeHtml(user.name)}</td>
      <td>${typeBadge(user.type)}</td>
      <td>${escapeHtml(user.email)}</td>
      <td>${escapeHtml(user.registered)}</td>
      <td>${badge(user.status, user.status === "Active" ? "badge-green" : "badge-amber")}</td>
      <td>
        <div class="action-btns">
          ${user.faceEnrolled && user.facePhoto ? badge("Photo Registered", "badge-green") : `<button class="act-btn" data-user-action="enroll-face" data-user-id="${escapeHtml(user.id)}">Upload ID/Photo</button>`}
          ${user.faceEnrolled ? `<button class="act-btn danger" data-user-action="remove-face" data-user-id="${escapeHtml(user.id)}">Remove Face</button>` : ""}
        </div>
      </td>
    </tr>
  `).join("");
}

function renderAdmins() {
  if (!qs("#adminsTbody")) return;
  qs("#adminsTbody").innerHTML = data.admins.map((admin) => `
    <tr>
      <td>${escapeHtml(admin.name)}</td>
      <td>${escapeHtml(admin.username)}</td>
      <td>${badge(admin.role === "super_admin" ? "Super Admin" : "Admin", admin.role === "super_admin" ? "badge-purple" : "badge-blue")}</td>
      <td>${badge(admin.status, admin.status === "Active" ? "badge-green" : "badge-gray")}</td>
      <td>${escapeHtml(admin.createdAt)}</td>
      <td>
        <div class="action-btns">
          ${admin.status === "Pending" ? `<button class="act-btn" data-admin-action="approve" data-admin-id="${escapeHtml(admin.id)}">Approve</button>` : ""}
          <button class="act-btn danger" ${admin.role === "super_admin" ? "disabled" : ""} data-admin-action="disable" data-admin-id="${escapeHtml(admin.id)}">Disable</button>
        </div>
      </td>
    </tr>
  `).join("");
}

function renderSettings() {
  qs("#libraryNameInput").value = data.settings.libraryName;
  qs("#institutionInput").value = data.settings.institution;
  qs("#openTimeInput").value = data.settings.openTime;
  qs("#closeTimeInput").value = data.settings.closeTime;
  qs("#manualIdInput").checked = Boolean(data.settings.manualIdEntry);
  qs("#autoTimeoutInput").checked = Boolean(data.settings.autoTimeout);
}

function renderCharts() {
  if (!window.Chart || !session) return;
  const trend = lastSevenDays();
  const byType = ["Student", "Faculty", "Visitor"].map((type) => data.attendance.filter((row) => row.type === type).length);
  createOrUpdateChart("trendChart", "bar", {
    labels: trend.labels,
    datasets: ["Student", "Faculty", "Visitor"].map((type, index) => ({
      label: type,
      data: trend.days.map((date) => data.attendance.filter((row) => row.date === date && row.type === type).length),
      backgroundColor: ["#2563eb", "#16a34a", "#d97706"][index]
    }))
  }, { scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true } } });
  createOrUpdateChart("donutChart", "doughnut", {
    labels: ["Students", "Faculty", "Visitors"],
    datasets: [{ data: byType, backgroundColor: ["#2563eb", "#16a34a", "#d97706"], borderWidth: 0 }]
  }, { cutout: "65%" });
}

function createOrUpdateChart(id, type, chartData, extraOptions = {}) {
  if (charts[id]) {
    charts[id].data = chartData;
    charts[id].update();
    return;
  }
  charts[id] = new Chart(qs(`#${id}`), {
    type,
    data: chartData,
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: "bottom" } }, ...extraOptions }
  });
}

async function addBook(event) {
  event.preventDefault();
  const form = new FormData(event.target);
  data.books.push({
    isbn: form.get("isbn").trim(),
    title: form.get("title").trim(),
    author: form.get("author").trim(),
    category: form.get("category"),
    copies: Number(form.get("copies")),
    borrowed: 0
  });
  await persist();
  closeModal(qs("#bookModal"));
  renderAll();
  showToast("Book added.");
}

async function addUser(event) {
  event.preventDefault();
  const form = new FormData(event.target);
  const facePhotoFile = form.get("facePhoto");
  const facePhoto = facePhotoFile?.size ? await readImageAsDataUrl(facePhotoFile) : "";
  data.users.push({
    id: form.get("id").trim(),
    type: form.get("type"),
    name: form.get("name").trim(),
    email: form.get("email").trim(),
    registered: todayIso(),
    status: form.get("type") === "Visitor" ? "Temp" : "Active",
    faceEnrolled: Boolean(facePhoto),
    facePhoto
  });
  await persist();
  closeModal(qs("#userModal"));
  renderAll();
  showToast("User added.");
}

async function handleUserAction(event) {
  const button = event.target.closest("[data-user-action]");
  if (!button) return;
  const user = data.users.find((item) => item.id === button.dataset.userId);
  if (!user) return;
  if (button.dataset.userAction === "enroll-face") {
    pendingFaceUserId = user.id;
    qs("#facePhotoInput").click();
    return;
  }
  if (button.dataset.userAction === "remove-face") {
    user.faceEnrolled = false;
    user.facePhoto = "";
    showToast(`${user.name} face profile removed.`);
  }
  await persist();
  renderUsers();
}

async function enrollExistingUserFace(event) {
  const file = event.target.files?.[0];
  if (!file || !pendingFaceUserId) return;
  const user = data.users.find((item) => item.id === pendingFaceUserId);
  if (!user) return;
  user.facePhoto = await readImageAsDataUrl(file);
  user.faceEnrolled = true;
  pendingFaceUserId = null;
  event.target.value = "";
  await persist();
  renderUsers();
  showToast(`${user.name} ID/photo face profile registered.`);
}

function readImageAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

async function addAdmin(event) {
  event.preventDefault();
  if (!canCreateAdmin(session)) {
    showToast("Only a super admin can create admin accounts.");
    return;
  }
  const form = new FormData(event.target);
  const username = form.get("username").trim();
  if (data.admins.some((admin) => admin.username === username)) {
    showToast("That username is already taken.");
    return;
  }
  data.admins.push({
    id: `ADM-${String(data.admins.length + 1).padStart(3, "0")}`,
    name: form.get("name").trim(),
    username,
    password: form.get("password"),
    role: form.get("role"),
    status: "Active",
    createdAt: todayIso()
  });
  await persist();
  closeModal(qs("#adminModal"));
  renderAdmins();
  showToast("Admin account created.");
}

async function handleAdminAction(event) {
  const button = event.target.closest("[data-admin-action]");
  if (!button) return;
  if (!canCreateAdmin(session)) {
    showToast("Only a super admin can manage admin accounts.");
    return;
  }
  const admin = data.admins.find((item) => item.id === button.dataset.adminId);
  if (!admin) return;
  if (button.dataset.adminAction === "approve") {
    admin.status = "Active";
    showToast("Admin request approved.");
  }
  if (button.dataset.adminAction === "disable" && admin.role !== "super_admin") {
    admin.status = "Disabled";
    showToast("Admin account disabled.");
  }
  await persist();
  renderAdmins();
}

async function saveSettings() {
  data.settings = {
    ...data.settings,
    libraryName: qs("#libraryNameInput").value.trim(),
    institution: qs("#institutionInput").value.trim(),
    openTime: qs("#openTimeInput").value.trim(),
    closeTime: qs("#closeTimeInput").value.trim(),
    kioskOpen: true,
    manualIdEntry: qs("#manualIdInput").checked,
    autoTimeout: qs("#autoTimeoutInput").checked
  };
  await persist();
  renderSettings();
  showToast("Settings saved.");
}

function exportAttendance() {
  const header = ["ID", "Name", "Type", "Date", "Time In", "Time Out", "Status"];
  const rows = data.attendance.map((row) => [row.id, row.name, row.type, row.date, row.timeIn, row.timeOut, row.status]);
  const csv = [header, ...rows].map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "attendance-records.csv";
  anchor.click();
  URL.revokeObjectURL(url);
}

async function persist() {
  await databaseAdapter.save(data);
  lastDataSnapshot = localStorage.getItem(STORAGE_KEY) || JSON.stringify(data);
}

function startLiveDataSync() {
  window.addEventListener("storage", (event) => {
    if (event.key === STORAGE_KEY && event.newValue) {
      syncExternalData(event.newValue);
    }
  });

  window.setInterval(() => {
    const snapshot = localStorage.getItem(STORAGE_KEY);
    if (snapshot && snapshot !== lastDataSnapshot) {
      syncExternalData(snapshot);
    }
  }, 1500);
}

function syncExternalData(snapshot) {
  try {
    const nextData = JSON.parse(snapshot);
    const attendanceChanged = JSON.stringify(nextData.attendance) !== JSON.stringify(data.attendance);
    data = nextData;
    lastDataSnapshot = snapshot;
    renderAll();
    if (attendanceChanged) showToast("Attendance records updated.");
  } catch (error) {
    console.error("Unable to sync latest library data", error);
  }
}

function setText(selector, value) {
  qs(selector).textContent = value;
}

function countBy(rows, key) {
  return rows.reduce((acc, row) => {
    acc[row[key]] = (acc[row[key]] || 0) + 1;
    return acc;
  }, {});
}

function lastSevenDays() {
  const days = [];
  const labels = [];
  for (let index = 6; index >= 0; index -= 1) {
    const date = new Date();
    date.setDate(date.getDate() - index);
    days.push(date.toISOString().slice(0, 10));
    labels.push(date.toLocaleDateString("en-US", { month: "short", day: "numeric" }));
  }
  return { days, labels };
}

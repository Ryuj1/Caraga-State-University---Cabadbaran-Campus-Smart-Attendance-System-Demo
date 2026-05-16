import { loadLibraryData, databaseAdapter } from "./storage.js";
import { recognizeFace, startCamera, stopCamera } from "./facial-recognition.js";
import { escapeHtml, qs, qsa, showToast, timeNow, todayIso } from "./ui.js";

let data;
let kioskMode = "entry";
let visitorType = "Student";
let scanToken = 0;

init();

async function init() {
  data = await loadLibraryData();
  bindEvents();
  renderSettings();
  renderFaceProfiles();
  resetKioskForm();
  updateKioskClock();
  window.setInterval(updateKioskClock, 1000);
}

function bindEvents() {
  qs("#newKioskEntryBtn").addEventListener("click", resetKioskForm);
  qs("#manualBackupForm").addEventListener("submit", recordManualBackupEntry);
  qs("#startCameraBtn").addEventListener("click", handleStartCamera);
  qs("#turnOffCameraBtn").addEventListener("click", turnOffCamera);
  qs("#scanFaceBtn").addEventListener("click", recordFacialAttendance);
  qs("#cancelScanBtn").addEventListener("click", cancelFaceScan);
  qs("#faceProfileSelect").addEventListener("change", renderSelectedFaceReference);
  qsa("[data-kiosk-tab]").forEach((button) => button.addEventListener("click", () => setKioskMode(button)));
  qsa("[data-visitor-type]").forEach((button) => button.addEventListener("click", () => setVisitorType(button)));
}

function renderSettings() {
  qs("#kioskLibraryName").textContent = data.settings.libraryName;
}

function renderFaceProfiles() {
  const profiles = data.users.filter((user) => user.faceEnrolled && user.facePhoto);
  qs("#faceProfileSelect").innerHTML = profiles.length
    ? profiles.map((user) => `<option value="${escapeHtml(user.id)}">${escapeHtml(user.name)} - ${escapeHtml(user.id)}</option>`).join("")
    : `<option value="">No face profiles registered</option>`;
  renderSelectedFaceReference();
}

function renderSelectedFaceReference() {
  const selected = data.users.find((user) => user.id === qs("#faceProfileSelect").value);
  qs("#faceReference").innerHTML = selected?.facePhoto
    ? `<img src="${escapeHtml(selected.facePhoto)}" alt=""><span>Reference photo: ${escapeHtml(selected.name)}</span>`
    : `<i class="ti ti-photo"></i><span>No reference photo selected</span>`;
}

function setKioskMode(button) {
  kioskMode = button.dataset.kioskTab;
  qsa("[data-kiosk-tab]").forEach((item) => item.classList.toggle("active", item === button));
  qs("#kioskButtonLabel").textContent = kioskMode === "entry" ? "Record Backup Entry" : "Record Backup Exit";
  qs("#faceButtonLabel").textContent = kioskMode === "entry" ? "Scan Face for Entry" : "Scan Face for Exit";
}

function setVisitorType(button) {
  visitorType = button.dataset.visitorType;
  qsa("[data-visitor-type]").forEach((item) => item.classList.toggle("active", item === button));
}

async function handleStartCamera() {
  try {
    await startCamera(qs("#faceVideo"));
    qs(".camera-frame").classList.add("camera-on");
    qs("#startCameraBtn").classList.add("is-hidden");
    qs("#turnOffCameraBtn").classList.remove("is-hidden");
    qs("#faceStatus").textContent = "Camera active. Ready to scan.";
  } catch (error) {
    qs("#faceStatus").textContent = error.message;
    showToast("Camera unavailable. Use manual backup attendance.");
  }
}

function turnOffCamera() {
  stopCamera(qs("#faceVideo"));
  cancelFaceScan();
  qs(".camera-frame").classList.remove("camera-on", "scanning");
  qs("#startCameraBtn").classList.remove("is-hidden");
  qs("#turnOffCameraBtn").classList.add("is-hidden");
  qs("#faceStatus").textContent = "Camera turned off.";
}

async function recordFacialAttendance() {
  const profileId = qs("#faceProfileSelect").value;
  if (!profileId) {
    qs("#faceStatus").textContent = "No ID/photo face profiles are registered yet. Upload a picture from the admin Manage Users page.";
    return;
  }
  const activeToken = ++scanToken;
  const cameraFrame = qs(".camera-frame");
  cameraFrame.classList.add("scanning");
  qs("#cancelScanBtn").classList.remove("is-hidden");
  qs("#scanFaceBtn").disabled = true;
  qs("#faceStatus").textContent = "Scanning face...";
  const result = await recognizeFace(profileId, data.users);
  if (activeToken !== scanToken) return;
  cameraFrame.classList.remove("scanning");
  qs("#cancelScanBtn").classList.add("is-hidden");
  qs("#scanFaceBtn").disabled = false;
  if (!result.matched) {
    qs("#faceStatus").textContent = result.reason;
    showToast("Face not recognized. Manual backup is available.");
    return;
  }
  await recordAttendanceForPerson(result.user, "facial", result.confidence);
}

function cancelFaceScan() {
  scanToken += 1;
  qs(".camera-frame").classList.remove("scanning");
  qs("#cancelScanBtn").classList.add("is-hidden");
  qs("#scanFaceBtn").disabled = false;
  qs("#faceStatus").textContent = "Face scan cancelled.";
}

async function recordManualBackupEntry(event) {
  event.preventDefault();
  const name = qs("#kioskName").value.trim();
  const id = qs("#kioskId").value.trim();
  await recordAttendanceForPerson({ id, name, type: visitorType }, "manual");
}

async function recordAttendanceForPerson(person, source, confidence = null) {
  const time = timeNow();

  if (kioskMode === "entry") {
    data.attendance.unshift({ id: person.id, name: person.name, type: person.type, date: todayIso(), timeIn: time, timeOut: "", status: "Inside", source });
    qs("#kioskSuccessMsg").textContent = "Entry Recorded!";
    qs("#kioskSuccessSub").textContent = `${person.name} (${person.type}) checked in at ${time}${confidence ? ` with ${confidence}% face match` : ""}`;
  } else {
    const record = data.attendance.find((row) => row.id === person.id && row.status === "Inside");
    if (record) {
      record.timeOut = time;
      record.status = "Exited";
    }
    qs("#kioskSuccessMsg").textContent = "Exit Recorded!";
    qs("#kioskSuccessSub").textContent = `${person.name} checked out at ${time}${confidence ? ` with ${confidence}% face match` : ""}`;
  }

  await databaseAdapter.save(data);
  qs("#kioskForm").style.display = "none";
  qs("#kioskSuccess").style.display = "block";
  showToast(`${kioskMode === "entry" ? "Entry" : "Exit"} recorded for ${person.name}`);
}

function resetKioskForm() {
  qs("#kioskForm").style.display = "grid";
  qs("#kioskSuccess").style.display = "none";
  qs("#manualBackupForm").reset();
  qs("#faceStatus").textContent = "Waiting for facial scan.";
  qs("#cancelScanBtn").classList.add("is-hidden");
  qs("#scanFaceBtn").disabled = false;
  setVisitorType(qs("[data-visitor-type='Student']"));
}

function updateKioskClock() {
  qs("#kioskClock").textContent = new Date().toLocaleString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });
}

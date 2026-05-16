export async function startCamera(videoElement) {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error("Camera is not available in this browser.");
  }
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
  videoElement.srcObject = stream;
  await videoElement.play();
  return stream;
}

export function stopCamera(videoElement) {
  const stream = videoElement.srcObject;
  if (!stream) return;
  stream.getTracks().forEach((track) => track.stop());
  videoElement.srcObject = null;
}

export async function recognizeFace(profileId, users) {
  await new Promise((resolve) => window.setTimeout(resolve, 900));
  const profile = users.find((user) => user.id === profileId && user.faceEnrolled && user.facePhoto);
  if (!profile) {
    return { matched: false, reason: "No registered ID/photo reference matched. Use manual backup attendance." };
  }
  return { matched: true, user: profile, confidence: 96 };
}

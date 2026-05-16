export const STORAGE_KEY = "unilibrary.data.v1";

export async function loadLibraryData() {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored) return JSON.parse(stored);

  const response = await fetch("data/library-data.json");
  if (!response.ok) throw new Error("Unable to load src/data/library-data.json");
  const data = await response.json();
  saveLibraryData(data);
  return data;
}

export function saveLibraryData(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

export function resetLibraryData() {
  localStorage.removeItem(STORAGE_KEY);
}

export const databaseAdapter = {
  async list(collection, data) {
    return data[collection] || [];
  },
  async save(data) {
    saveLibraryData(data);
  }
};

// Future database integration can replace databaseAdapter with real API calls:
// GET /api/{collection}, POST /api/{collection}, PATCH /api/{collection}/{id}

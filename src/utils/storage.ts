/**
 * Typed wrapper around `chrome.storage.local` with a safe no-op fallback
 * when running outside a Chrome extension context (e.g., Vite dev server).
 */

export const storeGet = async <T>(key: string, defaultValue: T): Promise<T> => {
  if (typeof chrome !== 'undefined' && chrome.storage?.local) {
    const result = await chrome.storage.local.get([key]);
    if (result && result[key] !== undefined) {
      return result[key] as T;
    }
  }
  return defaultValue;
};

export const storeSet = async <T>(key: string, value: T): Promise<void> => {
  if (typeof chrome !== 'undefined' && chrome.storage?.local) {
    await chrome.storage.local.set({ [key]: value });
  }
};

export const storeRemove = async (key: string): Promise<void> => {
  if (typeof chrome !== 'undefined' && chrome.storage?.local) {
    await chrome.storage.local.remove([key]);
  }
};

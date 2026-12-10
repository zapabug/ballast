const PREFIX = "ballast:setting:";

export async function readSetting<T>(key: string): Promise<T | null> {
  const raw = localStorage.getItem(PREFIX + key);
  return raw === null ? null : (JSON.parse(raw) as T);
}

export async function writeSetting<T>(key: string, value: T): Promise<void> {
  localStorage.setItem(PREFIX + key, JSON.stringify(value));
}

/** STK-15: nothing to close on web (localStorage). */
export async function closeSettingsStore(): Promise<void> {}

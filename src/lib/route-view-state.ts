export function readPersistedView<T extends string>(
  key: string,
  allowedValues: readonly T[],
  fallback: T,
): T {
  try {
    const savedValue = window.sessionStorage.getItem(key);
    if (savedValue && allowedValues.includes(savedValue as T)) return savedValue as T;
  } catch (error) {
    console.error(`Could not restore saved view "${key}"`, error);
  }
  return fallback;
}

export function persistView(key: string, value: string) {
  try {
    window.sessionStorage.setItem(key, value);
  } catch (error) {
    console.error(`Could not persist current view "${key}"`, error);
  }
}

/**
 * Lets open screens know that something outside them changed the data: a tick on a home screen
 * widget. Widget taps run in the same JavaScript as the app when it's in memory, so a plain list
 * of listeners is enough.
 */
const listeners = new Set<() => void>();

export function onDataChanged(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function notifyDataChanged(): void {
  listeners.forEach((listener) => listener());
}

export interface ViewFilter {
  refresh(): void;
  dispose(redraw: boolean): void;
}

export function replaceMethod<T extends object, K extends keyof T>(
  target: T, key: K, replacement: T[K],
): () => void {
  const descriptor = Object.getOwnPropertyDescriptor(target, key);
  target[key] = replacement;

  return () => {
    // A plugin that wrapped our method later can keep its wrapper intact.
    if (target[key] !== replacement) return;
    if (descriptor) Object.defineProperty(target, key, descriptor);
    else Reflect.deleteProperty(target, key);
  };
}

// The front end, audio player and WASM fetch bindings use the same timeout API.
if (typeof AbortSignal.timeout !== 'function') {
  Object.defineProperty(AbortSignal, 'timeout', {
    configurable: true,
    writable: true,
    value(milliseconds: number) {
      const controller = new AbortController();
      setTimeout(() => controller.abort(new DOMException('The operation timed out.', 'TimeoutError')), milliseconds);
      return controller.signal;
    },
  });
}

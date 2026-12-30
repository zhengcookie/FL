import '@testing-library/jest-dom/vitest'

// Node 26 在没有 --localstorage-file 时会在全局暴露一个不可用的 localStorage 访问器；
// 部分 jsdom/happy-dom 组合会被它遮住。测试环境提供一个内存实现，业务代码仍走浏览器实现。
if (typeof window !== 'undefined' && !window.localStorage) {
  const store = new Map<string, string>()
  const storage: Storage = {
    get length() { return store.size },
    clear() { store.clear() },
    getItem(key) { return store.has(key) ? store.get(key) ?? null : null },
    key(index) { return Array.from(store.keys())[index] ?? null },
    removeItem(key) { store.delete(key) },
    setItem(key, value) { store.set(String(key), String(value)) },
  }
  try {
    Object.defineProperty(window, 'localStorage', { value: storage, configurable: true })
  } catch {
    // 浏览器环境不需要这个兜底。
  }
}

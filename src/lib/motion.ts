// Preferência de movimento reduzido — com guarda para ambientes sem
// matchMedia (jsdom, testes): sem a API, assume-se sem redução.
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

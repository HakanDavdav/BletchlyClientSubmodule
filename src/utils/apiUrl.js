/**
 * Merkezi backend URL çözümleyici.
 * - Normal web/admin build'de VITE_API_ORIGIN boştur → tüm göreli yollar (/api, /hubs, /avatars, /media)
 *   aynen korunur ve mevcut proxy/same-origin yapısıyla çalışır.
 * - Mobil (Capacitor) build'de (.env.mobile → VITE_API_ORIGIN=https://bletchly.com) tüm göreli yolların
 *   başına canlı backend origin'i otomatik eklenir.
 */
export const API_ORIGIN = (import.meta.env.VITE_API_ORIGIN || '').replace(/\/+$/, '')

export function resolveBackendUrl(path) {
  if (!path || typeof path !== 'string') return path
  if (/^(https?:|data:|blob:|capacitor:)/i.test(path)) return path
  if (!API_ORIGIN) return path
  return path.startsWith('/') ? `${API_ORIGIN}${path}` : `${API_ORIGIN}/${path}`
}

export function getPublicSiteOrigin() {
  if (API_ORIGIN) return API_ORIGIN
  return typeof window !== 'undefined' ? window.location.origin : ''
}

import { storageKey, sessionFrom } from './wheel.js'

const darkSheet = document.getElementById('dark-theme')
const system = darkSheet.media

export function setAppearance(mode) {
  darkSheet.media = mode === 'system' ? system : mode === 'dark' ? 'all' : 'not all'
  // Carry a temporary choice into the privacy tab without writing to storage.
  for (const link of document.querySelectorAll('a[href^="privacy.html"]')) {
    link.setAttribute('href', mode === 'system' ? 'privacy.html' : 'privacy.html#' + mode)
  }
}

if (document.body.classList.contains('privacy')) {
  const mode = location.hash.slice(1)
  if (mode === 'light' || mode === 'dark') {
    setAppearance(mode)
  } else {
    try {
      const saved = sessionFrom(localStorage.getItem(storageKey))
      if (saved?.appearance) setAppearance(saved.appearance)
    } catch {
      // The browser's color preference still works when storage is unavailable.
    }
  }
}

import { storageKey, sessionFrom } from './wheel.js'

const darkSheet = document.getElementById('dark-theme')
const system = darkSheet.media

export function setAppearance(mode) {
  darkSheet.media = mode === 'system' ? system : mode === 'dark' ? 'all' : 'not all'
  // Carry a temporary choice into a new tab without writing to storage.
  for (const link of document.querySelectorAll('a[href^="privacy.html"], a[href^="odds.html"]')) {
    link.hash = mode === 'system' ? '' : mode
  }
}

if (document.body.classList.contains('article-page')) {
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

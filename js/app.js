// Makes the page installable and playable without a network. Not when opened as a file.
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {})); // without it the game plays as before
}

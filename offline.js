// The build prefixes revision and files. Wait for old tabs to close before
// replacing an install, so a match never switches bundles mid-game.
const prefix = 'playday-' + self.registration.scope + '-'
const version = prefix + revision
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(version).then((cache) => cache.addAll(files)))
})
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key.startsWith(prefix) && key !== version).map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})
self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return
  const path = request.url.slice(self.registration.scope.length).split('?')[0] || 'index.html'
  if (files.includes(path))
    event.respondWith(
      caches
        .open(version)
        .then((cache) => cache.match(path))
        .then((hit) => hit || fetch(request)),
    )
})

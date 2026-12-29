/* Service worker-ul domeniilor retrase (promptul 51). `next.config.js` îl servește drept `/sw.js` doar pe domeniile
 * paginii de extrasezon; pe platformă și pe localhost `/sw.js` rămâne cel generat la build.
 *
 * Ia locul worker-ului vechi: nu răspunde la nicio cerere (fără `fetch`, deci nu poate arăta ceva din memorie), golește
 * memoria rămasă și preia paginile deschise. Rămâne înregistrat și păstrează notificările celor abonați de aici.
 * Nu cere nimic la instalare, deci instalarea nu are ce să eșueze.
 */
/* global importScripts */
importScripts('/push-handlers.js')

self.addEventListener('install', function () {
  self.skipWaiting()
})

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches
      .keys()
      .then(function (chei) {
        return Promise.all(
          chei.map(function (cheie) {
            return caches.delete(cheie)
          }),
        )
      })
      .then(function () {
        return self.clients.claim()
      }),
  )
})

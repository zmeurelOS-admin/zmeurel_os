/*
 * Promptul 51: pe domeniile paginii de extrasezon, `/sw.js` e `public/sw-retras.js`, care ia locul worker-ului vechi.
 * Pe orice alt host (platforma, preview-uri, localhost) rămâne cel generat la build. Hosturile vin din același
 * `hosturi.json` ca în aplicație; `SHOP_DOMAIN` se citește la build. CommonJS: îl cere `next.config.js`.
 */
/* eslint-disable @typescript-eslint/no-require-imports */
const { domeniuMagazinImplicit, hosturiAfacere } = require('../../app/comanda/hosturi.json')

function rescrieriWorkerRetras(shopDomain = process.env.SHOP_DOMAIN) {
  const dinMediu = shopDomain?.trim().toLowerCase()
  const hosturi = new Set([...hosturiAfacere, domeniuMagazinImplicit, ...(dinMediu ? [dinMediu] : [])])

  return [...hosturi].map((host) => ({
    source: '/sw.js',
    has: [{ type: 'host', value: host.replace(/\./g, '\\.') }],
    destination: '/sw-retras.js',
  }))
}

module.exports = { rescrieriWorkerRetras }

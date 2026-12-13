/** Fișierele făcute în browser: descărcarea și fereastra de tipărire („Salvează ca PDF”). */

export function descarcaBlob(nume: string, blob: Blob): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = nume
  link.rel = 'noopener'
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Deschide documentul HTML în fereastra de tipărire. `false` = browserul a blocat fereastra. */
export function tipareste(html: string): boolean {
  const fereastra = window.open('', '_blank', 'width=960,height=720')
  if (!fereastra) return false
  fereastra.document.write(html)
  fereastra.document.close()
  fereastra.focus()
  fereastra.print()
  return true
}

/**
 * Textul trimis către „Notează dintr-o frază” din alt loc (chat, „Din mesaj”). Trece prin memoria aplicației, nu
 * prin adresă. Citirea și golirea sunt separate: pagina citește la prima randare și golește după.
 */
let asteptare: string | null = null

export function punePreluare(text: string): void {
  asteptare = text.trim() || null
}

export const citestePreluare = (): string | null => asteptare

export function golestePreluare(): void {
  asteptare = null
}

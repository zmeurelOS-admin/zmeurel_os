import { writeFileSync } from 'node:fs'

import { render, screen } from '@testing-library/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { LansareVizualizare, type DateLansare } from '@/components/admin/lansare/LansareVizualizare'
import { citesteFiltre } from '@/lib/lansare/raport'

const filtre = citesteFiltre({}, '2027-01-30')

/** Date simulate (nu există cont superadmin de test): nume și texte lungi, ca să se vadă dacă ies din chenar. */
const DATE: DateLansare = {
  palnie: [
    { sursa: 'facebook', campanie: 'iarna-2027-zmeura-si-afine-suceava-neamt', continut: 'video-cu-telefonul-in-mana-varianta-b', vizitatori: 214, demo_deschis: 96, demo_pornit: 71, inregistrare_inceputa: 33, conturi: 19, ferma_numita: 16, prima_inregistrare: 9, revenit_2_7: 6, pot_2_7: 15, revenit_dupa_7: 2, pot_dupa_7: 8 },
    { sursa: '', campanie: '', continut: '', vizitatori: 37, demo_deschis: 12, demo_pornit: 9, inregistrare_inceputa: 4, conturi: 3, ferma_numita: 3, prima_inregistrare: 2, revenit_2_7: 1, pot_2_7: 2, revenit_dupa_7: 0, pot_dupa_7: 1 },
  ],
  conturi: [
    { user_id: '1', creat: '2027-01-28T08:12:00Z', ferma: 'Ferma Popescu-Constantinescu de la Vatra Dornei', localitate: 'Vatra Dornei', email: 'un.nume.foarte.lung.de.fermier.din.bucovina@example.test', telefon: '0740 000 000', sursa: 'facebook', campanie: 'iarna-2027-zmeura-si-afine-suceava-neamt', continut: 'video-b', recoltari: 4, comenzi: 2, cheltuieli: 1, tratamente: 0, parcele: 3, ultima_intrare: '2027-01-29T17:40:00Z' },
    { user_id: '2', creat: '2027-01-27T19:02:00Z', ferma: 'Ferma mea', localitate: null, email: 'altcineva@example.test', telefon: null, sursa: '(necunoscută)', campanie: '', continut: '', recoltari: 0, comenzi: 0, cheltuieli: 0, tratamente: 0, parcele: 0, ultima_intrare: null },
  ],
  formulare: [
    { formular: 'recoltari', ecran: 'telefon', deschise: 41, salvate: 29, nesalvate: 12, opriri: { kg: 8, culegator: 3, verificare: 1 } },
    { formular: 'comenzi', ecran: 'desktop', deschise: 7, salvate: 3, nesalvate: 4, opriri: { client: 4 } },
  ],
  feedback: [
    { user_id: '1', creat: '2027-01-29T17:45:00Z', ferma: 'Ferma Popescu', stare: 'raspuns', mesaj: 'Nu am înțeles unde pun prețul la zmeură și de ce stocul rămâne la zero după ce am notat recoltarea de ieri.', pot_suna: true, telefon: '0740 000 000', email: 'fermier@example.test' },
    { user_id: '2', creat: '2027-01-29T17:45:00Z', ferma: 'Alta', stare: 'nu_acum', mesaj: null, pot_suna: null, telefon: null, email: 'altul@example.test' },
  ],
  erori: [
    { amprenta: 'a1', mesaj: "TypeError: Cannot read properties of undefined (reading 'map')", stack: 'TypeError: Cannot read properties of undefined\n    at ListaComenzi (https://caietulfermei.ro/_next/static/chunks/app/(dashboard)/comenzi/page-0123456789abcdef.js:1:2345)', pagini: ['/comenzi'], ori: 7, utilizatori: 3, build: '0ad26e2', browsere: ['Android · Chrome 131 · Facebook'], prima: '2027-01-25T10:00:00Z', ultima: '2027-01-29T12:00:00Z' },
  ],
}

const gol: DateLansare = { palnie: [], conturi: [], formulare: [], feedback: [], erori: [] }

describe('pagina de lansare (promptul 50)', () => {
  it('arată pâlnia, conturile, abandonul, răspunsurile și erorile', () => {
    render(<LansareVizualizare filtre={filtre} date={DATE} stare="gata" cereAcord />)
    expect(screen.getByText(/Vizitatorii sunt doar cei care au apăsat „Accept”/)).toBeTruthy()
    expect(screen.getByRole('region', { name: 'Conturi noi (2)' }).textContent).toContain('Vatra Dornei')
    expect(screen.getByRole('region', { name: /Unde se opresc/ }).textContent).toContain('29%')
    expect(screen.getByRole('region', { name: 'Ce ne-au scris' }).textContent).not.toContain('Alta')
    expect(screen.getByRole('region', { name: 'Erori' }).textContent).toContain('7 ori · 3 oameni')

    const html = process.env.LANSARE_HTML
    if (html) writeFileSync(html, renderToStaticMarkup(<LansareVizualizare filtre={filtre} date={DATE} stare="gata" cereAcord />))
  })

  it('cu filtru de campanie rămân doar conturile ei', () => {
    render(<LansareVizualizare filtre={{ ...filtre, campanie: '(fara)' }} date={DATE} stare="gata" cereAcord />)
    expect(screen.getByRole('region', { name: 'Conturi noi (1)' }).textContent).toContain('Ferma mea')
  })

  it('fără migrare spune asta, fără să inventeze cifre', () => {
    render(<LansareVizualizare filtre={filtre} date={gol} stare="fara_baza" cereAcord={false} />)
    expect(screen.getByText('După actualizarea bazei de date')).toBeTruthy()
    expect(screen.queryByText(/apăsat „Accept”/)).toBeNull()
  })
})

import { describe, expect, it } from 'vitest'

import { actiuniComanda, asezareDesktop, type StareActiuniComanda } from '@/lib/comenzi/actiuni-fisa'

const baza: StareActiuniComanda = {
  status: 'noua',
  canWrite: true,
  canDelete: true,
  hasPrioritara: true,
  areZi: true,
  incasata: null,
  areClientId: true,
  areNume: true,
  areTelefonComanda: true,
  areTelefon: true,
  areMesaj: true,
}

describe('actiuniComanda (promptul 36, §A1)', () => {
  it('comandă nouă: ordinea foii de pe telefon', () => {
    expect(actiuniComanda(baza)).toEqual([
      'pune_in_livrare',
      'editeaza',
      'muta',
      'am_livrat',
      'prioritara',
      'anuleaza',
      'whatsapp',
      'contact',
      'sterge',
    ])
  })

  it('în livrare: Vezi în Livrări, Scoate din livrare, fără Prioritară', () => {
    expect(actiuniComanda({ ...baza, status: 'in_livrare' })).toEqual([
      'vezi_livrari',
      'editeaza',
      'muta',
      'am_livrat',
      'scoate_din_livrare',
      'anuleaza',
      'whatsapp',
      'contact',
      'sterge',
    ])
  })

  it('livrată neîncasată: Marchează încasat + Redeschide; încasată: doar Redeschide', () => {
    const livrata = { ...baza, status: 'livrata', areMesaj: false }
    expect(actiuniComanda({ ...livrata, incasata: false })).toEqual(['incaseaza', 'redeschide', 'contact', 'sterge'])
    expect(actiuniComanda({ ...livrata, incasata: true })).toEqual(['redeschide', 'contact', 'sterge'])
    expect(actiuniComanda({ ...livrata, incasata: null })).toEqual(['redeschide', 'contact', 'sterge'])
  })

  it('„Încasează” doar la proprietar (promptul 38, §H): operatorul nu îl are, restul acțiunilor rămân', () => {
    const livrata = { ...baza, status: 'livrata', areMesaj: false, incasata: false }
    expect(actiuniComanda({ ...livrata, poateIncasa: false })).toEqual(['redeschide', 'contact', 'sterge'])
    expect(actiuniComanda({ ...livrata, poateIncasa: true })).toEqual(['incaseaza', 'redeschide', 'contact', 'sterge'])
    expect(asezareDesktop(actiuniComanda({ ...livrata, poateIncasa: false }), 'livrata').principala).not.toBe('incaseaza')
  })

  it('anulată: doar ce nu ține de stare', () => {
    expect(actiuniComanda({ ...baza, status: 'anulata', areMesaj: false })).toEqual(['contact', 'sterge'])
  })

  it('fără drept de scriere: nimic; fără drept de ștergere: fără Șterge', () => {
    expect(actiuniComanda({ ...baza, canWrite: false })).toEqual([])
    expect(actiuniComanda({ ...baza, canDelete: false })).not.toContain('sterge')
  })

  it('Prioritară doar cu coloana și cu zi; Salvează în Clienți doar fără client, cu nume și telefon pe comandă', () => {
    expect(actiuniComanda({ ...baza, hasPrioritara: false })).not.toContain('prioritara')
    expect(actiuniComanda({ ...baza, areZi: false })).not.toContain('prioritara')
    expect(actiuniComanda({ ...baza, areClientId: false })).toContain('salveaza_client')
    expect(actiuniComanda({ ...baza, areClientId: false, areTelefonComanda: false })).not.toContain('salveaza_client')
    expect(actiuniComanda({ ...baza, areClientId: false, areNume: false })).not.toContain('salveaza_client')
    expect(actiuniComanda({ ...baza, areClientId: false, poateScrieClienti: false })).not.toContain('salveaza_client')
  })
})

describe('asezareDesktop', () => {
  it('nouă: principala Pune în livrare, rândul Editează · Mută · WhatsApp, restul în meniu', () => {
    const asezare = asezareDesktop(actiuniComanda(baza), 'noua')
    expect(asezare.principala).toBe('pune_in_livrare')
    expect(asezare.rand).toEqual(['editeaza', 'muta', 'whatsapp'])
    expect(asezare.meniu).toEqual(['am_livrat', 'prioritara', 'contact', 'anuleaza', 'sterge'])
  })

  it('în livrare: principala e „Am livrat-o” (Marchează livrată), Vezi în Livrări trece în meniu', () => {
    const asezare = asezareDesktop(actiuniComanda({ ...baza, status: 'in_livrare' }), 'in_livrare')
    expect(asezare.principala).toBe('am_livrat')
    expect(asezare.meniu).toEqual(['vezi_livrari', 'scoate_din_livrare', 'contact', 'anuleaza', 'sterge'])
  })

  it('livrată neîncasată: Marchează încasat; încasată: fără principală', () => {
    const livrata = { ...baza, status: 'livrata', areMesaj: false }
    expect(asezareDesktop(actiuniComanda({ ...livrata, incasata: false }), 'livrata').principala).toBe('incaseaza')
    const incasata = asezareDesktop(actiuniComanda({ ...livrata, incasata: true }), 'livrata')
    expect(incasata.principala).toBeNull()
    expect(incasata.rand).toEqual([])
    expect(incasata.meniu).toEqual(['redeschide', 'contact', 'sterge'])
  })

  it('fiecare acțiune apare o singură dată, nimic nu se pierde', () => {
    for (const status of ['noua', 'programata', 'in_livrare', 'livrata', 'anulata']) {
      const chei = actiuniComanda({ ...baza, status, incasata: false, areClientId: false })
      const asezare = asezareDesktop(chei, status)
      const toate = [asezare.principala, ...asezare.rand, ...asezare.meniu].filter(Boolean)
      expect(new Set(toate).size).toBe(toate.length)
      expect([...toate].sort()).toEqual([...chei].sort())
    }
  })
})

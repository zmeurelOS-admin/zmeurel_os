// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { potrivesteProdus, type ProdusDePotrivit } from '../potrivire'
import { faraMarime, marimeDinDenumire } from '../text'

const produs = (id: string, nume: string, tip = 'fungicid', inMagazie = false): ProdusDePotrivit => ({ id, nume, tip, inMagazie })

const PRODUSE: ProdusDePotrivit[] = [
  produs('switch', 'Switch 62.5 WG', 'fungicid', true),
  produs('topas', 'Topas 100 EC'),
  produs('score', 'Score 250 EC'),
  produs('teldor', 'Teldor 500 SC'),
  produs('signum', 'Signum'),
  produs('chorus', 'Chorus 50 WG'),
  produs('mospilan', 'Mospilan 20 SG', 'insecticid'),
  produs('karate', 'Karate Zeon', 'insecticid'),
  produs('actellic', 'Actellic 50 EC', 'insecticid'),
  produs('vertimec', 'Vertimec 1.8 EC', 'acaricid'),
  produs('movento', 'Movento 100 SC', 'insecticid'),
  produs('dithane', 'Dithane M-45'),
  produs('funguran', 'Funguran OH 50 WP'),
  produs('kumulus', 'Kumulus DF'),
  produs('kris-galben', 'Kristalon Galben', 'ingrasamant', true),
  produs('kris-rosu', 'Kristalon Roșu', 'ingrasamant'),
  produs('npk18', 'NPK 18-18-18', 'ingrasamant'),
  produs('npk20', 'NPK 20-20-20', 'ingrasamant'),
  produs('azotat', 'Azotat de calciu', 'ingrasamant'),
  produs('sulfat', 'Sulfat de potasiu', 'ingrasamant'),
  produs('roundup', 'Roundup Classic Pro', 'erbicid'),
  produs('boncaps', 'Boro Calciu Foliar', 'foliar'),
]

const rezultat = (denumire: string) => {
  const potrivire = potrivesteProdus(denumire, PRODUSE)
  return potrivire.fel === 'ales' ? potrivire.ales.id : potrivire.fel
}

describe('denumiri de pe facturi agricole', () => {
  it.each([
    ['Fungicid SWITCH 62,5 WG 1 kg', 'switch'],
    ['SWITCH 62.5WG PUNGA 100G', 'switch'],
    ['Switch 1KG', 'switch'],
    ['TOPAS 100EC 100 ML', 'topas'],
    ['Fung. Score 250 EC 1L', 'score'],
    ['TELDOR 500 SC - flacon 1 L', 'teldor'],
    ['Signum fungicid 1 kg', 'signum'],
    ['CHORUS 50 WG 3 x 20 g', 'chorus'],
    ['Insecticid Mospilan 20 SG 100 g', 'mospilan'],
    ['KARATE ZEON 5 L', 'karate'],
    ['Acaricid VERTIMEC 1,8 EC 1L', 'vertimec'],
    ['MOVENTO 100 SC 1L', 'movento'],
    ['Dithane M 45 sac 25 kg', 'dithane'],
    ['Funguran OH 50 WP 5 kg', 'funguran'],
    ['KUMULUS DF 25KG', 'kumulus'],
    ['Îngr. solubil Kristalon galben 25 kg', 'kris-galben'],
    ['KRISTALON ROSU SAC 25KG', 'kris-rosu'],
    ['Îngrășământ NPK 20-20-20, 25 kg', 'npk20'],
    ['NPK 18-18-18 sol. sac 25kg', 'npk18'],
    ['Azotat de calciu 25 kg', 'azotat'],
    ['SULFAT DE POTASIU SOLUBIL 25 KG', 'sulfat'],
    ['Erbicid Roundup Classic Pro 5 x 1 L', 'roundup'],
    ['Cristalon galben 2 kg', 'kris-galben'],
    ['Krist. galben 2kg', 'kris-galben'],
  ])('%s → %s', (denumire, id) => {
    expect(rezultat(denumire)).toBe(id)
  })
})

describe('perechi care nu trebuie confundate', () => {
  it('alt număr în nume = alt produs', () => {
    expect(rezultat('NPK 15-15-15 sac 25 kg')).toBe('nou')
    expect(rezultat('Score 100 EC 1 L')).not.toBe('score')
  })

  it('culoarea deosebește îngrășămintele: fără ea, alege omul', () => {
    const potrivire = potrivesteProdus('Kristalon 25 kg', PRODUSE)
    expect(potrivire.fel).toBe('alege')
    expect(potrivire.candidati.slice(0, 2).map((candidat) => candidat.id).sort()).toEqual(['kris-galben', 'kris-rosu'])
    expect(rezultat('Kristalon albastru 25 kg')).not.toMatch(/kris/)
  })

  it('sulfatul nu e sulf, iar oxiclorura nu e sulfat', () => {
    expect(rezultat('Sulf muiabil 1 kg')).not.toBe('sulfat')
    expect(rezultat('Oxiclorură de cupru 50 1kg')).toBe('nou')
  })

  it('un produs necunoscut rămâne de ales, nu se potrivește la întâmplare', () => {
    expect(rezultat('Folie mulci neagră 1,2 m')).toBe('nou')
    expect(rezultat('Caserole 500 g')).toBe('nou')
  })

  it('la egalitate între Magazie și catalog, se alege cel din Magazie', () => {
    const potrivire = potrivesteProdus('Switch 62.5 WG 1 kg', [produs('catalog', 'Switch 62.5 WG'), produs('magazie', 'Switch 62,5 WG', 'fungicid', true)])
    expect(potrivire.fel === 'ales' && potrivire.ales.id).toBe('magazie')
  })
})

describe('mărimea ambalajului', () => {
  it.each([
    ['Switch 1KG', 1, 'kg'],
    ['Topas 250 ml', 0.25, 'l'],
    ['Chorus 500 g', 0.5, 'kg'],
    ['Roundup 5 x 1 L', 5, 'l'],
    ['Karate 5L', 5, 'l'],
    ['Sac 25 kg Kristalon', 25, 'kg'],
    ['Actellic 1,5 litri', 1.5, 'l'],
  ] as const)('%s', (denumire, continut, unitate) => {
    expect(marimeDinDenumire(denumire)).toEqual({ continut, unitate })
  })

  it.each(['NPK 20-20-20', 'Teldor 500 SC', 'Glifosat 360 g/l', 'Set 2 kg + 250 ml'])('%s nu are o mărime sigură', (denumire) => {
    expect(marimeDinDenumire(denumire)).toBeNull()
  })

  it('numele unui produs nou pierde mărimea, nu și restul', () => {
    expect(faraMarime('Îngrășământ NPK 20-20-20, sac 25 kg')).toBe('Îngrășământ NPK 20-20-20')
    expect(faraMarime('Erbicid Roundup 5 x 1 L')).toBe('Erbicid Roundup')
  })
})

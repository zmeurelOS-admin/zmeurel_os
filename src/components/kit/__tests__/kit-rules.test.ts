import { describe, expect, it } from 'vitest'

import { areVoieClaseDesktop, esteFisierDesktopPur, scanDesktopFileContent, scanKitFileContent } from '../../../../scripts/kit-rules.mjs'

const scan = (content: string) =>
  scanKitFileContent({ filePath: 'src/components/kit/Exemplu.tsx', content }).map((finding) => finding.rule)

describe('regulile kitului (check:kit)', () => {
  it('lasă să treacă un cod scris doar cu tokeni canonici', () => {
    const content = [
      `const base = 'flex h-touch items-center rounded-box border-2 border-border bg-surface px-4 text-[17px] text-fg'`,
      `const helper = 'text-[13px] text-fg-muted'`,
      `const layer = 'z-modal'`,
      `const inner = 'sticky top-0 z-10'`,
      `const anchor = \`#\${id}\``,
      `const wrapper = 'dark rounded-card'`,
    ].join('\n')

    expect(scan(content)).toEqual([])
  })

  it.each([
    ['hex cu 6 cifre', `className="bg-[#1b3a2a]"`, 'hex'],
    ['hex cu 3 cifre', `style={{ color: '#fff' }}`, 'hex'],
    ['varianta dark:', `className="bg-surface dark:bg-black"`, 'dark-variant'],
    ['--agri-*', `className="bg-[var(--agri-surface)]"`, 'legacy-token'],
    ['--text-primary', `className="text-[var(--text-primary)]"`, 'legacy-token'],
    ['--surface-card', `className="bg-[var(--surface-card)]"`, 'legacy-token'],
    ['--status-*', `className="text-[var(--status-warning-text)]"`, 'legacy-token'],
    ['--soft-*', `className="bg-[var(--soft-success-bg)]"`, 'legacy-token'],
    ['text sub 13 px', `className="text-[12.5px]"`, 'text-under-13'],
    ['text sub 13 px în rem', `className="text-[0.75rem]"`, 'text-under-13'],
    ['text-xs', `className="text-xs font-bold"`, 'text-xs'],
    ['z-index arbitrar', `className="fixed z-[1001]"`, 'z-arbitrary'],
    ['z-index numeric din scară', `className="fixed z-50"`, 'z-numeric'],
    ['zIndex în style', `style={{ zIndex: 5 }}`, 'z-style'],
  ])('prinde %s', (_label, content, rule) => {
    expect(scan(content)).toContain(rule)
  })

  it('nu confundă mărimile permise cu cele interzise', () => {
    expect(scan(`className="text-[13px] text-[0.8125rem] text-[64px] z-30"`)).toEqual([])
  })

  it('raportează linia abaterii', () => {
    const findings = scanKitFileContent({
      filePath: 'src/components/kit/Exemplu.tsx',
      content: `const a = 1\nconst b = 'text-xs'\n`,
    })

    expect(findings).toHaveLength(1)
    expect(findings[0]).toMatchObject({ line: 2, rule: 'text-xs' })
  })
})

describe('regulile de desktop (promptul 37, §1)', () => {
  const reguli = (filePath: string, content: string) => scanDesktopFileContent({ filePath, content }).map((finding) => finding.rule)

  it('clasele de desktop sunt permise doar în fișierele de desktop', () => {
    expect(reguli('src/components/kit/desktop/Exemplu.tsx', `className="h-d-control text-d-baza rounded-d"`)).toEqual([])
    expect(reguli('src/components/comenzi/ComenziDesktop.tsx', `className="lg:text-d-eticheta"`)).toEqual([])
    expect(reguli('src/components/comenzi/ComandaSheet.tsx', `className="text-d-eticheta"`)).toEqual(['d-only'])
    expect(reguli('src/components/comenzi/ComandaSheet.tsx', `className="lg:h-d-control"`)).toEqual(['d-only'])
    // Numele variabilelor CSS din globals.css nu sunt clase.
    expect(reguli('src/components/comenzi/ComandaSheet.tsx', `const x = 'var(--d-fs-baza)'`)).toEqual([])
  })

  it('fișierele mixte din listă au voie la clase, fără celelalte reguli', () => {
    expect(areVoieClaseDesktop('src/components/app/PageHeader.tsx')).toBe(true)
    expect(esteFisierDesktopPur('src/components/app/PageHeader.tsx')).toBe(false)
    expect(reguli('src/components/app/PageHeader.tsx', `<BigInput /> className="h-d-control"`)).toEqual([])
  })

  it.each([
    ['o componentă de telefon', `<StatTile value="1" label="x" />`, 'd-fara-telefon'],
    ['SummaryRow', `<SummaryRow label="a" value="b" />`, 'd-fara-telefon'],
    ['mărimea touch', `<Button size="touch">A</Button>`, 'd-fara-telefon'],
    ['text sub 12 px', `className="text-[11px]"`, 'd-text-min'],
    ['țintă sub 32 px', `<button className="h-7 px-2">x</button>`, 'd-tinta-min'],
  ])('într-un fișier de desktop prinde %s', (_label, content, regula) => {
    expect(reguli('src/components/vanzari/VanzariDesktop.tsx', content)).toContain(regula)
  })

  it('lasă să treacă 12 px, 32 px și ținta mică marcată', () => {
    expect(reguli('src/components/kit/desktop/X.tsx', `className="text-[12px]" <button className="h-8">a</button> <button data-tinta-mica="motiv" className="size-5">x</button>`)).toEqual([])
  })
})

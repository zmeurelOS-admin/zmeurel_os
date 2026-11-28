import { describe, expect, it } from 'vitest'

import {
  DOMENII_DEMO,
  DOMENII_OPERATOR,
  DOMENIU_DEMO,
  DOMENIU_OPERATOR,
  emailDemoNou,
  emailOperatorNou,
  esteEmailAscuns,
  esteEmailDemo,
  esteEmailOperator,
} from '@/lib/auth/domenii-ascunse'

// Domeniile vechi sunt scrise aici intenționat: testul verifică compatibilitatea cu conturile de dinainte de promptul 36.
const DEMO_VECHI = 'demo.zmeurel.local'
const OPERATOR_VECHI = 'operator.zmeurel.local'

describe('domeniile conturilor ascunse (promptul 36, §B2)', () => {
  it('conturile noi se creează pe domeniile caietulfermei.local', () => {
    expect(DOMENIU_DEMO).toBe('demo.caietulfermei.local')
    expect(DOMENIU_OPERATOR).toBe('operator.caietulfermei.local')
    expect(emailDemoNou('abc123')).toBe('guest+abc123@demo.caietulfermei.local')
    expect(emailOperatorNou('u-1')).toBe('op-u-1@operator.caietulfermei.local')
    expect(DOMENII_DEMO).toEqual([DOMENIU_DEMO, DEMO_VECHI])
    expect(DOMENII_OPERATOR).toEqual([DOMENIU_OPERATOR, OPERATOR_VECHI])
  })

  it('demo: ambele domenii, fără majuscule și spații', () => {
    expect(esteEmailDemo('guest+1@demo.caietulfermei.local')).toBe(true)
    expect(esteEmailDemo(`guest+1@${DEMO_VECHI}`)).toBe(true)
    expect(esteEmailDemo('  GUEST+1@Demo.CaietulFermei.Local ')).toBe(true)
    expect(esteEmailDemo(' A1@Demo.Zmeurel.Local ')).toBe(true)
    expect(esteEmailDemo(emailDemoNou('x'))).toBe(true)
  })

  it('operator: ambele domenii, fără majuscule și spații', () => {
    expect(esteEmailOperator('op-1@operator.caietulfermei.local')).toBe(true)
    expect(esteEmailOperator(`op-1@${OPERATOR_VECHI}`)).toBe(true)
    expect(esteEmailOperator('  OP-X@Operator.CaietulFermei.Local ')).toBe(true)
    expect(esteEmailOperator(emailOperatorNou('x'))).toBe(true)
  })

  it('emailurile reale și cele care doar seamănă nu sunt ascunse', () => {
    for (const email of [
      'ion@gmail.com',
      'a@demo.caietulfermei.local.ro',
      'demo.caietulfermei.local@gmail.com',
      `a@${DEMO_VECHI}.ro`,
      `${DEMO_VECHI}@gmail.com`,
      'a@xdemo.caietulfermei.local',
      'e2e@example.test',
      '',
      null,
      undefined,
    ]) {
      expect(esteEmailDemo(email)).toBe(false)
      expect(esteEmailOperator(email)).toBe(false)
      expect(esteEmailAscuns(email)).toBe(false)
    }
  })

  it('demo și operator nu se confundă', () => {
    expect(esteEmailDemo('op-1@operator.caietulfermei.local')).toBe(false)
    expect(esteEmailOperator('guest+1@demo.caietulfermei.local')).toBe(false)
    expect(esteEmailAscuns('op-1@operator.caietulfermei.local')).toBe(true)
    expect(esteEmailAscuns(`guest+1@${DEMO_VECHI}`)).toBe(true)
  })
})

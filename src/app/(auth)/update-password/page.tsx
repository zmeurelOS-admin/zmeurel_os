'use client'

import { FormEvent, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

import { AuthFrame } from '@/components/auth/AuthFrame'
import { BigInput, Button, Notice, buttonVariants } from '@/components/kit'
import { getSupabase } from '@/lib/supabase/client'
import { textEroareAuth } from '@/lib/ui/text-eroare'
import { toast } from '@/lib/ui/toast'

/**
 * Parola nouă, după linkul din email (minimum 8 caractere, cele două la fel). Un link expirat, folosit deja sau deschis
 * în alt browser nu pornește sesiunea: se spune din prima, cu butonul pentru altul, nu după ce omul scrie parola.
 */
export default function UpdatePasswordPage() {
  const router = useRouter()
  const supabase = useMemo(() => getSupabase(), [])
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [eroare, setEroare] = useState<string | null>(null)
  const [link, setLink] = useState<'verific' | 'bun' | 'expirat'>('verific')

  useEffect(() => {
    let activ = true
    // Supabase întoarce linkul stricat cu `error_code` în adresă (după `#` sau `?`).
    const cuEroare = /[#?&]error(_code)?=/.test(window.location.href)
    void supabase.auth
      .getSession()
      .then(({ data }) => {
        if (activ) setLink(cuEroare || !data.session ? 'expirat' : 'bun')
      })
      .catch(() => {
        if (activ) setLink('bun') // nu știm: încercarea de salvare spune ce e
      })
    return () => {
      activ = false
    }
  }, [supabase])

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (loading) return
    if (password.length < 8) {
      setEroare('Parola are cel puțin 8 caractere.')
      return
    }
    if (password !== confirmPassword) {
      setEroare('Parolele nu sunt la fel.')
      return
    }
    setLoading(true)
    setEroare(null)
    const { error } = await supabase.auth.updateUser({ password })
    setLoading(false)
    if (error) {
      setEroare(textEroareAuth(error, 'Parola nu s-a schimbat.'))
      return
    }
    toast.success('Parola a fost schimbată.')
    router.push('/dashboard')
  }

  if (link === 'expirat') {
    return (
      <AuthFrame title="Parolă nouă" intro="Linkul din email nu mai merge." backHref="/login">
        <Notice tone="warning" title="Linkul a expirat sau a fost deja folosit">
          Un link merge o singură dată și doar în browserul din care l-ai cerut. Cere altul: vine în câteva minute.
        </Notice>
        <Link href="/reset-password-request" className={buttonVariants({ variant: 'primary', size: 'touch-lg', className: 'w-full' })}>
          Cere alt link
        </Link>
      </AuthFrame>
    )
  }

  return (
    <AuthFrame title="Parolă nouă" intro="Alege o parolă pentru cont.">
      <form onSubmit={handleSubmit} className="flex flex-col gap-3" noValidate>
        <BigInput
          id="new-password"
          label="Parolă nouă"
          type="password"
          autoComplete="new-password"
          placeholder="cel puțin 8 caractere"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />
        <BigInput
          id="confirm-password"
          label="Încă o dată"
          type="password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          required
        />
        {eroare ? <Notice tone="danger" title={eroare} /> : null}
        <Button type="submit" variant="primary" size="touch-lg" className="w-full" loading={loading || link === 'verific'}>
          Salvează parola
        </Button>
      </form>
    </AuthFrame>
  )
}

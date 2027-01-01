'use client'

import { useMemo, useState } from 'react'
import Link from '@/components/app/LinkLaCerere'
import { useQuery } from '@tanstack/react-query'
import { Package, Pencil, Plus, Search } from 'lucide-react'

import { AppShell } from '@/components/app/AppShell'
import {
  ActiuniFisa,
  AntetFisa,
  BaraUnelte,
  BigInput,
  Button,
  CasetaFisa,
  CautareLista,
  CorpDesktop,
  EmptyState,
  FileDesktop,
  GrilaDetalii,
  ListRow,
  Notice,
  PastilaStare,
  RandLista,
  Segments,
  TabelDate,
  TitluLista,
  VedereListaDetaliu,
  kitTextAdaptiv as kitText,
} from '@/components/kit'
import { ComutatorVedere } from '@/components/comenzi/ComutatoareComenzi'
import { useEsteDesktop } from '@/lib/ui/useEsteDesktop'
import { useIdDinUrl, useVedereDinUrl } from '@/lib/ui/useIdDinUrl'
import { ProdusForm } from '@/components/produse/ProdusForm'
import { ScreenBody, ScreenHeader } from '@/components/setari/SetariUi'
import { useTrackModuleView } from '@/lib/analytics/useTrackModuleView'
import { detaliuProdus, pretProdus, produseAfisate, type FilaProduse } from '@/lib/produse/produs'
import { queryKeys } from '@/lib/query-keys'
import { getProduse, type Produs } from '@/lib/supabase/queries/produse'
import { cn } from '@/lib/utils'

/*
 * Pozele, „magazin public” / linkul de magazin și blocul „Asociație” (`ProductAssociationOfferBlock`) nu se mai
 * afișează aici până la magazinul nou (decizia din 21.11). Datele din bază rămân neatinse, iar componentele lor
 * (`AddProdusDialog`, `EditProdusDialog`, `ProductAssociationOfferBlock`) rămân în cod pentru atunci.
 */

const textFaraActive = (inactive: number) =>
  inactive > 0
    ? `${inactive === 1 ? 'Ai un produs inactiv' : `Ai ${inactive} produse inactive`}, în fila „Inactive”. ${inactive === 1 ? 'Îl poți activa' : 'Le poți activa'} de acolo.`
    : 'Adaugă ce vinzi: fructe, legume, gem. Apar la comenzi și vânzări.'

export function ProdusePageClient() {
  useTrackModuleView('produse')
  const [fila, setFila] = useState<FilaProduse>('activ')
  const [cautare, setCautare] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editat, setEditat] = useState<Produs | null>(null)

  const { data: produse = [], isLoading, isError, refetch } = useQuery({
    queryKey: queryKeys.produse,
    queryFn: getProduse,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  })

  const active = useMemo(() => produse.filter((produs) => produs.status === 'activ').length, [produse])
  const inactive = produse.length - active
  const lista = useMemo(() => produseAfisate(produse, fila, cautare), [produse, fila, cautare])

  const deschide = (produs: Produs | null) => {
    setEditat(produs)
    setFormOpen(true)
  }

  const addButton = (
    <Button type="button" variant="primary" size="touch-lg" className="w-full" onClick={() => deschide(null)}>
      <Plus aria-hidden />
      Produs
    </Button>
  )

  // Desktop (promptul 37, §3): listă + fișa produsului (sau Tabel), pe toată înălțimea.
  const esteDesktop = useEsteDesktop()
  const [idAles, alegeId] = useIdDinUrl()
  const [vedere, setVedere] = useVedereDinUrl()
  const corpDesktop = !esteDesktop ? null : (
    <CorpDesktop
      unelte={
        <BaraUnelte
          file={
            <FileDesktop<FilaProduse>
              aria-label="Ce produse arăt"
              options={[
                { value: 'activ', label: 'Active', count: active },
                { value: 'inactiv', label: 'Inactive', count: inactive },
              ]}
              value={fila}
              onValueChange={setFila}
            />
          }
          cautare={<CautareLista aria-label="Caută un produs" placeholder="Nume sau descriere" value={cautare} onChange={setCautare} />}
          mesaj={
            <Link href="/settings/pret-standard" className={cn('whitespace-nowrap text-primary hover:underline', kitText.secondary)}>
              Prețul la comenzi vine din „Prețul standard”
            </Link>
          }
          vedere={<ComutatorVedere vedere={vedere} onVedere={setVedere} />}
        />
      }
    >
      {isError ? (
        <div className="p-5">
          <Notice tone="danger" title="Produsele nu s-au încărcat">
            Verifică internetul și încearcă din nou.
          </Notice>
        </div>
      ) : isLoading ? (
        <div className="space-y-2 p-5" aria-busy="true" aria-label="Se încarcă produsele">
          <div className="h-14 animate-pulse rounded-box bg-surface-muted" />
          <div className="h-14 animate-pulse rounded-box bg-surface-muted" />
        </div>
      ) : vedere === 'tabel' ? (
        <TabelDate<Produs>
          eticheta="Produsele"
          coloane={[
            { id: 'nume', titlu: 'Produs', valoare: (produs) => produs.nume },
            { id: 'detaliu', titlu: 'Unitate · categorie', valoare: (produs) => detaliuProdus(produs) },
            { id: 'pret', titlu: 'Preț de listă', valoare: (produs) => Number(produs.pret_unitar) || null, afisare: (produs) => pretProdus(produs), aliniere: 'dreapta' },
            { id: 'status', titlu: 'Stare', valoare: (produs) => (produs.status === 'activ' ? 'Activ' : 'Inactiv') },
          ]}
          randuri={lista}
          cheie={(produs) => produs.id}
          onDeschide={(produs) => {
            setVedere('lista')
            alegeId(produs.id, { push: true })
          }}
          numeExport="produse"
          gol={<EmptyState icon={<Package />} title="Niciun produs aici" description="Schimbă fila sau căutarea." />}
        />
      ) : lista.length === 0 ? (
        <div className="p-6">
          <EmptyState
            icon={<Package />}
            title={cautare.trim() ? 'Niciun produs găsit' : fila === 'activ' ? 'Niciun produs activ' : 'Niciun produs inactiv'}
            description={cautare.trim() ? 'Încearcă alt nume.' : fila === 'activ' ? textFaraActive(inactive) : 'Produsele dezactivate apar aici.'}
          />
        </div>
      ) : (
        <VedereListaDetaliu<Produs>
          etichetaLista="Produsele"
          elemente={lista}
          cheie={(produs) => produs.id}
          idAles={idAles}
          onAlege={(id, { push }) => alegeId(id, { push })}
          capLista={<TitluLista>{lista.length} {lista.length === 1 ? 'produs' : 'produse'}</TitluLista>}
          randeazaRand={(produs) => <RandLista nume={produs.nume} valoare={pretProdus(produs)} detalii={detaliuProdus(produs)} />}
          randeazaFisa={(produs) => (
            <div className="space-y-3.5">
              <AntetFisa
                titlu={produs.nume}
                stare={<PastilaStare tone={produs.status === 'activ' ? 'success' : 'neutral'}>{produs.status === 'activ' ? 'Activ' : 'Inactiv'}</PastilaStare>}
                context={detaliuProdus(produs)}
                actiuni={<ActiuniFisa principala={{ cheie: 'editeaza', eticheta: 'Editează', icon: <Pencil aria-hidden />, onClick: () => deschide(produs) }} />}
              />
              <GrilaDetalii
                elemente={[
                  { cheie: 'pret', eticheta: 'Preț de listă', valoare: pretProdus(produs) },
                  { cheie: 'unitate', eticheta: 'Unitate · categorie', valoare: detaliuProdus(produs) },
                  { cheie: 'gramaj', eticheta: 'Gramaj', valoare: produs.gramaj_per_unitate ? `${produs.gramaj_per_unitate} g` : '—' },
                  { cheie: 'descriere', eticheta: 'Descriere', valoare: produs.descriere?.trim() || '—', lat: 3 },
                ]}
              />
              <CasetaFisa titlu="Prețul la comenzi" className="max-w-2xl">
                Comenzile iau prețul din{' '}
                <Link href="/settings/pret-standard" className="font-semibold text-primary hover:underline">
                  Setări › Prețul standard
                </Link>
                ; aici e prețul de listă al produsului.
              </CasetaFisa>
            </div>
          )}
        />
      )}
    </CorpDesktop>
  )

  return (
    <AppShell
      desktop={esteDesktop ? 'plin' : undefined}
      header={
        <ScreenHeader
          title="Produse"
          backHref="/mai-mult"
          desktop={{
            cifre: [
              { cheie: 'active', valoare: active, eticheta: active === 1 ? 'activ' : 'active' },
              { cheie: 'inactive', valoare: inactive, eticheta: inactive === 1 ? 'inactiv' : 'inactive' },
            ],
            actiune: !isLoading ? { label: 'Produs', onClick: () => deschide(null) } : null,
          }}
        />
      }
      bottomBarFixed
      bottomBar={
        !isLoading ? (
          <div className="mx-auto w-full max-w-md px-4">
            <div className="rounded-box shadow-2">{addButton}</div>
          </div>
        ) : undefined
      }
    >
      {esteDesktop ? corpDesktop : (
      <ScreenBody className="space-y-3.5 pb-28">
        <div className="hidden md:block lg:max-w-md">{addButton}</div>

        <Segments
          aria-label="Ce produse arăt"
          options={[
            { value: 'activ', label: 'Active', count: active > 0 ? active : undefined },
            { value: 'inactiv', label: 'Inactive', count: inactive > 0 ? inactive : undefined },
          ]}
          value={fila}
          onValueChange={setFila}
        />

        {produse.length > 5 ? (
          <BigInput
            aria-label="Caută un produs"
            type="search"
            value={cautare}
            onChange={(event) => setCautare(event.target.value)}
            placeholder="Caută un produs"
            autoComplete="off"
            enterKeyHint="search"
            leading={<Search aria-hidden className="size-5" />}
          />
        ) : null}

        {isError ? (
          <Notice
            tone="danger"
            title="Produsele nu s-au încărcat"
            action={
              <Button type="button" variant="neutral" size="touch" className="w-full" onClick={() => void refetch()}>
                Încearcă din nou
              </Button>
            }
          >
            Verifică internetul și încearcă din nou.
          </Notice>
        ) : isLoading ? (
          <div className="space-y-2" aria-busy="true" aria-label="Se încarcă produsele">
            <div className="h-[68px] animate-pulse rounded-box bg-surface-muted" />
            <div className="h-[68px] animate-pulse rounded-box bg-surface-muted" />
            <div className="h-[68px] animate-pulse rounded-box bg-surface-muted" />
          </div>
        ) : lista.length > 0 ? (
          <ul className="space-y-2">
            {lista.map((produs) => (
              <li key={produs.id}>
                <ListRow
                  title={produs.nume}
                  detail={detaliuProdus(produs)}
                  trailing={<span className={cn('whitespace-nowrap font-extrabold tabular-nums text-fg', kitText.base)}>{pretProdus(produs)}</span>}
                  onClick={() => deschide(produs)}
                  aria-label={`${produs.nume}, ${detaliuProdus(produs)}, ${pretProdus(produs)}. Deschide`}
                />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            icon={<Package />}
            title={cautare.trim() ? 'Niciun produs găsit' : fila === 'activ' ? 'Niciun produs activ' : 'Niciun produs inactiv'}
            description={
              cautare.trim()
                ? 'Încearcă alt nume.'
                : fila === 'activ'
                  ? textFaraActive(inactive)
                  : 'Produsele dezactivate apar aici.'
            }
          />
        )}

        <Notice tone="info" title="Prețul la comenzi vine din „Prețul standard”">
          Îl schimbi din{' '}
          <Link href="/settings/pret-standard" className="font-bold underline underline-offset-2">
            Setări › Prețul standard
          </Link>
          ; aici e prețul de listă al produsului.
        </Notice>
      </ScreenBody>
      )}

      <ProdusForm open={formOpen} onOpenChange={setFormOpen} produs={editat} />
    </AppShell>
  )
}

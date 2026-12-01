'use client'

import { useState } from 'react'
import { Check, Pencil, Trash2 } from 'lucide-react'

import {
  ActiuniFisa,
  AntetFisa,
  BandaCifre,
  BaraUnelte,
  Button,
  CampDesktop,
  CasetaFisa,
  CautareLista,
  ChipuriFiltru,
  EtichetaCamp,
  FileDesktop,
  GrilaDetalii,
  IstoricMic,
  MeniuSortare,
  MesajUnelte,
  PastilaStare,
  PlacaCifra,
  RandLista,
  TabelMic,
} from '@/components/kit'

import { KitSection, Stare } from './KitShowcaseClient'

/**
 * Componentele de desktop (promptul 37, §1), zi și noapte. Pe pagina kitului se văd la orice lățime (secțiunea e
 * doar pentru superadmin), deși în aplicație apar doar de la 1024 px.
 */
export function DesktopSections() {
  const [fila, setFila] = useState('livrat')
  const [sursa, setSursa] = useState('toate')
  const [sortare, setSortare] = useState('noi')
  const [text, setText] = useState('')

  return (
    <>
      <KitSection id="desktop-antet" title="Desktop · antet și bara de unelte" description="Antetul de 52 px are banda de cifre; bara de unelte de 46 px are un singur rând (ce nu încape trece în „Filtre”).">
        <Stare label="Banda de cifre">
          <BandaCifre
            cifre={[
              { valoare: '4', eticheta: 'comenzi luna asta' },
              { valoare: '410', eticheta: 'butași' },
              { valoare: '915 lei', eticheta: 'de încasat', ton: 'avertizare' },
            ]}
          />
        </Stare>
        <Stare label="Bara de unelte">
          <BaraUnelte
            file={
              <FileDesktop
                aria-label="Filele"
                value={fila}
                onValueChange={setFila}
                options={[
                  { value: 'livrat', label: 'De livrat', count: 2 },
                  { value: 'luna', label: 'Luna asta', count: 4 },
                  { value: 'toate', label: 'Toate', count: 4 },
                ]}
              />
            }
            cautare={<CautareLista aria-label="Caută" placeholder="Client sau soi" value={text} onChange={setText} />}
            sortare={<MeniuSortare value={sortare} onValueChange={setSortare} options={[{ value: 'noi', label: 'Cele mai noi' }, { value: 'vechi', label: 'Cele mai vechi' }]} />}
            filtre={<ChipuriFiltru aria-label="Sursele" value={sursa} onValueChange={setSursa} options={[{ value: 'toate', label: 'Toate sursele', count: 4 }, { value: 'wa', label: 'WhatsApp', count: 2 }]} />}
            mesaj={<MesajUnelte>Din sezonul trecut: 2 comenzi · 1.250 lei de încasat</MesajUnelte>}
          />
        </Stare>
        <Stare label="Butoane de 32 px">
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" size="d">
              <Check aria-hidden />
              Marchează livrată
            </Button>
            <Button variant="neutral" size="d">
              Încasează
            </Button>
            <Button variant="quiet" size="d">
              Renunță
            </Button>
          </div>
        </Stare>
      </KitSection>

      <KitSection id="desktop-fisa" title="Desktop · rândul din listă și fișa" description="Rândul are ~56 px; fișa: capul pe o linie, grila de 3 coloane, casetele.">
        <Stare label="Rând de listă">
          <div className="max-w-sm border-l-[3px] border-l-primary bg-primary-soft px-3.5 py-2">
            <RandLista nume="Ilie Cati" valoare="900 lei" detalii="Delniwa · 300 buc · 1 mar. 2027" stare={<PastilaStare tone="info">Nouă</PastilaStare>} />
          </div>
        </Stare>
        <Stare label="Capul fișei">
          <AntetFisa
            titlu="Ilie Cati"
            stare={<PastilaStare tone="info">Nouă</PastilaStare>}
            context="comandată 17 nov. · WhatsApp"
            actiuni={
              <ActiuniFisa
                principala={{ cheie: 'livrat', eticheta: 'Marchează livrată', icon: <Check aria-hidden /> }}
                rand={[{ cheie: 'edit', eticheta: 'Editează', icon: <Pencil aria-hidden /> }]}
                meniu={[{ cheie: 'sterge', eticheta: 'Șterge', icon: <Trash2 aria-hidden />, pericol: true }]}
              />
            }
          />
        </Stare>
        <Stare label="Grila detaliilor">
          <GrilaDetalii
            elemente={[
              { eticheta: 'Livrare', valoare: '1 mar. 2027' },
              { eticheta: 'Telefon', valoare: '0741 220 118' },
              { eticheta: 'Butași', valoare: '300 buc' },
              { eticheta: 'Adresă', valoare: 'Buzău, sat Brădeanu', lat: 2 },
              { eticheta: 'De încasat', valoare: '900 lei', ton: 'avertizare' },
            ]}
          />
        </Stare>
        <Stare label="Casete">
          <div className="grid gap-3.5 xl:grid-cols-2">
            <CasetaFisa titlu="Soiurile" padding={false}>
              <TabelMic
                eticheta="Soiurile"
                randuri={[{ soi: 'Delniwa', buc: 300 }]}
                cheie={(rand) => rand.soi}
                coloane={[
                  { id: 'soi', titlu: 'Soi', afisare: (rand) => rand.soi },
                  { id: 'buc', titlu: 'Bucăți', dreapta: true, afisare: (rand) => rand.buc, total: 300 },
                ]}
              />
            </CasetaFisa>
            <CasetaFisa titlu="Istoric" padding={false}>
              <IstoricMic
                pasi={[
                  { cand: '17 nov.', ce: 'Comandă primită (WhatsApp)' },
                  { cand: '1 mar.', ce: 'Livrare programată', viitor: true },
                ]}
              />
            </CasetaFisa>
          </div>
        </Stare>
        <Stare label="Plăci joase și câmpuri">
          <div className="grid max-w-2xl grid-cols-3 gap-3">
            <PlacaCifra ton="principal" valoare="12.450 lei" eticheta="Venit sezon" />
            <PlacaCifra valoare="1.240" unitate="kg" eticheta="Recoltat" />
            <PlacaCifra ton="avertizare" valoare="915 lei" eticheta="De încasat" />
          </div>
          <div className="grid max-w-md grid-cols-2 gap-3 pt-3">
            <EtichetaCamp eticheta="Suma încasată" htmlFor="kit-d-suma">
              <CampDesktop id="kit-d-suma" defaultValue="700" sufix="lei" />
            </EtichetaCamp>
            <EtichetaCamp eticheta="Data" htmlFor="kit-d-data">
              <CampDesktop id="kit-d-data" type="date" defaultValue="2026-12-01" />
            </EtichetaCamp>
          </div>
        </Stare>
      </KitSection>
    </>
  )
}

import { citesteMagazieSiIesiri, type ClientCitireProfit } from '@/lib/rapoarte/date-profit'
import { createClient } from '@/lib/supabase/server'
import { citesteTot } from '@/lib/supabase/toate-randurile'
import { RapoartePageClient } from './RapoartePageClient'

export default async function RapoartePage() {
  const supabase = await createClient()

  // Listele întregi, pe pagini: dintr-o listă tăiată ies totaluri greșite. O citire picată dă ecranul de eroare, nu zerouri.
  const [recoltari, vanzari, cheltuieli, parcele, culegatori, clienti, butasi, investitii, comenziLivrate] = await Promise.all([
    citesteTot((de, pana) =>
      supabase
        .from('recoltari')
        .select('id,data,parcela_id,culegator_id,kg_cal1,kg_cal2,valoare_munca_lei')
        .order('data', { ascending: false })
        .order('id', { ascending: true })
        .range(de, pana),
    ),
    citesteTot((de, pana) =>
      supabase
        .from('vanzari')
        .select('id,data,client_id,cantitate_kg,pret_lei_kg,status_plata,data_incasare')
        .order('data', { ascending: false })
        .order('id', { ascending: true })
        .range(de, pana),
    ),
    // `*`: `parcela_id` (promptul 44) vine după migrare, fără să ceară o coloană care poate lipsi.
    citesteTot((de, pana) =>
      supabase.from('cheltuieli_diverse').select('*').order('data', { ascending: false }).order('id', { ascending: true }).range(de, pana),
    ),
    // `rol`: parcelele personale nu intră la kg recoltate în plăci.
    citesteTot((de, pana) =>
      supabase
        .from('parcele')
        .select('id,nume_parcela,nr_plante,rol,suprafata_m2,an_plantare,status,status_operational')
        .order('id', { ascending: true })
        .range(de, pana),
    ),
    citesteTot((de, pana) => supabase.from('culegatori').select('id,nume_prenume').order('id', { ascending: true }).range(de, pana)),
    citesteTot((de, pana) => supabase.from('clienti').select('id,nume_client').order('id', { ascending: true }).range(de, pana)),
    // Material săditor: venitul = comenzile livrate (la data livrării, `butasiRevenueDate` ignoră restul); celelalte
    // comenzi neanulate, cu `avans_suma`, intră doar în caseta sezonului de butași (promptul 37, §4).
    citesteTot((de, pana) =>
      supabase
        .from('vanzari_butasi')
        .select('id,status,total_lei,data_livrare_estimata,data_comanda,avans_suma,created_at')
        .neq('status', 'anulata')
        .order('id', { ascending: true })
        .range(de, pana),
    ),
    // Investițiile: secțiune proprie, nu intră la cheltuieli și nu scad din profit.
    citesteTot((de, pana) =>
      supabase
        .from('investitii')
        .select('id,data,categorie,suma_lei,parcela_id,furnizor,descriere,document_url')
        .order('data', { ascending: false })
        .order('id', { ascending: true })
        .range(de, pana),
    ),
    // Doar ca să știm dacă perioada are ceva (promptul 55): o livrare fără bani încă nu face perioada goală.
    citesteTot((de, pana) =>
      supabase.from('comenzi').select('status,data_livrare,data_comanda').eq('status', 'livrata').order('id', { ascending: true }).range(de, pana),
    ),
  ])

  // Magazia (promptul 28) și parcela fiecărei ieșiri (promptul 35, §8): pentru linia „Tratamente: X lei” și profitul
  // estimat pe parcelă. Doar proprietarul le citește (RLS); fără migrare, listele sunt goale. Aceeași citire ca în fișa
  // parcelei (promptul 36, §A6): `citesteMagazieSiIesiri`.
  const { magazieMiscari, iesiriParcele, cheltuieliMagazie } = await citesteMagazieSiIesiri(supabase as unknown as ClientCitireProfit)

  return (
    <RapoartePageClient
      magazieMiscari={magazieMiscari}
      iesiriParcele={iesiriParcele}
      cheltuieliMagazie={cheltuieliMagazie}
      comenziLivrate={comenziLivrate}
      date={{ recoltari, vanzari, cheltuieli, parcele, culegatori, clienti, butasi, investitii }}
    />
  )
}

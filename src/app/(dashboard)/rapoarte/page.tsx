import { citesteMagazieSiIesiri, type ClientCitireProfit } from '@/lib/rapoarte/date-profit'
import { createClient } from '@/lib/supabase/server'
import { RapoartePageClient } from './RapoartePageClient'

export default async function RapoartePage() {
  const supabase = await createClient()

  const [{ data: recoltari = [] }, { data: vanzari = [] }, { data: cheltuieli = [] }, { data: parcele = [] }, { data: culegatori = [] }, { data: clienti = [] }, { data: butasiLivrate = [] }, { data: investitii = [] }] =
    await Promise.all([
      supabase
        .from('recoltari')
        .select('id,data,parcela_id,culegator_id,kg_cal1,kg_cal2,valoare_munca_lei')
        .order('data', { ascending: false }),
      supabase
        .from('vanzari')
        .select('id,data,client_id,cantitate_kg,pret_lei_kg,status_plata,data_incasare')
        .order('data', { ascending: false }),
      // `*`: `parcela_id` (promptul 44) vine după migrare, fără să ceară o coloană care poate lipsi.
      supabase
        .from('cheltuieli_diverse')
        .select('*')
        .order('data', { ascending: false }),
      // `rol`: parcelele personale nu intră la kg recoltate în plăci.
      supabase.from('parcele').select('id,nume_parcela,nr_plante,rol,suprafata_m2,an_plantare,status,status_operational'),
      supabase.from('culegatori').select('id,nume_prenume'),
      supabase.from('clienti').select('id,nume_client'),
      // Material săditor: venitul = comenzile livrate (la data livrării, `butasiRevenueDate` ignoră restul); celelalte
      // comenzi neanulate, cu `avans_suma`, intră doar în caseta sezonului de butași (promptul 37, §4).
      supabase
        .from('vanzari_butasi')
        .select('id,status,total_lei,data_livrare_estimata,data_comanda,avans_suma,created_at')
        .neq('status', 'anulata'),
      // Investițiile: secțiune proprie, nu intră la cheltuieli și nu scad din profit.
      supabase
        .from('investitii')
        .select('id,data,categorie,suma_lei,parcela_id,furnizor,descriere,document_url')
        .order('data', { ascending: false }),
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
      date={{
        recoltari: recoltari ?? [],
        vanzari: vanzari ?? [],
        cheltuieli: cheltuieli ?? [],
        parcele: parcele ?? [],
        culegatori: culegatori ?? [],
        clienti: clienti ?? [],
        butasi: butasiLivrate ?? [],
        investitii: investitii ?? [],
      }}
    />
  )
}

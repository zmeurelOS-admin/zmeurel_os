# Raport 49 — mesajul WhatsApp și indexurile duble

Branch `redesign/49` (din `origin/main`, `60abf2a`). **Nu e îmbinat.** Migrările **nu sunt aplicate**. În producție s-a
citit doar structura (`pg_indexes`, `pg_policies`, funcțiile de drepturi); nu s-a scris nimic.

## 1. Mesajul WhatsApp

Mesajul se salva într-o coloană care nu există, deci salvarea eșua mereu, iar toată lumea trimitea mesajul de bază.

- **Migrarea** `20261218100000_mesaj_whatsapp.sql`: coloana `tenant_settings.whatsapp_b2b_message` (opțională, cel mult
  600 de caractere) și funcția `mesaj_whatsapp_pentru_clienti()`. Nicio politică schimbată, `setari_pentru_module()`
  neatinsă.
- **Citirea** trece prin `citesteDupaDrepturi`: proprietarul din tabel, operatorul prin funcție. Fără migrare sau fără
  mesaj salvat rămâne mesajul de bază.
- **Editarea** („Mesajul WhatsApp implicit” din „Mai multe”) apare doar la proprietar. Operatorul trimite mesajul salvat,
  din fișa clientului.
- **Tipurile** sunt actualizate; `waSettingsTable` și cast-ul lui au dispărut.

| Cine | Primește |
|---|---|
| Proprietarul | mesajul fermei lui |
| Operator cu „Citește” sau „Scrie” pe Clienți | mesajul fermei |
| Operator fără Clienți, operator vechi fără drepturi salvate, operator oprit | `null` |
| Vizitator (`anon`) | refuzat |

Trei lucruri în plus față de cerință, legate direct de ea:

1. Salvarea trece prin `saveTenantSettingsRow`, ca restul setărilor: cere rândul înapoi, deci o scriere refuzată nu mai
   poate părea reușită.
2. După salvare, mesajul nou rămâne și când ieși din Clienți și revii. Înainte, pagina redeschisă ar fi arătat mesajul
   vechi din memoria aplicației.
3. O eroare de rețea la citire se reîncearcă, în loc să treacă drept „fără mesaj salvat”. Ecranul arată între timp
   mesajul de bază.

## 2. Indexurile duble

`20261218110000_indexuri_duble.sql` șterge cele 26 de indexuri cerute, într-o tranzacție, cu `lock_timeout` de 3 secunde.

- **Garda** verifică toată lista înaintea primei ștergeri: perechea există, e validă și are aceeași definiție (tabel,
  metodă, coloane, ordine, sortare, predicat). La `farm_invites`, `shop_campaign_milestones` și `tenant_settings` perechea
  trebuie să fie indexul unic al constrângerii. La orice abatere nu se șterge nimic, iar eroarea numește indexul.
- **În producție, acum:** toate cele 26 există și toate cele 26 de perechi trec condițiile gărzii (verificat cu un
  `select`). Cele 26 ocupă 5,6 MB; câștigul e mai ales la scriere, nu la spațiu.
- **Anularea:** `docs/redesign/indexuri/anulare-49.sql`, după definițiile din producție (`indexuri-productie.json`).

## Probele

| Proba | Rezultat |
|---|---|
| `proba-49-local.mjs` (PGlite), mesajul | migrarea de două ori; salvare și recitire; cine îl primește; limita de 600; politicile neschimbate |
| `proba-49-local.mjs`, indexurile | migrarea de două ori (pleacă exact 26); garda oprește la fiecare din cele 26 de perechi lipsă și la 9 feluri de abatere; anularea de două ori, definiții identice |
| `test:critical:unit` | 276 de fișiere, 2291 de teste trecute |
| `lint` | 0 erori, 4 avertismente vechi |
| `typecheck`, `check:kit`, `build` | trec |
| `check:critical` | trece, după schimbarea de mai jos |

**`check:critical` a picat de trei ori înainte să treacă**, de fiecare dată doar pentru că unul până la trei teste lungi
(cheltuiala recurentă, „Altele” din Lucrări, comanda de butași pe desktop) depășeau limita de 5 secunde. Singure trec în
câteva secunde, iar pe `origin/main`, pe aceeași mașină, cad aceleași trei. Limita din `vitest.critical.config.ts` e acum
de 15 secunde; niciun test nu s-a schimbat.

Teste noi: `mesaj-whatsapp.test.ts`, `ClientPageClient.test.tsx` (operatorul nu vede editarea), `migrari-49.test.ts`.

Nerulate: testele e2e. Salvarea reală se poate proba abia după migrare.

## Pașii de aplicare

Ordinea dintre aplicație și migrări nu contează. Până la prima migrare, salvarea mesajului dă eroare, ca azi.

1. Îmbini și publici aplicația.
2. Aplici `20261218100000_mesaj_whatsapp.sql`.
3. Verifici ca proprietar, într-un cont demo: Clienți → „Mai multe” → „Mesajul WhatsApp implicit” → salvezi, reîncarci
   pagina, mesajul rămâne. Ca operator cu Clienți: intrarea nu apare, iar „Trimite anunțul pe WhatsApp” (la un client
   patiserie sau magazin) deschide mesajul salvat.
4. Într-o oră liniștită, aplici `20261218110000_indexuri_duble.sql`. Ștergerea blochează pentru scurt timp 21 de tabele,
   printre care comenzile, vânzările și recoltările.
   - „lock timeout”: nu s-a schimbat nimic, o rulezi din nou.
   - „Indexuri schimbate, nu s-a șters nimic: …”: ceva s-a schimbat în bază între timp; nu ocoli garda.
5. Verifici că au plecat (trebuie să dea 0):

```sql
select count(*) from pg_indexes where schemaname = 'public' and indexname in (
  'analytics_events_created_at_idx', 'analytics_events_module_idx', 'analytics_events_event_name_idx',
  'analytics_events_tenant_id_idx', 'recoltari_parcela_id_idx', 'vanzari_client_id_idx', 'idx_cheltuieli_tenant',
  'idx_recoltari_tenant', 'idx_activitati_tenant', 'idx_vanzari_tenant', 'comenzi_tenant_idx', 'idx_clienti_tenant',
  'idx_culegatori_tenant', 'idx_investitii_tenant', 'idx_parcele_tenant', 'profiles_tenant_id_idx',
  'ajustari_stoc_tenant_idx', 'alert_dismissals_user_tenant_idx', 'crop_varieties_tenant_id_idx', 'crops_tenant_id_idx',
  'farm_invites_token_idx', 'shop_campaign_milestones_campaign_id_threshold_idx', 'idx_tenant_settings_tenant_id',
  'idx_vanzari_butasi_tenant', 'vanzari_butasi_items_tenant_id_idx', 'idx_activitati_extra_tenant');
```

Dacă ceva nu merge: la indexuri, `anulare-49.sql`; la mesaj, `drop function public.mesaj_whatsapp_pentru_clienti();`
(coloana se lasă, altfel se pierd mesajele salvate).

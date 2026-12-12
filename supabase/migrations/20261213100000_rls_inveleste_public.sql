-- Promptul 42, §1: funcțiile din politicile RLS rulează o dată pe interogare, nu pe fiecare rând.
--
-- Tabelele aplicației.
--
-- NEAPLICATĂ la scriere. O aplică Andrei, în editorul SQL Supabase, tot fișierul odată. Se poate rula de mai multe ori.
-- GENERATĂ de scripts/rls-inveleste.mjs din docs/redesign/rls/politici-productie.json (citită din producție la
-- 2026-12-12 21:43:03.139567+00). Nu se editează de mână.
--
-- 247 de politici, pe 70 de tabele: singura schimbare e `f()` → `(select f())` la funcțiile care depind doar de
-- sesiune (auth.uid, current_tenant_id, is_superadmin, operator_can_read, operator_can_write). Funcțiile care primesc o
-- coloană a rândului (is_tenant_owner(tenant_id) …) rămân cum sunt. Numele, comenzile și rolurile politicilor nu se ating.
--
-- Totul sau nimic: garda de la început oprește migrarea dacă o politică s-a schimbat între timp, iar cea de la sfârșit
-- anulează tot dacă o expresie diferă altfel decât prin învelire. Dacă un tabel e ținut ocupat peste 3 secunde, migrarea
-- se anulează singură („lock timeout”): se rulează din nou.
--
-- Anulare: docs/redesign/rls/anulare-public.sql.

begin;
set local lock_timeout = '3s';
set local search_path = '';

-- Politicile așteptate: s = schema, t = tabelul, p = politica, a = amprenta (comanda, rolurile, expresiile dezvelite).
set local caiet.rls_politici = $lista$[
  {"s":"public","t":"activitati_agricole","p":"activitati_agricole_delete","a":"e1a60efa584b919692d5164aad497557"},
  {"s":"public","t":"activitati_agricole","p":"activitati_agricole_insert","a":"547e50c409b3d9245c1493205023b260"},
  {"s":"public","t":"activitati_agricole","p":"activitati_agricole_select","a":"d0927d08acf6da932cfcae800610f843"},
  {"s":"public","t":"activitati_agricole","p":"activitati_agricole_update","a":"8ccb28dc7cc3648dd040455cdfd8f5b0"},
  {"s":"public","t":"activitati_extra_season","p":"activitati_extra_season_delete","a":"e1a60efa584b919692d5164aad497557"},
  {"s":"public","t":"activitati_extra_season","p":"activitati_extra_season_insert","a":"547e50c409b3d9245c1493205023b260"},
  {"s":"public","t":"activitati_extra_season","p":"activitati_extra_season_select","a":"d0927d08acf6da932cfcae800610f843"},
  {"s":"public","t":"activitati_extra_season","p":"activitati_extra_season_update","a":"8ccb28dc7cc3648dd040455cdfd8f5b0"},
  {"s":"public","t":"ajustari_stoc","p":"ajustari_stoc_select","a":"d0927d08acf6da932cfcae800610f843"},
  {"s":"public","t":"alert_dismissals","p":"alert_dismissals_delete","a":"70ea19684bb84e4a6bd630c1c3237841"},
  {"s":"public","t":"alert_dismissals","p":"alert_dismissals_insert","a":"66359234f98c4226776d0c8b2544bb45"},
  {"s":"public","t":"alert_dismissals","p":"alert_dismissals_select","a":"a9c4ced3ed7fef84c91da45dacb27452"},
  {"s":"public","t":"alert_dismissals","p":"alert_dismissals_update","a":"9fe9ac5b4a4207656771b58d540162fc"},
  {"s":"public","t":"analize_fructe","p":"analize_fructe_delete","a":"e1a60efa584b919692d5164aad497557"},
  {"s":"public","t":"analize_fructe","p":"analize_fructe_insert","a":"b61142ba199acfc352b89b4f09a7cab0"},
  {"s":"public","t":"analize_fructe","p":"analize_fructe_select","a":"71dc25a28cc7f2d9cb6b8dd80da7f054"},
  {"s":"public","t":"analize_fructe","p":"analize_fructe_update","a":"ec7e31a19ecc8af3aa8750cbdd8cc718"},
  {"s":"public","t":"analize_fructe_parcele","p":"analize_fructe_parcele_delete","a":"e30f274654097d06ed528aa6cab3c82c"},
  {"s":"public","t":"analize_fructe_parcele","p":"analize_fructe_parcele_insert","a":"b61142ba199acfc352b89b4f09a7cab0"},
  {"s":"public","t":"analize_fructe_parcele","p":"analize_fructe_parcele_select","a":"71dc25a28cc7f2d9cb6b8dd80da7f054"},
  {"s":"public","t":"analize_fructe_substante","p":"analize_fructe_substante_delete","a":"e30f274654097d06ed528aa6cab3c82c"},
  {"s":"public","t":"analize_fructe_substante","p":"analize_fructe_substante_insert","a":"b61142ba199acfc352b89b4f09a7cab0"},
  {"s":"public","t":"analize_fructe_substante","p":"analize_fructe_substante_select","a":"71dc25a28cc7f2d9cb6b8dd80da7f054"},
  {"s":"public","t":"analize_fructe_substante","p":"analize_fructe_substante_update","a":"ec7e31a19ecc8af3aa8750cbdd8cc718"},
  {"s":"public","t":"analytics_events","p":"analytics_events_insert_own_tenant","a":"66359234f98c4226776d0c8b2544bb45"},
  {"s":"public","t":"analytics_events","p":"analytics_events_select_own","a":"a9c4ced3ed7fef84c91da45dacb27452"},
  {"s":"public","t":"analytics_events","p":"analytics_events_superadmin_delete","a":"c7562ad2bb0ae831a9ec82964114cf4f"},
  {"s":"public","t":"analytics_events","p":"analytics_events_superadmin_insert","a":"ab5c4d7c9f21cd427c0f2de968c1d64f"},
  {"s":"public","t":"analytics_events","p":"analytics_events_superadmin_select","a":"17e40882c7a5a67d5ff073eea7672491"},
  {"s":"public","t":"analytics_events","p":"analytics_events_superadmin_update","a":"6fcd2b38f8d226efe67653ef0b10ec5c"},
  {"s":"public","t":"aplicari_tratament","p":"aplicari_tratament_delete","a":"e1a60efa584b919692d5164aad497557"},
  {"s":"public","t":"aplicari_tratament","p":"aplicari_tratament_insert","a":"b61142ba199acfc352b89b4f09a7cab0"},
  {"s":"public","t":"aplicari_tratament","p":"aplicari_tratament_select","a":"d0927d08acf6da932cfcae800610f843"},
  {"s":"public","t":"aplicari_tratament","p":"aplicari_tratament_update","a":"ec7e31a19ecc8af3aa8750cbdd8cc718"},
  {"s":"public","t":"aplicari_tratament_produse","p":"aplicari_tratament_produse_delete","a":"e1a60efa584b919692d5164aad497557"},
  {"s":"public","t":"aplicari_tratament_produse","p":"aplicari_tratament_produse_insert","a":"b7537f7ed5ce6ab120f0f263ecbb5b05"},
  {"s":"public","t":"aplicari_tratament_produse","p":"aplicari_tratament_produse_select","a":"d0927d08acf6da932cfcae800610f843"},
  {"s":"public","t":"aplicari_tratament_produse","p":"aplicari_tratament_produse_update","a":"d75afba8940587fea52fb51e178f8897"},
  {"s":"public","t":"association_members","p":"association_members_delete_privileged","a":"d34024cf7a415a54034637241f21f30a"},
  {"s":"public","t":"association_members","p":"association_members_insert_privileged","a":"3121722d978b1cea6c8c56a546cc512b"},
  {"s":"public","t":"association_members","p":"association_members_select_superadmin","a":"17e40882c7a5a67d5ff073eea7672491"},
  {"s":"public","t":"association_members","p":"association_members_update_privileged","a":"98287bff70e9629d7bf6fe599f13e59a"},
  {"s":"public","t":"audit_logs","p":"audit_logs_superadmin_delete","a":"c7562ad2bb0ae831a9ec82964114cf4f"},
  {"s":"public","t":"audit_logs","p":"audit_logs_superadmin_insert","a":"ab5c4d7c9f21cd427c0f2de968c1d64f"},
  {"s":"public","t":"audit_logs","p":"audit_logs_superadmin_select","a":"17e40882c7a5a67d5ff073eea7672491"},
  {"s":"public","t":"audit_logs","p":"audit_logs_superadmin_update","a":"6fcd2b38f8d226efe67653ef0b10ec5c"},
  {"s":"public","t":"capcane_montate","p":"capcane_montate_delete","a":"e1a60efa584b919692d5164aad497557"},
  {"s":"public","t":"capcane_montate","p":"capcane_montate_insert","a":"b61142ba199acfc352b89b4f09a7cab0"},
  {"s":"public","t":"capcane_montate","p":"capcane_montate_select","a":"71dc25a28cc7f2d9cb6b8dd80da7f054"},
  {"s":"public","t":"capcane_montate","p":"capcane_montate_update","a":"ec7e31a19ecc8af3aa8750cbdd8cc718"},
  {"s":"public","t":"capcane_verificari","p":"capcane_verificari_delete","a":"e1a60efa584b919692d5164aad497557"},
  {"s":"public","t":"capcane_verificari","p":"capcane_verificari_insert","a":"b61142ba199acfc352b89b4f09a7cab0"},
  {"s":"public","t":"capcane_verificari","p":"capcane_verificari_select","a":"71dc25a28cc7f2d9cb6b8dd80da7f054"},
  {"s":"public","t":"capcane_verificari","p":"capcane_verificari_update","a":"ec7e31a19ecc8af3aa8750cbdd8cc718"},
  {"s":"public","t":"cheltuieli_diverse","p":"cheltuieli_diverse_delete","a":"2e173291cab3d2991a0ba09e4c13c7ca"},
  {"s":"public","t":"cheltuieli_diverse","p":"cheltuieli_diverse_insert","a":"629887c2a3394188cbd8805d048921cf"},
  {"s":"public","t":"cheltuieli_diverse","p":"cheltuieli_diverse_select","a":"15c61f41a180a2b9a4d4d2916f3f72e6"},
  {"s":"public","t":"cheltuieli_diverse","p":"cheltuieli_diverse_update","a":"b82af1bb474a7351f41c33b756bc98de"},
  {"s":"public","t":"cheltuieli_recurente","p":"cheltuieli_recurente_delete","a":"e1a60efa584b919692d5164aad497557"},
  {"s":"public","t":"cheltuieli_recurente","p":"cheltuieli_recurente_insert","a":"c2c34aa24075d32eab06506f8dc10812"},
  {"s":"public","t":"cheltuieli_recurente","p":"cheltuieli_recurente_select","a":"e13d8ebabc201660acbdd09a3a3864c9"},
  {"s":"public","t":"cheltuieli_recurente","p":"cheltuieli_recurente_update","a":"c4d1a8f9507b05f174365f8e019db7b3"},
  {"s":"public","t":"clienti","p":"clienti_delete","a":"e1a60efa584b919692d5164aad497557"},
  {"s":"public","t":"clienti","p":"clienti_insert","a":"b20b297cb1808ddf8be0f0fce736be64"},
  {"s":"public","t":"clienti","p":"clienti_select","a":"d0927d08acf6da932cfcae800610f843"},
  {"s":"public","t":"clienti","p":"clienti_update","a":"924416ab3bd4069bb332cefd566d214d"},
  {"s":"public","t":"comenzi","p":"comenzi_delete","a":"e1a60efa584b919692d5164aad497557"},
  {"s":"public","t":"comenzi","p":"comenzi_insert","a":"03d83a381a22c30c161f08af96ad9d5b"},
  {"s":"public","t":"comenzi","p":"comenzi_select","a":"d0927d08acf6da932cfcae800610f843"},
  {"s":"public","t":"comenzi","p":"comenzi_update","a":"c2439be2f34e8feb47a1d4a7e2a13723"},
  {"s":"public","t":"configurari_parcela_sezon","p":"configurari_parcela_sezon_delete","a":"7af7609991c9dc1171ed3e9846ed51b0"},
  {"s":"public","t":"configurari_parcela_sezon","p":"configurari_parcela_sezon_insert","a":"30bcce96c3922e635bf45e15da7b7ad7"},
  {"s":"public","t":"configurari_parcela_sezon","p":"configurari_parcela_sezon_select","a":"d0927d08acf6da932cfcae800610f843"},
  {"s":"public","t":"configurari_parcela_sezon","p":"configurari_parcela_sezon_update","a":"c97536b2e7b5d2b3ee153cb1d2c30789"},
  {"s":"public","t":"consent_events","p":"Superadmin can read consent_events","a":"17e40882c7a5a67d5ff073eea7672491"},
  {"s":"public","t":"crop_varieties","p":"crop_varieties_delete","a":"e1a60efa584b919692d5164aad497557"},
  {"s":"public","t":"crop_varieties","p":"crop_varieties_insert","a":"c2c34aa24075d32eab06506f8dc10812"},
  {"s":"public","t":"crop_varieties","p":"crop_varieties_select","a":"8a641c6c4450b25c76a626f29fccadc6"},
  {"s":"public","t":"crop_varieties","p":"crop_varieties_superadmin_all","a":"c396e3cc2b4a79ba7312d479cb37aa45"},
  {"s":"public","t":"crop_varieties","p":"crop_varieties_update","a":"c4d1a8f9507b05f174365f8e019db7b3"},
  {"s":"public","t":"crops","p":"crops_delete","a":"e1a60efa584b919692d5164aad497557"},
  {"s":"public","t":"crops","p":"crops_insert","a":"c2c34aa24075d32eab06506f8dc10812"},
  {"s":"public","t":"crops","p":"crops_select","a":"8a641c6c4450b25c76a626f29fccadc6"},
  {"s":"public","t":"crops","p":"crops_superadmin_delete","a":"c7562ad2bb0ae831a9ec82964114cf4f"},
  {"s":"public","t":"crops","p":"crops_superadmin_insert","a":"ab5c4d7c9f21cd427c0f2de968c1d64f"},
  {"s":"public","t":"crops","p":"crops_superadmin_select","a":"17e40882c7a5a67d5ff073eea7672491"},
  {"s":"public","t":"crops","p":"crops_superadmin_update","a":"6fcd2b38f8d226efe67653ef0b10ec5c"},
  {"s":"public","t":"crops","p":"crops_update","a":"c4d1a8f9507b05f174365f8e019db7b3"},
  {"s":"public","t":"culegatori","p":"culegatori_delete","a":"e1a60efa584b919692d5164aad497557"},
  {"s":"public","t":"culegatori","p":"culegatori_insert","a":"6dd8cae36657766feb91e05214e256e6"},
  {"s":"public","t":"culegatori","p":"culegatori_select","a":"d0927d08acf6da932cfcae800610f843"},
  {"s":"public","t":"culegatori","p":"culegatori_update","a":"1ff1e8da26219f29ed03ddb4e2c7adb6"},
  {"s":"public","t":"culture_stage_logs","p":"culture_stage_logs_delete","a":"7af7609991c9dc1171ed3e9846ed51b0"},
  {"s":"public","t":"culture_stage_logs","p":"culture_stage_logs_insert","a":"30bcce96c3922e635bf45e15da7b7ad7"},
  {"s":"public","t":"culture_stage_logs","p":"culture_stage_logs_select","a":"d0927d08acf6da932cfcae800610f843"},
  {"s":"public","t":"culture_stage_logs","p":"culture_stage_logs_update","a":"c97536b2e7b5d2b3ee153cb1d2c30789"},
  {"s":"public","t":"culturi","p":"culturi_delete","a":"7af7609991c9dc1171ed3e9846ed51b0"},
  {"s":"public","t":"culturi","p":"culturi_insert","a":"30bcce96c3922e635bf45e15da7b7ad7"},
  {"s":"public","t":"culturi","p":"culturi_select","a":"d0927d08acf6da932cfcae800610f843"},
  {"s":"public","t":"culturi","p":"culturi_superadmin_delete","a":"c7562ad2bb0ae831a9ec82964114cf4f"},
  {"s":"public","t":"culturi","p":"culturi_superadmin_insert","a":"ab5c4d7c9f21cd427c0f2de968c1d64f"},
  {"s":"public","t":"culturi","p":"culturi_superadmin_select","a":"17e40882c7a5a67d5ff073eea7672491"},
  {"s":"public","t":"culturi","p":"culturi_superadmin_update","a":"6fcd2b38f8d226efe67653ef0b10ec5c"},
  {"s":"public","t":"culturi","p":"culturi_update","a":"c97536b2e7b5d2b3ee153cb1d2c30789"},
  {"s":"public","t":"etape_cultura","p":"etape_cultura_delete","a":"7af7609991c9dc1171ed3e9846ed51b0"},
  {"s":"public","t":"etape_cultura","p":"etape_cultura_insert","a":"30bcce96c3922e635bf45e15da7b7ad7"},
  {"s":"public","t":"etape_cultura","p":"etape_cultura_select","a":"d0927d08acf6da932cfcae800610f843"},
  {"s":"public","t":"etape_cultura","p":"etape_cultura_update","a":"c97536b2e7b5d2b3ee153cb1d2c30789"},
  {"s":"public","t":"farmer_legal_docs","p":"farmer_legal_docs_delete_own","a":"e1a60efa584b919692d5164aad497557"},
  {"s":"public","t":"farmer_legal_docs","p":"farmer_legal_docs_insert_own","a":"c2c34aa24075d32eab06506f8dc10812"},
  {"s":"public","t":"farmer_legal_docs","p":"farmer_legal_docs_select_own","a":"e13d8ebabc201660acbdd09a3a3864c9"},
  {"s":"public","t":"farmer_legal_docs","p":"farmer_legal_docs_select_superadmin","a":"17e40882c7a5a67d5ff073eea7672491"},
  {"s":"public","t":"farmer_legal_docs","p":"farmer_legal_docs_update_own","a":"c4d1a8f9507b05f174365f8e019db7b3"},
  {"s":"public","t":"farmer_legal_docs","p":"farmer_legal_docs_update_superadmin","a":"6fcd2b38f8d226efe67653ef0b10ec5c"},
  {"s":"public","t":"farmer_weekly_summary_runs","p":"farmer_weekly_summary_runs_delete","a":"e1a60efa584b919692d5164aad497557"},
  {"s":"public","t":"farmer_weekly_summary_runs","p":"farmer_weekly_summary_runs_insert","a":"c2c34aa24075d32eab06506f8dc10812"},
  {"s":"public","t":"farmer_weekly_summary_runs","p":"farmer_weekly_summary_runs_select","a":"d0927d08acf6da932cfcae800610f843"},
  {"s":"public","t":"farmer_weekly_summary_runs","p":"farmer_weekly_summary_runs_update","a":"c4d1a8f9507b05f174365f8e019db7b3"},
  {"s":"public","t":"integrations_google_contacts","p":"integrations_google_contacts_admin_delete","a":"06727cc9135242f74e5c71c65aa0cf53"},
  {"s":"public","t":"integrations_google_contacts","p":"integrations_google_contacts_admin_insert","a":"f2a49840916e8e36421b4c31ea6771b5"},
  {"s":"public","t":"integrations_google_contacts","p":"integrations_google_contacts_admin_select","a":"8639e675f4ae9c389d1e330660497689"},
  {"s":"public","t":"integrations_google_contacts","p":"integrations_google_contacts_admin_update","a":"39ff9b6dedef188a38cecd4d8fb50e33"},
  {"s":"public","t":"integrations_google_contacts","p":"integrations_google_contacts_superadmin_delete","a":"c7562ad2bb0ae831a9ec82964114cf4f"},
  {"s":"public","t":"integrations_google_contacts","p":"integrations_google_contacts_superadmin_insert","a":"ab5c4d7c9f21cd427c0f2de968c1d64f"},
  {"s":"public","t":"integrations_google_contacts","p":"integrations_google_contacts_superadmin_select","a":"17e40882c7a5a67d5ff073eea7672491"},
  {"s":"public","t":"integrations_google_contacts","p":"integrations_google_contacts_superadmin_update","a":"6fcd2b38f8d226efe67653ef0b10ec5c"},
  {"s":"public","t":"investitii","p":"investitii_delete","a":"e1a60efa584b919692d5164aad497557"},
  {"s":"public","t":"investitii","p":"investitii_insert","a":"c2c34aa24075d32eab06506f8dc10812"},
  {"s":"public","t":"investitii","p":"investitii_select","a":"e13d8ebabc201660acbdd09a3a3864c9"},
  {"s":"public","t":"investitii","p":"investitii_update","a":"c4d1a8f9507b05f174365f8e019db7b3"},
  {"s":"public","t":"magazie_miscari","p":"magazie_miscari_delete","a":"366cea42ada24281745a54066aa81ee2"},
  {"s":"public","t":"magazie_miscari","p":"magazie_miscari_insert","a":"6149ac1d1b373f32fbe90c5015833bad"},
  {"s":"public","t":"magazie_miscari","p":"magazie_miscari_select","a":"e13d8ebabc201660acbdd09a3a3864c9"},
  {"s":"public","t":"magazie_miscari","p":"magazie_miscari_update","a":"d62efb4ae24bb79c5d91edb13fe58ac2"},
  {"s":"public","t":"magazie_produse","p":"magazie_produse_delete","a":"e1a60efa584b919692d5164aad497557"},
  {"s":"public","t":"magazie_produse","p":"magazie_produse_insert","a":"3f69a6a87697b504ce23e921322a1afe"},
  {"s":"public","t":"magazie_produse","p":"magazie_produse_select","a":"71dc25a28cc7f2d9cb6b8dd80da7f054"},
  {"s":"public","t":"magazie_produse","p":"magazie_produse_update","a":"1a13f9c392796fe2e66745b0c062e417"},
  {"s":"public","t":"memento_analize_sezon","p":"memento_analize_sezon_insert","a":"c2c34aa24075d32eab06506f8dc10812"},
  {"s":"public","t":"memento_analize_sezon","p":"memento_analize_sezon_select","a":"e13d8ebabc201660acbdd09a3a3864c9"},
  {"s":"public","t":"memento_analize_sezon","p":"memento_analize_sezon_update","a":"c4d1a8f9507b05f174365f8e019db7b3"},
  {"s":"public","t":"message_log","p":"Superadmin can read message_log","a":"17e40882c7a5a67d5ff073eea7672491"},
  {"s":"public","t":"meteo_cache","p":"meteo_cache_insert","a":"75f436e4253231d6af86d35835717552"},
  {"s":"public","t":"meteo_cache","p":"meteo_cache_select","a":"d0927d08acf6da932cfcae800610f843"},
  {"s":"public","t":"meteo_cache","p":"meteo_cache_update","a":"ec7175cb1a8166c0c844b4c86f31dcca"},
  {"s":"public","t":"miscari_stoc","p":"miscari_stoc_delete","a":"e1a60efa584b919692d5164aad497557"},
  {"s":"public","t":"miscari_stoc","p":"miscari_stoc_insert","a":"c2c34aa24075d32eab06506f8dc10812"},
  {"s":"public","t":"miscari_stoc","p":"miscari_stoc_select","a":"d0927d08acf6da932cfcae800610f843"},
  {"s":"public","t":"miscari_stoc","p":"miscari_stoc_update","a":"c4d1a8f9507b05f174365f8e019db7b3"},
  {"s":"public","t":"nomenclatoare","p":"nomenclatoare_delete","a":"e1a60efa584b919692d5164aad497557"},
  {"s":"public","t":"nomenclatoare","p":"nomenclatoare_insert","a":"c2c34aa24075d32eab06506f8dc10812"},
  {"s":"public","t":"nomenclatoare","p":"nomenclatoare_select","a":"d0927d08acf6da932cfcae800610f843"},
  {"s":"public","t":"nomenclatoare","p":"nomenclatoare_update","a":"c4d1a8f9507b05f174365f8e019db7b3"},
  {"s":"public","t":"notificari_preferinte","p":"notificari_preferinte_insert_own","a":"fece63041df0462520b9113fd6bdf1e5"},
  {"s":"public","t":"notificari_preferinte","p":"notificari_preferinte_select_own","a":"d34b618dde965dcefa8c5b36408b6f77"},
  {"s":"public","t":"notificari_preferinte","p":"notificari_preferinte_update_own","a":"172a3f6a181c1b5c10c7c5e326f64d2a"},
  {"s":"public","t":"parcele","p":"parcele_delete","a":"e1a60efa584b919692d5164aad497557"},
  {"s":"public","t":"parcele","p":"parcele_insert","a":"30bcce96c3922e635bf45e15da7b7ad7"},
  {"s":"public","t":"parcele","p":"parcele_select","a":"d0927d08acf6da932cfcae800610f843"},
  {"s":"public","t":"parcele","p":"parcele_update","a":"7639945af679c574150dbe7f517e08bc"},
  {"s":"public","t":"parcele_planuri","p":"parcele_planuri_delete","a":"e1a60efa584b919692d5164aad497557"},
  {"s":"public","t":"parcele_planuri","p":"parcele_planuri_insert","a":"b61142ba199acfc352b89b4f09a7cab0"},
  {"s":"public","t":"parcele_planuri","p":"parcele_planuri_select","a":"71dc25a28cc7f2d9cb6b8dd80da7f054"},
  {"s":"public","t":"parcele_planuri","p":"parcele_planuri_update","a":"ec7e31a19ecc8af3aa8750cbdd8cc718"},
  {"s":"public","t":"planuri_anuntate","p":"planuri_anuntate_select","a":"71dc25a28cc7f2d9cb6b8dd80da7f054"},
  {"s":"public","t":"planuri_linii_exceptii","p":"planuri_linii_exceptii_delete","a":"e30f274654097d06ed528aa6cab3c82c"},
  {"s":"public","t":"planuri_linii_exceptii","p":"planuri_linii_exceptii_insert","a":"f8dda808a33494c9e44f78eea59b7814"},
  {"s":"public","t":"planuri_linii_exceptii","p":"planuri_linii_exceptii_select","a":"71dc25a28cc7f2d9cb6b8dd80da7f054"},
  {"s":"public","t":"planuri_linii_sarite","p":"planuri_linii_sarite_delete","a":"e30f274654097d06ed528aa6cab3c82c"},
  {"s":"public","t":"planuri_linii_sarite","p":"planuri_linii_sarite_insert","a":"99aee69ba260a44fd624a63c83f98d9e"},
  {"s":"public","t":"planuri_linii_sarite","p":"planuri_linii_sarite_select","a":"71dc25a28cc7f2d9cb6b8dd80da7f054"},
  {"s":"public","t":"planuri_linii_sarite","p":"planuri_linii_sarite_update","a":"fe5e9f7f8a5e7e3e7ecef4118fa80c26"},
  {"s":"public","t":"planuri_template","p":"planuri_template_superadmin_write","a":"9bc7a5fd9354ea998e52d88816ef57d6"},
  {"s":"public","t":"planuri_template_linii","p":"planuri_template_linii_superadmin_write","a":"9bc7a5fd9354ea998e52d88816ef57d6"},
  {"s":"public","t":"planuri_tratament","p":"planuri_tratament_delete","a":"e1a60efa584b919692d5164aad497557"},
  {"s":"public","t":"planuri_tratament","p":"planuri_tratament_insert","a":"b61142ba199acfc352b89b4f09a7cab0"},
  {"s":"public","t":"planuri_tratament","p":"planuri_tratament_select","a":"71dc25a28cc7f2d9cb6b8dd80da7f054"},
  {"s":"public","t":"planuri_tratament","p":"planuri_tratament_update","a":"ec7e31a19ecc8af3aa8750cbdd8cc718"},
  {"s":"public","t":"planuri_tratament_linie_produse","p":"planuri_tratament_linie_produse_delete","a":"e1a60efa584b919692d5164aad497557"},
  {"s":"public","t":"planuri_tratament_linie_produse","p":"planuri_tratament_linie_produse_insert","a":"fe96f579d8c9592f3c32df7c96de02f0"},
  {"s":"public","t":"planuri_tratament_linie_produse","p":"planuri_tratament_linie_produse_select","a":"71dc25a28cc7f2d9cb6b8dd80da7f054"},
  {"s":"public","t":"planuri_tratament_linie_produse","p":"planuri_tratament_linie_produse_update","a":"ff75f707af3576b7cf0c9b7d4f767ee3"},
  {"s":"public","t":"planuri_tratament_linii","p":"planuri_tratament_linii_delete","a":"e1a60efa584b919692d5164aad497557"},
  {"s":"public","t":"planuri_tratament_linii","p":"planuri_tratament_linii_insert","a":"b61142ba199acfc352b89b4f09a7cab0"},
  {"s":"public","t":"planuri_tratament_linii","p":"planuri_tratament_linii_select","a":"71dc25a28cc7f2d9cb6b8dd80da7f054"},
  {"s":"public","t":"planuri_tratament_linii","p":"planuri_tratament_linii_update","a":"ec7e31a19ecc8af3aa8750cbdd8cc718"},
  {"s":"public","t":"produse","p":"produse_delete_tenant","a":"e1a60efa584b919692d5164aad497557"},
  {"s":"public","t":"produse","p":"produse_insert_tenant","a":"ebed6144e7ba28e23dbe12e713c3b256"},
  {"s":"public","t":"produse","p":"produse_select_tenant","a":"d0927d08acf6da932cfcae800610f843"},
  {"s":"public","t":"produse","p":"produse_update_tenant","a":"02367a4e6367fb68d34164a2c8295fa1"},
  {"s":"public","t":"produse_fitosanitare","p":"produse_fitosanitare_delete","a":"e1a60efa584b919692d5164aad497557"},
  {"s":"public","t":"produse_fitosanitare","p":"produse_fitosanitare_insert","a":"b61142ba199acfc352b89b4f09a7cab0"},
  {"s":"public","t":"produse_fitosanitare","p":"produse_fitosanitare_select","a":"8a641c6c4450b25c76a626f29fccadc6"},
  {"s":"public","t":"produse_fitosanitare","p":"produse_fitosanitare_update","a":"ec7e31a19ecc8af3aa8750cbdd8cc718"},
  {"s":"public","t":"profiles","p":"profiles_insert_own","a":"87dced9c3508e89a4dc948e73d37c27e"},
  {"s":"public","t":"profiles","p":"profiles_select_superadmin","a":"f6cbed9bc230cb14b6a318d689d7382e"},
  {"s":"public","t":"profiles","p":"profiles_superadmin_select","a":"17e40882c7a5a67d5ff073eea7672491"},
  {"s":"public","t":"recoltari","p":"recoltari_delete","a":"e1a60efa584b919692d5164aad497557"},
  {"s":"public","t":"recoltari","p":"recoltari_insert","a":"68c62bf82b95b33089aca00e0ce1bf37"},
  {"s":"public","t":"recoltari","p":"recoltari_select","a":"d0927d08acf6da932cfcae800610f843"},
  {"s":"public","t":"recoltari","p":"recoltari_update","a":"f737a12d49aa6bcdc83101f58bdef8e1"},
  {"s":"public","t":"reguli_recomandare_platforma","p":"reguli_recomandare_superadmin_write","a":"9bc7a5fd9354ea998e52d88816ef57d6"},
  {"s":"public","t":"shop_campaign_adjustments","p":"authenticated can select adjustments","a":"f2126cdf79460fc38fae0d2319185713"},
  {"s":"public","t":"shop_campaign_milestone_rewards","p":"authenticated can select rewards","a":"f2126cdf79460fc38fae0d2319185713"},
  {"s":"public","t":"shop_campaign_milestones","p":"authenticated can select milestones","a":"f2126cdf79460fc38fae0d2319185713"},
  {"s":"public","t":"shop_campaigns","p":"authenticated can select own campaigns","a":"d0927d08acf6da932cfcae800610f843"},
  {"s":"public","t":"shop_campaigns","p":"shop_campaigns_delete","a":"e1a60efa584b919692d5164aad497557"},
  {"s":"public","t":"shop_campaigns","p":"shop_campaigns_insert","a":"c2c34aa24075d32eab06506f8dc10812"},
  {"s":"public","t":"shop_campaigns","p":"shop_campaigns_update","a":"c4d1a8f9507b05f174365f8e019db7b3"},
  {"s":"public","t":"shop_notify_requests","p":"shop_notify_requests_superadmin_select","a":"0e9901c7233aa4f0bfc32a4c8536ca54"},
  {"s":"public","t":"shop_notify_requests","p":"superadmin can update shop_notify_requests","a":"eb916345af628ee8ee4e2a0016772d04"},
  {"s":"public","t":"shop_order_erp_links","p":"shop_order_erp_links_tenant_select","a":"d0927d08acf6da932cfcae800610f843"},
  {"s":"public","t":"shop_orders","p":"authenticated can select shop_orders","a":"d0927d08acf6da932cfcae800610f843"},
  {"s":"public","t":"shop_orders","p":"authenticated can update shop_orders","a":"5bf2fde43a8455d48b0b2e1fecb9e0a9"},
  {"s":"public","t":"shop_products","p":"superadmin can all shop_products","a":"c396e3cc2b4a79ba7312d479cb37aa45"},
  {"s":"public","t":"solar_climate_logs","p":"solar_climate_logs_delete","a":"7af7609991c9dc1171ed3e9846ed51b0"},
  {"s":"public","t":"solar_climate_logs","p":"solar_climate_logs_insert","a":"30bcce96c3922e635bf45e15da7b7ad7"},
  {"s":"public","t":"solar_climate_logs","p":"solar_climate_logs_select","a":"d0927d08acf6da932cfcae800610f843"},
  {"s":"public","t":"solar_climate_logs","p":"solar_climate_logs_update","a":"c97536b2e7b5d2b3ee153cb1d2c30789"},
  {"s":"public","t":"stadii_fenologice_parcela","p":"stadii_fenologice_parcela_delete","a":"7af7609991c9dc1171ed3e9846ed51b0"},
  {"s":"public","t":"stadii_fenologice_parcela","p":"stadii_fenologice_parcela_insert","a":"30bcce96c3922e635bf45e15da7b7ad7"},
  {"s":"public","t":"stadii_fenologice_parcela","p":"stadii_fenologice_parcela_select","a":"d0927d08acf6da932cfcae800610f843"},
  {"s":"public","t":"stadii_fenologice_parcela","p":"stadii_fenologice_parcela_update","a":"c97536b2e7b5d2b3ee153cb1d2c30789"},
  {"s":"public","t":"stock_reservations","p":"stock_reservations_delete","a":"e1a60efa584b919692d5164aad497557"},
  {"s":"public","t":"stock_reservations","p":"stock_reservations_insert","a":"03d83a381a22c30c161f08af96ad9d5b"},
  {"s":"public","t":"stock_reservations","p":"stock_reservations_select","a":"d0927d08acf6da932cfcae800610f843"},
  {"s":"public","t":"stock_reservations","p":"stock_reservations_update","a":"c2439be2f34e8feb47a1d4a7e2a13723"},
  {"s":"public","t":"tenant_settings","p":"tenant_settings_insert","a":"c2c34aa24075d32eab06506f8dc10812"},
  {"s":"public","t":"tenant_settings","p":"tenant_settings_select","a":"d0927d08acf6da932cfcae800610f843"},
  {"s":"public","t":"tenant_settings","p":"tenant_settings_update","a":"c4d1a8f9507b05f174365f8e019db7b3"},
  {"s":"public","t":"tenants","p":"tenants_owner_or_superadmin_insert","a":"a858aa5f49499e19095a94532a9c767d"},
  {"s":"public","t":"tenants","p":"tenants_owner_or_superadmin_select","a":"0f8332d578d529734b8af906a985ab81"},
  {"s":"public","t":"tenants","p":"tenants_superadmin_delete","a":"c7562ad2bb0ae831a9ec82964114cf4f"},
  {"s":"public","t":"tenants","p":"tenants_superadmin_update","a":"e51fdef9299d46d3b0eba1177bdd3d81"},
  {"s":"public","t":"vanzari","p":"vanzari_delete","a":"e1a60efa584b919692d5164aad497557"},
  {"s":"public","t":"vanzari","p":"vanzari_insert","a":"c2c34aa24075d32eab06506f8dc10812"},
  {"s":"public","t":"vanzari","p":"vanzari_select","a":"e13d8ebabc201660acbdd09a3a3864c9"},
  {"s":"public","t":"vanzari","p":"vanzari_update","a":"c4d1a8f9507b05f174365f8e019db7b3"},
  {"s":"public","t":"vanzari_butasi","p":"vanzari_butasi_delete","a":"e1a60efa584b919692d5164aad497557"},
  {"s":"public","t":"vanzari_butasi","p":"vanzari_butasi_insert","a":"c2c34aa24075d32eab06506f8dc10812"},
  {"s":"public","t":"vanzari_butasi","p":"vanzari_butasi_select","a":"d0927d08acf6da932cfcae800610f843"},
  {"s":"public","t":"vanzari_butasi","p":"vanzari_butasi_update","a":"c4d1a8f9507b05f174365f8e019db7b3"},
  {"s":"public","t":"vanzari_butasi_items","p":"vanzari_butasi_items_delete","a":"e1a60efa584b919692d5164aad497557"},
  {"s":"public","t":"vanzari_butasi_items","p":"vanzari_butasi_items_insert","a":"c2c34aa24075d32eab06506f8dc10812"},
  {"s":"public","t":"vanzari_butasi_items","p":"vanzari_butasi_items_select","a":"d0927d08acf6da932cfcae800610f843"},
  {"s":"public","t":"vanzari_butasi_items","p":"vanzari_butasi_items_update","a":"c4d1a8f9507b05f174365f8e019db7b3"},
  {"s":"public","t":"vanzari_butasi_plati","p":"vanzari_butasi_plati_owner_select","a":"a6d9ea649b419149398c23dfa967edd7"}
]$lista$;

do $garda_inainte$
declare
  v_uid constant text := '\( SELECT auth\.uid\(\) AS uid\)';
  v_apel constant text := '(public\.(?:current_tenant_id|is_superadmin|operator_can_read|operator_can_write)\((?:auth\.uid\(\)|''[a-z_]+''::text)?\))';
  v_diferite text;
  v_nr integer;
begin
  with lista as (
    select * from jsonb_to_recordset(current_setting('caiet.rls_politici')::jsonb) as l(s text, t text, p text, a text)
  ), baza as (
    select l.s, l.t, l.p, l.a, b.cmd, b.roles, b.permissive,
      regexp_replace(regexp_replace(b.qual, v_uid, 'auth.uid()', 'g'), '\( SELECT ' || v_apel || ' AS [a-z_]+\)', '\1', 'g') as q,
      regexp_replace(regexp_replace(b.with_check, v_uid, 'auth.uid()', 'g'), '\( SELECT ' || v_apel || ' AS [a-z_]+\)', '\1', 'g') as w,
      regexp_replace(regexp_replace(concat_ws(' ', b.qual, b.with_check), v_uid, 'UID', 'g'),
        '\( SELECT public\.(?:current_tenant_id|is_superadmin|operator_can_read|operator_can_write)\((?:UID|''[a-z_]+''::text)?\) AS [a-z_]+\)', 'INVELIT', 'g') as ramas
    from lista l
    left join pg_policies b on b.schemaname = l.s and b.tablename = l.t and b.policyname = l.p
  )
  select count(*), string_agg(t || ' / ' || p, ', ' order by t, p) filter (
    where cmd is null
      or md5(concat_ws('|', cmd, roles::text, permissive, coalesce(q, '-'), coalesce(w, '-'))) <> a)
  into v_nr, v_diferite
  from baza;
  if v_nr = 0 then
    raise exception 'Lista politicilor e goală: rulează tot fișierul, nu o parte din el.';
  end if;
  if v_diferite is not null then
    raise exception 'Politici schimbate sau lipsă față de fotografie (nimic nu s-a modificat): %', v_diferite;
  end if;
end;
$garda_inainte$;

alter policy activitati_agricole_delete on public.activitati_agricole
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy activitati_agricole_insert on public.activitati_agricole
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('activitati'::text)))));

alter policy activitati_agricole_select on public.activitati_agricole
  using ((tenant_id = (select public.current_tenant_id())));

alter policy activitati_agricole_update on public.activitati_agricole
  using (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('activitati'::text)))))
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('activitati'::text)))));

alter policy activitati_extra_season_delete on public.activitati_extra_season
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy activitati_extra_season_insert on public.activitati_extra_season
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('activitati'::text)))));

alter policy activitati_extra_season_select on public.activitati_extra_season
  using ((tenant_id = (select public.current_tenant_id())));

alter policy activitati_extra_season_update on public.activitati_extra_season
  using (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('activitati'::text)))))
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('activitati'::text)))));

alter policy ajustari_stoc_select on public.ajustari_stoc
  using ((tenant_id = (select public.current_tenant_id())));

alter policy alert_dismissals_delete on public.alert_dismissals
  using (((user_id = ( SELECT auth.uid() AS uid)) AND (tenant_id = (select public.current_tenant_id()))));

alter policy alert_dismissals_insert on public.alert_dismissals
  with check (((user_id = ( SELECT auth.uid() AS uid)) AND (tenant_id = (select public.current_tenant_id()))));

alter policy alert_dismissals_select on public.alert_dismissals
  using (((user_id = ( SELECT auth.uid() AS uid)) AND (tenant_id = (select public.current_tenant_id()))));

alter policy alert_dismissals_update on public.alert_dismissals
  using (((user_id = ( SELECT auth.uid() AS uid)) AND (tenant_id = (select public.current_tenant_id()))))
  with check (((user_id = ( SELECT auth.uid() AS uid)) AND (tenant_id = (select public.current_tenant_id()))));

alter policy analize_fructe_delete on public.analize_fructe
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy analize_fructe_insert on public.analize_fructe
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('tratamente'::text)))));

alter policy analize_fructe_select on public.analize_fructe
  using (((tenant_id = (select public.current_tenant_id())) AND (select public.operator_can_read('tratamente'::text))));

alter policy analize_fructe_update on public.analize_fructe
  using (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('tratamente'::text)))))
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('tratamente'::text)))));

alter policy analize_fructe_parcele_delete on public.analize_fructe_parcele
  using (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('tratamente'::text)))));

alter policy analize_fructe_parcele_insert on public.analize_fructe_parcele
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('tratamente'::text)))));

alter policy analize_fructe_parcele_select on public.analize_fructe_parcele
  using (((tenant_id = (select public.current_tenant_id())) AND (select public.operator_can_read('tratamente'::text))));

alter policy analize_fructe_substante_delete on public.analize_fructe_substante
  using (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('tratamente'::text)))));

alter policy analize_fructe_substante_insert on public.analize_fructe_substante
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('tratamente'::text)))));

alter policy analize_fructe_substante_select on public.analize_fructe_substante
  using (((tenant_id = (select public.current_tenant_id())) AND (select public.operator_can_read('tratamente'::text))));

alter policy analize_fructe_substante_update on public.analize_fructe_substante
  using (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('tratamente'::text)))))
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('tratamente'::text)))));

alter policy analytics_events_insert_own_tenant on public.analytics_events
  with check (((user_id = ( SELECT auth.uid() AS uid)) AND (tenant_id = (select public.current_tenant_id()))));

alter policy analytics_events_select_own on public.analytics_events
  using (((user_id = ( SELECT auth.uid() AS uid)) AND (tenant_id = (select public.current_tenant_id()))));

alter policy analytics_events_superadmin_delete on public.analytics_events
  using ((select public.is_superadmin()));

alter policy analytics_events_superadmin_insert on public.analytics_events
  with check ((select public.is_superadmin()));

alter policy analytics_events_superadmin_select on public.analytics_events
  using ((select public.is_superadmin()));

alter policy analytics_events_superadmin_update on public.analytics_events
  using ((select public.is_superadmin()))
  with check ((select public.is_superadmin()));

alter policy aplicari_tratament_delete on public.aplicari_tratament
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy aplicari_tratament_insert on public.aplicari_tratament
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('tratamente'::text)))));

alter policy aplicari_tratament_select on public.aplicari_tratament
  using ((tenant_id = (select public.current_tenant_id())));

alter policy aplicari_tratament_update on public.aplicari_tratament
  using (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('tratamente'::text)))))
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('tratamente'::text)))));

alter policy aplicari_tratament_produse_delete on public.aplicari_tratament_produse
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy aplicari_tratament_produse_insert on public.aplicari_tratament_produse
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('tratamente'::text))) AND (EXISTS ( SELECT 1
   FROM public.aplicari_tratament aplicare
  WHERE ((aplicare.id = aplicari_tratament_produse.aplicare_id) AND (aplicare.tenant_id = (select public.current_tenant_id()))))) AND ((plan_linie_produs_id IS NULL) OR (EXISTS ( SELECT 1
   FROM public.planuri_tratament_linie_produse plan_produs
  WHERE ((plan_produs.id = aplicari_tratament_produse.plan_linie_produs_id) AND (plan_produs.tenant_id = (select public.current_tenant_id())))))) AND ((produs_id IS NULL) OR (EXISTS ( SELECT 1
   FROM public.produse_fitosanitare produs
  WHERE ((produs.id = aplicari_tratament_produse.produs_id) AND ((produs.tenant_id IS NULL) OR (produs.tenant_id = (select public.current_tenant_id())))))))));

alter policy aplicari_tratament_produse_select on public.aplicari_tratament_produse
  using ((tenant_id = (select public.current_tenant_id())));

alter policy aplicari_tratament_produse_update on public.aplicari_tratament_produse
  using (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('tratamente'::text)))))
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('tratamente'::text))) AND (EXISTS ( SELECT 1
   FROM public.aplicari_tratament aplicare
  WHERE ((aplicare.id = aplicari_tratament_produse.aplicare_id) AND (aplicare.tenant_id = (select public.current_tenant_id()))))) AND ((plan_linie_produs_id IS NULL) OR (EXISTS ( SELECT 1
   FROM public.planuri_tratament_linie_produse plan_produs
  WHERE ((plan_produs.id = aplicari_tratament_produse.plan_linie_produs_id) AND (plan_produs.tenant_id = (select public.current_tenant_id())))))) AND ((produs_id IS NULL) OR (EXISTS ( SELECT 1
   FROM public.produse_fitosanitare produs
  WHERE ((produs.id = aplicari_tratament_produse.produs_id) AND ((produs.tenant_id IS NULL) OR (produs.tenant_id = (select public.current_tenant_id())))))))));

alter policy association_members_delete_privileged on public.association_members
  using (((select public.is_superadmin()) OR (EXISTS ( SELECT 1
   FROM public.association_members am
  WHERE ((am.user_id = ( SELECT auth.uid() AS uid)) AND (am.role = 'admin'::text))))));

alter policy association_members_insert_privileged on public.association_members
  with check (((select public.is_superadmin()) OR (EXISTS ( SELECT 1
   FROM public.association_members am
  WHERE ((am.user_id = ( SELECT auth.uid() AS uid)) AND (am.role = 'admin'::text))))));

alter policy association_members_select_superadmin on public.association_members
  using ((select public.is_superadmin()));

alter policy association_members_update_privileged on public.association_members
  using (((select public.is_superadmin()) OR (EXISTS ( SELECT 1
   FROM public.association_members am
  WHERE ((am.user_id = ( SELECT auth.uid() AS uid)) AND (am.role = 'admin'::text))))))
  with check (((select public.is_superadmin()) OR (EXISTS ( SELECT 1
   FROM public.association_members am
  WHERE ((am.user_id = ( SELECT auth.uid() AS uid)) AND (am.role = 'admin'::text))))));

alter policy audit_logs_superadmin_delete on public.audit_logs
  using ((select public.is_superadmin()));

alter policy audit_logs_superadmin_insert on public.audit_logs
  with check ((select public.is_superadmin()));

alter policy audit_logs_superadmin_select on public.audit_logs
  using ((select public.is_superadmin()));

alter policy audit_logs_superadmin_update on public.audit_logs
  using ((select public.is_superadmin()))
  with check ((select public.is_superadmin()));

alter policy capcane_montate_delete on public.capcane_montate
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy capcane_montate_insert on public.capcane_montate
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('tratamente'::text)))));

alter policy capcane_montate_select on public.capcane_montate
  using (((tenant_id = (select public.current_tenant_id())) AND (select public.operator_can_read('tratamente'::text))));

alter policy capcane_montate_update on public.capcane_montate
  using (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('tratamente'::text)))))
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('tratamente'::text)))));

alter policy capcane_verificari_delete on public.capcane_verificari
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy capcane_verificari_insert on public.capcane_verificari
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('tratamente'::text)))));

alter policy capcane_verificari_select on public.capcane_verificari
  using (((tenant_id = (select public.current_tenant_id())) AND (select public.operator_can_read('tratamente'::text))));

alter policy capcane_verificari_update on public.capcane_verificari
  using (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('tratamente'::text)))))
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('tratamente'::text)))));

alter policy cheltuieli_diverse_delete on public.cheltuieli_diverse
  using (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR ((select public.operator_can_write('recoltari'::text)) AND ((categorie)::text = 'Manoperă cules'::text) AND (descriere ~~ '[AUTO_MANOPERA]%'::text)))));

alter policy cheltuieli_diverse_insert on public.cheltuieli_diverse
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR ((select public.operator_can_write('recoltari'::text)) AND ((categorie)::text = 'Manoperă cules'::text) AND (descriere ~~ '[AUTO_MANOPERA]%'::text)))));

alter policy cheltuieli_diverse_select on public.cheltuieli_diverse
  using (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR ((select public.operator_can_write('recoltari'::text)) AND ((categorie)::text = 'Manoperă cules'::text) AND (descriere ~~ '[AUTO_MANOPERA]%'::text)))));

alter policy cheltuieli_diverse_update on public.cheltuieli_diverse
  using (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR ((select public.operator_can_write('recoltari'::text)) AND ((categorie)::text = 'Manoperă cules'::text) AND (descriere ~~ '[AUTO_MANOPERA]%'::text)))))
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR ((select public.operator_can_write('recoltari'::text)) AND ((categorie)::text = 'Manoperă cules'::text) AND (descriere ~~ '[AUTO_MANOPERA]%'::text)))));

alter policy cheltuieli_recurente_delete on public.cheltuieli_recurente
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy cheltuieli_recurente_insert on public.cheltuieli_recurente
  with check (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy cheltuieli_recurente_select on public.cheltuieli_recurente
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy cheltuieli_recurente_update on public.cheltuieli_recurente
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)))
  with check (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy clienti_delete on public.clienti
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy clienti_insert on public.clienti
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('clienti'::text)))));

alter policy clienti_select on public.clienti
  using ((tenant_id = (select public.current_tenant_id())));

alter policy clienti_update on public.clienti
  using (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('clienti'::text)))))
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('clienti'::text)))));

alter policy comenzi_delete on public.comenzi
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy comenzi_insert on public.comenzi
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('comenzi'::text)))));

alter policy comenzi_select on public.comenzi
  using ((tenant_id = (select public.current_tenant_id())));

alter policy comenzi_update on public.comenzi
  using (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('comenzi'::text)))))
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('comenzi'::text)))));

alter policy configurari_parcela_sezon_delete on public.configurari_parcela_sezon
  using (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('parcele'::text)))));

alter policy configurari_parcela_sezon_insert on public.configurari_parcela_sezon
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('parcele'::text)))));

alter policy configurari_parcela_sezon_select on public.configurari_parcela_sezon
  using ((tenant_id = (select public.current_tenant_id())));

alter policy configurari_parcela_sezon_update on public.configurari_parcela_sezon
  using (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('parcele'::text)))))
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('parcele'::text)))));

alter policy "Superadmin can read consent_events" on public.consent_events
  using ((select public.is_superadmin()));

alter policy crop_varieties_delete on public.crop_varieties
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy crop_varieties_insert on public.crop_varieties
  with check (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy crop_varieties_select on public.crop_varieties
  using (((tenant_id IS NULL) OR (tenant_id = (select public.current_tenant_id()))));

alter policy crop_varieties_superadmin_all on public.crop_varieties
  using ((select public.is_superadmin()))
  with check ((select public.is_superadmin()));

alter policy crop_varieties_update on public.crop_varieties
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)))
  with check (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy crops_delete on public.crops
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy crops_insert on public.crops
  with check (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy crops_select on public.crops
  using (((tenant_id IS NULL) OR (tenant_id = (select public.current_tenant_id()))));

alter policy crops_superadmin_delete on public.crops
  using ((select public.is_superadmin()));

alter policy crops_superadmin_insert on public.crops
  with check ((select public.is_superadmin()));

alter policy crops_superadmin_select on public.crops
  using ((select public.is_superadmin()));

alter policy crops_superadmin_update on public.crops
  using ((select public.is_superadmin()))
  with check ((select public.is_superadmin()));

alter policy crops_update on public.crops
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)))
  with check (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy culegatori_delete on public.culegatori
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy culegatori_insert on public.culegatori
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('culegatori'::text)))));

alter policy culegatori_select on public.culegatori
  using ((tenant_id = (select public.current_tenant_id())));

alter policy culegatori_update on public.culegatori
  using (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('culegatori'::text)))))
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('culegatori'::text)))));

alter policy culture_stage_logs_delete on public.culture_stage_logs
  using (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('parcele'::text)))));

alter policy culture_stage_logs_insert on public.culture_stage_logs
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('parcele'::text)))));

alter policy culture_stage_logs_select on public.culture_stage_logs
  using ((tenant_id = (select public.current_tenant_id())));

alter policy culture_stage_logs_update on public.culture_stage_logs
  using (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('parcele'::text)))))
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('parcele'::text)))));

alter policy culturi_delete on public.culturi
  using (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('parcele'::text)))));

alter policy culturi_insert on public.culturi
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('parcele'::text)))));

alter policy culturi_select on public.culturi
  using ((tenant_id = (select public.current_tenant_id())));

alter policy culturi_superadmin_delete on public.culturi
  using ((select public.is_superadmin()));

alter policy culturi_superadmin_insert on public.culturi
  with check ((select public.is_superadmin()));

alter policy culturi_superadmin_select on public.culturi
  using ((select public.is_superadmin()));

alter policy culturi_superadmin_update on public.culturi
  using ((select public.is_superadmin()))
  with check ((select public.is_superadmin()));

alter policy culturi_update on public.culturi
  using (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('parcele'::text)))))
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('parcele'::text)))));

alter policy etape_cultura_delete on public.etape_cultura
  using (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('parcele'::text)))));

alter policy etape_cultura_insert on public.etape_cultura
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('parcele'::text)))));

alter policy etape_cultura_select on public.etape_cultura
  using ((tenant_id = (select public.current_tenant_id())));

alter policy etape_cultura_update on public.etape_cultura
  using (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('parcele'::text)))))
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('parcele'::text)))));

alter policy farmer_legal_docs_delete_own on public.farmer_legal_docs
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy farmer_legal_docs_insert_own on public.farmer_legal_docs
  with check (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy farmer_legal_docs_select_own on public.farmer_legal_docs
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy farmer_legal_docs_select_superadmin on public.farmer_legal_docs
  using ((select public.is_superadmin()));

alter policy farmer_legal_docs_update_own on public.farmer_legal_docs
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)))
  with check (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy farmer_legal_docs_update_superadmin on public.farmer_legal_docs
  using ((select public.is_superadmin()))
  with check ((select public.is_superadmin()));

alter policy farmer_weekly_summary_runs_delete on public.farmer_weekly_summary_runs
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy farmer_weekly_summary_runs_insert on public.farmer_weekly_summary_runs
  with check (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy farmer_weekly_summary_runs_select on public.farmer_weekly_summary_runs
  using ((tenant_id = (select public.current_tenant_id())));

alter policy farmer_weekly_summary_runs_update on public.farmer_weekly_summary_runs
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)))
  with check (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy integrations_google_contacts_admin_delete on public.integrations_google_contacts
  using (((( SELECT auth.uid() AS uid) = user_id) AND (select public.is_superadmin())));

alter policy integrations_google_contacts_admin_insert on public.integrations_google_contacts
  with check (((( SELECT auth.uid() AS uid) = user_id) AND (select public.is_superadmin()) AND (tenant_id = ( SELECT tenants.id
   FROM public.tenants
  WHERE (tenants.owner_user_id = ( SELECT auth.uid() AS uid))
 LIMIT 1))));

alter policy integrations_google_contacts_admin_select on public.integrations_google_contacts
  using (((( SELECT auth.uid() AS uid) = user_id) AND (select public.is_superadmin())));

alter policy integrations_google_contacts_admin_update on public.integrations_google_contacts
  using (((( SELECT auth.uid() AS uid) = user_id) AND (select public.is_superadmin())))
  with check (((( SELECT auth.uid() AS uid) = user_id) AND (select public.is_superadmin()) AND (tenant_id = ( SELECT tenants.id
   FROM public.tenants
  WHERE (tenants.owner_user_id = ( SELECT auth.uid() AS uid))
 LIMIT 1))));

alter policy integrations_google_contacts_superadmin_delete on public.integrations_google_contacts
  using ((select public.is_superadmin()));

alter policy integrations_google_contacts_superadmin_insert on public.integrations_google_contacts
  with check ((select public.is_superadmin()));

alter policy integrations_google_contacts_superadmin_select on public.integrations_google_contacts
  using ((select public.is_superadmin()));

alter policy integrations_google_contacts_superadmin_update on public.integrations_google_contacts
  using ((select public.is_superadmin()))
  with check ((select public.is_superadmin()));

alter policy investitii_delete on public.investitii
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy investitii_insert on public.investitii
  with check (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy investitii_select on public.investitii
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy investitii_update on public.investitii
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)))
  with check (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy magazie_miscari_delete on public.magazie_miscari
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id) AND (tip <> 'iesire_tratament'::text)));

alter policy magazie_miscari_insert on public.magazie_miscari
  with check (((tenant_id = (select public.current_tenant_id())) AND (tip = ANY (ARRAY['intrare'::text, 'corectie'::text])) AND (aplicare_produs_id IS NULL) AND (EXISTS ( SELECT 1
   FROM public.produse_fitosanitare p
  WHERE ((p.id = magazie_miscari.produs_id) AND ((p.tenant_id IS NULL) OR (p.tenant_id = (select public.current_tenant_id())))))) AND ((cheltuiala_id IS NULL) OR (EXISTS ( SELECT 1
   FROM public.cheltuieli_diverse c
  WHERE ((c.id = magazie_miscari.cheltuiala_id) AND (c.tenant_id = (select public.current_tenant_id())))))) AND (public.is_tenant_owner(tenant_id) OR ((select public.operator_can_write('tratamente'::text)) AND (pret_total_lei IS NULL) AND (cheltuiala_id IS NULL)))));

alter policy magazie_miscari_select on public.magazie_miscari
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy magazie_miscari_update on public.magazie_miscari
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id) AND (tip <> 'iesire_tratament'::text)))
  with check (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id) AND (tip = ANY (ARRAY['intrare'::text, 'corectie'::text])) AND (aplicare_produs_id IS NULL)));

alter policy magazie_produse_delete on public.magazie_produse
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy magazie_produse_insert on public.magazie_produse
  with check (((tenant_id = (select public.current_tenant_id())) AND (select public.operator_can_write('tratamente'::text)) AND (EXISTS ( SELECT 1
   FROM public.produse_fitosanitare p
  WHERE ((p.id = magazie_produse.produs_id) AND ((p.tenant_id IS NULL) OR (p.tenant_id = (select public.current_tenant_id()))))))));

alter policy magazie_produse_select on public.magazie_produse
  using (((tenant_id = (select public.current_tenant_id())) AND (select public.operator_can_read('tratamente'::text))));

alter policy magazie_produse_update on public.magazie_produse
  using (((tenant_id = (select public.current_tenant_id())) AND (select public.operator_can_write('tratamente'::text))))
  with check (((tenant_id = (select public.current_tenant_id())) AND (select public.operator_can_write('tratamente'::text))));

alter policy memento_analize_sezon_insert on public.memento_analize_sezon
  with check (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy memento_analize_sezon_select on public.memento_analize_sezon
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy memento_analize_sezon_update on public.memento_analize_sezon
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)))
  with check (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy "Superadmin can read message_log" on public.message_log
  using ((select public.is_superadmin()));

alter policy meteo_cache_insert on public.meteo_cache
  with check ((tenant_id = (select public.current_tenant_id())));

alter policy meteo_cache_select on public.meteo_cache
  using ((tenant_id = (select public.current_tenant_id())));

alter policy meteo_cache_update on public.meteo_cache
  using ((tenant_id = (select public.current_tenant_id())))
  with check ((tenant_id = (select public.current_tenant_id())));

alter policy miscari_stoc_delete on public.miscari_stoc
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy miscari_stoc_insert on public.miscari_stoc
  with check (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy miscari_stoc_select on public.miscari_stoc
  using ((tenant_id = (select public.current_tenant_id())));

alter policy miscari_stoc_update on public.miscari_stoc
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)))
  with check (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy nomenclatoare_delete on public.nomenclatoare
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy nomenclatoare_insert on public.nomenclatoare
  with check (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy nomenclatoare_select on public.nomenclatoare
  using ((tenant_id = (select public.current_tenant_id())));

alter policy nomenclatoare_update on public.nomenclatoare
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)))
  with check (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy notificari_preferinte_insert_own on public.notificari_preferinte
  with check ((user_id = (select auth.uid())));

alter policy notificari_preferinte_select_own on public.notificari_preferinte
  using ((user_id = (select auth.uid())));

alter policy notificari_preferinte_update_own on public.notificari_preferinte
  using ((user_id = (select auth.uid())))
  with check ((user_id = (select auth.uid())));

alter policy parcele_delete on public.parcele
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy parcele_insert on public.parcele
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('parcele'::text)))));

alter policy parcele_select on public.parcele
  using ((tenant_id = (select public.current_tenant_id())));

alter policy parcele_update on public.parcele
  using ((tenant_id = (select public.current_tenant_id())))
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('parcele'::text)))));

alter policy parcele_planuri_delete on public.parcele_planuri
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy parcele_planuri_insert on public.parcele_planuri
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('tratamente'::text)))));

alter policy parcele_planuri_select on public.parcele_planuri
  using (((tenant_id = (select public.current_tenant_id())) AND (select public.operator_can_read('tratamente'::text))));

alter policy parcele_planuri_update on public.parcele_planuri
  using (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('tratamente'::text)))))
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('tratamente'::text)))));

alter policy planuri_anuntate_select on public.planuri_anuntate
  using (((tenant_id = (select public.current_tenant_id())) AND (select public.operator_can_read('tratamente'::text))));

alter policy planuri_linii_exceptii_delete on public.planuri_linii_exceptii
  using (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('tratamente'::text)))));

alter policy planuri_linii_exceptii_insert on public.planuri_linii_exceptii
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('tratamente'::text))) AND (EXISTS ( SELECT 1
   FROM public.planuri_tratament_linii l
  WHERE ((l.id = planuri_linii_exceptii.plan_linie_id) AND (l.tenant_id = (select public.current_tenant_id()))))) AND (EXISTS ( SELECT 1
   FROM public.parcele p
  WHERE ((p.id = planuri_linii_exceptii.parcela_id) AND (p.tenant_id = (select public.current_tenant_id())))))));

alter policy planuri_linii_exceptii_select on public.planuri_linii_exceptii
  using (((tenant_id = (select public.current_tenant_id())) AND (select public.operator_can_read('tratamente'::text))));

alter policy planuri_linii_sarite_delete on public.planuri_linii_sarite
  using (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('tratamente'::text)))));

alter policy planuri_linii_sarite_insert on public.planuri_linii_sarite
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('tratamente'::text))) AND (EXISTS ( SELECT 1
   FROM public.planuri_tratament_linii l
  WHERE ((l.id = planuri_linii_sarite.plan_linie_id) AND (l.tenant_id = (select public.current_tenant_id()))))) AND (EXISTS ( SELECT 1
   FROM public.parcele p
  WHERE ((p.id = planuri_linii_sarite.parcela_id) AND (p.tenant_id = (select public.current_tenant_id())))))));

alter policy planuri_linii_sarite_select on public.planuri_linii_sarite
  using (((tenant_id = (select public.current_tenant_id())) AND (select public.operator_can_read('tratamente'::text))));

alter policy planuri_linii_sarite_update on public.planuri_linii_sarite
  using (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('tratamente'::text)))))
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('tratamente'::text))) AND (EXISTS ( SELECT 1
   FROM public.planuri_tratament_linii l
  WHERE ((l.id = planuri_linii_sarite.plan_linie_id) AND (l.tenant_id = (select public.current_tenant_id()))))) AND (EXISTS ( SELECT 1
   FROM public.parcele p
  WHERE ((p.id = planuri_linii_sarite.parcela_id) AND (p.tenant_id = (select public.current_tenant_id())))))));

alter policy planuri_template_superadmin_write on public.planuri_template
  using ((select public.is_superadmin(( SELECT auth.uid() AS uid))))
  with check ((select public.is_superadmin(( SELECT auth.uid() AS uid))));

alter policy planuri_template_linii_superadmin_write on public.planuri_template_linii
  using ((select public.is_superadmin(( SELECT auth.uid() AS uid))))
  with check ((select public.is_superadmin(( SELECT auth.uid() AS uid))));

alter policy planuri_tratament_delete on public.planuri_tratament
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy planuri_tratament_insert on public.planuri_tratament
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('tratamente'::text)))));

alter policy planuri_tratament_select on public.planuri_tratament
  using (((tenant_id = (select public.current_tenant_id())) AND (select public.operator_can_read('tratamente'::text))));

alter policy planuri_tratament_update on public.planuri_tratament
  using (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('tratamente'::text)))))
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('tratamente'::text)))));

alter policy planuri_tratament_linie_produse_delete on public.planuri_tratament_linie_produse
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy planuri_tratament_linie_produse_insert on public.planuri_tratament_linie_produse
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('tratamente'::text))) AND (EXISTS ( SELECT 1
   FROM public.planuri_tratament_linii linie
  WHERE ((linie.id = planuri_tratament_linie_produse.plan_linie_id) AND (linie.tenant_id = (select public.current_tenant_id()))))) AND ((produs_id IS NULL) OR (EXISTS ( SELECT 1
   FROM public.produse_fitosanitare produs
  WHERE ((produs.id = planuri_tratament_linie_produse.produs_id) AND ((produs.tenant_id IS NULL) OR (produs.tenant_id = (select public.current_tenant_id())))))))));

alter policy planuri_tratament_linie_produse_select on public.planuri_tratament_linie_produse
  using (((tenant_id = (select public.current_tenant_id())) AND (select public.operator_can_read('tratamente'::text))));

alter policy planuri_tratament_linie_produse_update on public.planuri_tratament_linie_produse
  using (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('tratamente'::text)))))
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('tratamente'::text))) AND (EXISTS ( SELECT 1
   FROM public.planuri_tratament_linii linie
  WHERE ((linie.id = planuri_tratament_linie_produse.plan_linie_id) AND (linie.tenant_id = (select public.current_tenant_id()))))) AND ((produs_id IS NULL) OR (EXISTS ( SELECT 1
   FROM public.produse_fitosanitare produs
  WHERE ((produs.id = planuri_tratament_linie_produse.produs_id) AND ((produs.tenant_id IS NULL) OR (produs.tenant_id = (select public.current_tenant_id())))))))));

alter policy planuri_tratament_linii_delete on public.planuri_tratament_linii
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy planuri_tratament_linii_insert on public.planuri_tratament_linii
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('tratamente'::text)))));

alter policy planuri_tratament_linii_select on public.planuri_tratament_linii
  using (((tenant_id = (select public.current_tenant_id())) AND (select public.operator_can_read('tratamente'::text))));

alter policy planuri_tratament_linii_update on public.planuri_tratament_linii
  using (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('tratamente'::text)))))
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('tratamente'::text)))));

alter policy produse_delete_tenant on public.produse
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy produse_insert_tenant on public.produse
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('produse'::text)))));

alter policy produse_select_tenant on public.produse
  using ((tenant_id = (select public.current_tenant_id())));

alter policy produse_update_tenant on public.produse
  using (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('produse'::text)))))
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('produse'::text)))));

alter policy produse_fitosanitare_delete on public.produse_fitosanitare
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy produse_fitosanitare_insert on public.produse_fitosanitare
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('tratamente'::text)))));

alter policy produse_fitosanitare_select on public.produse_fitosanitare
  using (((tenant_id IS NULL) OR (tenant_id = (select public.current_tenant_id()))));

alter policy produse_fitosanitare_update on public.produse_fitosanitare
  using (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('tratamente'::text)))))
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('tratamente'::text)))));

alter policy profiles_insert_own on public.profiles
  with check ((id = (select auth.uid())));

alter policy profiles_select_superadmin on public.profiles
  using ((select public.is_superadmin(( SELECT auth.uid() AS uid))));

alter policy profiles_superadmin_select on public.profiles
  using ((select public.is_superadmin()));

alter policy recoltari_delete on public.recoltari
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy recoltari_insert on public.recoltari
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('recoltari'::text)))));

alter policy recoltari_select on public.recoltari
  using ((tenant_id = (select public.current_tenant_id())));

alter policy recoltari_update on public.recoltari
  using (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('recoltari'::text)))))
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('recoltari'::text)))));

alter policy reguli_recomandare_superadmin_write on public.reguli_recomandare_platforma
  using ((select public.is_superadmin(( SELECT auth.uid() AS uid))))
  with check ((select public.is_superadmin(( SELECT auth.uid() AS uid))));

alter policy "authenticated can select adjustments" on public.shop_campaign_adjustments
  using ((campaign_id IN ( SELECT shop_campaigns.id
   FROM public.shop_campaigns
  WHERE (shop_campaigns.tenant_id = (select public.current_tenant_id())))));

alter policy "authenticated can select rewards" on public.shop_campaign_milestone_rewards
  using ((campaign_id IN ( SELECT shop_campaigns.id
   FROM public.shop_campaigns
  WHERE (shop_campaigns.tenant_id = (select public.current_tenant_id())))));

alter policy "authenticated can select milestones" on public.shop_campaign_milestones
  using ((campaign_id IN ( SELECT shop_campaigns.id
   FROM public.shop_campaigns
  WHERE (shop_campaigns.tenant_id = (select public.current_tenant_id())))));

alter policy "authenticated can select own campaigns" on public.shop_campaigns
  using ((tenant_id = (select public.current_tenant_id())));

alter policy shop_campaigns_delete on public.shop_campaigns
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy shop_campaigns_insert on public.shop_campaigns
  with check (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy shop_campaigns_update on public.shop_campaigns
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)))
  with check (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy shop_notify_requests_superadmin_select on public.shop_notify_requests
  using ((select public.is_superadmin()));

alter policy "superadmin can update shop_notify_requests" on public.shop_notify_requests
  using ((select public.is_superadmin()))
  with check ((select public.is_superadmin()));

alter policy shop_order_erp_links_tenant_select on public.shop_order_erp_links
  using ((tenant_id = (select public.current_tenant_id())));

alter policy "authenticated can select shop_orders" on public.shop_orders
  using ((tenant_id = (select public.current_tenant_id())));

alter policy "authenticated can update shop_orders" on public.shop_orders
  using (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('comenzi'::text)) OR (select public.operator_can_write('livrari'::text)))))
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('comenzi'::text)) OR (select public.operator_can_write('livrari'::text)))));

alter policy "superadmin can all shop_products" on public.shop_products
  using ((select public.is_superadmin()))
  with check ((select public.is_superadmin()));

alter policy solar_climate_logs_delete on public.solar_climate_logs
  using (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('parcele'::text)))));

alter policy solar_climate_logs_insert on public.solar_climate_logs
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('parcele'::text)))));

alter policy solar_climate_logs_select on public.solar_climate_logs
  using ((tenant_id = (select public.current_tenant_id())));

alter policy solar_climate_logs_update on public.solar_climate_logs
  using (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('parcele'::text)))))
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('parcele'::text)))));

alter policy stadii_fenologice_parcela_delete on public.stadii_fenologice_parcela
  using (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('parcele'::text)))));

alter policy stadii_fenologice_parcela_insert on public.stadii_fenologice_parcela
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('parcele'::text)))));

alter policy stadii_fenologice_parcela_select on public.stadii_fenologice_parcela
  using ((tenant_id = (select public.current_tenant_id())));

alter policy stadii_fenologice_parcela_update on public.stadii_fenologice_parcela
  using (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('parcele'::text)))))
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('parcele'::text)))));

alter policy stock_reservations_delete on public.stock_reservations
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy stock_reservations_insert on public.stock_reservations
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('comenzi'::text)))));

alter policy stock_reservations_select on public.stock_reservations
  using ((tenant_id = (select public.current_tenant_id())));

alter policy stock_reservations_update on public.stock_reservations
  using (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('comenzi'::text)))))
  with check (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR (select public.operator_can_write('comenzi'::text)))));

alter policy tenant_settings_insert on public.tenant_settings
  with check (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy tenant_settings_select on public.tenant_settings
  using ((tenant_id = (select public.current_tenant_id())));

alter policy tenant_settings_update on public.tenant_settings
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)))
  with check (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy tenants_owner_or_superadmin_insert on public.tenants
  with check (((owner_user_id = ( SELECT auth.uid() AS uid)) OR (select public.is_superadmin())));

alter policy tenants_owner_or_superadmin_select on public.tenants
  using (((owner_user_id = ( SELECT auth.uid() AS uid)) OR (select public.is_superadmin())));

alter policy tenants_superadmin_delete on public.tenants
  using ((select public.is_superadmin()));

alter policy tenants_superadmin_update on public.tenants
  using ((select public.is_superadmin(( SELECT auth.uid() AS uid))))
  with check ((select public.is_superadmin(( SELECT auth.uid() AS uid))));

alter policy vanzari_delete on public.vanzari
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy vanzari_insert on public.vanzari
  with check (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy vanzari_select on public.vanzari
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy vanzari_update on public.vanzari
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)))
  with check (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy vanzari_butasi_delete on public.vanzari_butasi
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy vanzari_butasi_insert on public.vanzari_butasi
  with check (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy vanzari_butasi_select on public.vanzari_butasi
  using ((tenant_id = (select public.current_tenant_id())));

alter policy vanzari_butasi_update on public.vanzari_butasi
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)))
  with check (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy vanzari_butasi_items_delete on public.vanzari_butasi_items
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy vanzari_butasi_items_insert on public.vanzari_butasi_items
  with check (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy vanzari_butasi_items_select on public.vanzari_butasi_items
  using ((tenant_id = (select public.current_tenant_id())));

alter policy vanzari_butasi_items_update on public.vanzari_butasi_items
  using (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)))
  with check (((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id)));

alter policy vanzari_butasi_plati_owner_select on public.vanzari_butasi_plati
  using ((public.is_tenant_owner(tenant_id) OR (select public.is_superadmin())));

do $garda_dupa$
declare
  v_uid constant text := '\( SELECT auth\.uid\(\) AS uid\)';
  v_apel constant text := '(public\.(?:current_tenant_id|is_superadmin|operator_can_read|operator_can_write)\((?:auth\.uid\(\)|''[a-z_]+''::text)?\))';
  v_diferite text;
  v_nr integer;
begin
  with lista as (
    select * from jsonb_to_recordset(current_setting('caiet.rls_politici')::jsonb) as l(s text, t text, p text, a text)
  ), baza as (
    select l.s, l.t, l.p, l.a, b.cmd, b.roles, b.permissive,
      regexp_replace(regexp_replace(b.qual, v_uid, 'auth.uid()', 'g'), '\( SELECT ' || v_apel || ' AS [a-z_]+\)', '\1', 'g') as q,
      regexp_replace(regexp_replace(b.with_check, v_uid, 'auth.uid()', 'g'), '\( SELECT ' || v_apel || ' AS [a-z_]+\)', '\1', 'g') as w,
      regexp_replace(regexp_replace(concat_ws(' ', b.qual, b.with_check), v_uid, 'UID', 'g'),
        '\( SELECT public\.(?:current_tenant_id|is_superadmin|operator_can_read|operator_can_write)\((?:UID|''[a-z_]+''::text)?\) AS [a-z_]+\)', 'INVELIT', 'g') as ramas
    from lista l
    left join pg_policies b on b.schemaname = l.s and b.tablename = l.t and b.policyname = l.p
  )
  select count(*), string_agg(t || ' / ' || p, ', ' order by t, p) filter (
    where cmd is null
      or md5(concat_ws('|', cmd, roles::text, permissive, coalesce(q, '-'), coalesce(w, '-'))) <> a
      or ramas ~ '(auth\.uid|public\.(current_tenant_id|is_superadmin|operator_can_read|operator_can_write))\(')
  into v_nr, v_diferite
  from baza;
  if v_nr = 0 then
    raise exception 'Lista politicilor e goală: rulează tot fișierul, nu o parte din el.';
  end if;
  if v_diferite is not null then
    raise exception 'Politici ieșite altfel decât prin învelire (nimic nu s-a salvat): %', v_diferite;
  end if;
end;
$garda_dupa$;

commit;

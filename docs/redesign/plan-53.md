# Planul promptului 53 — de noapte

Branch `redesign/53`, din `origin/main`. Câte un commit (sau mai multe) pe secțiune, în ordinea din prompt. Fără merge, fără
PR, fără migrări aplicate. Scrieri doar în demo-uri noi și în cel mult trei conturi `lansare53-…@example.test`.

1. **Citirile tăiate.** Un singur ajutor, `pePagini` (`src/lib/supabase/toate-randurile.ts`), cu aceeași formă de răspuns
   ca o interogare obișnuită (`{ data, error }`), ordine stabilă cu `id` la urmă și fără dubluri; `toateRandurile` și
   `citesteTot` trec prin el. Îl primesc listele din care se fac totaluri, paginile de server care dau date inițiale,
   funcțiile minime ale operatorului, cronurile (inclusiv lista fermelor), exporturile, importul de clienți.
2. **Ferma în Excel.** Foile și titlurile într-un modul pur, testat (`src/lib/setari/excel/`); citirea pe pagini din §1, cu
   eroare pe foaie; un buton principal în Setări → Cont, restul sub „Alte formate”. Textul care pare formulă rămâne text.
3. **Prima zi.** `e2e/smoke/prima-zi-53.spec.ts`: contul nou cap-coadă (doar cu `LANSARE_CONT_NOU=1`), ferma goală și
   fermele fără zmeură (răspunsuri simulate). Repar textele, butoanele și stările goale găsite.
4. **Numele culturilor.** Cheia rămâne, se schimbă doar numele arătat, dintr-un singur loc. Teste pe fiecare cultură.
5. **Erorile.** Mesaje în română, fără date personale în jurnale; fără internet, răspuns pierdut, dublă apăsare.
6. **Limita la conturile noi.** Migrare aditivă, amprentă de IP, prag care lasă în pace rețelele mobile.
7. **Mărunțișuri.** Politicile magazinului în repo, trecerea dintre ani, `AI Chat Gate`.
8. **Lizibilitate**, dacă rămâne timp.

La final: `check:critical`, `check:kit`, `build`, smoke întreg, recitirea diff-ului, `raport-53.md`.

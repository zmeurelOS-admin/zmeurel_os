# Raportul promptului 38 — trecere completă prin desktop

Branch: `redesign/38` (nimic pe `main`). Planul: `docs/redesign/plan-38.md`. Testul: `e2e/smoke/densitate-desktop.spec.ts`
(regulile în `e2e/smoke/densitate.ts`, excepțiile cu motiv în `e2e/smoke/densitate-exceptii.ts`).

> Raport în lucru: se completează după fiecare grup. Ordinea: A → test → B … I.

## 1. Cifrele testului de densitate

| Rulare | 1440 × 900 | 1280 × 800 |
| --- | ---: | ---: |
| Înainte (codul de pe `main`, commit 2968d90) | 3 731 | 3 005 |
| După grupul A (98d4edc) | 511 (−86 %) | 536 (−82 %) |

### După grupul A (condiția 2)

Grupul A (variantele de desktop ale kitului de telefon, în componente) a scos **3 220 de încălcări din 3 731** la
1440 × 900 și **2 469 din 3 005** la 1280 × 800.

Ce a rămas la 1440 × 900, pe regulă: `clasa-telefon` 231, `text-mare` 174, `control-inalt` 92, `rand-inalt` 14. Pe
componentă: `StepForm` 209 (capul, subsolul, titlul pasului), fără componentă 187 (clase de telefon scrise direct în
module), `BottomSheet` 62, `Tile` 42 (plăcile cu descriere, mai înalte de 48 px), `ListRow` 7 (liniile planului, pe trei
rânduri), `BigInput` 4. Restul s-a reparat în B–I, pe ce rămânea.

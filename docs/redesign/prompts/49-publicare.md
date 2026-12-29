Model: Sonnet 5.5 · Effort: medium · Sesiune: cea în care s-a lucrat promptul 49 (dacă nu mai e deschisă, una nouă, în același folder)

# Promptul 49 — publicarea branch-ului `redesign/49` (mesajul WhatsApp și indexurile duble)

## Context

Promptul 49 e implementat, dar numai local: branch-ul `redesign/49`, trei commituri peste `60abf2a`, cu `docs/redesign/raport-49.md`. Nu e pe GitHub, iar migrările nu sunt aplicate. Între timp, `main` a primit doar documente din `docs/redesign/prompts/`. Scopul: branch-ul ajunge pe GitHub, la zi cu `main`, ca să fie verificat. **Nu se schimbă nimic din implementare.**

## Fluxul (obligatoriu)

1. **Întâi planul, scris în chat, apoi te oprești.** Pentru plan doar citești: `git fetch origin`, `git status`, `git log`, `git diff`. Nu faci rebase, commit sau push.
2. Andrei confirmă planul. Abia apoi execuți.

## Ce conține planul

- Starea găsită: branch-ul curent, cele trei commituri (hash și titlu), fișierele necomise.
- Ce commituri și ce fișiere are `origin/main` peste `60abf2a`.
- Fișierele modificate de `redesign/49` și dacă vreunul se suprapune cu cele din `origin/main`.
- Pașii pe care îi vei face, în ordine, și riscurile.
- Întrebări numerotate, dacă ai, fiecare cu recomandarea ta.

Dacă branch-ul lipsește, nu are cele trei commituri sau `origin/main` are peste `60abf2a` altceva decât documente, spune-o la începutul planului.

## Execuția (după confirmare)

1. Rebase la `redesign/49` peste `origin/main`. La orice conflict: `git rebase --abort`, te oprești și spui.
2. `npm run test:critical:unit`, `npm run check:critical`, `npm run check:kit`, `npm run build`. Dacă pică ceva, nu faci push și arăți eroarea.
3. `git push -u origin redesign/49`. Fără merge, fără PR, fără force. Nu aplici nicio migrare.

## Ce dai la final

- Hash-ul ultimului commit de pe `origin/redesign/49`.
- Rezultatul la `git diff --stat origin/main...origin/redesign/49`.
- Confirmarea că `public/sw.js`, `package.json`, `.env*` și `.claude/settings.json` nu apar în diff.
- Rezultatul fiecărei verificări de la pasul 2.

Apoi te oprești. Verificarea, merge-ul și migrările nu le faci tu.

## Reguli

- Interzise: comiterea `public/sw.js`, `git commit -a`, slăbirea `.claude/settings.json`, citirea `.env*`, apelarea cronurilor în producție. Modificările necomise ale lui Andrei nu se șterg și nu se comit.
- Asociația e pe pauză (promptul 47): nu adăuga nimic pentru ea.
- Nu scrie nimic la ferma 99485d6b-f186-49db-a379-bb9a12d34968.

NEVER delete, truncate, or modify any user data in the database. Do not run DELETE, UPDATE, or TRUNCATE on production data tables. Do not reset or seed over existing data.

import Link from 'next/link'

import { APP_NAME, type Operator } from '@/lib/brand'

import { EmailContact, Lista, PaginaLegala, Sectiune } from './PaginaLegala'

/** Termenii și condițiile (promptul 50). Textul trebuie citit de un jurist înainte de ieșirea din beta. */
export function TextTermeni({ operator }: { operator: Operator | null }) {
  return (
    <PaginaLegala titlu="Termeni și condiții" operator={operator}>
      <Sectiune titlu="Ce este">
        <p>
          {APP_NAME} e o aplicație în care îți ții evidența fermei: parcele, recoltări, comenzi, livrări, stoc, tratamente,
          cheltuieli și rapoarte. Făcându-ți cont sau folosind demo-ul, ești de acord cu acești termeni.
        </p>
      </Sectiune>

      <Sectiune titlu="Beta gratuită">
        <Lista>
          <li>Cât e în beta, aplicația e gratuită. Nu cerem card și nu luăm bani.</li>
          <li>E o versiune de probă: pot apărea greșeli, se poate schimba și poate să nu meargă o vreme.</li>
          <li>Nu garantăm că merge fără întreruperi. Pentru ce e important, păstrează și o copie a datelor.</li>
          <li>Dacă vom cere bani vreodată, te anunțăm cu cel puțin o lună înainte. Nimic nu se plătește fără acordul tău.</li>
        </Lista>
      </Sectiune>

      <Sectiune titlu="Contul tău">
        <Lista>
          <li>Scrii un email al tău și ții parola doar pentru tine.</li>
          <li>Oamenii pe care îi inviți în fermă (operatorii) văd și scriu ce le dai tu. Răspunzi de cine are acces.</li>
          <li>Linkul de invitație e pentru un singur om. Nu-l da mai departe.</li>
          <li>Ce notezi despre clienți și culegători e în răspunderea ta: notează doar ce ai voie și ce îți trebuie.</li>
        </Lista>
      </Sectiune>

      <Sectiune titlu="Datele rămân ale tale">
        <Lista>
          <li>Ce notezi în fermă e al tău. Nu vindem datele.</li>
          <li>Le poți descărca oricând din Setări → Cont (Excel / CSV).</li>
          <li>Îți poți șterge contul din Setări → Cont. Detalii în <Link href="/confidentialitate">Confidențialitate</Link>.</li>
        </Lista>
      </Sectiune>

      <Sectiune titlu="Ce nu facem pentru tine">
        <p>
          Dozele, pauzele până la cules, stocul, prețurile, banii și rapoartele sunt calculate din ce notezi tu. Sunt un
          ajutor, nu sfat agronomic, contabil sau juridic.
        </p>
        <Lista>
          <li>La tratamente, eticheta produsului și legea au întâietate față de ce arată aplicația.</li>
          <li>Verifică cifrele înainte să iei o hotărâre sau să dai un document mai departe.</li>
          <li>Registrele și declarațiile cerute de lege rămân obligația ta.</li>
        </Lista>
      </Sectiune>

      <Sectiune titlu="Ce nu ai voie">
        <Lista>
          <li>Să încerci să intri în ferma sau în contul altcuiva.</li>
          <li>Să strici serviciul, să trimiți mesaje nedorite sau să-l folosești pentru ceva ilegal.</li>
        </Lista>
      </Sectiune>

      <Sectiune titlu="Răspundere">
        <p>
          Cât permite legea, nu răspundem pentru pagube indirecte din folosirea aplicației (de exemplu o recoltă, o vânzare
          sau o amendă). Nimic din acești termeni nu îți ia drepturile pe care legea ți le dă ca utilizator.
        </p>
      </Sectiune>

      <Sectiune titlu="Încetarea">
        <Lista>
          <li>Poți renunța oricând: ștergi contul și gata.</li>
          <li>Putem opri un cont care încalcă acești termeni.</li>
          <li>Dacă închidem aplicația, te anunțăm înainte, ca să îți poți descărca datele.</li>
        </Lista>
      </Sectiune>

      <Sectiune titlu="Schimbări, legea, contact">
        <p>
          Dacă schimbăm termenii în ceva important, te anunțăm în aplicație sau pe email. Se aplică legea română, iar
          neînțelegerile se judecă de instanțele din România, dacă legea nu spune altfel.
        </p>
        <p>
          Întrebări: <EmailContact />.
        </p>
      </Sectiune>
    </PaginaLegala>
  )
}

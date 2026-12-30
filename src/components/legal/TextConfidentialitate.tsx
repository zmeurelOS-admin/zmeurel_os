import { AlegerileTale } from '@/components/masurare/AlegerileTale'
import { APP_NAME, type Operator } from '@/lib/brand'
import { pixelConfigurat } from '@/lib/marketing/pixel'

import { EmailContact, Lista, PaginaLegala, Sectiune } from './PaginaLegala'

/**
 * Politica de confidențialitate (promptul 50). Scrie doar ce face codul și doar termenele care se respectă azi.
 * Textul trebuie citit de un jurist înainte de ieșirea din beta.
 */
export function TextConfidentialitate({ operator }: { operator: Operator | null }) {
  return (
    <PaginaLegala titlu="Politica de confidențialitate" operator={operator}>
      <Sectiune titlu="Cine răspunde de date">
        <p>
          De contul tău și de cum folosești aplicația răspunde operatorul {APP_NAME}. Pentru ce notezi tu despre clienții,
          culegătorii și operatorii tăi, tu hotărăști; noi le păstrăm și le prelucrăm doar ca să îți dăm aplicația.
        </p>
      </Sectiune>

      <Sectiune titlu="Ce date avem">
        <Lista>
          <li><b>Contul:</b> emailul și parola (păstrată criptat) sau numele și emailul din Google; telefonul, dacă îl pui.</li>
          <li>
            <b>Ferma:</b> tot ce notezi: parcele, recoltări, comenzi, clienți, culegători, tratamente, cheltuieli, pozele de
            bonuri, actele, analizele și locul fermei.
          </li>
          <li><b>Folosirea aplicației:</b> ce ecrane deschizi și ce salvezi, ca să vedem unde se încurcă lumea.</li>
          <li><b>Erori tehnice:</b> mesajul erorii, pagina, versiunea și browserul. Nu ce ai scris în câmpuri.</li>
          <li><b>De unde ai venit:</b> numele campaniei din linkul reclamei (utm), la crearea contului.</li>
          <li>
            <b>Doar cu „Accept”:</b> un număr la întâmplare pus în browser, paginile publice pe care le deschizi, campania,
            site-ul de unde ai venit și data. Fără nume, email sau adresă IP.
          </li>
          <li><b>Ce ne scrii:</b> răspunsul la întrebarea din aplicație; telefonul doar dacă vrei să te sunăm.</li>
        </Lista>
        <p>Noi (echipa {APP_NAME}) putem vedea datele contului tău, ca să te ajutăm și ca să reparăm probleme.</p>
      </Sectiune>

      <Sectiune titlu="De ce și pe ce temei">
        <Lista>
          <li>Ca să-ți dăm aplicația (cont, ferma, vreme, notificări): contractul cu tine, adică Termenii.</li>
          <li>Ca s-o reparăm și s-o facem mai bună, și ca să o ferim de abuz: interesul nostru legitim.</li>
          <li>
            Numărarea vizitelor{pixelConfigurat() ? ' și cookie-ul de la Meta' : ''}: acordul tău. Îl poți retrage oricând, mai
            jos.
          </li>
        </Lista>
      </Sectiune>

      <Sectiune titlu="Cât păstrăm">
        <Lista>
          <li>Contul și datele fermei: cât ai contul.</li>
          <li>
            La „Șterge contul” (Setări → Cont) se șterg pe loc contul și datele fermei din baza de date. Pozele și actele
            încărcate nu dispar singure odată cu contul: scrie-ne și le ștergem.
          </li>
          <li>Dacă ești operator în ferma altcuiva, ce ai notat rămâne în fermă și după ce îți ștergi contul.</li>
          <li>Vizitele numărate: cel mult 12 luni.</li>
          <li>Erorile tehnice: cel mult 90 de zile.</li>
          <li>Demo-ul e cu date de probă. Nu pune în el date adevărate.</li>
        </Lista>
      </Sectiune>

      <Sectiune titlu="Cine le mai prelucrează">
        <Lista>
          <li><b>Supabase</b> (servere în Suedia): baza de date, conturile, fișierele.</li>
          <li><b>Vercel</b> (servere în Suedia): găzduirea și statistica vizitelor și a vitezei, fără cookie-uri.</li>
          <li><b>Google</b>: intrarea în cont, dacă alegi „cu Google”.</li>
          <li><b>OpenWeather</b>: vremea, după coordonatele fermei, dacă ai pus locul.</li>
          <li><b>OpenRouteService</b>: ordinea livrărilor, doar coordonatele, când ceri optimizarea rutei.</li>
          <li><b>Resend</b>: emailul către tine când primești o comandă din magazinul online al fermei.</li>
          <li><b>Google, Apple sau Mozilla</b>: notificările pe telefon, dacă le pornești.</li>
          <li>
            <b>Anthropic și Google Gemini</b>: funcțiile cu inteligență artificială, doar la fermele care le au pornite
            (azi nu și la conturile noi).
          </li>
          {pixelConfigurat() ? <li><b>Meta</b>: măsurarea reclamei de pe Facebook, doar cu acordul tău.</li> : null}
        </Lista>
        <p>
          Unii furnizori sunt firme din afara Uniunii Europene (de exemplu din SUA). Scrie-ne și îți spunem pe ce temei
          ajung datele la ei. Legăturile spre WhatsApp, Google Maps sau Waze le deschizi tu.
        </p>
      </Sectiune>

      <Sectiune titlu="Ce ține browserul">
        <Lista>
          <li>Intrarea în cont (cookie), setările tale și ce ai ascuns din ecrane.</li>
          <li>Alegerea ta de mai jos.</li>
          <li>Doar cu „Accept”: prima vizită (numărul la întâmplare și campania), cel mult 90 de zile.</li>
          <li>Dacă instalezi aplicația pe telefon, fișierele ei, ca să se deschidă repede.</li>
        </Lista>
      </Sectiune>

      <Sectiune titlu="Alegerile tale" id="alegeri">
        <AlegerileTale />
      </Sectiune>

      <Sectiune titlu="Drepturile tale">
        <p>
          Poți cere să vezi datele, să le corectezi, să le ștergi, să le primești într-un fișier, să oprești sau să te opui
          unei folosiri și să îți retragi acordul. Scrie la <EmailContact />.
        </p>
        <p>
          Dacă nu ești mulțumit de răspuns, te poți plânge la Autoritatea Națională de Supraveghere a Prelucrării Datelor cu
          Caracter Personal (ANSPDCP),{' '}
          <a href="https://www.dataprotection.ro" target="_blank" rel="noopener noreferrer">
            dataprotection.ro
          </a>
          .
        </p>
      </Sectiune>
    </PaginaLegala>
  )
}

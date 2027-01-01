import { ButonNuMaNumara } from '@/components/masurare/ButonNuMaNumara'
import { APP_NAME, type Operator } from '@/lib/brand'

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
          <li>
            <b>Conturile și demo-urile noi:</b> un cod făcut din adresa de internet, ca să nu facă cineva mii de conturi. Din cod nu
            aflăm adresa.
          </li>
          <li><b>Vizitele pe paginile publice:</b> vezi „Numărarea vizitelor”, mai jos.</li>
        </Lista>
        <p>Noi (echipa {APP_NAME}) putem vedea datele contului tău, ca să te ajutăm și ca să reparăm probleme.</p>
      </Sectiune>

      <Sectiune titlu="De ce și pe ce temei">
        <Lista>
          <li>Ca să-ți dăm aplicația (cont, ferma, vreme, notificări): contractul cu tine, adică Termenii.</li>
          <li>Ca s-o reparăm și s-o facem mai bună, și ca să o ferim de abuz: interesul nostru legitim.</li>
          <li>Ca să numărăm vizitele: interesul nostru legitim. Te poți opune cu un buton, mai jos.</li>
        </Lista>
      </Sectiune>

      <Sectiune titlu="Cât păstrăm">
        <Lista>
          <li>Contul și datele fermei: cât ai contul.</li>
          <li>
            La „Șterge contul” (Setări → Cont) se șterg pe loc contul și datele fermei din baza de date. Pozele și actele
            se șterg odată cu contul; dacă vreunul nu se poate șterge atunci, îl ștergem noi.
          </li>
          <li>Dacă ești operator în ferma altcuiva, ce ai notat rămâne în fermă și după ce îți ștergi contul.</li>
          <li>Vizitele numărate: cel mult 12 luni. Ce ține de contul tău, cât ai contul.</li>
          <li>Erorile tehnice: cel mult 90 de zile.</li>
          <li>Conversațiile cu asistentul AI: se șterg după 90 de zile.</li>
          <li>Codul din adresa de internet, la conturile și demo-urile noi: cel mult 3 zile.</li>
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
        </Lista>
        <p>
          Unii furnizori sunt firme din afara Uniunii Europene (de exemplu din SUA). Scrie-ne și îți spunem pe ce temei
          ajung datele la ei. Legăturile spre WhatsApp, Google Maps sau Waze le deschizi tu.
        </p>
      </Sectiune>

      <Sectiune titlu="Ce ține browserul">
        <Lista>
          <li>Intrarea în cont (cookie), setările tale și ce ai ascuns din ecrane.</li>
          <li>
            Prima vizită (numărul la întâmplare, campania și site-ul de unde ai venit), folosită cel mult 90 de zile.
          </li>
          <li>Dacă apeși „Nu mă număra”, un semn că nu vrei să fii numărat.</li>
          <li>Dacă instalezi aplicația pe telefon, fișierele ei, ca să se deschidă repede.</li>
        </Lista>
      </Sectiune>

      <Sectiune titlu="Numărarea vizitelor" id="numarare">
        <Lista>
          <li>
            <b>Ce strângem:</b> un număr la întâmplare pus în browser, paginile publice pe care le deschizi, dacă ai pornit
            demo-ul sau ai început să-ți faci cont, campania din linkul reclamei (utm), site-ul de unde ai venit și data.
            Fără nume, email sau adresă IP. Dacă îți faci cont, prima vizită se leagă de el.
          </li>
          <li><b>De ce:</b> ca să știm ce reclamă aduce fermieri și unde se opresc oamenii.</li>
          <li><b>Cât păstrăm:</b> vizitele cel mult 12 luni; ce s-a legat de cont, cât ai contul.</li>
        </Lista>
        <p>Dacă nu vrei, apasă butonul. Se șterge prima vizită din browser și nu mai numărăm vizitele din el.</p>
        <ButonNuMaNumara />
      </Sectiune>

      <Sectiune titlu="Drepturile tale">
        <p>
          Poți cere să vezi datele, să le corectezi, să le ștergi, să le primești într-un fișier, să oprești sau să te opui
          unei folosiri. Scrie la <EmailContact />.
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

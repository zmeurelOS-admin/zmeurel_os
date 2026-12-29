import Image from 'next/image'

import styles from './comanda.module.css'
import { LINK_ANUNT, LINK_BUTASI, LINK_TELEFON, NUME_MAGAZIN, TELEFON_AFISAT } from './magazin'

/** „Revenim în sezon” (mockup: `docs/redesign/mockups/revenim-in-sezon.html`). Fără bază, formulare sau date cerute. */
export default function ComandaPage() {
  return (
    <main className={styles.principal}>
      <div className={styles.poza}>
        <Image
          src="/shop/shop-ferma.jpg"
          alt="Zmeură coaptă pe lăstar"
          fill
          preload
          sizes="(min-width: 860px) 54vw, 100vw"
          className={styles.imagine}
        />
        <p className={styles.nume}>{NUME_MAGAZIN}</p>
      </div>

      <div className={styles.text}>
        <h1 className={styles.titlu}>Revenim în sezon</h1>
        <p>
          Zmeura proaspătă din Văratec se coace din nou în iunie. Scrie-ne pe WhatsApp și te anunțăm când începem
          livrările.
        </p>
        <a className={styles.whatsapp} href={LINK_ANUNT}>
          <svg
            viewBox="0 0 24 24"
            width="24"
            height="24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M20.5 11.7a8.5 8.5 0 0 1-12.6 7.4L3.5 20.5l1.4-4.3a8.5 8.5 0 1 1 15.6-4.5z" />
            <path d="M8.5 11.7h7M8.5 14.6h4" />
          </svg>
          Anunță-mă când începe
        </a>
        <a className={styles.telefon} href={LINK_TELEFON}>
          Sau sună la {TELEFON_AFISAT}
        </a>

        <section className={styles.butasi} id="butasi">
          <h2 className={styles.subtitlu}>Butași de zmeură</h2>
          <p>Din toamnă până în primăvară avem material săditor. Întreabă-ne ce soiuri sunt disponibile.</p>
          <a href={LINK_BUTASI}>Întreabă de butași</a>
        </section>

        <footer className={styles.subsol}>Ferma {NUME_MAGAZIN} · Văratec, Suceava</footer>
      </div>
    </main>
  )
}

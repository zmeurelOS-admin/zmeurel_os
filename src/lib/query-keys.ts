import type { QueryClient } from '@tanstack/react-query'

export const queryKeys = {
  activitati: ['activitati'] as const,
  /** Analizele la fructe (Tratamente → Analize); raportul unei analize stă sub `['analize', 'raport', id]`. */
  analize: ['analize'] as const,
  analizeOptiuniFerma: ['analize', 'optiuni-ferma'] as const,
  /** Data culesului pusă de mână pe parcele, pe sezon. */
  culesSezon: (an: number) => ['cules-sezon', an] as const,
  /** Starea mementoului „analiza dinainte de cules” (doar proprietarul). */
  mementoAnalize: (an: number) => ['memento-analize', an] as const,
  ajustariStoc: ['ajustari-stoc'] as const,
  /** Oamenii din Echipa (proprietarul): numele lui „Cine” din fișa aplicării. */
  echipaMembri: ['echipa', 'membri'] as const,
  culturi: (solarId: string) => ['culturi', solarId] as const,
  culturiCounts: (scope: string) => ['culturi-counts', scope] as const,
  culturiTreatmentIntervals: (scope: string) => ['culturi-treatment-intervals', scope] as const,
  etapeCultura: (culturaId: string) => ['etape-cultura', culturaId] as const,
  activitatiAgricole: ['activitati'] as const,
  cheltuieli: ['cheltuieli'] as const,
  cheltuieliFrequentSuppliers: ['cheltuieli', 'frequent-suppliers'] as const,
  /** Cheltuielile recurente (promptul 38-financiar, §3): regulile și lunile generate. */
  cheltuieliRecurente: ['cheltuieli', 'recurente'] as const,
  /** URL-ul semnat al unui bon (după valoarea din `document_url`). */
  bonUrl: (documentUrl: string) => ['bon-url', documentUrl] as const,
  cheltuialaDinMagazie: (id: string) => ['tratamente', 'magazie', 'cheltuiala', id] as const,
  clienti: ['clienti'] as const,
  comenzi: ['comenzi'] as const,
  comenziStockSummaryAzi: ['comenzi', 'stock-summary-azi'] as const,
  culegatori: ['culegatori'] as const,
  dashboard: ['dashboard'] as const,
  /** Profitul estimat pe parcelă, pe un an (fișa parcelei pe desktop, promptul 36, §A6). */
  /** Producția estimată pe parcele (promptul 44). */
  recoltariParcelaAni: (parcelaId: string) => ['recoltari', 'parcela-ani', parcelaId] as const,
  estimari: ['parcele', 'estimari'] as const,
  /** Recoltările unei parcele dintr-un an (anul trecut, pentru propunerea estimării). */
  recoltariParcelaAn: (parcelaId: string, an: number) => ['recoltari', 'parcela-an', parcelaId, an] as const,
  /** Profitul pe parcele pe toți anii (promptul 44): pagina `/rapoarte/parcele` și fișa parcelei. */
  dateProfit: ['rapoarte', 'profit-parcele', 'date'] as const,
  profitAni: ['rapoarte', 'profit-parcele', 'ani'] as const,
  investitii: ['investitii'] as const,
  /** Registrul de încasări și plăți (promptul 43, doar proprietarul): se recitește la fiecare deschidere. */
  registru: ['rapoarte', 'registru'] as const,
  notaPlata: (tabel: string, id: string) => ['rapoarte', 'nota-plata', tabel, id] as const,
  /** Lucrările (rândurile din `activitati_agricole`, cu planificatele, după migrarea `20261121180000`). */
  lucrari: ['lucrari'] as const,
  /** Stadiile și configurările de sezon ale tuturor parcelelor fermei, pe an (lista de parcele). */
  stadiiFerma: (an: number) => ['stadii-ferma', an] as const,
  meteo: ['meteo'] as const,
  miscariStoc: ['miscari-stoc'] as const,
  currentUserProfile: ['current-user-profile'] as const,
  parcela: (parcelaId: string) => ['parcela', parcelaId] as const,
  parcelaCultureStages: (parcelaId: string) => ['parcela', parcelaId, 'culture-stages'] as const,
  parcelaCultureStagesLegacy: (parcelaId: string) => ['parcela', parcelaId, 'culture-stages-legacy'] as const,
  parcelaSeasonConfig: (parcelaId: string, an: number) => ['parcela', parcelaId, 'season-config', an] as const,
  parcelaSolarClimate: (parcelaId: string) => ['parcela', parcelaId, 'solar-climate'] as const,
  parcele: ['parcele'] as const,
  recoltari: ['recoltari'] as const,
  /** Aplicările din modulul Tratamente (toate statusurile, cu produsele). */
  tratamente: ['tratamente'] as const,
  /** Catalogul `produse_fitosanitare` (globale + ale fermei). */
  produseFitosanitare: ['produse-fitosanitare'] as const,
  /** Volumul de soluție salvat pe parcele (după migrarea modulului Tratamente). */
  volumeParcele: ['tratamente', 'volume-parcele'] as const,
  /**
   * Magazia (promptul 28), sub `tratamente`: un tratament salvat schimbă stocul (triggerul de ieșire), deci
   * invalidarea lui `tratamente` reîncarcă și magazia.
   */
  magazie: ['tratamente', 'magazie'] as const,
  magazieStoc: ['tratamente', 'magazie', 'stoc'] as const,
  magazieIesiri: ['tratamente', 'magazie', 'iesiri'] as const,
  magazieProdus: (produsId: string) => ['tratamente', 'magazie', 'produs', produsId] as const,
  /** Toate mișcările (doar proprietarul): Rapoarte și exportul „Magazia”. */
  magazieMiscari: ['tratamente', 'magazie', 'miscari'] as const,
  /** Capcanele (promptul 29), sub `tratamente`: graficul arată și tratamentele parcelei. */
  capcane: ['tratamente', 'capcane'] as const,
  /**
   * Planul pe stadii (promptul 30), sub `tratamente`: un tratament salvat din plan schimbă ce urmează, deci
   * invalidarea lui `tratamente` reîncarcă și planul.
   */
  plan: ['tratamente', 'plan'] as const,
  planuri: ['tratamente', 'plan', 'planuri'] as const,
  planParcele: ['tratamente', 'plan', 'parcele'] as const,
  planSarite: ['tratamente', 'plan', 'sarite'] as const,
  capcaneDate: ['tratamente', 'capcane', 'date'] as const,
  capcanePraguri: ['tratamente', 'capcane', 'praguri'] as const,
  solarClimate: (scope: string) => ['solar-climate', scope] as const,
  solarStages: (scope: string) => ['solar-stages', scope] as const,
  stocGlobal: ['stoc-global'] as const,
  stocGlobalCal1: ['stoc-global-cal1'] as const,
  /** Stocul cal. 1 pe cultură (promptul 31; `stoc_cal1_pe_cultura`). */
  stocPeCultura: ['stoc-pe-cultura'] as const,
  stocuriLocatiiRoot: ['stocuri-locatii'] as const,
  stocuriLocatii: (filtersKey: unknown) => ['stocuri-locatii', filtersKey] as const,
  subscriptionPlanTenant: ['subscription-plan', 'tenant'] as const,
  produse: ['produse'] as const,
  produseActiv: ['produse', 'activ'] as const,
  associationProductOffers: (tenantId: string | null) => ['association-product-offers', tenantId] as const,
  associationOffersWorkspace: ['association-offers-workspace'] as const,
  associationOffersPendingCount: ['association-offers-pending-count'] as const,
  associationDeliveries: ['association-deliveries'] as const,
  vanzari: ['vanzari'] as const,
  vanzariButasi: ['vanzari-butasi'] as const,
  /** Încasările comenzilor de material săditor (promptul 37, §5): sub `vanzari-butasi`, se reîncarcă odată cu ele. */
  vanzariButasiPlati: ['vanzari-butasi', 'plati'] as const,
  shopOrders: ['shop_orders'] as const,
  shopNotifyRequests: ['shop_notify_requests'] as const,
  shopOrdersInLivrare: ['shop_orders', 'in_livrare'] as const,
  shopOrdersInLivrareCount: ['shop_orders', 'in_livrare', 'count'] as const,
  comenziManualInLivrare: ['comenzi', 'manual', 'in_livrare'] as const,
  shopOrdersScheduledToday: (tenantId: string | null) =>
    ['shop_orders', 'scheduled_today', tenantId] as const,
}

/**
 * Tot ce arată stocul (cifra din Stocuri, istoricul ajustărilor, stocul din Comenzi și din vânzarea rapidă,
 * Acasă). O cheie nouă care citește stocul se adaugă AICI, nu în fiecare loc care îl schimbă.
 */
export const STOCK_QUERY_KEYS = [
  queryKeys.stocGlobal,
  queryKeys.stocGlobalCal1,
  queryKeys.stocPeCultura,
  queryKeys.ajustariStoc,
  queryKeys.stocuriLocatiiRoot,
  queryKeys.miscariStoc,
  queryKeys.comenziStockSummaryAzi,
  queryKeys.dashboard,
] as const

/**
 * Se cheamă după orice schimbă stocul: recoltare (creată, modificată, ștearsă), comandă (creată, livrată,
 * anulată, redeschisă, ștearsă), vânzare rapidă, ajustare, acțiunile din chatul AI.
 */
export function invalidateStock(queryClient: Pick<QueryClient, 'invalidateQueries'>): void {
  for (const queryKey of STOCK_QUERY_KEYS) {
    void queryClient.invalidateQueries({ queryKey })
  }
}

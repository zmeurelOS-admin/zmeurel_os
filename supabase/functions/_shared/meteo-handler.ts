import { createClient } from 'npm:@supabase/supabase-js@2'

import {
  EMPTY_TOMORROW,
  aggregateNextDaysFromForecast5,
  aggregateTomorrowFromForecast5,
  asFiniteNumber,
  asRoundedNumber,
  readFurtuniFromRawJson,
  readForecastZileFromRawJson,
  type IntervalFurtuna,
  type OpenWeatherForecast5Response,
  type TomorrowAgg,
  type ZiPrognoza,
} from './meteo-forecast.ts'
import { faraDateDeLoc, locValid, type Loc } from './meteo-loc.ts'
import { cheiDeServer, esteCheieDeServer, formaCheii } from './meteo-acces.ts'

// Promptul 33: fără locație implicită tăcută. Fără locul fermei (Setări › Ferma) și fără coordonate pe vreo parcelă,
// răspunsul e `{ available: false, motiv: 'fara_loc' }` și aplicația arată „Pune locul fermei ca să vezi vremea ta”.

type MeteoCacheRow = {
  id: string
  tenant_id: string
  lat: number
  lon: number
  data_fetch: string
  date_expiry: string
  current_temp: number | null
  current_icon: string | null
  current_description: string | null
  current_wind_speed: number | null
  current_humidity: number | null
  forecast_tomorrow_temp_min: number | null
  forecast_tomorrow_temp_max: number | null
  forecast_tomorrow_icon: string | null
  forecast_tomorrow_pop: number | null
  raw_json: unknown
}

/** Current Weather 2.5 — https://api.openweathermap.org/data/2.5/weather (plan gratuit) */
type OpenWeather25Response = {
  main?: {
    temp?: number
    feels_like?: number
    humidity?: number
  }
  weather?: Array<{
    icon?: string
    description?: string
  }>
  wind?: {
    /** m/s când `units=metric` */
    speed?: number
  }
  name?: string
}

async function fetchOpenWeatherCurrentAndForecast(
  lat: number,
  lon: number,
  appid: string,
): Promise<
  | { ok: false; status: number; body: string }
  | { ok: true; current: OpenWeather25Response; tomorrow: TomorrowAgg; zile: ZiPrognoza[] }
> {
  const currentUrl = new URL('https://api.openweathermap.org/data/2.5/weather')
  currentUrl.searchParams.set('lat', String(lat))
  currentUrl.searchParams.set('lon', String(lon))
  currentUrl.searchParams.set('units', 'metric')
  currentUrl.searchParams.set('lang', 'ro')
  currentUrl.searchParams.set('appid', appid)

  const forecastUrl = new URL('https://api.openweathermap.org/data/2.5/forecast')
  forecastUrl.searchParams.set('lat', String(lat))
  forecastUrl.searchParams.set('lon', String(lon))
  forecastUrl.searchParams.set('units', 'metric')
  forecastUrl.searchParams.set('lang', 'ro')
  forecastUrl.searchParams.set('appid', appid)

  const [currentRes, forecastRes] = await Promise.all([fetch(currentUrl), fetch(forecastUrl)])

  if (!currentRes.ok) {
    const body = await currentRes.text().catch(() => '')
    return { ok: false, status: currentRes.status, body }
  }

  const current = await currentRes.json() as OpenWeather25Response

  let tomorrow: TomorrowAgg = EMPTY_TOMORROW
  let zile: ZiPrognoza[] = []
  if (forecastRes.ok) {
    try {
      const forecastJson = await forecastRes.json() as OpenWeatherForecast5Response
      const agg = aggregateTomorrowFromForecast5(forecastJson)
      if (agg) tomorrow = agg
      zile = aggregateNextDaysFromForecast5(forecastJson)
    } catch (e) {
      console.warn('[meteo] forecast JSON parse failed', e)
    }
  } else {
    const preview = await forecastRes.text().catch(() => '')
    console.warn('[meteo] forecast 5d non-OK', { status: forecastRes.status, body: preview.slice(0, 200) })
  }

  return { ok: true, current, tomorrow, zile }
}

type SprayAdvice = {
  canSpray: boolean
  reason?: string
}

type MeteoPayload = {
  available: boolean
  source?: 'cache' | 'fresh'
  tenantId?: string
  lat?: number
  lon?: number
  fetchedAt?: string
  expiryAt?: string
  current?: {
    temp: number | null
    icon: string | null
    description: string | null
    windSpeed: number | null
    humidity: number | null
  }
  forecastTomorrow?: {
    tempMin: number | null
    tempMax: number | null
    icon: string | null
    pop: number | null
    /**
     * Toate intervalele de 3 ore de mâine cu furtună (cod 2xx). `null` = rând de cache scris de o
     * versiune veche, fără detaliul pe ore.
     */
    furtuni: IntervalFurtuna[] | null
  }
  /** Următoarele 3 zile (promptul 33). `null` = rând de cache scris de o versiune veche. */
  forecastZile?: ZiPrognoza[] | null
  spray?: SprayAdvice
  /** `fara_loc` = ferma n-are locul salvat și nicio parcelă n-are coordonate. */
  motiv?: 'fara_loc'
}

export const meteoCorsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, x-supabase-authorization, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...meteoCorsHeaders,
      'Content-Type': 'application/json',
    },
  })
}

/** Cheia din secrets poate avea newline / spații la copy-paste — OpenWeather refuză cererea. */
function readOpenWeatherApiKey(): string {
  const raw = Deno.env.get('OPENWEATHER_API_KEY') ?? Deno.env.get('OPENWEATHERMAP_API_KEY') ?? ''
  return raw.trim()
}

function jsonOpenWeatherHttpFailure(status: number, bodyText: string) {
  const preview = bodyText.slice(0, 400)
  console.error('[meteo] OpenWeather 2.5 request failed', { status, body: preview })
  let error = `Weather service unavailable (HTTP ${status})`
  if (status === 401) {
    error =
      'OpenWeather 401: cheie API invalidă sau neactivată. Verifică OPENWEATHERMAP_API_KEY în Supabase Secrets (fără spații la final).'
  } else if (status === 403) {
    error = 'OpenWeather 403: acces refuzat (plan / restricții).'
  } else if (status === 429) {
    error = 'OpenWeather 429: limită apeluri depășită.'
  }
  return jsonResponse({ available: false, error }, 200)
}

function computeSprayAdvice(input: {
  pop: number | null
  windSpeed: number | null
  temperature: number | null
}): SprayAdvice | undefined {
  if (input.pop !== null && input.pop >= 0.3) {
    return { canSpray: false, reason: 'Ploaie probabilă' }
  }

  if (input.windSpeed !== null && input.windSpeed >= 15) {
    return { canSpray: false, reason: 'Vânt prea mare' }
  }

  if (input.temperature !== null && input.temperature <= 5) {
    return { canSpray: false, reason: 'Temperatură prea scăzută' }
  }

  // „Bun de stropit” doar când știm și ploaia, și vântul, și temperatura: ce lipsește nu e zero.
  if (input.pop === null || input.windSpeed === null || input.temperature === null) return undefined
  return { canSpray: true }
}

function formatCacheRow(row: MeteoCacheRow, source: 'cache' | 'fresh'): MeteoPayload {
  const spray = computeSprayAdvice({
    pop: row.forecast_tomorrow_pop,
    windSpeed: row.current_wind_speed,
    temperature: row.current_temp,
  })

  return {
    available: true,
    source,
    tenantId: row.tenant_id,
    lat: row.lat,
    lon: row.lon,
    fetchedAt: row.data_fetch,
    expiryAt: row.date_expiry,
    current: {
      temp: row.current_temp,
      icon: row.current_icon,
      description: row.current_description,
      windSpeed: row.current_wind_speed,
      humidity: row.current_humidity,
    },
    forecastTomorrow: {
      tempMin: row.forecast_tomorrow_temp_min,
      tempMax: row.forecast_tomorrow_temp_max,
      icon: row.forecast_tomorrow_icon,
      pop: row.forecast_tomorrow_pop,
      furtuni: readFurtuniFromRawJson(row.raw_json),
    },
    forecastZile: readForecastZileFromRawJson(row.raw_json),
    spray,
  }
}

function extractCurrentFromOpenWeather25(weatherJson: OpenWeather25Response) {
  const currentWeather = weatherJson.weather?.[0]
  const currentTemp = asRoundedNumber(asFiniteNumber(weatherJson.main?.temp), 1)
  const currentWindSpeed = asRoundedNumber(
    (() => {
      const windMs = asFiniteNumber(weatherJson.wind?.speed)
      return windMs === null ? null : windMs * 3.6
    })(),
    1,
  )
  const currentHumidity = (() => {
    const humidity = asFiniteNumber(weatherJson.main?.humidity)
    return humidity === null ? null : Math.round(humidity)
  })()
  return {
    currentTemp,
    currentIcon: currentWeather?.icon ?? null,
    currentDescription: currentWeather?.description ?? null,
    currentWindSpeed,
    currentHumidity,
  }
}

/** Răspuns proaspăt fără rând în meteo_cache (ex. curl cu lat/lon, fără tenant). */
function buildEphemeralMeteoPayload(
  weatherJson: OpenWeather25Response,
  lat: number,
  lon: number,
  tomorrow: TomorrowAgg,
  zile: ZiPrognoza[],
): MeteoPayload {
  const cur = extractCurrentFromOpenWeather25(weatherJson)
  const now = new Date().toISOString()
  const expiryAt = new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString()
  const spray = computeSprayAdvice({
    pop: tomorrow.pop,
    windSpeed: cur.currentWindSpeed,
    temperature: cur.currentTemp,
  })
  return {
    available: true,
    source: 'fresh',
    lat,
    lon,
    fetchedAt: now,
    expiryAt,
    current: {
      temp: cur.currentTemp,
      icon: cur.currentIcon,
      description: cur.currentDescription,
      windSpeed: cur.currentWindSpeed,
      humidity: cur.currentHumidity,
    },
    forecastTomorrow: {
      tempMin: tomorrow.tempMin,
      tempMax: tomorrow.tempMax,
      icon: tomorrow.icon,
      pop: tomorrow.pop,
      furtuni: tomorrow.furtuni,
    },
    forecastZile: zile,
    spray,
  }
}

/**
 * Handler comun pentru `fetch-meteo` și `get-meteo`.
 * Răspunde la OPTIONS cu CORS ca browserul să nu rețină 401 fără headere de la gateway când lipsea funcția / JWT.
 */
export async function handleMeteoRequest(request: Request): Promise<Response> {
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: meteoCorsHeaders })
  }

  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const supabaseServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const openWeatherApiKey = readOpenWeatherApiKey()
  const authHeader = request.headers.get('Authorization') ?? request.headers.get('authorization') ?? ''
  const accessToken = authHeader.replace(/^Bearer\s+/i, '').trim()

  if (!supabaseUrl || !supabaseServiceRoleKey) {
    return jsonResponse({ error: 'Supabase environment is missing.' }, 500)
  }

  const supabase = createClient(supabaseUrl, supabaseServiceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  })

  // Promptul 57: serverul sau un utilizator confirmat; altfel 401, înaintea oricărei citiri și cereri la OpenWeather.
  const apikey = request.headers.get('apikey')?.trim() ?? ''
  let resolvedUserId: string | null = null
  if (!(await esteCheieDeServer([apikey, accessToken], cheiDeServer((nume) => Deno.env.get(nume))))) {
    if (accessToken) {
      const { data: userData } = await supabase.auth.getUser(accessToken)
      resolvedUserId = userData?.user?.id ?? null
    }
    if (!resolvedUserId) {
      console.warn('[meteo] cerere refuzată', { authorization: formaCheii(accessToken), apikey: formaCheii(apikey) })
      return jsonResponse({ error: 'Unauthorized' }, 401)
    }
  }

  if (!openWeatherApiKey) {
    return jsonResponse({
      available: false,
      error: 'API key not configured',
    })
  }

  const body = await request.json().catch(() => ({})) as {
    tenant_id?: string | null
    lat?: unknown
    lon?: unknown
  }

  let resolvedTenantId: string | null = null
  let profileTenantId: string | null = null

  // Fără utilizator (serverul: cronul): vremea, fără loc.
  const raspunsMeteo = (payload: MeteoPayload) => jsonResponse(resolvedUserId ? payload : faraDateDeLoc(payload))

  if (resolvedUserId) {
    const { data: profileRow, error: profileError } = await supabase
      .from('profiles')
      .select('tenant_id')
      .eq('id', resolvedUserId)
      .maybeSingle()

    if (profileError) {
      return jsonResponse({ error: profileError.message }, 500)
    }

    profileTenantId = typeof profileRow?.tenant_id === 'string' ? profileRow.tenant_id : null
    resolvedTenantId = profileTenantId
  }

  const bodyTenantId =
    typeof body.tenant_id === 'string' && body.tenant_id.trim() ? body.tenant_id.trim() : null

  if (bodyTenantId) {
    if (resolvedUserId) {
      if (!profileTenantId) {
        // Utilizator autentificat fără tenant în profil — ignorăm tenant_id din body (anti-spoof).
      } else if (bodyTenantId !== profileTenantId) {
        return jsonResponse({ available: false, error: 'Tenant invalid pentru utilizatorul curent.' })
      }
    } else if (!resolvedTenantId) {
      resolvedTenantId = bodyTenantId
    }
  }

  const locDinCerere = locValid(body.lat, body.lon)

  if (!resolvedTenantId || (resolvedUserId && !profileTenantId)) {
    if (locDinCerere) {
      const bundle = await fetchOpenWeatherCurrentAndForecast(locDinCerere.lat, locDinCerere.lon, openWeatherApiKey)
      if (!bundle.ok) {
        return jsonOpenWeatherHttpFailure(bundle.status, bundle.body)
      }
      return raspunsMeteo(
        buildEphemeralMeteoPayload(bundle.current, locDinCerere.lat, locDinCerere.lon, bundle.tomorrow, bundle.zile),
      )
    }

    return jsonResponse({ available: false }, 200)
  }

  const { data: cacheRows, error: cacheError } = await supabase
    .from('meteo_cache')
    .select('*')
    .eq('tenant_id', resolvedTenantId)
    .gt('date_expiry', new Date().toISOString())
    // Rândurile vechi scrise la 0, 0 rămân în tabel, dar nu se mai folosesc.
    .or('lat.neq.0,lon.neq.0')
    .order('date_expiry', { ascending: false })
    .limit(1)

  if (cacheError) {
    return jsonResponse({ error: cacheError.message }, 500)
  }

  const validCache = (cacheRows?.[0] as MeteoCacheRow | undefined) ?? null
  if (validCache) {
    return raspunsMeteo(formatCacheRow(validCache, 'cache'))
  }

  const readParcelCoords = (onlyComercial: boolean) => {
    let q = supabase
      .from('parcele')
      .select('latitudine,longitudine')
      .eq('tenant_id', resolvedTenantId)
      .not('latitudine', 'is', null)
      .not('longitudine', 'is', null)
      .order('created_at', { ascending: true })
      .limit(20)
    if (onlyComercial) {
      q = q.eq('rol', 'comercial')
    }
    return q
  }

  // Promptul 33: locul fermei din Setări › Ferma întâi, altfel coordonatele unei parcele (comerciale, apoi oricare).
  const { data: settingsRow, error: settingsError } = await supabase
    .from('tenant_settings')
    .select('latitudine_default,longitudine_default')
    .eq('tenant_id', resolvedTenantId)
    .maybeSingle()

  if (settingsError) {
    return jsonResponse({ error: settingsError.message }, 500)
  }

  let loc: Loc | null = locValid(settingsRow?.latitudine_default, settingsRow?.longitudine_default)

  for (const doarComerciale of [true, false]) {
    if (loc) break
    const { data: parcele, error: parceleError } = await readParcelCoords(doarComerciale)
    if (parceleError) {
      return jsonResponse({ error: parceleError.message }, 500)
    }
    for (const parcela of parcele ?? []) {
      loc = locValid(parcela.latitudine, parcela.longitudine)
      if (loc) break
    }
  }

  if (!loc) {
    return jsonResponse({ available: false, motiv: 'fara_loc' } satisfies MeteoPayload)
  }
  const { lat, lon } = loc

  const bundle = await fetchOpenWeatherCurrentAndForecast(lat, lon, openWeatherApiKey)
  if (!bundle.ok) {
    return jsonOpenWeatherHttpFailure(bundle.status, bundle.body)
  }

  const weatherJson = bundle.current
  const cur = extractCurrentFromOpenWeather25(weatherJson)
  const tomorrow = bundle.tomorrow

  const insertPayload = {
    tenant_id: resolvedTenantId,
    lat,
    lon,
    date_expiry: new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString(),
    current_temp: cur.currentTemp,
    current_icon: cur.currentIcon,
    current_description: cur.currentDescription,
    current_wind_speed: cur.currentWindSpeed,
    current_humidity: cur.currentHumidity,
    forecast_tomorrow_temp_min: tomorrow.tempMin,
    forecast_tomorrow_temp_max: tomorrow.tempMax,
    forecast_tomorrow_icon: tomorrow.icon,
    forecast_tomorrow_pop: tomorrow.pop,
    raw_json: { current: weatherJson, forecast_tomorrow: tomorrow, forecast_zile: bundle.zile },
  }

  const { data: insertedRows, error: insertError } = await supabase
    .from('meteo_cache')
    .insert(insertPayload)
    .select('*')
    .limit(1)

  if (insertError) {
    return jsonResponse({ error: insertError.message }, 500)
  }

  const insertedRow = (insertedRows?.[0] as MeteoCacheRow | undefined) ?? null
  if (!insertedRow) {
    return jsonResponse({ error: 'Nu am putut salva meteo_cache.' }, 500)
  }

  return raspunsMeteo(formatCacheRow(insertedRow, 'fresh'))
}

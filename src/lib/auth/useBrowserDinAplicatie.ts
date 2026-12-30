'use client'

import { useSyncExternalStore } from 'react'

import { esteBrowserDinAplicatie } from './browser-aplicatie'

const faraAbonare = () => () => {}

/** `false` pe server și la prima randare; apoi ce spune browserul. */
export function useBrowserDinAplicatie(): boolean {
  return useSyncExternalStore(faraAbonare, () => esteBrowserDinAplicatie(window.navigator.userAgent), () => false)
}

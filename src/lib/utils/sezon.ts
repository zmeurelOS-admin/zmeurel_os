import { ziuaInRomania } from './bucharest-date'

/** Anul de azi, după ora României (la revelion serverul e încă în anul vechi). */
export function getCurrentSezon(): number {
  return Number(ziuaInRomania().slice(0, 4))
}

/**
 * Testele Asociației rulează cu comutatorul pornit (promptul 47): `import '@/test/asociatie-pornita'` în capul
 * fișierului. Testele „oprit” își pun singure valoarea, cu `vi.stubEnv`.
 */
process.env.NEXT_PUBLIC_ASOCIATIE_ACTIVA = '1'

import { type ClassValue, clsx } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"

/**
 * tailwind-merge nu cunoaște clasele generate din tokenii proprii (`@theme` în globals.css).
 * Fără lista de mai jos, un `className` venit din afară (ex. `z-[60]`) nu ar mai înlocui
 * valoarea implicită a componentei (ex. `z-modal`). Ține lista la zi cu docs/redesign/tokens.md.
 */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      radius: ["control", "box", "card", "sheet", "d", "d-caseta"],
      shadow: ["1", "2", "overlay"],
      spacing: ["touch", "touch-lg", "d", "d-control", "d-principal", "d-fila", "d-antet", "d-unelte", "d-icon", "d-lista", "d-panou"],
      // Desktopul compact (promptul 37): `text-d-*` sunt mărimi de text, nu culori. Fără ele, o mărime de desktop lângă `text-fg` în același `cn`
      // ar păstra doar culoarea, iar textul ar rămâne la 16 px.
      text: ["d-titlu", "d-fisa", "d-cifra", "d-baza", "d-secundar", "d-eticheta"],
    },
    classGroups: {
      z: [{ z: ["sticky", "bar", "nav", "fab", "overlay", "modal", "popover", "toast"] }],
    },
  },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

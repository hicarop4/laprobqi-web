import { redirect } from "next/navigation";

import { ROTA_LOGIN } from "@/lib/redirecionamento";

/**
 * A raiz não tem tela própria. O middleware já manda para o início (com
 * sessão) ou para o login (sem sessão); este redirecionamento só cobre o caso
 * de a página ser renderizada sem passar por ele.
 */
export default function PaginaRaiz() {
  redirect(ROTA_LOGIN);
}

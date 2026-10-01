/** Rota aberta depois do login quando não há destino a retomar. */
export const ROTA_INICIAL = "/inicio";

/**
 * Valida o parâmetro `next` que o middleware anexa ao mandar para o login.
 * Só aceita caminhos internos: sem isso, um link como
 * `/login?next=https://site-falso` levaria o usuário para fora do sistema logo
 * depois de autenticar (open redirect).
 */
export function destinoSeguro(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) {
    return ROTA_INICIAL;
  }
  if (next === "/login" || next.startsWith("/login?")) return ROTA_INICIAL;
  return next;
}

import { createRemoteJWKSet, jwtVerify, type JWTPayload, type JWTVerifyGetKey } from "jose";

/**
 * Validação do ID token do Firebase Auth no servidor (RNF-03), feita com `jose`
 * por funcionar no runtime Edge do middleware — o `firebase-admin` não roda lá
 * e exigiria uma conta de serviço.
 *
 * Segue as regras publicadas pelo Firebase para verificar ID tokens com
 * bibliotecas JWT de terceiros: assinatura RS256 com as chaves públicas do
 * Google, `iss` = securetoken.google.com/<projeto>, `aud` = <projeto>, `sub`
 * não vazio e validade (`exp`) em dia.
 */
const URL_CHAVES =
  "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";

/** Chaves públicas do Google, buscadas uma vez e mantidas em cache pelo `jose`. */
const chavesGoogle = createRemoteJWKSet(new URL(URL_CHAVES));

/**
 * Devolve o payload se o token for válido para o projeto, ou `null` caso
 * contrário. Nunca lança: token inválido é simplesmente "sem sessão".
 *
 * `chaves` é injetável para que os testes assinem tokens com uma chave própria.
 */
export async function verificarTokenFirebase(
  token: string,
  projectId: string | undefined,
  chaves: JWTVerifyGetKey = chavesGoogle,
): Promise<JWTPayload | null> {
  if (!token || !projectId) return null;
  try {
    const { payload } = await jwtVerify(token, chaves, {
      algorithms: ["RS256"],
      issuer: `https://securetoken.google.com/${projectId}`,
      audience: projectId,
    });
    if (typeof payload.sub !== "string" || payload.sub.length === 0) return null;
    return payload;
  } catch {
    return null;
  }
}

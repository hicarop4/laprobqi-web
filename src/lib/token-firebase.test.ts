import { beforeAll, describe, expect, it } from "vitest";
import {
  SignJWT,
  createLocalJWKSet,
  exportJWK,
  generateKeyPair,
  type JWTVerifyGetKey,
} from "jose";

import { verificarTokenFirebase } from "./token-firebase";

/**
 * Os tokens reais são assinados pelo Google. Aqui um par de chaves próprio
 * assina tokens com as mesmas declarações do Firebase, e o conjunto de chaves
 * é injetado no lugar do endpoint público.
 */
const PROJETO = "laprobqi-web";

interface CamposToken {
  iss?: string;
  aud?: string;
  sub?: string;
  exp?: string;
}

let chaves: JWTVerifyGetKey;
let assinar: (campos?: CamposToken) => Promise<string>;

beforeAll(async () => {
  const { privateKey, publicKey } = await generateKeyPair("RS256");
  const jwk = { ...(await exportJWK(publicKey)), kid: "chave-teste", alg: "RS256" };
  chaves = createLocalJWKSet({ keys: [jwk] });

  assinar = (campos = {}) => {
    const jwt = new SignJWT({})
      .setProtectedHeader({ alg: "RS256", kid: "chave-teste" })
      .setIssuer(campos.iss ?? `https://securetoken.google.com/${PROJETO}`)
      .setAudience(campos.aud ?? PROJETO)
      .setIssuedAt()
      .setExpirationTime(campos.exp ?? "1h");
    if (campos.sub !== "") jwt.setSubject(campos.sub ?? "uid-123");
    return jwt.sign(privateKey);
  };
});

describe("verificarTokenFirebase (RNF-03)", () => {
  it("aceita um token válido do projeto e devolve o uid", async () => {
    const payload = await verificarTokenFirebase(await assinar(), PROJETO, chaves);
    expect(payload?.sub).toBe("uid-123");
  });

  it("recusa token de outro projeto Firebase", async () => {
    const token = await assinar({
      iss: "https://securetoken.google.com/outro-projeto",
      aud: "outro-projeto",
    });
    expect(await verificarTokenFirebase(token, PROJETO, chaves)).toBeNull();
  });

  it("recusa token expirado", async () => {
    const token = await assinar({ exp: "1 minute ago" });
    expect(await verificarTokenFirebase(token, PROJETO, chaves)).toBeNull();
  });

  it("recusa token sem sub", async () => {
    expect(await verificarTokenFirebase(await assinar({ sub: "" }), PROJETO, chaves)).toBeNull();
  });

  it("recusa token adulterado e lixo", async () => {
    const token = await assinar();
    const [cabecalho, , assinatura] = token.split(".");
    const corpoFalso = Buffer.from(JSON.stringify({ sub: "intruso" })).toString("base64url");
    expect(
      await verificarTokenFirebase(`${cabecalho}.${corpoFalso}.${assinatura}`, PROJETO, chaves),
    ).toBeNull();
    expect(await verificarTokenFirebase("nao-e-um-jwt", PROJETO, chaves)).toBeNull();
  });

  it("recusa quando o projeto não está configurado", async () => {
    expect(await verificarTokenFirebase(await assinar(), undefined, chaves)).toBeNull();
  });
});

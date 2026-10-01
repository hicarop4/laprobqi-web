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

  // Os tokens forjados abaixo têm claims perfeitas (iss, aud, sub, exp): só a
  // assinatura está errada. Se a recusa viesse das claims, o teste não provaria
  // que a assinatura é conferida.
  it("recusa token com corpo trocado e assinatura original", async () => {
    const token = await assinar();
    const [cabecalho, corpo, assinatura] = token.split(".");
    const claims = JSON.parse(Buffer.from(corpo!, "base64url").toString());
    const corpoFalso = Buffer.from(JSON.stringify({ ...claims, sub: "intruso" })).toString(
      "base64url",
    );
    expect(
      await verificarTokenFirebase(`${cabecalho}.${corpoFalso}.${assinatura}`, PROJETO, chaves),
    ).toBeNull();
  });

  it("recusa token assinado por outra chave, mesmo com o kid do Google", async () => {
    const { privateKey: chaveIntrusa } = await generateKeyPair("RS256");
    const forjado = await new SignJWT({})
      .setProtectedHeader({ alg: "RS256", kid: "chave-teste" })
      .setIssuer(`https://securetoken.google.com/${PROJETO}`)
      .setAudience(PROJETO)
      .setSubject("intruso")
      .setIssuedAt()
      .setExpirationTime("1h")
      .sign(chaveIntrusa);
    expect(await verificarTokenFirebase(forjado, PROJETO, chaves)).toBeNull();
  });

  it("recusa token sem assinatura (alg none) e com HS256", async () => {
    const claims = {
      iss: `https://securetoken.google.com/${PROJETO}`,
      aud: PROJETO,
      sub: "intruso",
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 3600,
    };
    const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
    const semAssinatura = `${b64({ alg: "none", kid: "chave-teste" })}.${b64(claims)}.`;
    expect(await verificarTokenFirebase(semAssinatura, PROJETO, chaves)).toBeNull();

    const hs256 = await new SignJWT(claims)
      .setProtectedHeader({ alg: "HS256", kid: "chave-teste" })
      .sign(new TextEncoder().encode("segredo-qualquer-com-32-bytes-ok!"));
    expect(await verificarTokenFirebase(hs256, PROJETO, chaves)).toBeNull();
  });

  it("recusa texto que não é JWT", async () => {
    expect(await verificarTokenFirebase("nao-e-um-jwt", PROJETO, chaves)).toBeNull();
  });

  it("recusa quando o projeto não está configurado", async () => {
    expect(await verificarTokenFirebase(await assinar(), undefined, chaves)).toBeNull();
  });
});

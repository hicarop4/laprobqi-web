/**
 * Publica as regras ou os índices do Firestore no projeto de TESTE
 * (`laprobqi-web`). Uso: `npm run regras:publicar-teste` ou
 * `npm run indices:publicar-teste`.
 *
 * Antes de publicar, confere se há uma conta conectada ao Firebase CLI. Sem
 * isso o CLI só diz "Failed to authenticate", que não explica o que fazer.
 *
 * O projeto é fixo de propósito: publicar na produção afeta o app Android e
 * deve ser feito pelo console, conferindo item a item (docs/REGRAS_PENDENTES.md).
 */
import { spawnSync } from "node:child_process";

const PROJETO_TESTE = "laprobqi-web";
const CLI = ["--yes", "firebase-tools@15"];
const ALVOS = { regras: "firestore:rules", indices: "firestore:indexes" };

const alvo = ALVOS[process.argv[2]];
if (!alvo) {
  console.error(`Uso: node scripts/publicar-firebase.mjs <${Object.keys(ALVOS).join("|")}>`);
  process.exit(2);
}

/** `npx` no Windows é um .cmd, que só roda dentro de um shell. */
function npx(argumentos, opcoes = {}) {
  return spawnSync("npx", [...CLI, ...argumentos], { shell: true, encoding: "utf8", ...opcoes });
}

const contas = npx(["login:list", "--json"]);
let conectado = false;
try {
  const { result } = JSON.parse(contas.stdout);
  conectado = Array.isArray(result) && result.length > 0;
} catch {
  // Saída inesperada: segue para o deploy, que dá a mensagem do próprio CLI.
  conectado = true;
}

if (!conectado) {
  console.error(
    [
      "",
      "Nenhuma conta conectada ao Firebase CLI.",
      "Entre uma vez com a conta Google dona do projeto de teste:",
      "",
      "  npm run firebase:login",
      "",
      "Depois rode este comando de novo.",
      "",
    ].join("\n"),
  );
  process.exit(1);
}

const deploy = npx(["deploy", "--only", alvo, "--project", PROJETO_TESTE], { stdio: "inherit" });
process.exit(deploy.status ?? 1);

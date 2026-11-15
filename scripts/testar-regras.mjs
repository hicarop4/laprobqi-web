/**
 * Roda os testes das Security Rules (`tests/regras`) no emulador do Firestore.
 * Uso: `npm run test:regras`.
 *
 * O projeto `demo-laprobqi` é fictício: com o prefixo `demo-`, o Firebase CLI
 * não fala com a nuvem, então os testes nunca tocam um banco real.
 *
 * O emulador precisa de Java 21 ou mais novo. Sem `java` no PATH nem
 * `JAVA_HOME`, o script procura o Temurin (Eclipse Adoptium), instalado para
 * todos ou só no usuário, e o Java que vem com o Android Studio.
 */
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const PROJETO_EMULADOR = "demo-laprobqi";
const CLI = ["--yes", "firebase-tools@15"];
const VITEST = "npx vitest run --config vitest.regras.config.mts";

/** `java` e `npx` no Windows só rodam dentro de um shell. */
function rodar(comando, argumentos, opcoes = {}) {
  return spawnSync(comando, argumentos, { shell: true, encoding: "utf8", ...opcoes });
}

/** Subpastas `jdk-*` de uma pasta, da versão mais nova para a mais velha. */
function jdksEm(pasta) {
  if (!existsSync(pasta)) return [];
  return readdirSync(pasta)
    .filter((nome) => nome.startsWith("jdk-"))
    .sort()
    .reverse()
    .map((nome) => join(pasta, nome));
}

/**
 * Onde procurar um Java fora do PATH: o Temurin (Eclipse Adoptium), instalado
 * para todos ou só no usuário, e o Java que acompanha o Android Studio.
 */
function javasConhecidos() {
  const { ProgramFiles, LOCALAPPDATA } = process.env;
  const locais = [];
  if (LOCALAPPDATA) locais.push(...jdksEm(join(LOCALAPPDATA, "Programs", "Eclipse Adoptium")));
  if (ProgramFiles) locais.push(...jdksEm(join(ProgramFiles, "Eclipse Adoptium")));
  if (ProgramFiles) locais.push(join(ProgramFiles, "Android", "Android Studio", "jbr"));
  if (LOCALAPPDATA) locais.push(join(LOCALAPPDATA, "Programs", "Android Studio", "jbr"));
  locais.push("/Applications/Android Studio.app/Contents/jbr/Contents/Home");
  locais.push("/opt/android-studio/jbr");
  return locais;
}

function ambienteComJava() {
  const env = { ...process.env };
  if (rodar("java", ["-version"]).status === 0) return env;
  if (env.JAVA_HOME && existsSync(join(env.JAVA_HOME, "bin"))) {
    env.PATH = `${join(env.JAVA_HOME, "bin")}${process.platform === "win32" ? ";" : ":"}${env.PATH}`;
    return env;
  }
  const jdk = javasConhecidos().find((pasta) => existsSync(join(pasta, "bin")));
  if (!jdk) return null;
  env.JAVA_HOME = jdk;
  env.PATH = `${join(jdk, "bin")}${process.platform === "win32" ? ";" : ":"}${env.PATH}`;
  return env;
}

/**
 * O Java cria um socket na pasta temporária, e no Windows ele falha
 * ("Unable to establish loopback connection") se o caminho tiver acento —
 * como em `C:\Users\Hícaro\...`. O Node às vezes mostra o nome curto
 * (`HCARO~1`), sem acento, mas o Java usa o longo; por isso, no Windows, a
 * pasta do socket vai sempre para a pasta pública, que não tem acento.
 */
function contornarPastaTemporariaComAcento(env) {
  if (process.platform !== "win32") return;
  if (env.JAVA_TOOL_OPTIONS?.includes("jdk.net.unixdomain.tmpdir")) return;
  const pasta = env.PUBLIC ?? "C:\\Users\\Public";
  env.JAVA_TOOL_OPTIONS = `${env.JAVA_TOOL_OPTIONS ?? ""} -Djdk.net.unixdomain.tmpdir=${pasta}`.trim();
}

const env = ambienteComJava();
if (env) contornarPastaTemporariaComAcento(env);
if (!env) {
  console.error(
    [
      "",
      "O emulador do Firestore precisa de Java 21 ou mais novo, e nenhum foi encontrado",
      "(nem no PATH, nem em JAVA_HOME, nem o Temurin, nem o do Android Studio).",
      "Instale um JDK e rode este comando de novo.",
      "",
    ].join("\n"),
  );
  process.exit(1);
}

const resultado = rodar(
  "npx",
  [...CLI, "emulators:exec", "--only", "firestore", "--project", PROJETO_EMULADOR, `"${VITEST}"`],
  { stdio: "inherit", env },
);
process.exit(resultado.status ?? 1);

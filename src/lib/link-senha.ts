import type { ActionCodeSettings } from "firebase/auth";

/**
 * Tela de definir senha, aberta pelo link de acesso do e-mail. Atende o
 * membro recém-cadastrado e quem pediu "Esqueci minha senha".
 */
export const ROTA_DEFINIR_SENHA = "/definir-senha";

/** Idioma dos e-mails de convite: o do laboratório, já que o membro novo ainda não escolheu. */
export const IDIOMA_EMAIL_CONVITE = "pt-BR";

/**
 * Configuração do link de acesso por e-mail (login sem senha do Firebase).
 *
 * O e-mail de redefinição de senha sempre abre a página genérica do Firebase,
 * e trocá-la pela do sistema exige editar o modelo de e-mail, o que este
 * projeto não permite (`EMAIL_TEMPLATE_UPDATE_NOT_ALLOWED`). O link de acesso
 * é feito para abrir no próprio app: com `handleCodeInApp`, o Firebase
 * redireciona o clique para `url`, onde a tela confirma o acesso e grava a
 * senha escolhida.
 *
 * O endereço em que o sistema roda precisa estar nos domínios autorizados do
 * Authentication (`localhost` já vem).
 */
export function configuracaoLinkSenha(origem: string): ActionCodeSettings {
  return { url: `${origem}${ROTA_DEFINIR_SENHA}`, handleCodeInApp: true };
}

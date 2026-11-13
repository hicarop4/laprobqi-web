import type { Idioma } from "@/i18n/idiomas";

/**
 * CAMADA DE DOMÍNIO — entidade Usuario (coleção Firestore `usuarios`).
 * Espelha o modelo `Usuario` do app Android, acrescido do status de aprovação
 * exigido pelo caso de uso "Aprovar cadastro de usuário".
 */

/** Nível de acesso do usuário (RF-02, RF-03). */
export enum NivelAcesso {
  ALUNO = "ALUNO",
  COORDENADOR = "COORDENADOR",
}

/**
 * Situação do cadastro (RF-02). Campo NOVO da versão web.
 *
 * Na web não há autocadastro: o Coordenador cadastra cada membro, e a conta já
 * nasce `APROVADO`. `PENDENTE` e `REJEITADO` existem para o Coordenador poder
 * suspender ou recusar um acesso — inclusive de quem se cadastrou pelo app
 * Android, que ainda tem tela de cadastro aberta.
 *
 * Aditivo e seguro: o app Android não lê este campo e segue funcionando. A
 * contrapartida é que a suspensão só vale na web — limitação a registrar no
 * capítulo comparativo.
 */
export enum StatusCadastro {
  PENDENTE = "PENDENTE",
  APROVADO = "APROVADO",
  REJEITADO = "REJEITADO",
}

export interface Usuario {
  /** Corresponde ao UID do Firebase Authentication. */
  id: string;
  nome: string;
  email: string;
  nivelAcesso: NivelAcesso;
  /**
   * Ausente nos documentos criados pelo Android. Documentos sem este campo são
   * tratados como aprovados — ver {@link estaAprovado} — para não trancar
   * usuários que já usam o sistema em produção (RNF-10).
   */
  status?: StatusCadastro;
  /** Motivo informado pelo Coordenador ao rejeitar (RF-15). */
  motivoRejeicao?: string;
  /**
   * Idioma preferido da interface (RF-17). Campo NOVO e opcional; guardado no
   * perfil para acompanhar o usuário entre dispositivos.
   */
  idioma?: Idioma;
  /**
   * Coordenador que cadastrou o membro pela web. Campo NOVO; ausente nos
   * perfis criados pelo Android.
   */
  criadoPorId?: string;
  /**
   * Primeira vez que o membro entrou pela web — o "aceite" do convite. Campo
   * NOVO, gravado pelo próprio membro. Ver {@link aguardaPrimeiroAcesso}.
   */
  primeiroAcessoEm?: Date;
}

/** Verdadeiro se o usuário tem perfil Coordenador (RF-03). */
export function isCoordenador(usuario: Usuario | null): boolean {
  return usuario?.nivelAcesso === NivelAcesso.COORDENADOR;
}

/**
 * Verdadeiro se o cadastro está liberado para uso (RF-02). A ausência do campo
 * significa cadastro legado, criado pelo Android antes da aprovação existir —
 * e legado é tratado como aprovado.
 */
export function estaAprovado(usuario: Usuario | null): boolean {
  if (!usuario) return false;
  return usuario.status === undefined || usuario.status === StatusCadastro.APROVADO;
}

/**
 * Verdadeiro se o membro foi cadastrado pela web e ainda não entrou no
 * sistema, ou seja, o convite segue em aberto e o Coordenador pode cancelá-lo.
 *
 * Perfis do Android não têm `criadoPorId` e nunca contam como convite. A
 * limitação: o primeiro acesso só é registrado pela web, então quem foi
 * convidado e só entrou pelo app Android continua aparecendo como pendente.
 */
export function aguardaPrimeiroAcesso(usuario: Usuario): boolean {
  return usuario.criadoPorId !== undefined && usuario.primeiroAcessoEm === undefined;
}

/** Dados que o Coordenador informa ao cadastrar um membro (RF-01, RF-02). */
export interface NovoMembro {
  nome: string;
  email: string;
  nivelAcesso: NivelAcesso;
}

/**
 * CAMADA DE ACESSO A DADOS — contrato das contas de autenticação (RNF-07).
 * Separado de `UsuarioRepository` porque são dois sistemas: a conta
 * (e-mail e senha) vive no Firebase Authentication; o perfil (nome, nível de
 * acesso), no Firestore. Cadastrar um membro mexe nos dois.
 */

/** Conta recém-criada, ainda à espera de o perfil ser gravado. */
export interface ContaCriada {
  uid: string;
  /** Apaga a conta — usado se o perfil não puder ser gravado. */
  desfazer(): Promise<void>;
  /** Descarta a sessão temporária da conta nova. Chamar sempre ao terminar. */
  liberar(): Promise<void>;
}

export interface ContaRepository {
  /**
   * Cria a conta com uma senha aleatória que ninguém vê; o membro define a
   * própria senha pelo e-mail de {@link enviarDefinicaoSenha}.
   *
   * @throws {EmailJaCadastradoError} se já houver conta com o e-mail.
   */
  criarConta(email: string): Promise<ContaCriada>;

  /** E-mail do Firebase Auth com o link para definir (ou redefinir) a senha. */
  enviarDefinicaoSenha(email: string): Promise<void>;
}

/** Caso de uso Autenticar-se, fluxo 2b: "o e-mail já está em uso". */
export class EmailJaCadastradoError extends Error {
  constructor() {
    super("E-mail já cadastrado.");
    this.name = "EmailJaCadastradoError";
  }
}

import { EquipamentoRepositoryFirestore } from "./firestore/equipamento.firestore";
import { UsuarioRepositoryFirestore } from "./firestore/usuario.firestore";
import { ConfiguracaoRepositoryFirestore } from "./firestore/configuracao.firestore";
import { EnvioChecklistRepositoryFirestore } from "./firestore/envio-checklist.firestore";
import { ContaRepositoryFirebaseAuth } from "./firebase-auth/conta.firebase-auth";
import type { ContaRepository } from "./conta.repository";
import type { ConfiguracaoRepository } from "./configuracao.repository";
import type { EnvioChecklistRepository } from "./envio-checklist.repository";
import type { EquipamentoRepository } from "./equipamento.repository";
import type { UsuarioRepository } from "./usuario.repository";

/**
 * Provedor de repositórios (equivalente ao `RepositoryProvider` do app Android).
 * Ponto único que decide qual implementação concreta de cada repositório o
 * resto do sistema recebe. Os services dependem apenas das interfaces, nunca
 * das classes Firestore — trocar de banco no futuro se resume a alterar este
 * arquivo.
 */
export const repositorios = {
  equipamentos: new EquipamentoRepositoryFirestore() as EquipamentoRepository,
  usuarios: new UsuarioRepositoryFirestore() as UsuarioRepository,
  contas: new ContaRepositoryFirebaseAuth() as ContaRepository,
  configuracoes: new ConfiguracaoRepositoryFirestore() as ConfiguracaoRepository,
  enviosChecklist: new EnvioChecklistRepositoryFirestore() as EnvioChecklistRepository,
  // Conforme cada módulo for implementado, registra-se aqui a sua implementação:
  // reservas:  new ReservaRepositoryFirestore(),
  // produtos:  new ProdutoRepositoryFirestore(),
  // presencas: new PresencaLabRepositoryFirestore(),  (só leitura, RF-14)
};

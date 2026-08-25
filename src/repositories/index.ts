import { EquipamentoRepositoryFirestore } from "./firestore/equipamento.firestore";
import type { EquipamentoRepository } from "./equipamento.repository";

/**
 * Provedor de repositórios (equivalente ao `RepositoryProvider` do app Android).
 * Ponto único que decide qual implementação concreta de cada repositório o
 * resto do sistema recebe. Os services dependem apenas das interfaces, nunca
 * das classes Firestore — trocar de banco no futuro se resume a alterar este
 * arquivo.
 */
export const repositorios = {
  equipamentos: new EquipamentoRepositoryFirestore() as EquipamentoRepository,
  // Conforme cada módulo for implementado, registra-se aqui a sua implementação:
  // reservas:  new ReservaRepositoryFirestore(),
  // produtos:  new ProdutoRepositoryFirestore(),
  // presencas: new PresencaLabRepositoryFirestore(),
  // usuarios:  new UsuarioRepositoryFirestore(),
};

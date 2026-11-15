import { EquipamentoRepositoryFirestore } from "./firestore/equipamento.firestore";
import { UsuarioRepositoryFirestore } from "./firestore/usuario.firestore";
import { ConfiguracaoRepositoryFirestore } from "./firestore/configuracao.firestore";
import { EnvioChecklistRepositoryFirestore } from "./firestore/envio-checklist.firestore";
import { ReservaRepositoryFirestore } from "./firestore/reserva.firestore";
import { LogReservaRepositoryFirestore } from "./firestore/log-reserva.firestore";
import { UsoEquipamentoRepositoryFirestore } from "./firestore/uso-equipamento.firestore";
import { ProdutoRepositoryFirestore } from "./firestore/produto.firestore";
import { MovimentacaoEstoqueRepositoryFirestore } from "./firestore/movimentacao-estoque.firestore";
import { AvisoRepositoryFirestore } from "./firestore/aviso.firestore";
import { PresencaRepositoryFirestore } from "./firestore/presenca.firestore";
import { SolicitacaoRepositoryFirestore } from "./firestore/solicitacao.firestore";
import { ContaRepositoryFirebaseAuth } from "./firebase-auth/conta.firebase-auth";
import type { ContaRepository } from "./conta.repository";
import type { ReservaRepository } from "./reserva.repository";
import type { LogReservaRepository } from "./log-reserva.repository";
import type { UsoEquipamentoRepository } from "./uso-equipamento.repository";
import type { ConfiguracaoRepository } from "./configuracao.repository";
import type { EnvioChecklistRepository } from "./envio-checklist.repository";
import type { EquipamentoRepository } from "./equipamento.repository";
import type { UsuarioRepository } from "./usuario.repository";
import type { ProdutoRepository } from "./produto.repository";
import type { MovimentacaoEstoqueRepository } from "./movimentacao-estoque.repository";
import type { AvisoRepository } from "./aviso.repository";
import type { PresencaRepository } from "./presenca.repository";
import type { SolicitacaoRepository } from "./solicitacao.repository";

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
  reservas: new ReservaRepositoryFirestore() as ReservaRepository,
  logsReservas: new LogReservaRepositoryFirestore() as LogReservaRepository,
  usos: new UsoEquipamentoRepositoryFirestore() as UsoEquipamentoRepository,
  produtos: new ProdutoRepositoryFirestore() as ProdutoRepository,
  movimentacoesEstoque:
    new MovimentacaoEstoqueRepositoryFirestore() as MovimentacaoEstoqueRepository,
  avisos: new AvisoRepositoryFirestore() as AvisoRepository,
  presencas: new PresencaRepositoryFirestore() as PresencaRepository,
  solicitacoes: new SolicitacaoRepositoryFirestore() as SolicitacaoRepository,
};

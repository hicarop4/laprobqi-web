import { ListaEquipamentos } from "@/components/equipamentos/lista-equipamentos";

// Dados ao vivo do Firestore (RNF-06) — renderização dinâmica, sem pré-render estático.
export const dynamic = "force-dynamic";

/**
 * Página de equipamentos (RF-06). Server Component fino: pertence à camada de
 * apresentação (roteamento) e apenas monta a tela. A parte interativa (busca,
 * carregamento dos dados) fica no Client Component {@link ListaEquipamentos}.
 * Essa divisão entre Server e Client Components é o modelo de renderização do
 * App Router descrito na metodologia.
 */
export default function EquipamentosPage() {
  return (
    <section className="animate-entrada">
      <h1 className="text-[25px] font-extrabold text-tinta">Equipamentos</h1>
      <p className="mb-6 mt-1.5 text-[14.5px] font-medium text-tinta-suave">
        Consulte a disponibilidade e o POP de cada equipamento do laboratório.
      </p>
      <ListaEquipamentos />
    </section>
  );
}

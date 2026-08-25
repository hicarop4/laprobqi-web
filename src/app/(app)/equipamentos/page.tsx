import { ListaEquipamentos } from "@/components/equipamentos/lista-equipamentos";

// Dados ao vivo do Firestore (RNF-06) — renderização dinâmica, sem pré-render estático.
export const dynamic = "force-dynamic";

/**
 * Página de equipamentos (RF-06). Server Component fino: pertence à camada de
 * apresentação (roteamento) e apenas monta a tela. A parte interativa (busca,
 * carregamento em tempo real) fica no Client Component {@link ListaEquipamentos}.
 * Essa divisão entre Server e Client Components é o modelo de renderização do
 * App Router descrito na metodologia.
 */
export default function EquipamentosPage() {
  return (
    <section className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold text-laprobqi">Equipamentos</h1>
      <ListaEquipamentos />
    </section>
  );
}

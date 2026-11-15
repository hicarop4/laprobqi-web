import { DetalheEquipamento } from "@/components/equipamentos/detalhe-equipamento";
import { metadadosDaPagina } from "@/lib/metadados";

export const dynamic = "force-dynamic";

/**
 * Detalhe de um equipamento (RF-06, RF-10). No Next 15, `params` chega como
 * Promise.
 */
export default async function DetalheEquipamentoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <section className="animate-entrada">
      <DetalheEquipamento id={id} />
    </section>
  );
}

export const generateMetadata = () => metadadosDaPagina("equipamentos.titulo");

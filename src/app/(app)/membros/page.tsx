import { ListaMembros } from "@/components/membros/lista-membros";
import { metadadosDaPagina } from "@/lib/metadados";

export const dynamic = "force-dynamic";

/**
 * Membros do laboratório (RF-01, RF-02, RF-03). Exclusiva do Coordenador: o
 * `GuardaRota` barra o Aluno na interface, e as Security Rules barram a
 * leitura da coleção `usuarios` no banco (RNF-03).
 */
export default function MembrosPage() {
  return (
    <section className="animate-entrada">
      <ListaMembros />
    </section>
  );
}

export const generateMetadata = () => metadadosDaPagina("modulos.membros.nav");

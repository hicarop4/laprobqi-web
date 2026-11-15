import { PainelEstatisticas } from "@/components/inicio/painel-estatisticas";
import { GradeModulos } from "@/components/inicio/grade-modulos";
import { SaudacaoUsuario } from "@/components/inicio/saudacao-usuario";
import { metadadosDaPagina } from "@/lib/metadados";

// Dados ao vivo do Firestore — renderização dinâmica, sem pré-render estático.
export const dynamic = "force-dynamic";

/**
 * Painel inicial (tela "Início" do protótipo). Server Component fino: monta a
 * tela e delega a parte que depende do usuário autenticado e dos dados para os
 * Client Components.
 */
export default function InicioPage() {
  return (
    <section className="animate-entrada">
      <SaudacaoUsuario />
      <PainelEstatisticas />
      <GradeModulos />
    </section>
  );
}

export const generateMetadata = () => metadadosDaPagina("navegacao.inicio");

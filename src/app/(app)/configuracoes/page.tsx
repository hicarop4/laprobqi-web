import { PainelConfiguracoes } from "@/components/configuracoes/painel-configuracoes";

export const dynamic = "force-dynamic";

/**
 * Tela de Configurações (RF-17): perfil do usuário autenticado, idioma da
 * interface e ações de conta. Segue o layout de cartões do protótipo.
 */
export default function ConfiguracoesPage() {
  return (
    <section className="animate-entrada">
      <h1 className="mb-6 text-[25px] font-extrabold text-tinta">Configurações</h1>
      <PainelConfiguracoes />
    </section>
  );
}

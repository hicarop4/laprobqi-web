import { Esqueleto } from "@/components/ui/esqueleto";

/**
 * Esqueleto de uma página interna inteira (título, descrição e cartões),
 * mostrado no lugar do conteúdo enquanto ele não está pronto: na troca de
 * rota (`loading.tsx`) e enquanto a sessão ainda está sendo restaurada
 * (`GuardaRota`). Assim a tela nunca fica só com o fundo, nem mostra um
 * conteúdo antes de saber o que é o certo.
 */
export function EsqueletoPagina({ rotulo }: { rotulo: string }) {
  return (
    <section role="status" aria-live="polite">
      <span className="sr-only">{rotulo}</span>
      <Esqueleto className="h-8 w-64 max-w-full" />
      <Esqueleto className="mt-3 h-4 w-96 max-w-full" />
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <Esqueleto key={i} className="h-36" />
        ))}
      </div>
    </section>
  );
}

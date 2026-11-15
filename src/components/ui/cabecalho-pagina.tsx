import type { ReactNode } from "react";

/**
 * Título e subtítulo de cada tela, com as ações principais à direita (ou
 * abaixo, no mobile).
 */
export function CabecalhoPagina({
  titulo,
  descricao,
  acoes,
}: {
  titulo: string;
  descricao?: string;
  acoes?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-[25px] font-extrabold text-tinta">{titulo}</h1>
        {descricao && (
          <p className="mt-1.5 text-[14.5px] font-medium text-tinta-suave">{descricao}</p>
        )}
      </div>
      {acoes && <div className="flex flex-wrap gap-3">{acoes}</div>}
    </div>
  );
}

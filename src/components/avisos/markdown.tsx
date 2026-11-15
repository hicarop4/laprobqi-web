import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

import { urlMarkdownSegura } from "@/lib/url-segura";
import { cn } from "@/lib/utils";

/**
 * Elementos do markdown com o estilo do sistema. Links abrem em outra aba,
 * sem passar a página de origem nem dar acesso a ela (`noopener`), e marcados
 * como conteúdo de usuário (`ugc nofollow`). Imagens carregam sob demanda e
 * sem `Referer`; link ou imagem cujo endereço foi recusado vira texto.
 */
const COMPONENTES: Components = {
  a: ({ href, children }) =>
    href ? (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer nofollow ugc"
        className="font-bold text-vinho underline underline-offset-2"
      >
        {children}
      </a>
    ) : (
      <span>{children}</span>
    ),
  img: ({ src, alt }) =>
    src ? (
      // eslint-disable-next-line @next/next/no-img-element -- endereço externo qualquer, sem otimização do Next
      <img
        src={src}
        alt={alt ?? ""}
        loading="lazy"
        referrerPolicy="no-referrer"
        className="my-2 max-h-[480px] max-w-full rounded-campo border border-contorno"
      />
    ) : (
      <span>{alt}</span>
    ),
  h1: ({ children }) => <h3 className="mt-4 text-[17px] font-extrabold text-tinta">{children}</h3>,
  h2: ({ children }) => <h3 className="mt-4 text-[16px] font-extrabold text-tinta">{children}</h3>,
  h3: ({ children }) => <h4 className="mt-3 text-[15px] font-extrabold text-tinta">{children}</h4>,
  p: ({ children }) => <p className="mt-2 first:mt-0">{children}</p>,
  // Listas de tarefas ("- [ ] item") chegam marcadas pelo remark-gfm: sem
  // marcador de lista, só a caixinha.
  ul: ({ className, children }) => (
    <ul className={cn("mt-2", className?.includes("contains-task-list") ? "list-none pl-1" : "list-disc pl-5")}>
      {children}
    </ul>
  ),
  ol: ({ children }) => <ol className="mt-2 list-decimal pl-5">{children}</ol>,
  li: ({ className, children }) => (
    <li className={className?.includes("task-list-item") ? "flex items-start gap-2" : undefined}>{children}</li>
  ),
  input: ({ type, checked }) =>
    type === "checkbox" ? (
      <input type="checkbox" checked={Boolean(checked)} disabled readOnly className="mt-[5px] accent-vinho" />
    ) : null,
  del: ({ children }) => <del className="text-tinta-suave">{children}</del>,
  blockquote: ({ children }) => (
    <blockquote className="mt-2 border-l-4 border-contorno-forte pl-3 text-tinta-suave">{children}</blockquote>
  ),
  code: ({ children }) => (
    <code className="rounded bg-areia-cartao px-1 py-0.5 font-mono text-[0.9em]">{children}</code>
  ),
  pre: ({ children }) => (
    <pre className="mt-2 overflow-x-auto rounded-campo bg-areia-cartao p-3 text-[13px]">{children}</pre>
  ),
  table: ({ children }) => (
    <div className="mt-2 overflow-x-auto">
      <table className="w-full border-collapse text-[13.5px]">{children}</table>
    </div>
  ),
  th: ({ children }) => (
    <th className="border border-contorno bg-areia-cartao px-2 py-1 text-left font-bold">{children}</th>
  ),
  td: ({ children }) => <td className="border border-contorno px-2 py-1">{children}</td>,
  hr: () => <hr className="my-4 border-contorno" />,
};

/**
 * Markdown escrito pelos membros (avisos e comentários), exibido com
 * segurança contra XSS:
 *
 * - HTML cru no texto é descartado (`skipHtml`), nunca interpretado — um
 *   `<script>` ou `<img onerror>` digitado não chega ao navegador;
 * - todo endereço passa por {@link urlMarkdownSegura}: links só `http(s)` e
 *   `mailto`, imagens só `https` — nada de `javascript:` nem `data:`;
 * - o React escapa o restante do texto.
 */
export function Markdown({ texto, className }: { texto: string; className?: string }) {
  return (
    <div className={cn("break-words text-[14.5px] leading-relaxed text-tinta-media", className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        urlTransform={(url, chave) => urlMarkdownSegura(url, chave === "src" ? "imagem" : "link") ?? ""}
        components={COMPONENTES}
      >
        {texto}
      </ReactMarkdown>
    </div>
  );
}

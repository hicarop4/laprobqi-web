import { getImageProps } from "next/image";

import { cn } from "@/lib/utils";

/**
 * Logo do laboratório, numa única peça usada em todas as telas.
 *
 * As duas versões têm fundo transparente e são recortadas rente ao desenho,
 * para não aparecer um quadrado branco sobre os fundos creme do protótipo:
 *
 * - abaixo de `lg` (mobile): `logo-transparente.png`, o arquivo transparente
 *   do laboratório como foi entregue;
 * - a partir de `lg` (desktop): `logo-desktop.png`, o mesmo desenho recolorido
 *   para o vermelho do logo original (#B90106), um pouco mais escuro.
 *
 * O interior do balão também é transparente, então sobre fundo vinho o logo
 * precisa da placa branca (`placa`) — como no protótipo.
 *
 * Qualidade 100 porque o desenho é de cores chapadas e bordas retas: na
 * compressão padrão (75) as bordas ficam borradas em tamanhos pequenos.
 */
const QUALIDADE = 100;
const MEDIA_DESKTOP = "(min-width: 1024px)";

export function Logo({
  tamanho,
  placa = false,
  prioridade = false,
  alt = "",
  className,
}: {
  /** Lado, em pixels CSS. */
  tamanho: number;
  /** Placa branca arredondada, para fundos escuros. */
  placa?: boolean;
  prioridade?: boolean;
  /** Vazio (decorativo) quando o nome do laboratório já está escrito ao lado. */
  alt?: string;
  className?: string;
}) {
  const comum = { alt, width: tamanho, height: tamanho, quality: QUALIDADE, priority: prioridade };
  const {
    props: { srcSet: srcSetDesktop },
  } = getImageProps({ ...comum, src: "/logo-desktop.png" });
  const { props: mobile } = getImageProps({ ...comum, src: "/logo-transparente.png" });

  return (
    <picture className="contents">
      <source media={MEDIA_DESKTOP} srcSet={srcSetDesktop} />
      {/* `<img>` direto porque o `<picture>` troca a fonte por tamanho de tela, o que
          `next/image` não faz; o `alt` vem de `mobile`. */}
      {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
      <img
        {...mobile}
        // O respiro da placa vai em pixels: padding em % no CSS é calculado
        // sobre a largura do elemento PAI, e num contêiner largo engoliria o logo.
        style={{
          width: tamanho,
          height: tamanho,
          ...(placa && { padding: Math.round(tamanho * 0.08) }),
        }}
        className={cn("shrink-0 object-contain", placa && "rounded-[22%] bg-white", className)}
      />
    </picture>
  );
}

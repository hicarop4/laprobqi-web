import Image from "next/image";
import Link from "next/link";

/**
 * Página inicial (Server Component). Ponto de entrada público da aplicação:
 * apresenta o sistema e encaminha para a autenticação. As telas internas ficam
 * atrás do login, no grupo de rotas `(app)`.
 */
export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-gradient-to-br from-vinho to-vinho-profundo p-8 text-center text-white">
      <Image
        src="/logo.png"
        alt=""
        width={104}
        height={104}
        priority
        className="h-24 w-24 rounded-[22px] bg-white p-2 sm:h-26 sm:w-26"
      />
      <div>
        <h1 className="text-3xl font-extrabold tracking-[0.1em] sm:text-4xl">LAPROBQI</h1>
        <p className="mt-2 text-sm font-semibold text-vinho-tint sm:text-base">
          Laboratório de Processos Bioquímicos e Fermentativos
        </p>
      </div>
      <p className="max-w-md text-[14.5px] font-medium leading-relaxed text-vinho-tint/90">
        Controle de presença, estoque de reagentes, reservas de equipamentos e
        documentação técnica — do Departamento de Tecnologia de Alimentos da UFV.
      </p>
      <Link
        href="/login"
        className="mt-2 flex h-[52px] items-center rounded-botao bg-white px-8 text-[15px] font-extrabold text-vinho transition-colors hover:bg-areia-superficie"
      >
        Entrar
      </Link>
    </main>
  );
}

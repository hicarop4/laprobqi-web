import Link from "next/link";

/**
 * Página inicial (Server Component). Ponto de entrada público da aplicação.
 */
export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center gap-6 p-8 text-center">
      <h1 className="text-4xl font-bold text-laprobqi">LaProBqi Web</h1>
      <p className="text-gray-600">
        Sistema de gestão do Laboratório de Processos Bioquímicos e Fermentativos
        (DTA/UFV). Versão web do aplicativo Android.
      </p>
      <div className="flex gap-4">
        <Link
          href="/login"
          className="rounded-md bg-laprobqi px-5 py-2.5 font-medium text-white hover:bg-laprobqi-escuro"
        >
          Entrar
        </Link>
        <Link
          href="/equipamentos"
          className="rounded-md border border-laprobqi px-5 py-2.5 font-medium text-laprobqi hover:bg-gray-100"
        >
          Ver equipamentos
        </Link>
      </div>
    </main>
  );
}

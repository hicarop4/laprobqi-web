import Link from "next/link";

/**
 * Layout das rotas autenticadas (grupo de rotas `(app)`). Fornece a navegação
 * comum (cabeçalho/menu) compartilhada por todas as telas internas do sistema.
 * A verificação de sessão no servidor é feita pelo middleware (RNF-03).
 */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <header className="flex items-center justify-between border-b bg-white px-6 py-4">
        <Link href="/equipamentos" className="text-lg font-bold text-laprobqi">
          LaProBqi
        </Link>
        <nav className="flex gap-4 text-sm text-gray-600">
          <Link href="/equipamentos" className="hover:text-laprobqi">
            Equipamentos
          </Link>
          {/* Demais módulos (reservas, estoque, presenças...) seguem aqui. */}
        </nav>
      </header>
      <main className="mx-auto max-w-5xl p-6">{children}</main>
    </div>
  );
}

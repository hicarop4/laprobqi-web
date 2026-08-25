import { create } from "zustand";
import type { Usuario } from "@/models/usuario";

/**
 * Estado global de autenticação (Zustand). Guarda o usuário autenticado e seu
 * perfil para que a interface decida o que exibir (ex.: funções de Coordenador,
 * RF-03). A sincronização com o Firebase Auth deve ser feita em um provider na
 * camada de apresentação que chama `definirUsuario` em onAuthStateChanged.
 */
interface AuthState {
  usuario: Usuario | null;
  carregando: boolean;
  definirUsuario: (usuario: Usuario | null) => void;
  definirCarregando: (carregando: boolean) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  usuario: null,
  carregando: true,
  definirUsuario: (usuario) => set({ usuario, carregando: false }),
  definirCarregando: (carregando) => set({ carregando }),
}));

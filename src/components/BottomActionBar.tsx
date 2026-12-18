import type { ReactNode } from "react";

interface BottomActionBarProps {
  /** Botões da ação — use `flex-1 md:flex-none` em cada um para manter o padrão. */
  children: ReactNode;
}

/**
 * Barra de ações persistente (referência "Bottom Action Bar"):
 * fixa acima da navegação no mobile (folga de ~20px + safe-area) e linha
 * alinhada à direita no desktop (não fixa, largura natural dos botões).
 *
 * Usada na tela Escala (Compartilhar + Nova escala) e em Voluntários
 * (+ Novo voluntário), garantindo o mesmo posicionamento e tamanho nas duas.
 */
export default function BottomActionBar({ children }: BottomActionBarProps) {
  return (
    <div className="fixed inset-x-0 bottom-[calc(76px_+_env(safe-area-inset-bottom))] z-10 px-4 pb-2 md:static md:z-auto md:px-0 md:pb-0">
      <div className="mx-auto flex max-w-md gap-2 md:mx-0 md:max-w-none md:justify-end md:gap-3">
        {children}
      </div>
    </div>
  );
}

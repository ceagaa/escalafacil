import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Saída padrão de todos os overlays do app (modais, dialogs e bottom sheet).
 *
 * O fluxo é sempre o mesmo:
 * 1. `dismiss()` marca o overlay como `closing` (a CSS roda `ef-*-out` em 120ms);
 * 2. depois da animação a ação real é executada (fechar, confirmar, salvar...);
 * 3. se a ação desmontar o overlay (o caso comum), acabou;
 * 4. se o overlay continuar montado (ex.: validação/erro impediu o fechamento),
 *    ele volta a ficar visível com a animação de entrada.
 *
 * Uso: `const { closing, dismiss } = useModalDismiss();` — repasse `closing`
 * para o elemento overlay (classe `is-closing`) e envolva cada fechamento em
 * `dismiss(acao)`.
 */
export const MODAL_EXIT_DURATION_MS = 120;

export interface ModalDismiss {
  /** `true` enquanto a animação de saída está rodando. */
  closing: boolean;
  /** Roda a animação de saída e então executa `action` (padrão: só anima). */
  dismiss: (action?: () => void | Promise<void>) => Promise<void>;
}

export function useModalDismiss(): ModalDismiss {
  const [closing, setClosing] = useState(false);
  const closingRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const dismiss = useCallback(async (action?: () => void | Promise<void>) => {
    if (closingRef.current) return;
    closingRef.current = true;
    setClosing(true);

    await new Promise((resolve) => setTimeout(resolve, MODAL_EXIT_DURATION_MS));
    if (!mountedRef.current) return;

    let actionError: unknown;
    try {
      await action?.();
    } catch (error) {
      actionError = error;
    }

    // A ação não desmontou o overlay (erro/validação): reabre com a entrada padrão.
    if (mountedRef.current) {
      closingRef.current = false;
      setClosing(false);
    }
    if (actionError) throw actionError;
  }, []);

  return { closing, dismiss };
}

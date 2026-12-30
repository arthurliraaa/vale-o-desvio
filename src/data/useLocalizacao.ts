import { useState } from 'react';
import type { Local } from '../domain/tipos.ts';

type Estado = { local?: Local; buscando?: boolean; erro?: string };

const ERROS: Record<number, string> = {
  1: 'A localização está bloqueada. Libere nas permissões do navegador e toque de novo.',
  2: 'Seu aparelho não conseguiu achar a localização. Tente de novo em instantes.',
  3: 'A localização demorou demais. Tente de novo.',
};

/** Só pede a posição quando a pessoa toca, e guarda apenas enquanto a página está aberta. */
export function useLocalizacao() {
  const [estado, setEstado] = useState<Estado>({});
  return {
    ...estado,
    parar: () => setEstado({}),
    pedir: () => {
      if (!window.isSecureContext || !navigator.geolocation) {
        setEstado({ erro: 'O navegador só libera a localização em endereço seguro (https).' });
        return;
      }
      setEstado({ buscando: true });
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => setEstado({ local: [coords.latitude, coords.longitude] }),
        ({ code }) => setEstado({ erro: ERROS[code] ?? ERROS[2] }),
        { enableHighAccuracy: false, timeout: 15_000, maximumAge: 300_000 },
      );
    },
  };
}
export type Localizacao = ReturnType<typeof useLocalizacao>;

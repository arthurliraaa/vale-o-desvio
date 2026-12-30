import { useEffect, useState } from 'react';

type Estado<T> = { url: string; dados?: T; erro?: boolean };

/** Busca um arquivo de public/dados. `url` nula não busca nada. */
export function useDados<T>(url: string | null) {
  const [estado, setEstado] = useState<Estado<T>>({ url: '' });
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    if (!url) return;
    const controle = new AbortController();
    fetch(url, { signal: controle.signal })
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.json() as Promise<T>;
      })
      .then((dados) => setEstado({ url, dados }))
      .catch(() => {
        if (!controle.signal.aborted) setEstado({ url, erro: true });
      });
    return () => controle.abort();
  }, [url, tentativa]);

  const atual = estado.url === url ? estado : undefined;
  return {
    dados: atual?.dados,
    erro: atual?.erro ?? false,
    tentar: () => {
      setEstado({ url: '' });
      setTentativa((n) => n + 1);
    },
  };
}

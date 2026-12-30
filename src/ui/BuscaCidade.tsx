import { Search } from 'lucide-react';
import { useState } from 'react';
import { simples } from '../domain/formato.ts';
import type { CidadeResumo } from '../domain/tipos.ts';

type Props = { cidades: CidadeResumo[]; aoEscolher: (id: string) => void; focar?: boolean };

export function BuscaCidade({ cidades, aoEscolher, focar }: Props) {
  const [texto, setTexto] = useState('');
  const busca = simples(texto);
  const achadas = busca
    ? cidades
        .filter((c) => ` ${simples(`${c.nome} ${c.uf}`)}`.includes(` ${busca}`))
        .sort((a, b) => b.postos - a.postos)
        .slice(0, 6)
    : [...cidades].sort((a, b) => b.postos - a.postos).slice(0, 5);

  return (
    <form
      className="busca"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        if (busca && achadas[0]) aoEscolher(achadas[0].id);
      }}
    >
      <label htmlFor="cidade">Em qual cidade você abastece?</label>
      <div className="busca-campo">
        <Search size={20} aria-hidden="true" />
        <input
          id="cidade"
          type="search"
          autoComplete="off"
          placeholder="Digite o nome da cidade"
          value={texto}
          autoFocus={focar}
          onChange={(e) => setTexto(e.target.value)}
        />
      </div>
      <ul className="busca-lista">
        {achadas.map((c) => (
          <li key={c.id}>
            <button type="button" onClick={() => aoEscolher(c.id)}>
              {c.nome} <small>{c.uf}</small>
            </button>
          </li>
        ))}
      </ul>
      {busca && cidades.length > 0 && achadas.length === 0 && (
        <p className="aviso">
          A pesquisa da ANP não passa por essa cidade. Tente a cidade maior mais próxima.
        </p>
      )}
    </form>
  );
}

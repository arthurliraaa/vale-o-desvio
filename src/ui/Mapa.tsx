import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { useEffect, useRef, useState } from 'react';
import { dinheiro } from '../domain/formato.ts';
import type { Avaliado } from '../domain/lista.ts';
import type { Local } from '../domain/tipos.ts';

type Props = {
  /** Do mais barato ao mais caro. */
  itens: Avaliado[];
  meu?: string;
  origem?: Local;
  escolhido: string | null;
  aoEscolher: (id: string) => void;
};

/** Tamanho da etiqueta de preço e do ponto, em pixels. */
const ETIQUETA: L.PointTuple = [52, 30];
const PONTO: L.PointTuple = [24, 24];

export default function Mapa({ itens, meu, origem, escolhido, aoEscolher }: Props) {
  const caixa = useRef<HTMLDivElement>(null);
  const [mapa, setMapa] = useState<L.Map | null>(null);
  const [zoom, setZoom] = useState<number>();
  const escolher = useRef(aoEscolher);
  useEffect(() => {
    escolher.current = aoEscolher;
  }, [aoEscolher]);

  useEffect(() => {
    if (!caixa.current) return;
    const m = L.map(caixa.current, { scrollWheelZoom: false, zoomControl: false, zoomSnap: 0.5 });
    L.control.zoom({ zoomInTitle: 'Aproximar', zoomOutTitle: 'Afastar' }).addTo(m);
    m.on('zoomend', () => setZoom(m.getZoom()));
    m.attributionControl.setPrefix(false);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(m);
    setMapa(m);
    return () => {
      m.remove();
      setMapa(null);
    };
  }, []);

  // Reenquadra só quando mudam os postos, não a cada número digitado.
  const quais = itens
    .map((i) => i.posto.id)
    .sort()
    .join();
  useEffect(() => {
    const pontos = itens.flatMap((i) => (i.posto.local ? [i.posto.local] : []));
    if (mapa && pontos.length) mapa.fitBounds(pontos, { padding: [28, 20], maxZoom: 15, animate: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapa, quais]);

  useEffect(() => {
    if (!mapa || !origem) return;
    const voce = L.circleMarker(origem, {
      radius: 9,
      color: '#fff',
      weight: 3,
      fillColor: '#1267c4',
      fillOpacity: 1,
      interactive: false,
    }).addTo(mapa);
    return () => {
      voce.remove();
    };
  }, [mapa, origem]);

  useEffect(() => {
    if (!mapa) return;
    const grupo = L.layerGroup().addTo(mapa);
    // Preço escrito só onde cabe, na ordem de importância; o resto vira ponto até a pessoa aproximar.
    const peso = (i: Avaliado) => (i.posto.id === escolhido ? 0 : i.posto.id === meu ? 1 : 2);
    const escritos: L.Point[] = [];
    const comPreco = new Set<string>();
    for (const i of itens.toSorted((a, b) => peso(a) - peso(b))) {
      if (!i.posto.local) continue;
      const p = mapa.project(i.posto.local);
      const bate = escritos.some(
        (e) => Math.abs(e.x - p.x) < ETIQUETA[0] + 2 && Math.abs(e.y - p.y) < ETIQUETA[1] + 2,
      );
      if (bate) continue;
      escritos.push(p);
      comPreco.add(i.posto.id);
    }
    itens.forEach(({ posto, preco, diferenca }, i) => {
      if (!posto.local) return;
      const marcado = posto.id === escolhido;
      const ponto = !comPreco.has(posto.id);
      const classes = ['pino', diferenca > 0 && 'pino-bom', posto.id === meu && 'pino-meu'];
      if (marcado) classes.push('pino-escolhido');
      if (ponto) classes.push('pino-ponto');
      const marca = L.marker(posto.local, {
        icon: L.divIcon({
          className: classes.filter(Boolean).join(' '),
          html: ponto ? '' : (preco / 100).toFixed(2).replace('.', ','),
          iconSize: ponto ? PONTO : ETIQUETA,
        }),
        zIndexOffset: (marcado ? 200_000 : ponto ? 0 : 100_000) + (itens.length - i) * 100,
      })
        .on('click', () => escolher.current(posto.id))
        .addTo(grupo);
      marca
        .getElement()
        ?.setAttribute('aria-label', `${posto.bandeira}, ${posto.bairro || posto.nome}: ${dinheiro(preco)}`);
    });
    return () => {
      grupo.remove();
    };
  }, [mapa, zoom, itens, meu, escolhido]);

  return <div ref={caixa} className="mapa" role="region" aria-label="Mapa dos postos" />;
}

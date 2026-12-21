import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Range } from '../../shared/api';
import { ROLE_LABEL, type Chunk, type Relation, type Structure } from '../lib/structure';

interface Props {
  structure: Structure;
  onHighlight: (ranges: Range[] | null) => void;
}

/** Chunks of each clause in a row, with arcs from each chunk to the verb it belongs to. */
export function StructureView({ structure, onHighlight }: Props) {
  const clauses = useMemo(() => {
    const out: { idx: number[] }[] = [{ idx: [] }];
    structure.chunks.forEach((c, i) => {
      if (c.role === 'punct') {
        if (out[out.length - 1].idx.length) out.push({ idx: [] });
        return;
      }
      out[out.length - 1].idx.push(i);
    });
    return out.filter((c) => c.idx.length);
  }, [structure]);
  const [active, setActive] = useState<number | null>(null);

  const linked = (i: number) => structure.relations.filter((r) => r.from === i || r.to === i);
  const enter = (i: number) => {
    setActive(i);
    const ids = new Set([i, ...linked(i).flatMap((r) => [r.from, r.to])]);
    onHighlight([...ids].map((k) => [structure.chunks[k].start, structure.chunks[k].end] as Range));
  };
  const leave = () => {
    setActive(null);
    onHighlight(null);
  };

  return (
    <div className="structure" data-testid="structure">
      {clauses.map((cl, n) => (
        <ClauseRow
          key={n}
          chunks={cl.idx.map((i) => ({ i, c: structure.chunks[i] }))}
          relations={structure.relations.filter((r) => cl.idx.includes(r.from) && cl.idx.includes(r.to))}
          active={active}
          onEnter={enter}
          onLeave={leave}
        />
      ))}
      <ul className="relations">
        {structure.relations.map((r, k) => (
          <li key={k} className={active === r.from || active === r.to ? 'on' : ''}>
            <span className={`role-dot role-${structure.chunks[r.from].role}`} />
            <b lang="zh-CN">{structure.chunks[r.from].text}</b> → <b lang="zh-CN">{structure.chunks[r.to].text}</b>
            <span className="faint"> : {r.labelVi}</span>
          </li>
        ))}
        {structure.chunks
          .filter((c) => c.inner)
          .map((c, k) => (
            <li key={`in${k}`}>
              <span className={`role-dot role-${c.role}`} />
              <b lang="zh-CN">{c.inner!.modifier}</b> → <b lang="zh-CN">{c.inner!.head}</b>
              <span className="faint"> : bổ nghĩa ({c.inner!.labelVi}), tiếng Việt đặt sau</span>
            </li>
          ))}
      </ul>
    </div>
  );
}

function ClauseRow({
  chunks,
  relations,
  active,
  onEnter,
  onLeave,
}: {
  chunks: { i: number; c: Chunk }[];
  relations: Relation[];
  active: number | null;
  onEnter: (i: number) => void;
  onLeave: () => void;
}) {
  const row = useRef<HTMLDivElement>(null);
  const [geo, setGeo] = useState<{ w: number; x: Record<number, number> } | null>(null);

  useLayoutEffect(() => {
    const el = row.current;
    if (!el) return;
    const measure = () => {
      const x: Record<number, number> = {};
      el.querySelectorAll<HTMLElement>('[data-chunk]').forEach((b) => (x[Number(b.dataset.chunk)] = b.offsetLeft + b.offsetWidth / 2));
      setGeo((g) => {
        const w = el.scrollWidth;
        if (g && g.w === w && Object.keys(x).every((k) => Math.abs(g.x[Number(k)] - x[Number(k)]) < 0.5)) return g;
        return { w, x };
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [chunks]);

  // Arc height grows with the distance it spans, so nested arcs don't overlap.
  const arcs = relations
    .map((r) => ({ r, span: Math.abs(chunks.findIndex((c) => c.i === r.to) - chunks.findIndex((c) => c.i === r.from)) }))
    .sort((a, b) => a.span - b.span);
  const top = arcs.length ? 18 + Math.max(...arcs.map((a) => a.span)) * 14 : 4;

  return (
    <div className="clause" ref={row} style={{ paddingTop: top }}>
      {geo && (
        <svg className="arcs" width={geo.w} height={top} aria-hidden="true">
          <defs>
            <marker id="arrow" viewBox="0 0 8 8" refX="4" refY="7" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M0,0 L8,0 L4,8 z" fill="currentColor" />
            </marker>
          </defs>
          {arcs.map(({ r, span }, k) => {
            const x1 = geo.x[r.from];
            const x2 = geo.x[r.to];
            if (x1 === undefined || x2 === undefined) return null;
            const h = 10 + span * 14;
            const y = top - 2;
            const on = active === r.from || active === r.to;
            return (
              <g key={k} className={on ? 'arc on' : 'arc'}>
                <path d={`M${x1},${y} C${x1},${y - h} ${x2},${y - h} ${x2},${y}`} fill="none" stroke="currentColor" strokeWidth={on ? 2 : 1.2} markerEnd="url(#arrow)" />
                <text x={(x1 + x2) / 2} y={y - h * 0.75 - 3} textAnchor="middle">
                  {r.labelVi}
                </text>
              </g>
            );
          })}
        </svg>
      )}
      {chunks.map(({ i, c }) => (
        <div
          key={i}
          data-chunk={i}
          className={`chunk role-${c.role}${active === i ? ' on' : ''}`}
          tabIndex={0}
          onPointerEnter={() => onEnter(i)}
          onPointerLeave={onLeave}
          onFocus={() => onEnter(i)}
          onBlur={onLeave}
          data-testid="chunk"
        >
          <span className="chunk-role">{ROLE_LABEL[c.role]}</span>
          <span className="chunk-zh" lang="zh-CN">
            {c.text}
          </span>
          <span className="chunk-vi">{c.vi}</span>
        </div>
      ))}
    </div>
  );
}

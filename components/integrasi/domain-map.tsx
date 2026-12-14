"use client";
import { useEffect, useMemo, useState } from "react";
import { loadAnime, motionOk } from "@/components/motion/anime-lazy";
import { useInView } from "@/hooks/use-in-view";
import { domainKeys, domains, type DomainKey } from "@/lib/domains";
import type { DomainNode } from "@/lib/integrasi/model";
import { cn } from "@/lib/utils";

const positions: Record<DomainKey, { x: number; y: number; color: string }> = {
  probis: { x: 140, y: 270, color: "--brand-orange" },
  layanan: { x: 460, y: 95, color: "--brand-sky" },
  data: { x: 460, y: 270, color: "--brand-teal" },
  aplikasi: { x: 460, y: 445, color: "--brand-charcoal" },
  infrastruktur: { x: 780, y: 270, color: "--brand-amber" },
  keamanan: { x: 780, y: 445, color: "--brand-yellow" },
};
const format = (n: number) => n.toLocaleString("id-ID");

/** Peta domain. `pairs` = relationPairs(nodes, edges), dihitung sekali di induk dan dipakai juga untuk StatRow. */
export function DomainMap({ nodes, pairs, selected, onSelect, securityVisible }: {
  nodes: DomainNode[]; pairs: [DomainNode, DomainNode][]; selected: string | null;
  onSelect: (domain: DomainKey) => void; securityVisible: boolean;
}) {
  const columns = domainKeys.filter((d) => d !== "keamanan" || securityVisible);
  const [hover, setHover] = useState<DomainKey | null>(null);
  const totals = useMemo(() => {
    const map = new Map<DomainKey, number>();
    for (const n of nodes) map.set(n.domain, (map.get(n.domain) ?? 0) + 1);
    return map;
  }, [nodes]);
  const relations = useMemo(() => {
    const map = new Map<string, { source: DomainKey; target: DomainKey; count: number }>();
    for (const [a, b] of pairs) {
      const [source, target] = [a.domain, b.domain].sort() as [DomainKey, DomainKey];
      const key = source + ":" + target;
      const row = map.get(key) ?? { source, target, count: 0 };
      row.count++; map.set(key, row);
    }
    return map;
  }, [pairs]);
  const maxTotal = Math.max(1, ...totals.values());
  const maxRelationCount = Math.max(1, ...[...relations.values()].map((relation) => relation.count));
  const nodeRadius = (d: DomainKey) => 20 + 16 * Math.sqrt((totals.get(d) ?? 0) / maxTotal);

  // anime.js: garis relasi tergambar dan simpul domain muncul saat peta pertama terlihat (sekali, lazy).
  const [ref, inView] = useInView<HTMLDivElement>();
  const signature = [...relations.keys()].join();
  useEffect(() => {
    const el = ref.current;
    if (!inView || !el || !motionOk()) return;
    let undo: (() => void) | undefined;
    let active = true;
    loadAnime().then(({ createTimeline, stagger }) => {
      if (!active) return;
      const lines = el.querySelectorAll("[data-line]"), nodesEl = el.querySelectorAll("[data-node]");
      const timeline = createTimeline();
      if (nodesEl.length) timeline.add(nodesEl, { scale: [0.85, 1], opacity: [0, 1], duration: 450, delay: stagger(60), ease: "out(3)" }, 0);
      if (lines.length) timeline.add(lines, { strokeDashoffset: [1, 0], duration: 900, delay: stagger(70), ease: "inOut(2)" }, 150);
      undo = () => void timeline.revert();
    });
    return () => { active = false; undo?.(); };
  }, [inView, signature, ref]);

  return <div ref={ref} className="grid gap-4">
    <p className="text-sm text-muted-foreground">Klik domain untuk melihat record.</p>
    <div className="relative mx-auto hidden aspect-[920/550] w-full max-w-[760px] rounded-2xl bg-muted/30 md:block" aria-label="Peta relasi domain">
      <svg viewBox="0 0 920 550" className="absolute inset-0 size-full" role="group" aria-label="Keterhubungan enam domain SPBE">
        {[...relations.entries()].map(([key, row]) => {
          const a = positions[row.source], b = positions[row.target];
          const active = hover ? hover === row.source || hover === row.target : !selected || selected === row.source || selected === row.target;
          const cx = (a.x + b.x) / 2 + (a.x === b.x ? (row.source === "aplikasi" ? -110 : 110) : 0);
          const cy = (a.y + b.y) / 2 + (a.y === b.y ? -85 : 0);
          return <g key={key} opacity={active ? 1 : 0.12}>
            <path data-line pathLength={1} strokeDasharray={1} d={`M ${a.x} ${a.y} Q ${cx} ${cy} ${b.x} ${b.y}`} fill="none" stroke={`var(${a.color})`} strokeWidth={1.5 + 7 * Math.sqrt(row.count / maxRelationCount)} strokeLinecap="round" strokeOpacity={active ? 0.5 : 0.18} className="transition-[opacity,stroke-width] duration-200">
              <title>{`${domains[row.source].label} terhubung dengan ${domains[row.target].label}: ${format(row.count)} relasi`}</title>
            </path>
            <g>
              <title>{`${domains[row.source].label} ↔ ${domains[row.target].label}: ${format(row.count)} relasi`}</title>
            </g>
          </g>;
        })}
        {columns.map((d) => {
          const radius = nodeRadius(d);
          const active = hover ? hover === d : !selected || selected === d;
          const count = totals.get(d) ?? 0;
          return <g key={d} transform={`translate(${positions[d].x} ${positions[d].y})`} pointerEvents="none" opacity={active ? 1 : 0.35}>
            <title>{`${domains[d].label}: ${format(count)} record. Pilih untuk menyaring relasi.`}</title>
            <g data-node style={{ transformBox: "fill-box", transformOrigin: "center" }}>
              <circle r={radius + (selected === d ? 4 : 0)} fill={`var(${positions[d].color})`} stroke="var(--card)" strokeWidth={4} className="transition-[r,opacity] duration-200" />
              {selected === d && <circle r={radius + 9} fill="none" stroke={`var(${positions[d].color})`} strokeWidth={2} strokeDasharray="3 3" />}
            </g>
            <text y={radius + 20} textAnchor="middle" className="fill-foreground text-[13px] font-semibold" style={{ fontFamily: "var(--font-jakarta)" }}>
              {domains[d].label}
              <tspan className="fill-muted-foreground font-normal tabular-nums"> {format(count)}</tspan>
            </text>
          </g>;
        })}
      </svg>
      {columns.map((d) => <button key={d} type="button" data-domain-node aria-label={`${domains[d].label}: ${format(totals.get(d) ?? 0)} record`}
        title={`${domains[d].label}: ${format(totals.get(d) ?? 0)} record. Pilih untuk menyaring relasi.`} aria-pressed={selected === d}
        onMouseEnter={() => setHover(d)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(d)} onBlur={() => setHover(null)} onClick={() => onSelect(d)}
        style={{ left: `${positions[d].x / 920 * 100}%`, top: `${positions[d].y / 550 * 100}%` }}
        className="absolute z-10 aspect-square w-[12%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" />)}
    </div>
    <ul className="hidden divide-y text-sm md:grid md:grid-cols-2 md:gap-x-6">
      {[...relations.entries()].filter(([, row]) => !selected || row.source === selected || row.target === selected).map(([key, row]) => <li key={key} className="flex items-center justify-between gap-3 py-3">
        <span>{domains[row.source].label} · {domains[row.target].label}</span><span className="shrink-0 rounded-full bg-muted px-3 py-1 text-xs font-semibold">{format(row.count)} relasi</span>
      </li>)}
    </ul>
    <div className="grid grid-cols-2 gap-3 md:hidden">
      {columns.map((d) => <button key={d} type="button" aria-pressed={selected === d} onClick={() => onSelect(d)}
        style={{ backgroundColor: `var(${positions[d].color})` }}
        className={cn("min-w-0 rounded-xl p-4 text-left text-on-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring", d === "aplikasi" && "text-primary-foreground", selected === d && "ring-2 ring-foreground ring-offset-2 ring-offset-background")}>
        <span className="block text-sm font-semibold">{domains[d].label}</span>
        <span className="mt-2 block text-xl font-bold">{format(totals.get(d) ?? 0)} <span className="text-xs font-normal">record</span></span>
      </button>)}
      <ul className="col-span-2 divide-y text-sm">
        {[...relations.entries()].filter(([, r]) => !selected || r.source === selected || r.target === selected).map(([key, r]) => <li key={key} className="flex items-center justify-between gap-3 py-3"><span>{domains[r.source].label} · {domains[r.target].label}</span><span className="shrink-0 font-semibold">{format(r.count)} relasi</span></li>)}
      </ul>
    </div>
    {!relations.size && <p className="text-sm text-muted-foreground">Belum ada relasi antardomain dalam cakupan ini.</p>}
  </div>;
}

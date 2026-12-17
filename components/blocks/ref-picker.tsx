"use client";
import { useRef, useState } from "react";
import { ArrowDown01Icon, ArrowRight01Icon, Cancel01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/icon";
import { MOTION_OK, gsap, useGSAP } from "@/components/motion/gsap";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { RabIndex, RabNode } from "@/lib/probis/rab-index";
import { activePath } from "@/lib/reference/selection";
import { cn } from "@/lib/utils";

const ALL = "__all";

/** Teks pemilih per referensi, mis. RAB: sektor / urusan / sub-urusan. */
export type RefLabels = { ref: string; l1: string; l2: string; l3: string };

/**
 * Level 1/2 mempersempit pencarian dan memilih otomatis bila hanya ada satu jalur.
 */
export function RefPicker({
  index: rab,
  labels: t,
  value,
  onChange,
  invalid,
  id,
  leafL2 = false,
}: {
  /** Indeks referensi versi milik periode isian. */
  index: RabIndex;
  labels: RefLabels;
  value: string | null;
  onChange: (code: string | null) => void;
  invalid?: boolean;
  id?: string;
  /** Level 2 yang tidak memiliki turunan juga boleh dipilih (RAD, RAA, RAI). */
  leafL2?: boolean;
}) {
  const picked = value ? rab.byCode.get(value) : undefined;
  const path = activePath(rab, value);
  const [first, second] = path;
  // Isian baru hanya dari referensi yang masih berlaku.
  const level1 = rab.level(1, true);
  const childrenOf = (code: string) => rab.children(code, true);
  const [l1, setL1] = useState<string | null>(first?.code ?? null);
  const [l2, setL2] = useState<string | null>(second?.code ?? null);
  const [open, setOpen] = useState(false);
  const crumbs = useRef<HTMLDivElement>(null);

  // Nilai dari luar (mis. saran AI) ikut menyetel L1/L2.
  const [synced, setSynced] = useState(value);
  if (value !== synced) {
    setSynced(value);
    if (first) setL1(first.code);
    if (second) setL2(second.code);
  }

  useGSAP(
    () => {
      if (!value) return;
      gsap.matchMedia().add(MOTION_OK, () => {
        gsap.from("[data-crumb]", { opacity: 0, x: -10, scale: 0.92, stagger: 0.08, duration: 0.35, ease: "back.out(2)" });
      });
    },
    { dependencies: [value], scope: crumbs },
  );

  const pickL2 = (code: string) => {
    if (!code) return;
    const next = code === ALL ? null : code;
    setL2(next);
    if (!next) return;
    setL1(rab.byCode.get(next)?.parent ?? null);
    const children = childrenOf(next);
    if (children.length === 1) onChange(children[0].code);
    else if (leafL2 && !rab.children(next).length) onChange(next);
    else if (value && second?.code !== next) onChange(null);
  };
  const pickL1 = (code: string) => {
    if (!code) return;
    const next = code === ALL ? null : code;
    setL1(next);
    const children = next ? childrenOf(next) : [];
    if (children.length === 1) return pickL2(children[0].code);
    setL2(null);
    if (value && first?.code !== next) onChange(null);
  };

  const level2 = l1 ? childrenOf(l1) : rab.level(2, true).filter((node) => activePath(rab, node.code).length === 2);
  const groups = level2.filter((g) => !l2 || g.code === l2).map((g) => {
    const items = childrenOf(g.code);
    if (leafL2 && !rab.children(g.code).length) return { group: g, items: [g] };
    return { group: g, items: !rab.hasDeep ? items : items.flatMap((l3) => [
      l3, ...childrenOf(l3.code).flatMap((l4) => [l4, ...childrenOf(l4.code)]),
    ]) };
  }).filter((g) => g.items.length);

  return (
    <div className="grid gap-3">
      <div className="grid gap-2 sm:grid-cols-2">
        <Select value={l1 ?? ALL} onValueChange={pickL1}>
          <SelectTrigger aria-label={`${t.ref} Level 1`} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Semua {t.l1} (L1)</SelectItem>
            {level1.map((n) => (
              <SelectItem key={n.code} value={n.code}>{n.code} {n.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={l2 ?? ALL} onValueChange={pickL2}>
          <SelectTrigger aria-label={`${t.ref} Level 2`} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Semua {t.l2} (L2)</SelectItem>
            {level2.map((n) => (
              <SelectItem key={n.code} value={n.code}>{n.code} {n.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            id={id}
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            aria-invalid={invalid || undefined}
            className={cn("group/rab h-auto min-h-10 w-full justify-between gap-2 py-2 text-left font-normal whitespace-normal", invalid && "border-destructive")}
          >
            <span className={cn("min-w-0 wrap-anywhere", !value && "text-muted-foreground")}>
              {picked ? (
                <>
                  <span className="mr-1.5 text-xs text-muted-foreground tabular-nums">{picked.code}</span>
                  <span className="font-medium">{picked.name}</span>
                  {!rab.active(picked) && <Badge variant="destructive" className="ml-2">tidak berlaku</Badge>}
                </>
              ) : (
                `Cari kode atau nama ${t.ref}`
              )}
            </span>
            <Icon icon={ArrowDown01Icon} size={16} className="shrink-0 text-muted-foreground transition-transform duration-300 group-data-[state=open]/rab:rotate-180" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-(--radix-popover-trigger-width) min-w-[min(20rem,100vw-2rem)] p-0">
          <Command>
            <CommandInput placeholder={`Cari kode atau nama ${t.ref}…`} />
            <CommandList className="max-h-80">
              <CommandEmpty>Tidak ditemukan.</CommandEmpty>
              {groups.map(({ group, items }) => (
                <CommandGroup key={group.code} heading={`${group.code} ${group.name}`}>
                  {items.map((node: RabNode) => (
                    <CommandItem
                      key={node.code}
                      value={`${node.code} ${node.name} ${group.name}`}
                      data-checked={node.code === value}
                      onSelect={() => {
                        onChange(node.code);
                        setOpen(false);
                      }}
                    >
                      {(leafL2 || rab.hasDeep) && <span className="shrink-0 text-xs font-medium">L{node.level}</span>}
                      <span className="w-24 shrink-0 text-xs wrap-anywhere text-muted-foreground tabular-nums">{node.code}</span>
                      <span className="wrap-anywhere">{node.name}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              ))}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      {picked && (
        <div ref={crumbs} className="flex flex-wrap items-center gap-1.5 text-xs" aria-label={`Hierarki ${t.ref} terpilih`}>
          {path.map((node, i) => (
            <span key={node.code} data-crumb className="inline-flex min-w-0 items-center gap-1.5 wrap-anywhere">
              {i > 0 && <Icon icon={ArrowRight01Icon} size={12} className="text-muted-foreground" />}
              <span className={cn("rounded-full px-2.5 py-1", i === path.length - 1 ? "bg-brand-teal/15 font-semibold text-foreground" : "bg-muted text-muted-foreground")}>
                <span className="mr-1 tabular-nums opacity-70">L{i + 1}</span>
                {node.name}
              </span>
            </span>
          ))}
          <Button type="button" variant="ghost" size="icon-xs" aria-label={`Kosongkan ${t.ref}`} onClick={() => pickL1(ALL)} className="transition-transform hover:rotate-90">
            <Icon icon={Cancel01Icon} size={12} />
          </Button>
        </div>
      )}
    </div>
  );
}

import type { z } from "zod";
import type { RabIndex, RabNode } from "@/lib/probis/rab-index";

/** Ikuti relasi induk, karena kode bisa berubah tanpa mengganti kode anak. */
export function activePath(index: RabIndex, code: string | null): RabNode[] {
  const path: RabNode[] = [];
  let node = code ? index.byCode.get(code) : undefined;
  while (node && index.active(node)) {
    path.unshift(node);
    if (node.level === 1) return path;
    const parent = index.byCode.get(node.parent ?? "");
    if (parent?.level !== node.level - 1) break;
    node = parent;
  }
  return [];
}

/** Setiap domain menyimpan klasifikasi utama dan dua kode opsional dengan nama kolom sendiri. */
function fields<K extends string>(base: K, l4: K, l5: K, leafL2 = false) {
  type Values = Record<K, string | null>;
  const write = (main = "", fourth = "", fifth = "") =>
    ({ [base]: main, [l4]: fourth, [l5]: fifth }) as Record<K, string>;

  // L2 hanya sah bila tidak ada anak sama sekali, termasuk anak nonaktif.
  const isLeaf = (index: RabIndex, node: RabNode) => leafL2 && node.level === 2 && !index.children(node.code).length;

  function restore(index: RabIndex, values: Values) {
    const main = activePath(index, values[base]).at(-1);
    if (!main || (main.level !== 3 && !isLeaf(index, main))) return write();
    const fourth = index.byCode.get(values[l4] ?? "");
    if (!fourth || fourth.level !== 4 || fourth.parent !== main.code || !index.active(fourth)) return write(main.code);
    const fifth = index.byCode.get(values[l5] ?? "");
    return write(main.code, fourth.code, fifth?.level === 5 && fifth.parent === fourth.code && index.active(fifth) ? fifth.code : "");
  }

  function select(index: RabIndex, code: string | null) {
    const path = activePath(index, code);
    while (path.length && path.length < 5) {
      const children = index.children(path[path.length - 1].code, true);
      if (children.length !== 1 || children[0].level !== path.length + 1) break;
      path.push(children[0]);
    }
    if (path.length === 2 && isLeaf(index, path[1])) return write(path[1].code);
    return write(path[2]?.code, path[3]?.code, path[4]?.code);
  }

  function validate(index: RabIndex, values: Values, ctx: z.RefinementCtx) {
    const valid = restore(index, values);
    for (const key of [base, l4, l5]) {
      if (values[key] && values[key] !== valid[key]) {
        ctx.addIssue({ code: "custom", path: [key], message: "Pilih referensi aktif yang sesuai dengan hierarki periode ini" });
      }
    }
  }

  return { base, l4, l5, leafL2, write, restore, select, validate };
}

export const rabFields = fields("rab3", "rabL4", "rabL5");
export const ralFields = fields("ral3", "ralL4", "ralL5");
export const radFields = fields("rad", "radL4", "radL5", true);
export const raaFields = fields("raa", "raaL4", "raaL5", true);
export const raiFields = fields("rai", "raiL4", "raiL5", true);
export type ReferenceFields<K extends string> = ReturnType<typeof fields<K>>;

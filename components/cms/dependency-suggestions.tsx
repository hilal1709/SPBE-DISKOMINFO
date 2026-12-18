import { Button } from "@/components/ui/button";
import { FieldDescription } from "@/components/ui/field";

export function DependencySuggestions({ label, options, onPick }: {
  label: string;
  options: { code: string; name: string }[];
  onPick: (code: string) => void;
}) {
  if (!options.length) return null;
  return (
    <div className="grid min-w-0 gap-1.5">
      <FieldDescription>{label}</FieldDescription>
      {options.map(({ code, name }) => (
        <Button key={code} type="button" variant="outline" size="sm" className="h-auto justify-start py-2 text-left whitespace-normal [overflow-wrap:anywhere]" onClick={() => onPick(code)}>
          {code === name ? name : `${code} · ${name}`}
        </Button>
      ))}
    </div>
  );
}

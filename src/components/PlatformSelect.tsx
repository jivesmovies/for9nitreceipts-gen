import { CircleCheck, Lock } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectSeparator, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AVAILABLE_GROUP_LABEL, PLATFORM_OPTIONS, UNAVAILABLE_GROUP_LABEL, partitionPlatformOptions } from '@/lib/platform-access';

// Platform picker that marks what the signed-in user may generate (check) and what
// needs admin approval (lock), keeping accessible platforms above unavailable ones.
export function PlatformSelect({
  value,
  onValueChange,
  options = PLATFORM_OPTIONS,
  allowed,
  loading,
  label = 'Platform',
  triggerClassName = 'mt-1',
  contentClassName = 'max-h-72',
}: {
  value: string;
  onValueChange: (value: string) => void;
  options?: readonly { id: string; name: string }[];
  allowed: readonly string[];
  loading: boolean;
  label?: string;
  triggerClassName?: string;
  contentClassName?: string;
}) {
  const { available, unavailable } = partitionPlatformOptions(options, allowed);

  return (
    <div>
      <Label className="text-sm font-medium text-muted-foreground">{label}</Label>
      <Select value={value} onValueChange={onValueChange}>
        <SelectTrigger className={triggerClassName}><SelectValue /></SelectTrigger>
        <SelectContent className={contentClassName}>
          {loading ? options.map(p => (
            <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
          )) : <>
            <SelectGroup>
              <SelectLabel className="flex items-center gap-2 text-xs font-semibold tracking-wider text-emerald-700 uppercase">
                <CircleCheck className="h-3.5 w-3.5" />{AVAILABLE_GROUP_LABEL}
              </SelectLabel>
              {available.map(p => (
                <SelectItem key={p.id} value={p.id} className="pr-10">
                  {p.name}
                  <CircleCheck className="absolute right-3 h-4 w-4 text-emerald-600" />
                </SelectItem>
              ))}
              {available.length === 0 && (
                <p className="px-8 py-1.5 text-sm text-muted-foreground">None enabled yet — contact admin.</p>
              )}
            </SelectGroup>
            {unavailable.length > 0 && <>
              <SelectSeparator />
              <SelectGroup>
                <SelectLabel className="flex items-center gap-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                  <Lock className="h-3.5 w-3.5" />{UNAVAILABLE_GROUP_LABEL}
                </SelectLabel>
                {unavailable.map(p => (
                  <SelectItem key={p.id} value={p.id} className="pr-10 text-muted-foreground">
                    {p.name}
                    <Lock className="absolute right-3 h-4 w-4" />
                  </SelectItem>
                ))}
              </SelectGroup>
            </>}
          </>}
        </SelectContent>
      </Select>
    </div>
  );
}

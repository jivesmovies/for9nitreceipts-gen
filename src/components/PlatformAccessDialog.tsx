import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Shield } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { CORE_DEFAULT_PLATFORMS, DEFAULT_PLATFORMS, ACCESS_OPTIONS } from '@/lib/platform-access';

export function PlatformAccessDialog({ userId, name }: { userId: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [ready, setReady] = useState(false);
  const { toast } = useToast();

  const load = async () => {
    setOpen(true);
    setLoading(true);
    setReady(false);
    const { data, error } = await supabase.from('user_platform_access').select('platforms').eq('user_id', userId).maybeSingle();
    setLoading(false);
    if (error) {
      toast({ title: 'Could not load platform access', description: error.message, variant: 'destructive' });
      return;
    }
    setSelected(data?.platforms ?? [...DEFAULT_PLATFORMS]);
    setReady(true);
  };

  const save = async () => {
    setSaving(true);
    const { error } = await supabase.from('user_platform_access').upsert({ user_id: userId, platforms: selected, updated_at: new Date().toISOString() });
    setSaving(false);
    if (error) {
      toast({ title: 'Could not save platform access', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: 'Platform access updated' });
    setOpen(false);
  };

  return <>
    <Button variant="outline" className="w-full gap-2" onClick={load}><Shield className="h-4 w-4" />Platform access</Button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Platform access · {name}</DialogTitle></DialogHeader>
        {loading ? <p className="text-muted-foreground">Loading…</p> : ready && <>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => setSelected(ACCESS_OPTIONS.map(p => p.id))}>Enable all</Button>
            <Button variant="outline" size="sm" onClick={() => setSelected([...CORE_DEFAULT_PLATFORMS])}>Default four</Button>
            <Button variant="outline" size="sm" onClick={() => setSelected([])}>Disable all</Button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {ACCESS_OPTIONS.map(p => <label key={p.id} className="flex items-center gap-3 text-sm text-foreground">
              <Checkbox checked={selected.includes(p.id)} onCheckedChange={checked => setSelected(prev => checked === true ? [...prev, p.id] : prev.filter(id => id !== p.id))} />
              {p.name}
            </label>)}
          </div>
          <p className="text-sm text-muted-foreground">{selected.length} of {ACCESS_OPTIONS.length} options enabled</p>
        </>}
        <DialogFooter><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={save} disabled={!ready || loading || saving}>{saving ? 'Saving…' : 'Save access'}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  </>;
}
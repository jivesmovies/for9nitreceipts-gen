import { Search, DollarSign, Bitcoin, Clock, Landmark, CreditCard, UserRound } from 'lucide-react';
import cashappLogo from '@/assets/logos/cashapp.png.asset.json';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { useState } from 'react';

export type ActivityRow = {
  id: string; kind: 'in' | 'out'; name: string; note: string; amount: string; date: string;
  photo?: string; status?: 'completed' | 'pending' | 'failed';
  activityType?: 'payment' | 'bitcoin' | 'add_money';
};

// Images belong to the current draft only; exported canvases embed them directly.
export function ActivityImageInput({ label, value, onChange }: { label: string; value?: string; onChange: (value: string) => void }) {
  const { toast } = useToast();
  return <div className="space-y-2 min-w-0">
    <Label>{label}</Label>
    <div className="flex items-center gap-2">
      {value && <img src={value} alt={`${label} preview`} className="h-10 w-10 shrink-0 rounded-full object-cover" />}
      <Input aria-label={label} type="file" accept="image/png,image/jpeg,image/webp" className="min-w-0" onChange={async e => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
          toast({ title: 'Choose a PNG, JPG or WebP image', variant: 'destructive' }); return;
        }
        try {
          const bitmap = await createImageBitmap(file);
          const canvas = document.createElement('canvas');
          const ratio = Math.min(1, 512 / Math.max(bitmap.width, bitmap.height));
          canvas.width = Math.round(bitmap.width * ratio); canvas.height = Math.round(bitmap.height * ratio);
          const context = canvas.getContext('2d');
          if (!context) return;
          context.drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close();
          onChange(canvas.toDataURL('image/png'));
        } catch { toast({ title: 'Could not open this photo', variant: 'destructive' }); }
        e.target.value = '';
      }} />
      {value && <Button variant="ghost" size="sm" onClick={() => onChange('')} aria-label={`Remove ${label}`}>×</Button>}
    </div>
  </div>;
}

export function CashAppActivity({ title, rows, logo, profilePhoto, currency, os }: {
  title: string; rows: ActivityRow[]; logo?: string; profilePhoto?: string; currency: string; os: string;
}) {
  const [failedLogo, setFailedLogo] = useState<string | null>(null);
  const logoSource = logo || cashappLogo.url;
  const groups = [
    { status: 'pending', title: 'Pending' },
    { status: 'completed', title: 'Completed' },
    { status: 'failed', title: 'Cancelled' },
  ];
  return <div className="cashapp-activity" data-font={os}>
    <header className="flex items-center justify-between gap-3 px-5 pt-5 pb-4">
      <div className="flex items-center gap-2 min-w-0">
        {failedLogo === logoSource ? <span className="cashapp-avatar shrink-0"><DollarSign className="h-6 w-6" /></span> : <span className="h-8 w-8 shrink-0 overflow-hidden rounded-lg"><img src={logoSource} onError={() => setFailedLogo(logoSource)} alt="Cash App logo" className="h-full w-full object-cover" /></span>}
        <h2 className="text-3xl font-semibold break-words min-w-0">{title || 'Activity'}</h2>
      </div>
      <div className="cashapp-avatar h-10 w-10 shrink-0">
        {profilePhoto ? <img src={profilePhoto} alt="Account profile" /> : <UserRound className="h-6 w-6" />}
      </div>
    </header>
    <div className="cashapp-sample">DEMO — NOT A REAL TRANSACTION</div>
    <div className="cashapp-search mx-5 my-4 flex items-center gap-2 rounded-full px-4 py-3"><Search className="h-5 w-5" /><span>Search transactions</span></div>
    {groups.map(group => {
      const matching = rows.filter(r => (r.status || 'completed') === group.status);
      if (!matching.length) return null;
      return <section key={group.status}>
        <h3 className="cashapp-group px-5 py-4 text-xs font-semibold uppercase">{group.title}</h3>
        {matching.map(row => <div key={row.id} className="cashapp-activity-row">
          <div className="cashapp-avatar" data-type={row.activityType || 'payment'}>
            {row.photo ? <img src={row.photo} alt={`${row.name} photo`} /> : row.activityType === 'bitcoin' ? <Bitcoin className="h-6 w-6" /> : row.activityType === 'add_money' ? <DollarSign className="h-6 w-6" /> : <span>{row.name.slice(0, 1).toUpperCase()}</span>}
          </div>
          <div className="min-w-0">
            <div className="font-semibold break-words">{row.name || 'Name'}</div>
            <div className="cashapp-secondary text-sm break-words">{row.note}</div>
            <div className="cashapp-secondary text-xs mt-1 break-words">{row.date}</div>
          </div>
          <div className="text-right min-w-0">
            <div className="font-semibold break-words">{row.kind === 'in' ? '+ ' : '− '}{currency === 'USD' ? '$' : ''}{row.amount}{currency !== 'USD' ? ` ${currency}` : ''}</div>
            {group.status === 'pending' && <Clock className="cashapp-secondary h-3 w-3 ml-auto mt-1" />}
          </div>
        </div>)}
      </section>;
    })}
    {!rows.length && <p className="cashapp-secondary py-12 text-center">No activity</p>}
    <footer className="cashapp-bottom mt-auto flex items-center justify-around py-4" aria-hidden="true"><Landmark className="h-5 w-5" /><CreditCard className="h-5 w-5" /><DollarSign className="h-5 w-5" /><Search className="h-5 w-5" /><Clock className="h-5 w-5" /></footer>
    <div className="cashapp-sample">SAMPLE ACTIVITY · FOR TESTING ONLY</div>
  </div>;
}
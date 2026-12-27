import React, { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Copy, Trash2, X, Check, Copy as CopyIcon, User } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import html2canvas from 'html2canvas';
import { PhoneFrame } from './PhoneFrame';
import { PLATFORM_OPTIONS, partitionPlatformOptions } from '@/lib/platform-access';
import { usePlatformAccess } from '@/hooks/usePlatformAccess';
import { PlatformSelect } from './PlatformSelect';

type Platform =
  | 'paypal' | 'cashapp' | 'coinbase' | 'crypto.com'
  | 'wellsfargo' | 'bofa' | 'chase' | 'revolut'
  | 'binance' | 'bybit' | 'bitget'
  | 'bitcoin' | 'metamask' | 'trustwallet';

const PLATFORM_META: Record<Platform, { name: string; brand: string; bg: string; fg: string; kind: 'paypal'|'cashapp'|'bank'|'exchange'|'wallet' }> = {
  paypal:      { name: 'PayPal',         brand: '#003087', bg: '#ffffff', fg: '#0b1438', kind: 'paypal' },
  cashapp:     { name: 'Cash App',       brand: '#00D632', bg: '#000000', fg: '#ffffff', kind: 'cashapp' },
  coinbase:    { name: 'Coinbase',       brand: '#1652F0', bg: '#0a1437', fg: '#ffffff', kind: 'exchange' },
  'crypto.com':{ name: 'Crypto.com',     brand: '#103F68', bg: '#0B1426', fg: '#ffffff', kind: 'exchange' },
  wellsfargo:  { name: 'Wells Fargo',    brand: '#D71E2B', bg: '#ffffff', fg: '#3a0a0a', kind: 'bank' },
  bofa:        { name: 'Bank of America',brand: '#E31837', bg: '#ffffff', fg: '#012169', kind: 'bank' },
  chase:       { name: 'Chase Bank',     brand: '#117ACA', bg: '#ffffff', fg: '#0a2540', kind: 'bank' },
  revolut:     { name: 'Revolut',        brand: '#0666EB', bg: '#0a0a1a', fg: '#ffffff', kind: 'exchange' },
  binance:     { name: 'Binance',        brand: '#F0B90B', bg: '#0b0b0b', fg: '#ffffff', kind: 'exchange' },
  bybit:       { name: 'Bybit',          brand: '#F7A600', bg: '#0b0b0b', fg: '#ffffff', kind: 'exchange' },
  bitget:      { name: 'Bitget',         brand: '#00CED1', bg: '#001a1c', fg: '#ffffff', kind: 'exchange' },
  bitcoin:     { name: 'Bitcoin Wallet', brand: '#f7931a', bg: '#0b1220', fg: '#ffffff', kind: 'wallet' },
  metamask:    { name: 'MetaMask',       brand: '#F6851B', bg: '#1a0a00', fg: '#ffffff', kind: 'wallet' },
  trustwallet: { name: 'Trust Wallet',   brand: '#3375BB', bg: '#001a3d', fg: '#ffffff', kind: 'wallet' },
};
type Step = 'done' | 'current' | 'pending';

interface TrackingData {
  id: string;
  platform: Platform;
  title: string;          // e.g. "Bitcoin payment" or banner text
  banner: string;         // top notice (paypal style)
  amount: string;         // 1000.00.09 / 500.04
  btc: string;            // 0.000056
  token: string;          // BTC / USDT
  fees: string;
  total: string;
  recipient: string;
  toAddress: string;
  status: 'submitted' | 'processing' | 'complete';
  note: string;
  date: string;
  displayFormat: 'desktop' | 'mobile';
  os: 'iphone' | 'android';
  statusBarTime: string;
  battery: number;
}

const inputCls = 'mt-1';
const triggerCls = 'mt-1';
const selectContentCls = '';

export const TrackingGenerator: React.FC<{ beforeGenerate?: (platform?: string) => Promise<boolean> }> = ({ beforeGenerate }) => {
  const [platform, setPlatform] = useState<Platform>('paypal');
  const [title, setTitle] = useState('Bitcoin payment');
  const [banner, setBanner] = useState('Your payment of $1000.00.09 in bitcoins is almost complete waiting for approval fees: $120');
  const [amount, setAmount] = useState('500.04');
  const [btc, setBtc] = useState('0.000056');
  const [token, setToken] = useState('BTC');
  const [fees, setFees] = useState('14.04');
  const [total, setTotal] = useState('514.08');
  const [recipient, setRecipient] = useState('John Doe');
  const [toAddress, setToAddress] = useState('bc1q97rurvvyym92kzghe36knp2w82glwdtyj794rw');
  const [status, setStatus] = useState<TrackingData['status']>('processing');
  const [note, setNote] = useState('Confirmation bank charges $200.00 USD needed to be deposited.');
  const [date, setDate] = useState('Today at 2:28 PM');
  const [displayFormat, setDisplayFormat] = useState<'desktop' | 'mobile'>('mobile');
  const [os, setOs] = useState<'iphone' | 'android'>('iphone');
  const [statusBarTime, setStatusBarTime] = useState('9:41');
  const [battery, setBattery] = useState(82);
  const [items, setItems] = useState<TrackingData[]>([]);
  const { allowed, loading: accessLoading } = usePlatformAccess();

  // Never open on a platform the user cannot generate.
  useEffect(() => {
    if (accessLoading) return;
    const first = partitionPlatformOptions(PLATFORM_OPTIONS, allowed).available[0];
    if (first && !allowed.includes(platform)) setPlatform(first.id as Platform);
  }, [accessLoading, allowed]); // eslint-disable-line react-hooks/exhaustive-deps



  const generate = async () => {
    if (beforeGenerate) {
      const ok = await beforeGenerate(platform);
      if (!ok) return;
    }
    setItems([{
      id: Math.random().toString(36).slice(2, 9),
      platform, title, banner, amount, btc, token, fees, total,
      recipient, toAddress, status, note, date,
      displayFormat, os, statusBarTime, battery,
    }, ...items]);
  };

  return (
    <Card className="border-0 bg-card">
      <CardHeader><CardTitle>Tracking Page</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <PlatformSelect value={platform} onValueChange={v => setPlatform(v as Platform)} allowed={allowed} loading={accessLoading} triggerClassName={triggerCls} contentClassName={selectContentCls} />

          <div>
            <Label className="text-muted-foreground">Title</Label>
            <Input value={title} onChange={e => setTitle(e.target.value)} className={inputCls} />
          </div>
        </div>

        {platform === 'paypal' && (
          <div>
            <Label className="text-muted-foreground">Top banner message</Label>
            <Textarea value={banner} onChange={e => setBanner(e.target.value)} className={inputCls} rows={3} />
          </div>
        )}

        <div className="grid grid-cols-3 gap-3">
          <div>
            <Label className="text-muted-foreground">Amount (USD)</Label>
            <Input value={amount} onChange={e => setAmount(e.target.value)} className={inputCls} />
          </div>
          <div>
            <Label className="text-muted-foreground">Token amount</Label>
            <Input value={btc} onChange={e => setBtc(e.target.value)} className={inputCls} />
          </div>
          <div>
            <Label className="text-muted-foreground">Token</Label>
            <Input value={token} onChange={e => setToken(e.target.value)} className={inputCls} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label className="text-muted-foreground">Fees</Label>
            <Input value={fees} onChange={e => setFees(e.target.value)} className={inputCls} />
          </div>
          <div>
            <Label className="text-muted-foreground">Total</Label>
            <Input value={total} onChange={e => setTotal(e.target.value)} className={inputCls} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label className="text-muted-foreground">Recipient name</Label>
            <Input value={recipient} onChange={e => setRecipient(e.target.value)} className={inputCls} />
          </div>
          <div>
            <Label className="text-muted-foreground">To address</Label>
            <Input value={toAddress} onChange={e => setToAddress(e.target.value)} className={inputCls} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label className="text-muted-foreground">Status</Label>
            <Select value={status} onValueChange={(v: any) => setStatus(v)}>
              <SelectTrigger className={triggerCls}><SelectValue /></SelectTrigger>
              <SelectContent className={selectContentCls}>
                <SelectItem value="submitted">Submitted</SelectItem>
                <SelectItem value="processing">Processing</SelectItem>
                <SelectItem value="complete">Complete</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-muted-foreground">Date label</Label>
            <Input value={date} onChange={e => setDate(e.target.value)} className={inputCls} />
          </div>
        </div>

        <div>
          <Label className="text-muted-foreground">Footer note</Label>
          <Textarea value={note} onChange={e => setNote(e.target.value)} className={inputCls} rows={2} />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label className="text-muted-foreground">Display Format</Label>
            <Select value={displayFormat} onValueChange={(v: any) => setDisplayFormat(v)}>
              <SelectTrigger className={triggerCls}><SelectValue /></SelectTrigger>
              <SelectContent className={selectContentCls}>
                <SelectItem value="desktop">Desktop</SelectItem>
                <SelectItem value="mobile">Mobile (phone frame)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {displayFormat === 'mobile' && (
            <div>
              <Label className="text-muted-foreground">Phone OS</Label>
              <Select value={os} onValueChange={(v: any) => setOs(v)}>
                <SelectTrigger className={triggerCls}><SelectValue /></SelectTrigger>
                <SelectContent className={selectContentCls}>
                  <SelectItem value="iphone">iPhone</SelectItem>
                  <SelectItem value="android">Android</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        {displayFormat === 'mobile' && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-muted-foreground">Status bar time</Label>
              <Input value={statusBarTime} onChange={e => setStatusBarTime(e.target.value)} className={inputCls} />
            </div>
            <div>
              <Label className="text-muted-foreground">Battery %</Label>
              <Input type="number" min={1} max={100} value={battery}
                onChange={e => setBattery(Math.max(1, Math.min(100, parseInt(e.target.value) || 0)))}
                className={inputCls} />
            </div>
          </div>
        )}

        <Button onClick={generate} className="w-full bg-cyan-400 hover:bg-cyan-500 text-white font-semibold py-3" size="lg">
          Generate Tracking Page
        </Button>

        <div className="space-y-6 pt-4">
          {items.map(it => (
            <TrackingCard key={it.id} data={it} onDelete={(id) => setItems(items.filter(x => x.id !== id))} />
          ))}
        </div>
      </CardContent>
    </Card>
  );
};

const PayPalLogo: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <div className="relative inline-flex items-center gap-1" style={{ height: size }}>
    <div className="relative" style={{ width: size, height: size }}>
      <svg viewBox="0 0 24 24" className="absolute inset-0">
        <path fill="#003087" d="M7 2h6.5c3 0 5 1.7 4.5 4.7-.6 3.5-3 5.3-6.3 5.3H9.6c-.4 0-.8.3-.9.7L7.6 20H4.2L6.5 2.7c.05-.4.3-.7.5-.7z"/>
      </svg>
      <svg viewBox="0 0 24 24" className="absolute inset-0" style={{ transform: `translate(${size*0.18}px, ${size*0.18}px)` }}>
        <path fill="#009CDE" d="M7 2h6.5c3 0 5 1.7 4.5 4.7-.6 3.5-3 5.3-6.3 5.3H9.6c-.4 0-.8.3-.9.7L7.6 20H4.2L6.5 2.7c.05-.4.3-.7.5-.7z"/>
      </svg>
    </div>
    <span className="font-bold italic" style={{ fontSize: size * 0.85, color: '#003087' }}>Pay<span style={{ color: '#009CDE' }}>Pal</span></span>
  </div>
);

const TrackingCard: React.FC<{ data: TrackingData; onDelete: (id: string) => void }> = ({ data, onDelete }) => {
  const ref = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  const copy = async () => {
    if (!ref.current) return;
    try {
      const canvas = await html2canvas(ref.current, { backgroundColor: null, scale: 2, useCORS: true });
      canvas.toBlob(async b => {
        if (b) {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]);
          toast({ title: 'Tracking copied!' });
        }
      }, 'image/png');
    } catch {
      toast({ title: 'Copy failed', variant: 'destructive' });
    }
  };

  const steps: { key: TrackingData['status']; label: string; sub: string }[] = [
    { key: 'submitted', label: 'Submitted', sub: 'Withdrawal created' },
    { key: 'processing', label: 'Processing', sub: 'Awaiting confirmation' },
    { key: 'complete', label: 'Complete', sub: '' },
  ];
  const activeIdx = steps.findIndex(s => s.key === data.status);

  const paypalScreen = (
    <div className="bg-white text-[#0b1438] mx-auto overflow-hidden" style={{ maxWidth: 420 }}>
      <div className="px-5 pt-5">
        <X className="h-5 w-5 text-[#0b1438]" />
        <div className="mt-3"><PayPalLogo size={22} /></div>
      </div>
      <div className="px-5 mt-4">
        <div className="italic font-extrabold text-[#0b1438] leading-tight text-[20px]">
          {data.banner}
        </div>
      </div>
      <div className="px-5 mt-8 text-gray-700 text-sm border-b border-gray-200 pb-2">
        Confirmation needed to completed
      </div>
      <div className="px-5 mt-5">
        <div className="font-bold text-[#0b1438] text-base">Transfer status</div>
        <div className="mt-4 relative">
          {steps.map((s, i) => {
            const done = i <= activeIdx;
            const isLast = i === steps.length - 1;
            return (
              <div key={s.key} className="flex gap-3 relative">
                <div className="flex flex-col items-center">
                  <div className={`h-3 w-3 rounded-full ${done ? 'bg-[#0b1438]' : 'bg-gray-300'}`} />
                  {!isLast && <div className={`w-px flex-1 ${done && i < activeIdx ? 'bg-[#0b1438]' : 'bg-gray-300'}`} style={{ minHeight: 40 }} />}
                </div>
                <div className="pb-6 -mt-1">
                  <div className={`font-bold text-sm ${done ? 'text-[#0b1438]' : 'text-muted-foreground'}`}>{s.label}</div>
                  {s.sub && <div className="text-xs text-muted-foreground">{s.sub}</div>}
                  {isLast && (
                    <div className="italic font-extrabold text-[#0b1438] mt-1">${data.fees}</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="px-5 border-t border-gray-200 pt-4">
        <div className="font-bold text-base">Transaction details</div>
        <div className="mt-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <User className="h-4 w-4 text-[#0b1438]" />
            <span className="text-sm">To</span>
          </div>
          <CopyIcon className="h-4 w-4 text-[#0b1438]" />
        </div>
        <div className="mt-2 text-sm font-semibold">{data.recipient}</div>
        <div className="text-xs text-muted-foreground break-all">{data.toAddress}</div>
        {data.note && (
          <div className="mt-4 text-sm font-semibold text-[#0b1438] pb-5">
            Note: {data.note}
          </div>
        )}
      </div>
    </div>
  );

  const cashAppScreen = (
    <div className="bg-black text-white mx-auto" style={{ maxWidth: 420 }}>
      <div className="px-6 pt-6">
        <X className="h-5 w-5 text-white" />
      </div>
      <div className="px-6 pt-5">
        <div className="text-[26px] font-bold leading-tight">{data.title}</div>
        <div className="text-xs text-white/60 mt-1">{data.date}</div>
      </div>
      <div className="px-6 pt-6">
        <div className="text-[44px] font-light leading-none">${data.amount}</div>
        <div className="text-base text-white/70 mt-1">{data.btc} {data.token}</div>
      </div>
      <div className="mx-6 mt-6 border-t border-border" />
      <div className="px-6 pt-5">
        <div className="text-lg font-bold">Exchange rate and fees</div>
        <div className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between text-white/70"><span>Transfer amount:</span><span className="text-white">${data.amount}</span></div>
          <div className="flex justify-between text-white/70"><span>Fees:</span><span className="text-white">${data.fees}</span></div>
          <div className="flex justify-between text-white/70"><span>Total:</span><span className="text-white">${data.total} ({data.btc}{data.token})</span></div>
        </div>
      </div>
      <div className="mx-6 mt-6 border-t border-border" />
      <div className="px-6 pt-5 pb-8">
        <div className="text-lg font-bold">Transaction details</div>
        <div className="mt-4 flex items-start gap-2">
          {data.status === 'complete' ? (
            <Check className="h-4 w-4 text-white mt-0.5" />
          ) : (
            <div className="h-3 w-3 rounded-full bg-amber-400 mt-1" />
          )}
          <div>
            <div className="font-semibold text-sm">
              {data.status === 'complete' ? 'Complete' : data.status === 'processing' ? 'Processing' : 'Submitted'}
            </div>
            <div className="text-xs text-white/60">
              {data.status === 'complete' ? 'Payment sent successfully' : 'Awaiting confirmation'}
            </div>
          </div>
        </div>
        <div className="mt-5">
          <div className="text-sm font-semibold">To</div>
          <div className="text-xs text-white/70 break-all mt-1">{data.toAddress}</div>
        </div>
        <div className="mt-4">
          <div className="text-sm font-semibold">Transaction type</div>
        </div>
      </div>
    </div>
  );

  const meta = PLATFORM_META[data.platform];

  // Generic bank-style tracking (light, brand-colored header + status timeline)
  const bankScreen = (
    <div className="bg-white text-[#0b1438] mx-auto overflow-hidden" style={{ maxWidth: 420 }}>
      <div className="px-5 py-4 flex items-center justify-between" style={{ background: meta.brand, color: '#fff' }}>
        <div className="flex items-center gap-2">
          <X className="h-5 w-5" />
          <div className="font-bold tracking-wide">{meta.name}</div>
        </div>
        <div className="text-xs opacity-80">{data.date}</div>
      </div>
      <div className="px-5 pt-5">
        <div className="text-xs uppercase tracking-widest text-muted-foreground">{data.title}</div>
        <div className="mt-2 text-[36px] font-bold leading-none" style={{ color: meta.fg }}>${data.amount}</div>
        <div className="text-sm text-muted-foreground mt-1">to {data.recipient}</div>
      </div>
      <div className="mx-5 mt-5 rounded-xl bg-gray-50 border border-gray-200 p-4">
        <div className="font-bold text-sm mb-3" style={{ color: meta.fg }}>Transfer status</div>
        {steps.map((s, i) => {
          const done = i <= activeIdx;
          const isLast = i === steps.length - 1;
          return (
            <div key={s.key} className="flex gap-3">
              <div className="flex flex-col items-center">
                <div className="h-3 w-3 rounded-full" style={{ background: done ? meta.brand : '#d1d5db' }} />
                {!isLast && <div className="w-px flex-1" style={{ background: done && i < activeIdx ? meta.brand : '#e5e7eb', minHeight: 32 }} />}
              </div>
              <div className="pb-4 -mt-1">
                <div className={`font-bold text-sm ${done ? '' : 'text-muted-foreground'}`} style={done ? { color: meta.fg } : undefined}>{s.label}</div>
                {s.sub && <div className="text-xs text-muted-foreground">{s.sub}</div>}
              </div>
            </div>
          );
        })}
      </div>
      <div className="px-5 pt-4">
        <div className="font-bold text-sm" style={{ color: meta.fg }}>Transaction details</div>
        <div className="mt-2 flex justify-between text-sm border-b border-gray-100 py-2"><span className="text-muted-foreground">Amount</span><span className="font-semibold">${data.amount}</span></div>
        <div className="flex justify-between text-sm border-b border-gray-100 py-2"><span className="text-muted-foreground">Fees</span><span className="font-semibold">${data.fees}</span></div>
        <div className="flex justify-between text-sm border-b border-gray-100 py-2"><span className="text-muted-foreground">Total</span><span className="font-semibold">${data.total}</span></div>
        <div className="flex justify-between text-sm py-2"><span className="text-muted-foreground">Recipient</span><span className="font-semibold">{data.recipient}</span></div>
      </div>
      {data.note && (
        <div className="mx-5 my-4 rounded-lg p-3 text-xs" style={{ background: `${meta.brand}11`, color: meta.fg }}>
          <span className="font-bold">Note:</span> {data.note}
        </div>
      )}
      <div className="h-4" />
    </div>
  );

  // Generic exchange-style tracking (dark with brand accent + progress pill)
  const exchangeScreen = (
    <div className="mx-auto overflow-hidden" style={{ maxWidth: 420, background: meta.bg, color: meta.fg }}>
      <div className="px-5 pt-5 flex items-center justify-between">
        <X className="h-5 w-5" style={{ color: meta.fg }} />
        <div className="text-xs opacity-60">{data.date}</div>
      </div>
      <div className="px-5 pt-4">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-full flex items-center justify-center font-bold text-white" style={{ background: meta.brand }}>
            {meta.name.slice(0,1)}
          </div>
          <div>
            <div className="text-xs opacity-60">{meta.name}</div>
            <div className="font-bold">{data.title}</div>
          </div>
        </div>
        <div className="mt-5 text-[42px] font-bold leading-none">${data.amount}</div>
        <div className="text-sm opacity-70 mt-1">{data.btc} {data.token}</div>
      </div>
      <div className="mx-5 mt-5 rounded-2xl p-4" style={{ background: 'rgba(255,255,255,0.05)' }}>
        <div className="flex items-center justify-between mb-3">
          <div className="font-bold text-sm">Status</div>
          <div className="text-[11px] font-bold px-2 py-0.5 rounded-full" style={{ background: meta.brand, color: '#fff' }}>
            {data.status.toUpperCase()}
          </div>
        </div>
        <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.1)' }}>
          <div className="h-full rounded-full" style={{ background: meta.brand, width: `${((activeIdx + 1) / steps.length) * 100}%` }} />
        </div>
        <div className="mt-4 space-y-3">
          {steps.map((s, i) => {
            const done = i <= activeIdx;
            return (
              <div key={s.key} className="flex items-center gap-3">
                <div className="h-5 w-5 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: done ? meta.brand : 'rgba(255,255,255,0.1)' }}>
                  {done && <Check className="h-3 w-3 text-white" />}
                </div>
                <div className="flex-1">
                  <div className={`text-sm font-semibold ${done ? '' : 'opacity-50'}`}>{s.label}</div>
                  {s.sub && <div className="text-[11px] opacity-60">{s.sub}</div>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="px-5 pt-5 pb-6 text-sm space-y-2">
        <div className="flex justify-between opacity-70"><span>Transfer amount</span><span style={{ color: meta.fg }}>${data.amount}</span></div>
        <div className="flex justify-between opacity-70"><span>Fees</span><span style={{ color: meta.fg }}>${data.fees}</span></div>
        <div className="flex justify-between opacity-70"><span>Total</span><span style={{ color: meta.fg }}>${data.total}</span></div>
        <div className="pt-3 border-t border-border">
          <div className="text-xs opacity-60">Recipient</div>
          <div className="font-semibold">{data.recipient}</div>
          <div className="text-xs opacity-60 break-all mt-1">{data.toAddress}</div>
        </div>
        {data.note && <div className="text-xs opacity-70 mt-3 pt-3 border-t border-border">Note: {data.note}</div>}
      </div>
    </div>
  );

  // Generic wallet-style tracking (block-explorer feel)
  const walletScreen = (
    <div className="mx-auto overflow-hidden font-mono" style={{ maxWidth: 420, background: meta.bg, color: meta.fg }}>
      <div className="px-5 pt-5 flex items-center justify-between">
        <X className="h-5 w-5" />
        <div className="text-[10px] uppercase tracking-widest opacity-60">{meta.name}</div>
      </div>
      <div className="px-5 pt-6 text-center">
        <div className="mx-auto h-14 w-14 rounded-full flex items-center justify-center" style={{ background: `${meta.brand}22`, border: `2px solid ${meta.brand}` }}>
          {data.status === 'complete'
            ? <Check className="h-7 w-7" style={{ color: meta.brand }} />
            : <div className="h-3 w-3 rounded-full animate-pulse" style={{ background: meta.brand }} />}
        </div>
        <div className="mt-3 text-xs uppercase tracking-widest opacity-60">{data.status === 'complete' ? 'Confirmed' : 'Pending'}</div>
        <div className="mt-2 text-[34px] font-bold leading-none" style={{ fontFamily: 'sans-serif' }}>{data.btc} {data.token}</div>
        <div className="text-sm opacity-60 mt-1">≈ ${data.amount}</div>
      </div>
      <div className="mx-5 mt-6 rounded-xl p-4" style={{ background: 'rgba(255,255,255,0.04)' }}>
        {steps.map((s, i) => {
          const done = i <= activeIdx;
          const isLast = i === steps.length - 1;
          return (
            <div key={s.key} className="flex gap-3">
              <div className="flex flex-col items-center">
                <div className="h-2.5 w-2.5 rounded-full" style={{ background: done ? meta.brand : 'rgba(255,255,255,0.2)' }} />
                {!isLast && <div className="w-px flex-1" style={{ background: 'rgba(255,255,255,0.15)', minHeight: 28 }} />}
              </div>
              <div className="pb-3 -mt-1" style={{ fontFamily: 'sans-serif' }}>
                <div className={`text-xs font-bold ${done ? '' : 'opacity-50'}`}>{s.label}</div>
                {s.sub && <div className="text-[10px] opacity-60">{s.sub}</div>}
              </div>
            </div>
          );
        })}
      </div>
      <div className="px-5 pt-5 pb-6 text-[11px] space-y-3" style={{ fontFamily: 'sans-serif' }}>
        <div>
          <div className="opacity-60 uppercase tracking-widest text-[10px]">To</div>
          <div className="break-all mt-1">{data.toAddress}</div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><div className="opacity-60 uppercase tracking-widest text-[10px]">Fee</div><div className="mt-1">${data.fees}</div></div>
          <div><div className="opacity-60 uppercase tracking-widest text-[10px]">Total</div><div className="mt-1">${data.total}</div></div>
        </div>
        <div><div className="opacity-60 uppercase tracking-widest text-[10px]">Date</div><div className="mt-1">{data.date}</div></div>
        {data.note && <div className="pt-3 border-t border-border opacity-80">Note: {data.note}</div>}
      </div>
    </div>
  );

  const screen =
    meta.kind === 'paypal' ? paypalScreen :
    meta.kind === 'cashapp' ? cashAppScreen :
    meta.kind === 'bank' ? bankScreen :
    meta.kind === 'wallet' ? walletScreen :
    exchangeScreen;
  const frameBg = meta.bg;

  return (
    <div className="relative">
      <div ref={ref}>
        {data.displayFormat === 'mobile' ? (
          <PhoneFrame os={data.os} time={data.statusBarTime} battery={data.battery} innerBg={frameBg}>
            <div style={{ background: frameBg }}>{screen}</div>
          </PhoneFrame>
        ) : (
          <div style={{ background: frameBg }} className="rounded-2xl overflow-hidden">{screen}</div>
        )}
      </div>
      <Button onClick={copy} className="absolute top-2 right-2 bg-foreground/70 hover:bg-foreground text-background p-2 rounded-full" size="sm"><Copy className="h-4 w-4" /></Button>
      <Button onClick={() => onDelete(data.id)} className="absolute top-2 right-14 bg-red-600/80 hover:bg-red-500 text-white p-2 rounded-full" size="sm"><Trash2 className="h-4 w-4" /></Button>
    </div>
  );
};

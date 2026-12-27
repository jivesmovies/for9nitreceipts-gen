import React, { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Copy, Trash2, Plus, ArrowDownLeft, ArrowUpRight, Eye, EyeOff, Search, Download, Menu } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import html2canvas from 'html2canvas';
import { PhoneFrame } from './PhoneFrame';
import { PLATFORM_OPTIONS, partitionPlatformOptions } from '@/lib/platform-access';
import { usePlatformAccess } from '@/hooks/usePlatformAccess';
import { PlatformSelect } from './PlatformSelect';
import { ActivityImageInput, CashAppActivity, type ActivityRow } from './CashAppActivity';

type Platform =
  | 'bitcoin' | 'cashapp' | 'coinbase' | 'crypto.com' | 'paypal'
  | 'wellsfargo' | 'bofa' | 'chase' | 'revolut'
  | 'binance' | 'bybit' | 'bitget'
  | 'metamask' | 'trustwallet';

const PLATFORM_NAMES: Record<Platform, string> = {
  bitcoin: 'Bitcoin Wallet', cashapp: 'Cash App', coinbase: 'Coinbase',
  'crypto.com': 'Crypto.com', paypal: 'PayPal',
  wellsfargo: 'Wells Fargo', bofa: 'Bank of America', chase: 'Chase Bank', revolut: 'Revolut',
  binance: 'Binance', bybit: 'Bybit', bitget: 'Bitget',
  metamask: 'MetaMask', trustwallet: 'Trust Wallet',
};

const PLATFORM_COLOR: Record<Platform, { bg: string; brand: string; text: string }> = {
  bitcoin: { bg: '#0b1220', brand: '#f7931a', text: '#ffffff' },
  cashapp: { bg: '#000000', brand: '#00D632', text: '#ffffff' },
  coinbase: { bg: '#0a1437', brand: '#1652F0', text: '#ffffff' },
  'crypto.com': { bg: '#0B1426', brand: '#103F68', text: '#ffffff' },
  paypal: { bg: '#ffffff', brand: '#0070BA', text: '#0b1438' },
  wellsfargo: { bg: '#3a0a0a', brand: '#D71E2B', text: '#ffffff' },
  bofa: { bg: '#012169', brand: '#E31837', text: '#ffffff' },
  chase: { bg: '#0a2540', brand: '#117ACA', text: '#ffffff' },
  revolut: { bg: '#0a0a1a', brand: '#0666EB', text: '#ffffff' },
  binance: { bg: '#0b0b0b', brand: '#F0B90B', text: '#ffffff' },
  bybit: { bg: '#0b0b0b', brand: '#F7A600', text: '#ffffff' },
  bitget: { bg: '#001a1c', brand: '#00CED1', text: '#ffffff' },
  metamask: { bg: '#1a0a00', brand: '#F6851B', text: '#ffffff' },
  trustwallet: { bg: '#001a3d', brand: '#3375BB', text: '#ffffff' },
};

const inputCls = 'mt-1';
const triggerCls = 'mt-1';
const selectContentCls = '';

/* ============================================================
   ACCOUNT BALANCE GENERATOR
   ============================================================ */
interface BalanceData {
  id: string;
  platform: Platform;
  holder: string;
  balance: string;
  currency: string;
  subBalance: string;
  displayFormat: 'desktop' | 'mobile';
  os: 'iphone' | 'android';
  statusBarTime: string;
  battery: number;
}

export const BalanceGenerator: React.FC<{ beforeGenerate?: (platform?: string) => Promise<boolean> }> = ({ beforeGenerate }) => {
  const { toast } = useToast();
  const [platform, setPlatform] = useState<Platform>('cashapp');
  const [holder, setHolder] = useState('John Doe');
  const [balance, setBalance] = useState('12,480.55');
  const [currency, setCurrency] = useState('USD');
  const [subBalance, setSubBalance] = useState('Available balance');
  const [displayFormat, setDisplayFormat] = useState<'desktop' | 'mobile'>('mobile');
  const [os, setOs] = useState<'iphone' | 'android'>('iphone');
  const [statusBarTime, setStatusBarTime] = useState('9:41');
  const [battery, setBattery] = useState(82);
  const [items, setItems] = useState<BalanceData[]>([]);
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
      platform, holder, balance, currency, subBalance, displayFormat, os, statusBarTime, battery,
    }, ...items]);
  };

  return (
    <Card className="border-0 bg-card">
      <CardHeader><CardTitle>Balance Details</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <PlatformSelect value={platform} onValueChange={v => setPlatform(v as Platform)} allowed={allowed} loading={accessLoading} triggerClassName={triggerCls} contentClassName={selectContentCls} />

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label className="text-muted-foreground">Account holder</Label>
            <Input value={holder} onChange={e => setHolder(e.target.value)} className={inputCls} />
          </div>
          <div>
            <Label className="text-muted-foreground">Currency / Symbol</Label>
            <Input value={currency} onChange={e => setCurrency(e.target.value)} className={inputCls} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label className="text-muted-foreground">Balance amount</Label>
            <Input value={balance} onChange={e => setBalance(e.target.value)} className={inputCls} />
          </div>
          <div>
            <Label className="text-muted-foreground">Sub label</Label>
            <Input value={subBalance} onChange={e => setSubBalance(e.target.value)} className={inputCls} />
          </div>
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
          Generate Balance Screen
        </Button>

        <div className="space-y-6 pt-4">
          {items.map(it => (
            <BalanceCard key={it.id} data={it} onDelete={(id) => setItems(items.filter(x => x.id !== id))} />
          ))}
        </div>
      </CardContent>
    </Card>
  );
};

const BalanceCard: React.FC<{ data: BalanceData; onDelete: (id: string) => void }> = ({ data, onDelete }) => {
  const ref = useRef<HTMLDivElement>(null);
  const { toast } = useToast();
  const [hidden, setHidden] = useState(false);
  const c = PLATFORM_COLOR[data.platform];

  const copy = async () => {
    if (!ref.current) return;
    try {
      const canvas = await html2canvas(ref.current, { backgroundColor: c.bg, scale: 2, useCORS: true });
      canvas.toBlob(async b => {
        if (b) {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]);
          toast({ title: 'Balance copied!' });
        }
      }, 'image/png');
    } catch {
      toast({ title: 'Copy failed', variant: 'destructive' });
    }
  };

  const cashAppScreen = (
    <div className="rounded-2xl overflow-hidden max-w-sm mx-auto text-white relative"
         style={{ background: 'linear-gradient(180deg,#0b3b1f 0%, #16632e 35%, #1f7a3a 55%, #f4f5f7 55%, #f4f5f7 100%)' }}>
      <div className="px-5 pt-6 pb-4 flex items-center justify-between">
        <div className="text-3xl font-bold tracking-tight">Money</div>
        <div className="flex items-center gap-3">
          <Search className="h-5 w-5 opacity-90" />
          <div className="h-8 w-8 rounded-full flex items-center justify-center text-white font-bold text-sm" style={{ background: c.brand }}>
            {(data.holder || 'A').slice(0,1).toUpperCase()}
          </div>
        </div>
      </div>
      <div className="mx-5 mt-1 h-20 rounded-t-2xl relative overflow-hidden"
           style={{ background: 'linear-gradient(135deg,#0a5fa8 0%, #1f9a4a 60%, #6ee08a 100%)' }}>
        <div className="absolute inset-0 opacity-30"
             style={{ background: 'repeating-linear-gradient(135deg, transparent 0 14px, rgba(255,255,255,.12) 14px 15px)' }} />
        <div className="absolute top-3 left-4 flex items-center gap-2 text-xs">
          <div className="h-4 w-6 rounded-sm bg-black/30" />
          <span className="opacity-90">•• 1286</span>
        </div>
      </div>
      <div className="bg-[#f4f5f7] rounded-t-3xl -mt-3 pt-5 px-5 pb-5 text-black">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <span>Cash balance</span>
          <span className="text-muted-foreground">•• 4465</span>
          <span className="text-muted-foreground">›</span>
        </div>
        <div className="mt-2 flex items-center gap-3">
          <div className="text-[56px] leading-none font-extrabold tracking-tight">
            {hidden ? '••••••' : `$${data.balance}`}
          </div>
          <button onClick={() => setHidden(!hidden)} className="text-muted-foreground">
            {hidden ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
          </button>
        </div>
        <div className="mt-1 text-xs text-muted-foreground">{data.holder}</div>

        <div className="mt-6 grid grid-cols-2 gap-3">
          <div className="bg-white rounded-full py-4 text-center font-bold text-black shadow-sm">Add money</div>
          <div className="bg-white rounded-full py-4 text-center font-bold text-black shadow-sm">Withdraw</div>
        </div>

        <div className="mt-3 bg-white rounded-2xl px-4 py-3 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="h-5 w-3 rounded border-2" style={{ borderColor: c.brand }} />
              <span className="font-bold text-sm">Green status</span>
            </div>
            <span className="text-sm font-semibold">$500 away</span>
          </div>
          <div className="mt-2 h-1 rounded-full bg-gray-200"><div className="h-1 rounded-full w-2/3" style={{ background: c.brand }} /></div>
        </div>

        <div className="mt-3 bg-white rounded-2xl px-4 py-4 shadow-sm">
          <div className="text-sm font-bold">{data.subBalance || 'Pools'}</div>
        </div>
      </div>
    </div>
  );

  const defaultScreen = (
    <div style={{ background: c.bg, color: c.text }} className="rounded-2xl overflow-hidden max-w-sm mx-auto">
      <div className="px-6 pt-6 pb-3 flex items-center justify-between">
        <div className="text-sm font-semibold opacity-80">{PLATFORM_NAMES[data.platform]}</div>
        <div className="h-8 w-8 rounded-full flex items-center justify-center text-white font-bold" style={{ background: c.brand }}>
          {(data.holder || 'A').slice(0, 1).toUpperCase()}
        </div>
      </div>
      <div className="px-6 pb-8 pt-4 text-center">
        <div className="text-xs uppercase tracking-widest opacity-60">{data.subBalance}</div>
        <div className="mt-3 flex items-center justify-center gap-3">
          <div className="text-5xl font-extrabold tracking-tight">
            {hidden ? '••••••' : `${data.currency === 'USD' ? '$' : ''}${data.balance}${data.currency !== 'USD' ? ` ${data.currency}` : ''}`}
          </div>
          <button onClick={() => setHidden(!hidden)} className="opacity-60">
            {hidden ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
          </button>
        </div>
        <div className="mt-2 text-xs opacity-60">{data.holder}</div>
      </div>
      <div className="px-6 pb-6 grid grid-cols-3 gap-3">
        {['Send', 'Receive', 'Top up'].map(a => (
          <div key={a} className="rounded-xl py-3 text-center text-sm font-semibold" style={{ background: `${c.brand}22`, color: c.brand }}>{a}</div>
        ))}
      </div>
    </div>
  );

  const paypalMobileScreen = (
    <div className="bg-white rounded-2xl overflow-hidden max-w-sm mx-auto text-[#0b1438]">
      <div className="px-5 pt-5 pb-3 flex items-center justify-between">
        <Menu className="h-6 w-6 text-[#0b1438]" />
        <div className="flex items-center gap-4">
          <div className="h-6 w-6 grid grid-cols-2 gap-0.5">
            {[0,1,2,3].map(i => <div key={i} className="bg-[#0b1438] rounded-sm" />)}
          </div>
          <div className="h-7 w-7 rounded-full border border-[#0b1438]/30 flex items-center justify-center text-xs font-bold">{(data.holder||'A').slice(0,1).toUpperCase()}</div>
        </div>
      </div>
      <div className="px-5 pb-2"><div className="text-[28px] font-bold tracking-tight">Accounts</div></div>
      <div className="px-5">
        <div className="border border-gray-200 rounded-xl px-4 py-4 flex items-center justify-between">
          <div className="text-[15px] text-[#0b1438]">Add banks and cards</div>
          <Plus className="h-5 w-5 text-[#0b1438]" />
        </div>
      </div>
      <div className="mx-5 mt-5 rounded-2xl bg-[#f5f6f8] px-5 py-5">
        <div className="text-xs text-muted-foreground">PayPal balance</div>
        <div className="mt-2 flex items-center gap-3">
          <div className="text-[38px] font-bold tracking-tight leading-none">
            {hidden ? '••••••' : `$${data.balance}`}
          </div>
          <button onClick={() => setHidden(!hidden)} className="text-muted-foreground">
            {hidden ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
          </button>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-full border border-[#0b1438]/20 py-3 text-center font-semibold text-sm">Transfer</div>
          <div className="rounded-full py-3 text-center font-semibold text-sm text-white" style={{ background: '#0b1438' }}>Add Money</div>
        </div>
      </div>
      <div className="mx-5 my-3 rounded-2xl px-4 py-3 flex items-center justify-between" style={{ background: '#003087' }}>
        <div className="text-white font-bold text-sm">PayPal Credit</div>
        <div className="text-white text-xs font-semibold">Pay in 3 ›</div>
      </div>
      <div className="h-4" />
    </div>
  );

  const paypalDesktopScreen = (
    <div className="bg-[#faf8f5] rounded-2xl overflow-hidden mx-auto text-[#0b1438]" style={{ maxWidth: 760 }}>
      <div className="bg-white px-6 py-3 flex items-center gap-5 border-b border-gray-200 text-xs">
        <div className="flex items-center gap-1.5">
          <div className="h-5 w-5 rounded-full flex items-center justify-center text-white font-bold text-[10px]" style={{ background: '#003087' }}>P</div>
          <div className="font-bold text-[#003087] text-sm">PayPal</div>
        </div>
        {['Dashboard','Finances','Send and Request','Deals','Wallet','Activity','Help'].map((t,i) => (
          <div key={t} className={i===0 ? 'font-bold text-[#0070BA] border-b-2 border-[#0070BA] pb-2.5 -mb-2.5' : 'text-gray-600'}>{t}</div>
        ))}
        <div className="ml-auto text-[10px] font-bold text-muted-foreground">LOG OUT</div>
      </div>
      <div className="grid grid-cols-3 gap-4 p-5">
        <div className="col-span-2 bg-white rounded-xl p-5 shadow-sm">
          <div className="text-sm text-gray-600">PayPal balance</div>
          <div className="mt-2 flex items-center gap-2">
            <div className="text-[38px] font-bold tracking-tight leading-none">
              {hidden ? '••••••' : `$${data.balance}`}
            </div>
            <button onClick={() => setHidden(!hidden)} className="text-muted-foreground">
              {hidden ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          </div>
          <div className="mt-1 text-xs text-muted-foreground">{data.holder} • {data.currency}</div>
          <button className="mt-4 px-4 py-2 rounded-full text-white text-sm font-semibold" style={{ background: '#0070BA' }}>Transfer Money</button>
          <div className="mt-5 border-t border-gray-100 pt-4">
            <div className="text-xs font-semibold text-gray-700 mb-2">Recent activity</div>
            <div className="flex items-center gap-3">
              <div className="h-8 w-8 rounded-full bg-gray-200" />
              <div className="flex-1 text-xs">
                <div className="font-semibold">Daniel Lewis's Test Store</div>
                <div className="text-muted-foreground">Payment received</div>
              </div>
              <div className="text-xs font-semibold">+$1.96</div>
            </div>
          </div>
        </div>
        <div className="space-y-4">
          <div className="bg-white rounded-xl p-4 shadow-sm">
            <div className="text-xs font-semibold mb-3">Send again</div>
            <div className="flex gap-3">
              <div className="h-10 w-10 rounded-full bg-[#0070BA]/10 flex items-center justify-center text-[#0070BA] font-bold text-sm">D</div>
              <div className="h-10 w-10 rounded-full bg-gray-100 flex items-center justify-center"><Search className="h-4 w-4 text-muted-foreground" /></div>
            </div>
          </div>
          <div className="bg-white rounded-xl p-4 shadow-sm">
            <div className="text-xs font-semibold mb-2">Banks and cards</div>
            <div className="text-[11px] text-gray-600 leading-tight">CREDIT UNION 1<br/>The Bank Card Platinum Rewards</div>
          </div>
        </div>
      </div>
    </div>
  );

  const screen = data.platform === 'cashapp' ? cashAppScreen
    : data.platform === 'paypal' ? (data.displayFormat === 'desktop' ? paypalDesktopScreen : paypalMobileScreen)
    : defaultScreen;
  const frameBg = data.platform === 'cashapp' ? '#0b3b1f'
    : data.platform === 'paypal' ? '#ffffff'
    : c.bg;

  return (
    <div className="relative">
      <div ref={ref}>
        {data.displayFormat === 'mobile' ? (
          <PhoneFrame os={data.os} time={data.statusBarTime} battery={data.battery} innerBg={frameBg}>
            <div style={{ background: frameBg }}>{screen}</div>
          </PhoneFrame>
        ) : screen}
      </div>
      <Button onClick={copy} className="absolute top-2 right-2 bg-foreground/70 hover:bg-foreground text-background p-2 rounded-full" size="sm"><Copy className="h-4 w-4" /></Button>
      <Button onClick={() => onDelete(data.id)} className="absolute top-2 right-14 bg-red-600/80 hover:bg-red-500 text-white p-2 rounded-full" size="sm"><Trash2 className="h-4 w-4" /></Button>
    </div>
  );
};

/* ============================================================
   TRANSACTION HISTORY GENERATOR
   ============================================================ */
type HistoryRow = ActivityRow;

interface HistoryData {
  id: string;
  platform: Platform;
  title: string;
  rows: HistoryRow[];
  logo?: string;
  profilePhoto?: string;
  displayFormat: 'desktop' | 'mobile';
  os: 'iphone' | 'android';
  statusBarTime: string;
  battery: number;
  currency: string;
}

const DEFAULT_ROWS: HistoryRow[] = [
  { id: '1', kind: 'in',  name: 'Sarah Johnson', note: 'Cashout',   amount: '250.00', date: 'Today, 2:14 PM' },
  { id: '2', kind: 'out', name: 'Starbucks',     note: 'Coffee',    amount: '7.45',   date: 'Today, 9:02 AM' },
  { id: '3', kind: 'in',  name: 'Mike Williams', note: 'Rent split',amount: '600.00', date: 'Yesterday' },
  { id: '4', kind: 'out', name: 'Amazon',        note: 'Order #4421',amount: '128.99',date: 'May 24' },
];

/** Small field name shown above a transaction input on narrow screens. */
const FieldHint: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-muted-foreground md:hidden">
    {children}
  </span>
);


export const HistoryGenerator: React.FC<{ beforeGenerate?: (platform?: string) => Promise<boolean> }> = ({ beforeGenerate }) => {
  const [platform, setPlatform] = useState<Platform>('cashapp');
  const [title, setTitle] = useState('Activity');
  const [rows, setRows] = useState<HistoryRow[]>(DEFAULT_ROWS);
  const [logo, setLogo] = useState('');
  const [profilePhoto, setProfilePhoto] = useState('');
  const [displayFormat, setDisplayFormat] = useState<'desktop' | 'mobile'>('mobile');
  const [os, setOs] = useState<'iphone' | 'android'>('iphone');
  const [statusBarTime, setStatusBarTime] = useState('9:41');
  const [battery, setBattery] = useState(82);
  const [currency, setCurrency] = useState('USD');
  const [items, setItems] = useState<HistoryData[]>([]);
  const { allowed, loading: accessLoading } = usePlatformAccess();

  // Never open on a platform the user cannot generate.
  useEffect(() => {
    if (accessLoading) return;
    const first = partitionPlatformOptions(PLATFORM_OPTIONS, allowed).available[0];
    if (first && !allowed.includes(platform)) setPlatform(first.id as Platform);
  }, [accessLoading, allowed]); // eslint-disable-line react-hooks/exhaustive-deps



  const updateRow = (id: string, patch: Partial<HistoryRow>) =>
    setRows(rows.map(r => r.id === id ? { ...r, ...patch } : r));
  const addRow = () => setRows([...rows, {
    id: Math.random().toString(36).slice(2,9), kind: 'in', name: 'Name', note: '', amount: '0.00', date: 'Today',
  }]);
  const removeRow = (id: string) => setRows(rows.filter(r => r.id !== id));

  const generate = async () => {
    if (beforeGenerate) {
      const ok = await beforeGenerate(platform);
      if (!ok) return;
    }
    setItems([{
      id: Math.random().toString(36).slice(2,9),
      platform, title, rows: [...rows], logo, profilePhoto, displayFormat, os, statusBarTime, battery, currency,
    }, ...items]);
  };

  return (
    <Card className="border-0 bg-card">
      <CardHeader><CardTitle>Transaction History</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <PlatformSelect value={platform} onValueChange={v => setPlatform(v as Platform)} allowed={allowed} loading={accessLoading} triggerClassName={triggerCls} contentClassName={selectContentCls} />

          <div>
            <Label className="text-muted-foreground">List title</Label>
            <Input value={title} onChange={e => setTitle(e.target.value)} className={inputCls} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label className="text-muted-foreground">Currency / Symbol</Label>
            <Input value={currency} onChange={e => setCurrency(e.target.value)} className={inputCls} />
          </div>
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
        </div>

        {displayFormat === 'mobile' && (
          <div className="grid grid-cols-3 gap-3">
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
            <div>
              <Label className="text-muted-foreground">Time</Label>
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

        {platform === 'cashapp' && <div className="grid gap-4 sm:grid-cols-2 border-t border-border pt-4">
          <ActivityImageInput label="Cash App logo" value={logo} onChange={setLogo} />
          <ActivityImageInput label="Profile picture" value={profilePhoto} onChange={setProfilePhoto} />
        </div>}

        <div className="space-y-3 pt-2">
          <div className="flex items-start justify-between gap-3">
            <div>
              <Label className="text-muted-foreground">Transactions ({rows.length})</Label>
              <p className="mt-1 text-xs text-muted-foreground">
                Each row becomes one line on the generated screen — pick In or Out, then the person or merchant,
                a short note, the amount and the date you want shown.
              </p>
            </div>
            <Button onClick={addRow} size="sm" variant="outline" className="shrink-0 bg-transparent border-cyan-400/40 text-cyan-700 hover:bg-cyan-500/10">
              <Plus className="h-4 w-4 mr-1" /> Add
            </Button>
          </div>

          <div className="hidden md:grid grid-cols-12 gap-2 px-3 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            <div className="col-span-2">Type</div>
            <div className="col-span-3">Name</div>
            <div className="col-span-3">Note</div>
            <div className="col-span-2">Amount</div>
            <div className="col-span-2">Date</div>
          </div>

          {rows.length === 0 && (
            <p className="rounded-lg border border-dashed border-border bg-muted/30 px-3 py-4 text-center text-xs text-muted-foreground">
              No transactions yet — tap Add to create the first one.
            </p>
          )}

          {rows.map(r => (
            <div key={r.id} className="grid grid-cols-12 gap-2 items-end py-4 border-b border-border">
              <div className="col-span-6 md:col-span-2">
                <FieldHint>Type</FieldHint>
                <Select value={r.kind} onValueChange={(v: any) => updateRow(r.id, { kind: v })}>
                  <SelectTrigger className="bg-card h-9"><SelectValue /></SelectTrigger>
                  <SelectContent className={selectContentCls}>
                    <SelectItem value="in">+ In</SelectItem>
                    <SelectItem value="out">− Out</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="col-span-6 md:col-span-3">
                <FieldHint>Name</FieldHint>
                <Input className="bg-card h-9" value={r.name} placeholder="e.g. Sarah Johnson" onChange={e => updateRow(r.id, { name: e.target.value })} />
              </div>
              <div className="col-span-6 md:col-span-3">
                <FieldHint>Note</FieldHint>
                <Input className="bg-card h-9" value={r.note} placeholder="e.g. Cashout" onChange={e => updateRow(r.id, { note: e.target.value })} />
              </div>
              <div className="col-span-6 md:col-span-2">
                <FieldHint>Amount</FieldHint>
                <Input className="bg-card h-9" value={r.amount} placeholder="e.g. 250.00" onChange={e => updateRow(r.id, { amount: e.target.value })} />
              </div>
              <div className="col-span-6 md:col-span-2">
                <FieldHint>Date</FieldHint>
                <Input className="bg-card h-9" value={r.date} placeholder="e.g. Today, 2:14 PM" onChange={e => updateRow(r.id, { date: e.target.value })} />
              </div>
              {platform === 'cashapp' && <div className="col-span-12 grid gap-3 sm:grid-cols-3 pt-2">
                <div><Label>Status</Label><Select value={r.status || 'completed'} onValueChange={v => updateRow(r.id, { status: v as ActivityRow['status'] })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="completed">Completed</SelectItem><SelectItem value="pending">Pending</SelectItem><SelectItem value="failed">Cancelled</SelectItem></SelectContent></Select></div>
                <div><Label>Activity type</Label><Select value={r.activityType || 'payment'} onValueChange={v => updateRow(r.id, { activityType: v as ActivityRow['activityType'] })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="payment">Payment</SelectItem><SelectItem value="bitcoin">Bitcoin</SelectItem><SelectItem value="add_money">Add money</SelectItem></SelectContent></Select></div>
                <ActivityImageInput label={`Sender photo — ${r.name}`} value={r.photo} onChange={photo => updateRow(r.id, { photo })} />
              </div>}
              <div className="col-span-12 flex justify-end"><Button variant="ghost" size="sm" aria-label={`Remove transaction ${r.name}`} onClick={() => removeRow(r.id)}><Trash2 className="h-4 w-4" /></Button></div>
            </div>
          ))}
        </div>

        <Button onClick={generate} className="w-full bg-cyan-400 hover:bg-cyan-500 text-white font-semibold py-3" size="lg">
          Generate History Screen
        </Button>

        <div className="space-y-6 pt-4">
          {items.map(it => (
            <HistoryCard key={it.id} data={it} onDelete={(id) => setItems(items.filter(x => x.id !== id))} />
          ))}
        </div>
      </CardContent>
    </Card>
  );
};

const HistoryCard: React.FC<{ data: HistoryData; onDelete: (id: string) => void }> = ({ data, onDelete }) => {
  const ref = useRef<HTMLDivElement>(null);
  const { toast } = useToast();
  const c = PLATFORM_COLOR[data.platform];
  const isLight = data.platform === 'paypal';
  const fg = isLight ? '#0b1438' : '#ffffff';
  const subFg = isLight ? '#5b6b8c' : '#94a3b8';
  const rowBg = isLight ? '#f3f4f6' : 'rgba(255,255,255,0.05)';
  const cur = data.currency === 'USD' ? '$' : '';

  const download = async () => {
    if (!ref.current) return;
    try {
      const canvas = await html2canvas(ref.current, { backgroundColor: null, scale: 2, useCORS: true });
      const link = document.createElement('a');
      link.download = `${data.platform}-sample-activity.png`; link.href = canvas.toDataURL('image/png'); link.click();
    } catch { toast({ title: 'Download failed', variant: 'destructive' }); }
  };

  const copy = async () => {
    if (!ref.current) return;
    try {
      const canvas = await html2canvas(ref.current, { backgroundColor: data.platform === 'cashapp' ? null : c.bg, scale: 2, useCORS: true });
      canvas.toBlob(async b => {
        if (b) {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]);
          toast({ title: 'History copied!' });
        }
      }, 'image/png');
    } catch {
      toast({ title: 'Copy failed', variant: 'destructive' });
    }
  };

  const cashAppScreen = <CashAppActivity title={data.title} rows={data.rows} logo={data.logo} profilePhoto={data.profilePhoto} currency={data.currency} os={data.os} />;

  const defaultScreen = (
    <div style={{ background: c.bg, color: fg }} className="rounded-2xl overflow-hidden max-w-sm mx-auto">
      <div className="px-5 pt-5 pb-3 flex items-center justify-between">
        <div className="text-lg font-bold">{data.title}</div>
        <div className="px-2 py-0.5 text-[10px] font-bold rounded-full" style={{ background: c.brand, color: '#fff' }}>
          {PLATFORM_NAMES[data.platform]}
        </div>
      </div>
      <div className="px-3 pb-5 space-y-2">
        {data.rows.map(r => (
          <div key={r.id} className="flex items-center gap-3 p-3 rounded-xl" style={{ background: rowBg }}>
            <div className="h-10 w-10 rounded-full flex items-center justify-center flex-shrink-0"
                 style={{ background: r.kind === 'in' ? '#10b98122' : '#ef444422', color: r.kind === 'in' ? '#10b981' : '#ef4444' }}>
              {r.kind === 'in' ? <ArrowDownLeft className="h-5 w-5" /> : <ArrowUpRight className="h-5 w-5" />}
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-sm truncate">{r.name}</div>
              <div className="text-xs truncate" style={{ color: subFg }}>{r.note || r.date}</div>
            </div>
            <div className="text-right">
              <div className="font-semibold text-sm" style={{ color: r.kind === 'in' ? '#10b981' : fg }}>
                {r.kind === 'in' ? '+' : '−'}{cur}{r.amount}
              </div>
              <div className="text-[10px]" style={{ color: subFg }}>{r.date}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const paypalNotifScreen = (
    <div className="rounded-2xl overflow-hidden max-w-sm mx-auto text-white relative"
         style={{ background: 'linear-gradient(180deg,#1a1a1a 0%,#0a0a0a 100%)' }}>
      <div className="absolute inset-0 opacity-40 pointer-events-none"
           style={{ background: 'radial-gradient(circle at 30% 20%, #2a2a2a 0%, transparent 60%), radial-gradient(circle at 80% 80%, #1a2a3a 0%, transparent 60%)' }} />
      <div className="relative px-4 pt-4 pb-3 flex items-center justify-between">
        <div className="text-white/90 font-semibold">PayPal</div>
        <div className="flex items-center gap-2">
          <div className="bg-white/15 backdrop-blur rounded-full px-3 py-1 text-xs flex items-center gap-1">
            <span>˅</span><span>Show less</span>
          </div>
          <div className="bg-white/15 backdrop-blur rounded-full h-6 w-6 flex items-center justify-center text-xs">×</div>
        </div>
      </div>
      <div className="relative px-3 pb-6 space-y-2">
        {data.rows.map(r => {
          const action = r.kind === 'in' ? 'received' : 'transferred';
          const dir = r.kind === 'in' ? 'from' : 'to';
          const subject = `You ${action} ${cur}${r.amount} ${data.currency} ${dir} ${r.name}`;
          const note = r.note ? `"${r.note}"` : '';
          return (
            <div key={r.id} className="flex items-start gap-3 px-3 py-3 rounded-2xl backdrop-blur"
                 style={{ background: 'rgba(50,50,50,0.65)' }}>
              <div className="h-10 w-10 rounded-[10px] flex items-center justify-center flex-shrink-0 relative" style={{ background: '#0070E0' }}>
                <svg viewBox="0 0 24 24" className="h-6 w-6 absolute" style={{ left: 4, top: 5 }}>
                  <path fill="#001C64" d="M7 2h6.5c3 0 5 1.7 4.5 4.7-.6 3.5-3 5.3-6.3 5.3H9.6c-.4 0-.8.3-.9.7L7.6 20H4.2L6.5 2.7c.05-.4.3-.7.5-.7z"/>
                </svg>
                <svg viewBox="0 0 24 24" className="h-6 w-6 absolute" style={{ left: 8, top: 8 }}>
                  <path fill="#ffffff" d="M7 2h6.5c3 0 5 1.7 4.5 4.7-.6 3.5-3 5.3-6.3 5.3H9.6c-.4 0-.8.3-.9.7L7.6 20H4.2L6.5 2.7c.05-.4.3-.7.5-.7z"/>
                </svg>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-semibold text-[13px] text-white">PayPal</div>
                  <div className="text-[11px] text-white/70 flex-shrink-0">{r.date}</div>
                </div>
                <div className="text-[13px] text-white/95 leading-snug">{subject}{note ? `: ${note}` : '.'}</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  const screen = data.platform === 'cashapp' ? cashAppScreen
    : data.platform === 'paypal' ? paypalNotifScreen
    : defaultScreen;
  const frameBg = data.platform === 'cashapp' ? 'hsl(var(--cashapp-paper))'
    : data.platform === 'paypal' ? '#0a0a0a'
    : c.bg;

  return (
    <div className="relative">
      <div ref={ref}>
        {data.displayFormat === 'mobile' ? (
          <PhoneFrame os={data.os} time={data.statusBarTime} battery={data.battery} innerBg={frameBg}>
            <div style={{ background: frameBg }}>{screen}</div>
          </PhoneFrame>
        ) : screen}
      </div>
      <div className="flex justify-center gap-2 pt-3">
        <Button onClick={copy} variant="outline" size="sm"><Copy className="h-4 w-4 mr-2" />Copy</Button>
        <Button onClick={download} variant="outline" size="sm"><Download className="h-4 w-4 mr-2" />Download</Button>
        <Button onClick={() => onDelete(data.id)} variant="ghost" size="sm"><Trash2 className="h-4 w-4 mr-2" />Delete</Button>
      </div>
    </div>
  );
};

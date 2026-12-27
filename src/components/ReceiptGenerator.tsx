import React, { useState, useRef, useMemo, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Bitcoin, Check, Clock, X, Copy, Trash2, Send, DollarSign, Coins, ArrowDownToLine, ArrowUpFromLine, Building2, FileText, ArrowLeft, HelpCircle, Download, ScanLine, ShieldCheck, ArrowRight } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import html2canvas from 'html2canvas';
import { PhoneFrame } from './PhoneFrame';
import { supabase } from '@/integrations/supabase/client';
import { PLATFORM_OPTIONS, partitionPlatformOptions } from '@/lib/platform-access';
import { usePlatformAccess } from '@/hooks/usePlatformAccess';
import { PlatformSelect } from './PlatformSelect';
import { CryptoComReceipt } from './CryptoComReceipt';
import { WellsFargoReceipt } from './WellsFargoReceipt';
import { ReceiptStatus, alignExportedReceiptStatuses } from './ReceiptStatus';

type Platform =
  | 'bitcoin' | 'cashapp' | 'coinbase' | 'crypto.com' | 'paypal'
  | 'wellsfargo' | 'bofa' | 'chase' | 'revolut'
  | 'binance' | 'bybit' | 'bitget'
  | 'metamask' | 'trustwallet';
type Method = 'payment' | 'transfer' | 'deposit' | 'withdrawal' | 'wire' | 'invoice';

const FIAT_PLATFORMS: Platform[] = ['cashapp', 'paypal', 'wellsfargo', 'bofa', 'chase', 'revolut'];
const BANK_PLATFORMS: Platform[] = ['wellsfargo', 'bofa', 'chase', 'revolut'];

const METHODS_BY_PLATFORM: Record<Platform, Method[]> = {
  bitcoin:     ['transfer', 'deposit', 'withdrawal'],
  cashapp:     ['payment', 'transfer', 'deposit', 'withdrawal'],
  paypal:      ['payment', 'transfer', 'invoice', 'wire'],
  coinbase:    ['deposit', 'withdrawal', 'transfer'],
  'crypto.com':['withdrawal', 'deposit', 'transfer', 'payment'],
  wellsfargo:  ['payment', 'transfer', 'deposit', 'withdrawal', 'wire'],
  bofa:        ['payment', 'transfer', 'deposit', 'withdrawal', 'wire'],
  chase:       ['payment', 'transfer', 'deposit', 'withdrawal', 'wire'],
  revolut:     ['payment', 'transfer', 'deposit', 'withdrawal', 'wire'],
  binance:     ['deposit', 'withdrawal', 'transfer'],
  bybit:       ['deposit', 'withdrawal', 'transfer'],
  bitget:      ['deposit', 'withdrawal', 'transfer'],
  metamask:    ['transfer', 'deposit', 'withdrawal'],
  trustwallet: ['transfer', 'deposit', 'withdrawal'],
};

type PlatformMeta = { name: string; brand: string; onBrand: string; bg: string };
const PLATFORM_META: Record<Platform, PlatformMeta> = {
  bitcoin:     { name: 'Bitcoin Wallet', brand: '#f7931a', onBrand: '#ffffff', bg: 'bg-gradient-to-br from-gray-900 to-gray-800' },
  cashapp:     { name: 'Cash App',       brand: '#00D632', onBrand: '#ffffff', bg: 'bg-gradient-to-br from-[#001a3d] via-[#002a5c] to-black' },
  paypal:      { name: 'PayPal',         brand: '#0070BA', onBrand: '#ffffff', bg: 'bg-gradient-to-br from-white via-sky-100 to-blue-600' },
  coinbase:    { name: 'Coinbase',       brand: '#1652F0', onBrand: '#ffffff', bg: 'bg-gradient-to-br from-emerald-500 via-teal-600 to-blue-700' },
  'crypto.com':{ name: 'Crypto.com',     brand: '#103F68', onBrand: '#ffffff', bg: 'bg-gradient-to-br from-purple-700 via-fuchsia-600 to-orange-500' },
  wellsfargo:  { name: 'Wells Fargo',    brand: '#D71E2B', onBrand: '#ffffff', bg: 'bg-gradient-to-br from-[#3a0a0a] via-[#7a0e15] to-[#facc15]' },
  bofa:        { name: 'Bank of America',brand: '#012169', onBrand: '#ffffff', bg: 'bg-gradient-to-br from-[#012169] via-[#0a1f4a] to-[#E31837]' },
  chase:       { name: 'Chase Bank',     brand: '#117ACA', onBrand: '#ffffff', bg: 'bg-gradient-to-br from-[#0a2540] via-[#117ACA] to-white' },
  revolut:     { name: 'Revolut',        brand: '#0666EB', onBrand: '#ffffff', bg: 'bg-gradient-to-br from-black via-[#0a0a1a] to-[#0666EB]' },
  binance:     { name: 'Binance',        brand: '#F0B90B', onBrand: '#0b0b0b', bg: 'bg-gradient-to-br from-black via-[#1a1a00] to-[#F0B90B]' },
  bybit:       { name: 'Bybit',          brand: '#F7A600', onBrand: '#0b0b0b', bg: 'bg-gradient-to-br from-[#0b0b0b] via-[#1a1500] to-[#F7A600]' },
  bitget:      { name: 'Bitget',         brand: '#00CED1', onBrand: '#0b0b0b', bg: 'bg-gradient-to-br from-[#001a1c] via-[#003a3d] to-[#00CED1]' },
  metamask:    { name: 'MetaMask',       brand: '#F6851B', onBrand: '#ffffff', bg: 'bg-gradient-to-br from-[#1a0a00] via-[#3a1500] to-[#F6851B]' },
  trustwallet: { name: 'Trust Wallet',   brand: '#3375BB', onBrand: '#ffffff', bg: 'bg-gradient-to-br from-[#001a3d] via-[#0a2a5a] to-[#3375BB]' },
};

const METHOD_LABEL: Record<Method, string> = {
  payment: 'Payment',
  transfer: 'Transfer',
  deposit: 'Deposit',
  withdrawal: 'Withdrawal',
  wire: 'Wire Transfer',
  invoice: 'Invoice',
};

interface ReceiptData {
  id: string;
  amount: string;
  date: string;
  time: string;
  toAddress: string;
  blockchainStatus: string;
  fees: string;
  status: 'completed' | 'pending' | 'failed';
  fontSize: 'android' | 'iphone';
  displayFormat: 'desktop' | 'mobile';
  batteryLevel: number;
  statusBarTime: string;
  platform: Platform;
  method: Method;
  token: 'btc' | 'usdt-trc20' | 'usdc-polygon' | 'eth-erc20';
  usdPrice: string;
  txnId: string;
  bankName: string;
  accountNumber: string;
  routingNumber: string;
  invoiceNumber: string;
  memo: string;
  cryptoDepositFiat?: boolean;
}

interface ReceiptGeneratorProps {
  beforeGenerate?: (platform?: string) => Promise<boolean>;
  initialPlatform?: Platform;
  initialMethod?: Method;
  userId?: string;
  onSaved?: () => void;
}

const randomTxnId = () => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  return Array.from({ length: 16 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
};

const ReceiptGenerator: React.FC<ReceiptGeneratorProps> = ({ beforeGenerate, initialPlatform, initialMethod, userId, onSaved }) => {
  const [receipts, setReceipts] = useState<ReceiptData[]>([]);
  const initialIsFiat = initialPlatform ? FIAT_PLATFORMS.includes(initialPlatform) : false;
  const [amount, setAmount] = useState(initialIsFiat ? '0.00' : '0.00357802');
  const [toAddress, setToAddress] = useState(initialIsFiat ? '$cashtag' : 'bc1qg4f0...wf');
  const [fees, setFees] = useState('0.00003387');
  const [customTime, setCustomTime] = useState('');
  const [status, setStatus] = useState<'completed' | 'pending' | 'failed'>('completed');
  const [fontSize, setFontSize] = useState<'android' | 'iphone'>('iphone');
  const [displayFormat, setDisplayFormat] = useState<'desktop' | 'mobile'>('desktop');
  const [batteryLevel, setBatteryLevel] = useState<number>(82);
  const [statusBarTime, setStatusBarTime] = useState<string>('1:14');
  const [platform, setPlatform] = useState<Platform>(initialPlatform ?? 'bitcoin');
  const availableMethods = useMemo(() => METHODS_BY_PLATFORM[platform], [platform]);
  const [method, setMethod] = useState<Method>(initialMethod && availableMethods.includes(initialMethod) ? initialMethod : availableMethods[0]);
  const [token, setToken] = useState<'btc' | 'usdt-trc20' | 'usdc-polygon' | 'eth-erc20'>('btc');
  const [usdPrice, setUsdPrice] = useState('50000');
  const [bankName, setBankName] = useState('Chase Bank');
  const [accountNumber, setAccountNumber] = useState('****4321');
  const [routingNumber, setRoutingNumber] = useState('021000021');
  const [invoiceNumber, setInvoiceNumber] = useState('INV-00481');
  const [memo, setMemo] = useState('');
  const [txnIdInput, setTxnIdInput] = useState('');
  const [cryptoDepositFiat, setCryptoDepositFiat] = useState(true);
  const { toast } = useToast();
  const { allowed, loading: accessLoading } = usePlatformAccess();

  // Keep method valid when platform changes
  useEffect(() => {
    if (!availableMethods.includes(method)) setMethod(availableMethods[0]);
  }, [platform]); // eslint-disable-line react-hooks/exhaustive-deps

  // Never open on a platform the user cannot generate.
  useEffect(() => {
    if (accessLoading) return;
    const first = partitionPlatformOptions(PLATFORM_OPTIONS, allowed).available[0];
    if (first && !allowed.includes(platform)) setPlatform(first.id as Platform);
  }, [accessLoading, allowed]); // eslint-disable-line react-hooks/exhaustive-deps


  const isFiat = FIAT_PLATFORMS.includes(platform);
  const isBank = BANK_PLATFORMS.includes(platform);
  // Cash App deposit/withdrawal are treated as crypto (no bank transfer option).
  const isCashAppCrypto = platform === 'cashapp' && (method === 'deposit' || method === 'withdrawal');
  const isCryptoFiatDeposit = platform === 'crypto.com' && method === 'deposit' && cryptoDepositFiat;
  const treatAsCrypto = (!isFiat || isCashAppCrypto) && !isCryptoFiatDeposit;
  const showBankFields =
    isCryptoFiatDeposit ||
    method === 'wire' ||
    (method === 'deposit' && isFiat && !isCashAppCrypto) ||
    (method === 'withdrawal' && isFiat && !isCashAppCrypto) ||
    isBank;
  const showInvoiceFields = method === 'invoice';

  const addressLabel = useMemo(() => {
    if (isBank) return 'Recipient Name';
    if (showInvoiceFields) return 'Customer';
    if (method === 'wire') return 'Beneficiary Name';
    if (method === 'deposit') return treatAsCrypto ? 'From Address' : 'From Account';
    if (method === 'withdrawal') return treatAsCrypto ? 'To Address' : 'To Account';
    if (method === 'transfer') return 'Recipient';
    return isFiat ? 'Pay To' : 'To Address';
  }, [method, isFiat, showInvoiceFields, isBank, treatAsCrypto]);

  const generateReceipt = async () => {
    if (beforeGenerate) {
      const ok = await beforeGenerate(platform);
      if (!ok) return;
    }
    const now = new Date();
    const timeToUse = customTime || now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });

    const newReceipt: ReceiptData = {
      id: Math.random().toString(36).substr(2, 9),
      amount: amount || (treatAsCrypto ? '0.00357802' : '0.00'),
      date: now.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }),
      time: timeToUse,
      toAddress: platform === 'wellsfargo' ? toAddress : isBank ? '' : (toAddress || (treatAsCrypto ? 'bc1qg4f0...wf' : '$cashtag')),
      blockchainStatus: status === 'completed' ? 'Confirmed' : status === 'pending' ? 'Pending' : 'Failed',
      fees: fees || '0.00003387',
      status, fontSize, displayFormat, batteryLevel, statusBarTime, platform, method, token,
      usdPrice: usdPrice || '50000',
      txnId: txnIdInput.trim() || randomTxnId(),
      bankName, accountNumber, routingNumber, invoiceNumber, memo, cryptoDepositFiat,
    };

    setReceipts([newReceipt, ...receipts]);
  };

  const saveSnapshot = async (receipt: ReceiptData, blob: Blob) => {
    if (!userId) return;
    const path = `${userId}/${receipt.id}-${Date.now()}.png`;
    try {
      const up = await supabase.storage.from('receipt-snapshots').upload(path, blob, { contentType: 'image/png' });
      if (up.error) throw up.error;
      const { error } = await supabase.from('receipt_history').insert({
        user_id: userId,
        image_url: path,
        platform: receipt.platform,
        method: receipt.method,
        amount: receipt.amount,
      });
      if (error) {
        const { error: cleanupError } = await supabase.storage.from('receipt-snapshots').remove([path]);
        if (cleanupError) console.error('Failed to remove an unsaved receipt snapshot', cleanupError);
        throw error;
      }
      onSaved?.();
    } catch (error) {
      toast({
        title: 'Receipt history could not be saved',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    }
  };

  const deleteReceipt = (receiptId: string) => {
    setReceipts(receipts.filter(r => r.id !== receiptId));
    toast({ title: 'Receipt deleted', description: 'The receipt has been removed successfully.' });
  };

  const MethodIcon = method === 'deposit' ? ArrowDownToLine
    : method === 'withdrawal' ? ArrowUpFromLine
    : method === 'wire' ? Building2
    : method === 'invoice' ? FileText
    : method === 'payment' ? DollarSign
    : Send;

  return (
    <div className="min-h-screen p-4 bg-muted/30">
      <div className="max-w-md mx-auto">
        <div className="text-center mb-8">
          <div className="flex items-center justify-center mb-4">
            <div className="bg-cyan-400 p-3 rounded-full">
              <MethodIcon className="h-8 w-8 text-white" />
            </div>
          </div>
          <h1 className="text-3xl font-bold text-foreground mb-2">{METHOD_LABEL[method]} Receipt</h1>
          <p className="text-muted-foreground capitalize">Customize your {platform.replace('.', ' ')} {METHOD_LABEL[method].toLowerCase()} receipt</p>
        </div>

        <Card className="mb-8 shadow-lg border-0 bg-card">
          <CardHeader>
            <CardTitle className="text-lg">Receipt Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <PlatformSelect value={platform} onValueChange={v => setPlatform(v as Platform)} allowed={allowed} loading={accessLoading} />


            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-semibold tracking-widest text-amber-700/90 uppercase">Receipt Type</Label>
                <Select value={method} onValueChange={(v: Method) => setMethod(v)}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {availableMethods.map(m => (
                      <SelectItem key={m} value={m}>{platform === 'crypto.com' && m === 'transfer' ? 'Payment Sent' : platform === 'crypto.com' && m === 'payment' ? 'Payment Received' : METHOD_LABEL[m]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-sm font-medium text-muted-foreground">Status</Label>
                <Select value={status} onValueChange={(v: any) => setStatus(v)}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="completed">Completed</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="failed">Failed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {platform === 'crypto.com' && method === 'deposit' && (
              <div>
                <Label className="text-sm font-medium text-muted-foreground">Deposit Currency</Label>
                <Select value={cryptoDepositFiat ? 'usd' : 'crypto'} onValueChange={value => setCryptoDepositFiat(value === 'usd')}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="usd">USD</SelectItem><SelectItem value="crypto">Cryptocurrency</SelectItem></SelectContent>
                </Select>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              {treatAsCrypto && (
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">Token</Label>
                  <Select value={token} onValueChange={(v: any) => setToken(v)}>
                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="btc">BTC</SelectItem>
                      <SelectItem value="usdt-trc20">USDT (TRC20)</SelectItem>
                      <SelectItem value="usdc-polygon">USDC (Polygon)</SelectItem>
                      <SelectItem value="eth-erc20">ETH (ERC20)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className={treatAsCrypto ? '' : 'col-span-2'}>
                <Label className="text-sm font-medium text-muted-foreground">Amount</Label>
                <Input value={amount} onChange={(e) => setAmount(e.target.value)} className="mt-1" />
              </div>
            </div>

            {platform === 'wellsfargo' && (
              <div>
                <Label className="text-sm font-medium text-muted-foreground">Recipient Name</Label>
                <Input value={toAddress} onChange={(e) => setToAddress(e.target.value)} className="mt-1" placeholder="Dana Pease" />
              </div>
            )}
            {platform === 'wellsfargo' && method === 'wire' && (
              <div>
                <Label className="text-sm font-medium text-muted-foreground">Wire Fee ($)</Label>
                <Input value={fees} onChange={(e) => setFees(e.target.value)} className="mt-1" placeholder="30.00" />
              </div>
            )}

            {!isBank && !isCryptoFiatDeposit && (
              <div>
                <Label className="text-sm font-medium text-muted-foreground">{addressLabel}</Label>
                <Input value={toAddress} onChange={(e) => setToAddress(e.target.value)} className="mt-1" />
              </div>
            )}

            {showBankFields && (
              <div className="space-y-4 p-3 rounded-md bg-muted/40 border border-border">
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">Bank Name</Label>
                  <Input value={bankName} onChange={(e) => setBankName(e.target.value)} className="mt-1" />
                </div>
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">Account Number</Label>
                  <Input value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} className="mt-1" />
                </div>
                {!isCryptoFiatDeposit && <div>
                  <Label className="text-sm font-medium text-muted-foreground">{method === 'wire' ? 'Routing / SWIFT' : 'Routing Number'}</Label>
                  <Input value={routingNumber} onChange={(e) => setRoutingNumber(e.target.value)} className="mt-1" />
                </div>}
              </div>
            )}

            {showInvoiceFields && (
              <div>
                <Label className="text-sm font-medium text-muted-foreground">Invoice Number</Label>
                <Input value={invoiceNumber} onChange={(e) => setInvoiceNumber(e.target.value)} className="mt-1" />
              </div>
            )}

            <div>
              <Label className="text-sm font-medium text-muted-foreground">{treatAsCrypto ? 'Network Fee' : 'Memo (optional)'}</Label>
              <Input value={treatAsCrypto ? fees : memo} onChange={(e) => treatAsCrypto ? setFees(e.target.value) : setMemo(e.target.value)} className="mt-1" placeholder={treatAsCrypto ? '0.00003387' : 'For lunch'} />
            </div>

            <div>
              <Label className="text-sm font-medium text-muted-foreground">Transaction / Reference ID (optional)</Label>
              <Input value={txnIdInput} onChange={(e) => setTxnIdInput(e.target.value)} className="mt-1 bg-card font-mono" placeholder="Leave empty to auto-generate" />
            </div>

            {platform === 'crypto.com' && treatAsCrypto && (
              <div>
                <Label className="text-sm font-medium text-muted-foreground">{method === 'deposit' ? "Sender's Name (optional)" : 'Personal Note (optional)'}</Label>
                <Input value={memo} onChange={event => setMemo(event.target.value)} className="mt-1" />
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-sm font-medium text-muted-foreground">Display Format</Label>
                <Select value={displayFormat} onValueChange={(v: any) => setDisplayFormat(v)}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="desktop">Desktop</SelectItem>
                    <SelectItem value="mobile">Mobile (phone frame)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-sm font-medium text-muted-foreground">Custom Time (optional)</Label>
                <Input value={customTime} onChange={(e) => setCustomTime(e.target.value)} placeholder="7:12 PM" className="mt-1" />
              </div>
            </div>

            {displayFormat === 'mobile' && (
              <div className="space-y-3 p-3 rounded-md bg-muted/40 border border-border">
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">Phone OS</Label>
                  <Select value={fontSize} onValueChange={(v: any) => setFontSize(v)}>
                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="iphone">iPhone</SelectItem>
                      <SelectItem value="android">Android</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">Status bar time</Label>
                    <Input value={statusBarTime} onChange={(e) => setStatusBarTime(e.target.value)} placeholder="1:14" className="mt-1" />
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">Battery %</Label>
                    <Input
                      type="number"
                      min={1}
                      max={100}
                      value={batteryLevel}
                      onChange={(e) => setBatteryLevel(Math.max(1, Math.min(100, parseInt(e.target.value) || 0)))} className="mt-1"
                    />
                  </div>
                </div>
              </div>
            )}


            <Button onClick={generateReceipt} className="w-full bg-cyan-400 hover:bg-cyan-500 text-white font-semibold py-3 rounded-lg" size="lg">
              Generate {METHOD_LABEL[method]} Receipt
            </Button>
          </CardContent>
        </Card>

        <div className="space-y-6">
          {receipts.length === 0 ? (
            <Card className="shadow-lg border-0 bg-card">
              <CardContent className="text-center py-12">
                <Bitcoin className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground text-lg">No receipts generated yet</p>
                <p className="text-muted-foreground">Customize the details above and generate your first receipt</p>
              </CardContent>
            </Card>
          ) : (
            receipts.map((receipt) => (
              <CryptoReceiptCard key={receipt.id} receipt={receipt} toast={toast} onDelete={deleteReceipt} onCapture={userId ? saveSnapshot : undefined} />
            ))
          )}
        </div>
      </div>
    </div>
  );
};

const verbForMethod = (m: Method, past = false) => {
  switch (m) {
    case 'payment':    return past ? 'paid' : 'pay';
    case 'transfer':   return past ? 'transferred' : 'transfer';
    case 'deposit':    return past ? 'deposited' : 'deposit';
    case 'withdrawal': return past ? 'withdrew' : 'withdraw';
    case 'wire':       return past ? 'wired' : 'wire';
    case 'invoice':    return past ? 'invoiced' : 'invoice';
  }
};

const CryptoReceiptCard: React.FC<{ receipt: ReceiptData; toast: any; onDelete: (id: string) => void; onCapture?: (receipt: ReceiptData, blob: Blob) => void }> = ({ receipt, toast, onDelete, onCapture }) => {
  const receiptRef = useRef<HTMLDivElement>(null);
  const capturedRef = useRef(false);

  useEffect(() => {
    if (!onCapture || capturedRef.current) return;
    capturedRef.current = true;
    const t = setTimeout(async () => {
      if (!receiptRef.current) return;
      try {
        const canvas = await html2canvas(receiptRef.current, {
          backgroundColor: receipt.platform === 'coinbase' ? '#1652F0' : receipt.platform === 'crypto.com' ? '#0B1426' : '#111827',
          scale: 2, useCORS: true, onclone: alignExportedReceiptStatuses,
        });
        canvas.toBlob((blob) => {
          if (blob) {
            onCapture(receipt, blob);
          } else {
            toast({ title: 'Receipt history could not be saved', description: 'Unable to create the receipt image.', variant: 'destructive' });
          }
        }, 'image/png');
      } catch (error) {
        toast({
          title: 'Receipt history could not be saved',
          description: error instanceof Error ? error.message : 'Unable to create the receipt image.',
          variant: 'destructive',
        });
      }
    }, 600);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const copyReceiptAsImage = async () => {
    if (!receiptRef.current) return;
    try {
      const canvas = await html2canvas(receiptRef.current, {
        backgroundColor: receipt.platform === 'coinbase' ? '#1652F0' : receipt.platform === 'crypto.com' ? '#0B1426' : '#111827',
        scale: 2, useCORS: true, onclone: alignExportedReceiptStatuses,
      });
      canvas.toBlob(async (blob) => {
        if (!blob) {
          toast({ title: 'Copy failed', description: 'Unable to generate image.', variant: 'destructive' });
          return;
        }
        try {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
          toast({ title: 'Receipt copied!', description: 'Image copied to your clipboard.' });
        } catch {
          toast({ title: 'Copy failed', description: 'Unable to copy image to clipboard.', variant: 'destructive' });
        }
      }, 'image/png');
    } catch {
      toast({ title: 'Copy failed', description: 'Unable to generate image.', variant: 'destructive' });
    }
  };

  const downloadReceiptAsImage = async () => {
    if (!receiptRef.current) return;
    try {
      const canvas = await html2canvas(receiptRef.current, {
        backgroundColor: receipt.platform === 'coinbase' ? '#1652F0' : receipt.platform === 'crypto.com' ? '#0B1426' : '#111827',
        scale: 2, useCORS: true, onclone: alignExportedReceiptStatuses,
      });
      canvas.toBlob((blob) => {
        if (!blob) {
          toast({ title: 'Download failed', description: 'Unable to generate image.', variant: 'destructive' });
          return;
        }
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `receipt-${receipt.platform}-${receipt.id}.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        toast({ title: 'Receipt downloaded!', description: 'Image saved to your device.' });
      }, 'image/png');
    } catch {
      toast({ title: 'Download failed', description: 'Unable to generate image.', variant: 'destructive' });
    }
  };

  const handleDelete = () => onDelete(receipt.id);

  const getStatusConfig = (status: string) => {
    switch (status) {
      case 'completed': return { icon: <Check className="h-4 w-4 mr-2" />, bgColor: 'bg-green-500', text: 'Completed' };
      case 'pending':   return { icon: <Clock className="h-4 w-4 mr-2" />, bgColor: 'bg-yellow-500', text: 'Pending' };
      case 'failed':    return { icon: <X className="h-4 w-4 mr-2" />, bgColor: 'bg-red-500', text: 'Failed' };
      default:          return { icon: <Check className="h-4 w-4 mr-2" />, bgColor: 'bg-green-500', text: 'Completed' };
    }
  };

  const getTokenConfig = (token: string) => {
    switch (token) {
      case 'usdt-trc20':   return { symbol: 'USDT', network: 'TRC20',   icon: <DollarSign className="h-6 w-6 text-green-500" /> };
      case 'usdc-polygon': return { symbol: 'USDC', network: 'Polygon', icon: <DollarSign className="h-6 w-6 text-blue-500" /> };
      case 'eth-erc20':    return { symbol: 'ETH',  network: 'ERC20',   icon: <Coins className="h-6 w-6 text-muted-foreground" /> };
      default:             return { symbol: 'BTC',  network: 'Bitcoin', icon: <Bitcoin className="h-6 w-6 text-orange-500" /> };
    }
  };

  const statusConfig = getStatusConfig(receipt.status);
  const tokenConfig = getTokenConfig(receipt.token);
  const m = receipt.method;
  const methodLabel = METHOD_LABEL[m];
  const verbPast = verbForMethod(m, true);

  const ActionButtons = (
    <div className="flex items-center justify-center gap-3 mt-4">
      <Button onClick={copyReceiptAsImage} className="bg-primary hover:bg-primary/90 text-primary-foreground gap-2" size="sm"><Copy className="h-4 w-4" /> Copy</Button>
      <Button onClick={downloadReceiptAsImage} className="bg-blue-600 hover:bg-blue-500 text-white gap-2" size="sm"><Download className="h-4 w-4" /> Download</Button>
      <Button onClick={handleDelete} className="bg-red-600 hover:bg-red-500 text-white gap-2" size="sm"><Trash2 className="h-4 w-4" /> Delete</Button>
    </div>
  );

  const renderShell = (node: React.ReactNode) => (
    <div>
      <div ref={receiptRef} className={receipt.displayFormat === 'mobile' ? 'py-2' : ''}>
        {receipt.displayFormat === 'mobile' ? (
          <PhoneFrame
            os={receipt.fontSize}
            time={receipt.statusBarTime || '1:14'}
            battery={receipt.batteryLevel ?? 80}
          >
            {node}
          </PhoneFrame>
        ) : node}
      </div>
      {ActionButtons}
    </div>
  );

  // ============ Coinbase ============
  if (receipt.platform === 'coinbase') {
    const isReceive = m === 'deposit';
    const usd = (v: string) => (parseFloat(v || '0') * parseFloat(receipt.usdPrice || '0')).toFixed(2);
    const amtText = `${receipt.amount} ${tokenConfig.symbol} ($${usd(receipt.amount)} USD)`;
    const feeText = `${receipt.fees} ${tokenConfig.symbol} ($${usd(receipt.fees)} USD)`;
    const blue = '#0667D0';
    return renderShell(
      <div style={{ background: isReceive ? '#F4F4F4' : blue, fontFamily: 'Roboto, Helvetica, Arial, sans-serif' }} className="max-w-sm mx-auto overflow-hidden">
        <div style={{ background: blue }} className="text-center py-7">
          <span style={{ color: '#fff', fontSize: 34, fontWeight: 500, letterSpacing: '-0.5px' }}>coinbase</span>
        </div>
        <div style={isReceive ? { background: '#F4F4F4' } : { background: blue, padding: '0 16px 16px' }}>
          <div style={{ background: isReceive ? '#F4F4F4' : '#fff', borderRadius: isReceive ? 0 : 4, color: '#3B4148' }} className="px-6 py-8 text-center">
            <div className="flex justify-center mb-5">
              <div style={{ width: 92, height: 92, borderRadius: '50%', border: `3px solid ${isReceive ? '#1A82C4' : '#1A82C4'}` }} className="flex items-center justify-center">
                {isReceive
                  ? <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#1A82C4" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l4 4L19 7" /></svg>
                  : <svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="#1A82C4" strokeWidth="1.4" strokeLinejoin="round"><path d="M22 3L2 10l7 3 2 7 3-5 5 3z" /><path d="M9 13l13-10M11 20l1-5" /></svg>}
              </div>
            </div>
            <h3 style={{ fontSize: 26, color: '#3B4148', fontWeight: 400 }} className="mb-1">{isReceive ? 'You just received' : 'You just sent'}</h3>
            <p style={{ color: '#8A9097', fontSize: 15 }}>{amtText}</p>
            <div style={{ borderTop: '1px solid #DDE1E6' }} className="my-6" />
            <p style={{ color: '#4A5056', fontSize: 15, lineHeight: 1.6, overflowWrap: 'anywhere' }} className="mb-6">
              {isReceive
                ? <>You just received {amtText} from {receipt.toAddress || `an external ${tokenConfig.network} account`}. It may take up to 50 network confirmations before your {tokenConfig.symbol} is available to trade.</>
                : <>Congratulations! You have successfully sent {receipt.amount} {tokenConfig.symbol} to {receipt.toAddress}. You can view transaction details in your Coinbase account. To facilitate this transaction, you paid {feeText} in network fees.</>}
            </p>
            <div style={{ background: isReceive ? '#0A7BC2' : '#3D8FE0', color: '#fff', borderRadius: 4, fontSize: 17 }} className="py-3.5">
              {isReceive ? 'Sign in to view transaction' : 'View Transaction'}
            </div>
            {receipt.txnId && (
              <>
                <div style={{ borderTop: '2px solid #DDE1E6', width: 70 }} className="mx-auto my-7" />
                <div className="text-left">
                  <p style={{ color: '#5A6066', fontWeight: 700 }} className="mb-2">{isReceive ? 'Reference:' : 'Attached message:'}</p>
                  <p style={{ color: '#5A6066', overflowWrap: 'anywhere' }}>Order No. {receipt.txnId}</p>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ============ Wells Fargo ============
  if (receipt.platform === 'wellsfargo') {
    return renderShell(<WellsFargoReceipt receipt={receipt} />);
  }

  // ============ Crypto.com ============
  if (receipt.platform === 'crypto.com') {
    return renderShell(<CryptoComReceipt receipt={receipt} token={tokenConfig} />);
  }


  // ============ Cash App Crypto (Withdrawal / Deposit — bitcoin-style reference) ============
  if (receipt.platform === 'cashapp' && (m === 'withdrawal' || m === 'deposit')) {
    const tokenName = receipt.token === 'usdt-trc20' ? 'Tether'
      : receipt.token === 'usdc-polygon' ? 'USD Coin'
      : receipt.token === 'eth-erc20' ? 'Ethereum'
      : 'Bitcoin';
    const tokenBrand = receipt.token === 'usdt-trc20' ? '#26A17B'
      : receipt.token === 'usdc-polygon' ? '#2775CA'
      : receipt.token === 'eth-erc20' ? '#627EEA'
      : '#1FAEEF'; // bitcoin (matching reference photo blue)
    const tokenGlyph = receipt.token === 'usdt-trc20' ? '₮'
      : receipt.token === 'usdc-polygon' ? '$'
      : receipt.token === 'eth-erc20' ? 'Ξ'
      : '₿';
    const title = `${tokenName} ${m === 'withdrawal' ? 'Withdrawal' : 'Deposit'}`;
    const statusText = receipt.status === 'completed' ? 'Completed' : receipt.status === 'pending' ? 'Pending' : 'Failed';
    const statusColor = receipt.status === 'completed' ? '#1FAEEF' : receipt.status === 'pending' ? '#f59e0b' : '#ef4444';
    const addr = receipt.toAddress || '';
    const shortAddr = addr.length > 12 ? `${addr.slice(0, 6)}…${addr.slice(-4)}` : addr;
    return renderShell(
      <div className="bg-white text-black rounded-2xl overflow-hidden shadow-2xl max-w-sm mx-auto">
        <div className="px-6 pt-10 pb-8 text-center">
          <div className="mx-auto h-16 w-16 rounded-full flex items-center justify-center" style={{ background: tokenBrand }}>
            <span className="text-white text-3xl font-bold leading-none">{tokenGlyph}</span>
          </div>
          <div className="mt-4 text-lg font-bold text-black">{title}</div>
          <div className="mt-2 px-6 text-[13px] text-muted-foreground break-all leading-snug font-mono">{addr}</div>
          <div className="mt-8 text-5xl font-extrabold tracking-tight text-black leading-none break-all px-2">{receipt.amount}</div>
          <div className="mt-2 text-3xl font-extrabold tracking-tight text-black">{receipt.token === 'usdt-trc20' ? 'USDT' : receipt.token === 'usdc-polygon' ? 'USDC' : receipt.token === 'eth-erc20' ? 'ETH' : 'BTC'}</div>
          <div className="mt-3 text-sm text-muted-foreground">Today at {receipt.time}</div>
          <div className="mt-8 mx-auto h-6 w-6 rounded-full flex items-center justify-center" style={{ background: statusColor }}>
            <Check className="h-4 w-4 text-white" strokeWidth={3} />
          </div>
          <div className="mt-2 text-sm font-bold text-black">{statusText}</div>
        </div>
        <div className="border-t border-gray-100 px-6 py-5 space-y-3 text-[15px] bg-[#fafafa]">
          <div className="flex justify-between gap-3">
            <span className="text-muted-foreground">{m === 'deposit' ? 'From' : 'To'}</span>
            <span className="text-black font-medium text-right font-mono">{shortAddr}</span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-muted-foreground">Amount</span>
            <span className="text-black font-medium">{receipt.amount} {receipt.token === 'usdt-trc20' ? 'USDT' : receipt.token === 'usdc-polygon' ? 'USDC' : receipt.token === 'eth-erc20' ? 'ETH' : 'BTC'}</span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-muted-foreground">Fees</span>
            <span className="text-black font-medium">{receipt.fees} {receipt.token === 'usdt-trc20' ? 'USDT' : receipt.token === 'usdc-polygon' ? 'USDC' : receipt.token === 'eth-erc20' ? 'ETH' : 'BTC'}</span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-muted-foreground">Transaction ID</span>
            <span className="text-black font-medium font-mono text-xs">{receipt.txnId}</span>
          </div>
        </div>
      </div>
    );
  }

  // ============ Cash App (reference: white card, big amount, Completed) ============
  if (receipt.platform === 'cashapp') {
    const fmtAmount = receipt.amount.startsWith('$') ? receipt.amount : `$${receipt.amount}`;
    const titleMap: Record<Method, string> = {
      payment:    'Cash App Payment',
      transfer:   'Cash App Transfer',
      deposit:    'Cash App Deposit',
      withdrawal: 'Cash App Withdrawal',
      wire:       'Cash App Wire',
      invoice:    'Cash App Invoice',
    };
    const sideLabel = m === 'deposit' ? 'From' : m === 'invoice' ? 'Bill To' : 'To';
    const statusText = receipt.status === 'completed' ? 'Completed' : receipt.status === 'pending' ? 'Pending' : 'Failed';
    const statusColor = receipt.status === 'completed' ? '#00D632' : receipt.status === 'pending' ? '#f59e0b' : '#ef4444';
    return renderShell(
      <div className="bg-[#f4f5f7] rounded-2xl overflow-hidden shadow-2xl max-w-sm mx-auto p-4">
        <div className="bg-white rounded-2xl overflow-hidden">
          <div className="px-6 pt-8 pb-6 text-center">
            <div className="mx-auto h-16 w-16 rounded-full flex items-center justify-center" style={{ background: statusColor }}>
              {m === 'deposit' ? <ArrowDownToLine className="h-7 w-7 text-white" /> :
               m === 'withdrawal' ? <ArrowUpFromLine className="h-7 w-7 text-white" /> :
               m === 'transfer' ? <Send className="h-7 w-7 text-white" /> :
               <span className="text-white text-3xl font-bold">$</span>}
            </div>
            <div className="mt-4 text-xl font-bold text-black">{titleMap[m]}</div>
            <div className="mt-2 px-6 text-sm text-muted-foreground break-all leading-snug">{receipt.toAddress}</div>
            <div className="mt-10 text-5xl font-extrabold tracking-tight text-black leading-tight break-all px-2">{fmtAmount}</div>
            <div className="mt-3 text-sm text-muted-foreground">Today at {receipt.time}</div>
            <div className="mt-8 mx-auto h-8 w-8 rounded-full flex items-center justify-center" style={{ background: statusColor }}>
              <Check className="h-5 w-5 text-white" strokeWidth={3} />
            </div>
            <div className="mt-2 text-base font-bold text-black">{statusText}</div>
          </div>

          <div className="border-t border-gray-100 px-6 py-5 space-y-3 text-[15px]">
            <div className="flex justify-between gap-3">
              <span className="text-muted-foreground">{sideLabel}</span>
              <span className="text-black font-medium text-right truncate max-w-[60%]">{receipt.toAddress}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-muted-foreground">Amount</span>
              <span className="text-black font-medium">{fmtAmount}</span>
            </div>
            {receipt.fees && (
              <div className="flex justify-between gap-3">
                <span className="text-muted-foreground">Fees</span>
                <span className="text-black font-medium">${receipt.fees}</span>
              </div>
            )}
            {(m === 'deposit' || m === 'withdrawal') && receipt.bankName && (
              <>
                <div className="flex justify-between gap-3">
                  <span className="text-muted-foreground">Bank</span>
                  <span className="text-black font-medium">{receipt.bankName}</span>
                </div>
                {receipt.accountNumber && (
                  <div className="flex justify-between gap-3">
                    <span className="text-muted-foreground">Account</span>
                    <span className="text-black font-medium font-mono">{receipt.accountNumber}</span>
                  </div>
                )}
              </>
            )}
            <div className="flex justify-between gap-3">
              <span className="text-muted-foreground">Transaction ID</span>
              <span className="text-black font-medium font-mono text-xs">{receipt.txnId}</span>
            </div>
            {receipt.memo && (
              <div className="flex justify-between gap-3">
                <span className="text-muted-foreground">Note</span>
                <span className="text-black font-medium text-right">{receipt.memo}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ============ PayPal ============
  if (receipt.platform === 'paypal') {
    const fmtAmount = receipt.amount.startsWith('$') ? receipt.amount.slice(1) : receipt.amount;
    const titleMap: Record<Method, string> = {
      payment: 'PAYMENT AMOUNT', transfer: 'TRANSFER AMOUNT', deposit: 'DEPOSIT AMOUNT',
      withdrawal: 'WITHDRAWAL AMOUNT', wire: 'WIRE AMOUNT', invoice: 'INVOICE AMOUNT',
    };
    const detailsLabel = `${methodLabel.toUpperCase()} DETAILS`;
    const sideLabel = m === 'invoice' ? 'Bill To' : m === 'deposit' ? 'From' : m === 'wire' ? 'Beneficiary' : m === 'transfer' ? 'Recipient' : 'Pay To';
    return renderShell(
      <div className="bg-white text-black rounded-2xl overflow-hidden shadow-2xl max-w-sm mx-auto">

          <div className="px-6 pt-6 pb-3 flex items-center justify-between border-b-2 border-[#0070BA]">
            <div className="text-2xl font-bold"><span className="text-[#003087]">Pay</span><span className="text-[#0070BA]">Pal</span></div>
            <div className="text-xs font-semibold text-[#0d8a3f] bg-[#e5f7ec] px-3 py-1 rounded-full">{statusConfig.text}</div>
          </div>
          <div className="px-6 pt-3 pb-1 flex items-center gap-2 text-xs text-[#0070BA] uppercase tracking-widest font-semibold">
            <span>{methodLabel}</span>
            {m === 'invoice' && <span className="text-muted-foreground">· #{receipt.invoiceNumber}</span>}
          </div>
          <div className="px-6 pt-4 pb-8 text-center">
            <div className="text-xs tracking-widest text-muted-foreground font-medium">{titleMap[m]}</div>
            <div className="mt-4 text-5xl font-extrabold">${fmtAmount}</div>
            <div className="text-xs text-muted-foreground mt-1">USD</div>
          </div>
          <div className="px-6 pb-8">
            <div className="text-xs tracking-widest text-muted-foreground font-medium mb-3">{detailsLabel}</div>
            <div className="divide-y divide-gray-100">
              <div className="flex justify-between py-3 text-sm">
                <span className="text-muted-foreground uppercase">{sideLabel}</span>
                <span className="font-medium text-right">{receipt.toAddress}</span>
              </div>
              {m === 'wire' && (
                <>
                  <div className="flex justify-between py-3 text-sm"><span className="text-muted-foreground uppercase">Bank</span><span className="font-medium">{receipt.bankName}</span></div>
                  <div className="flex justify-between py-3 text-sm"><span className="text-muted-foreground uppercase">Account</span><span className="font-mono">{receipt.accountNumber}</span></div>
                  <div className="flex justify-between py-3 text-sm"><span className="text-muted-foreground uppercase">SWIFT/Routing</span><span className="font-mono">{receipt.routingNumber}</span></div>
                </>
              )}
              {m === 'invoice' && (
                <div className="flex justify-between py-3 text-sm"><span className="text-muted-foreground uppercase">Invoice #</span><span className="font-mono">{receipt.invoiceNumber}</span></div>
              )}
              <div className="flex justify-between py-3 text-sm">
                <span className="text-muted-foreground uppercase">Date</span>
                <span className="font-medium">{receipt.date.split(',').slice(1).join(',').trim() || receipt.date} at {receipt.time}</span>
              </div>
              <div className="flex justify-between py-3 text-sm">
                <span className="text-muted-foreground uppercase">Transaction ID</span>
                <span className="font-mono">{receipt.txnId}</span>
              </div>
              {receipt.memo && (
                <div className="flex justify-between py-3 text-sm"><span className="text-muted-foreground uppercase">Memo</span><span className="font-medium text-right">{receipt.memo}</span></div>
              )}
            </div>
            <div className="text-center mt-8 text-sm text-muted-foreground">PayPal Holdings, Inc.</div>
            <div className="text-center text-sm text-muted-foreground">paypal.com/{m}</div>
          </div>
        </div>
    );
  }

  // ============ Binance: shared reference for deposit, transfer, withdrawal ============
  if (receipt.platform === 'binance') {
    const sign = m === 'deposit' ? '+' : '-';
    const sym = tokenConfig.symbol;
    const networkName = receipt.token === 'eth-erc20' ? 'ETH' : receipt.token === 'usdt-trc20' ? 'TRX' : tokenConfig.network;
    const subText = receipt.status !== 'completed'
      ? `Your ${methodLabel.toLowerCase()} is ${receipt.status === 'pending' ? 'processing' : 'failed'}. Please check your transaction details.`
      : m === 'deposit'
      ? 'Crypto deposited into Binance. Please check your Spot Wallet for your transaction receipt.'
      : 'Crypto transferred out of Binance. Please contact the recipient platform for your transaction receipt.';
    const parsedDate = new Date(receipt.date);
    const dateText = Number.isNaN(parsedDate.getTime()) ? receipt.date : `${parsedDate.getFullYear()}-${String(parsedDate.getMonth() + 1).padStart(2, '0')}-${String(parsedDate.getDate()).padStart(2, '0')}`;
    const detailRow = (label: string, value: string, copyable = false) => (
      <div className="binance-receipt-row" key={label}>
        <span className="binance-receipt-muted">{label}</span>
        <span className="flex items-start justify-end gap-2">
          <span className={label === 'Txid' ? 'underline underline-offset-2' : ''}>{value}</span>
          {copyable && <Copy aria-hidden="true" className="binance-receipt-muted mt-0.5 h-3.5 w-3.5 shrink-0" />}
        </span>
      </div>
    );
    return renderShell(
      <div className={`binance-receipt ${receipt.fontSize === 'android' ? 'text-[13px]' : 'text-xs'}`}>
        <div className="binance-receipt-summary mx-8 pb-9 pt-9 text-center">
          <div className="break-words text-[26px] font-bold leading-tight">{sign}{receipt.amount.replace(/^[+-]/, '')} {sym}</div>
          <div className="binance-receipt-status mt-4 text-center text-sm" data-status={receipt.status}>
            <ReceiptStatus status={receipt.status} badge />
          </div>
          <p className="binance-receipt-muted mt-3 leading-relaxed">{subText}</p>
          <p className="binance-receipt-help mt-3 font-semibold">
            {m === 'deposit' ? 'Why hasn’t my deposit arrived?' : m === 'transfer' ? 'Why hasn’t my transfer arrived?' : 'Why hasn’t my withdrawal arrived?'}
          </p>
        </div>
        <div className="px-8 pt-2">
          {detailRow('Network', networkName)}
          {detailRow('Address', receipt.toAddress, true)}
          {detailRow('Txid', receipt.txnId, true)}
          {detailRow(`${methodLabel} Amount`, `${receipt.amount.replace(/^[+-]/, '')} ${sym}`)}
          {detailRow('Network fee', `${receipt.fees} ${sym}`)}
          {detailRow(`${methodLabel} Wallet`, 'Spot Wallet')}
          {detailRow('Date', `${dateText} ${receipt.time}`)}
        </div>
        <footer className="mt-auto grid grid-cols-2 gap-4 px-8 pb-3 pt-20 text-sm font-semibold">
          <div className="binance-receipt-footer-item flex h-11 items-center justify-center rounded-lg">Scam Report</div>
          <div className="binance-receipt-footer-item flex h-11 items-center justify-center rounded-lg">Save Address</div>
        </footer>
      </div>
    );
  }

  const NEW_PLATFORMS: Platform[] = ['wellsfargo','bofa','chase','revolut','bybit','bitget','metamask','trustwallet'];
  if (NEW_PLATFORMS.includes(receipt.platform)) {
    const meta = PLATFORM_META[receipt.platform];
    const isFiatP = FIAT_PLATFORMS.includes(receipt.platform);
    const isBankP = BANK_PLATFORMS.includes(receipt.platform);
    const initial = meta.name.charAt(0);
    const amountDisplay = isFiatP
      ? (receipt.amount.startsWith('$') ? receipt.amount : `$${receipt.amount}`)
      : `${receipt.amount} ${tokenConfig.symbol}`;
    const sideLabel = m === 'invoice' ? 'Bill To' : m === 'wire' ? 'Beneficiary' : m === 'deposit' ? 'From' : m === 'withdrawal' ? 'To' : m === 'transfer' ? 'Recipient' : 'Pay To';
    const verbPastG = verbForMethod(m, true);
    return renderShell(
      <div className="bg-white text-black rounded-2xl overflow-hidden shadow-2xl max-w-sm mx-auto">

          <div className="px-6 pt-6 pb-4 flex items-center justify-between" style={{ backgroundColor: meta.brand, color: meta.onBrand }}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg flex items-center justify-center font-extrabold text-lg" style={{ backgroundColor: meta.onBrand, color: meta.brand }}>{initial}</div>
              <div>
                <div className="font-bold text-lg leading-tight">{meta.name}</div>
                <div className="text-xs opacity-80 uppercase tracking-widest">{methodLabel}</div>
              </div>
            </div>
            <div className={`text-xs font-semibold px-3 py-1 rounded-full ${statusConfig.bgColor} text-white`}>{statusConfig.text}</div>
          </div>
          <div className="px-6 pt-6 pb-4 text-center">
            <div className="text-xs tracking-widest text-muted-foreground font-medium uppercase">{methodLabel} Amount</div>
            <div className="mt-3 text-5xl font-extrabold tracking-tight">{amountDisplay}</div>
            {!isFiatP && <div className="text-xs text-muted-foreground mt-1">{tokenConfig.network}</div>}
            <div className="text-xs text-muted-foreground mt-3">You {verbPastG} {amountDisplay} {m === 'deposit' ? 'from' : 'to'} {isBankP ? receipt.bankName || 'your bank account' : receipt.toAddress}</div>
          </div>
          <div className="px-6 pb-6">
            <div className="text-xs tracking-widest text-muted-foreground font-medium mb-2 uppercase">Transaction Details</div>
            <div className="divide-y divide-gray-100">
              {!isBankP && (
                <div className="flex justify-between py-3 text-sm"><span className="text-muted-foreground uppercase">{sideLabel}</span><span className="font-medium text-right break-all">{receipt.toAddress}</span></div>
              )}
              {(m === 'wire' || ((m === 'deposit' || m === 'withdrawal') && isFiatP) || isBankP) && (
                <>
                  <div className="flex justify-between py-3 text-sm"><span className="text-muted-foreground uppercase">Bank</span><span className="font-medium">{receipt.bankName}</span></div>
                  <div className="flex justify-between py-3 text-sm"><span className="text-muted-foreground uppercase">Account</span><span className="font-mono">{receipt.accountNumber}</span></div>
                  {(m === 'wire' || isBankP) && <div className="flex justify-between py-3 text-sm"><span className="text-muted-foreground uppercase">SWIFT/Routing</span><span className="font-mono">{receipt.routingNumber}</span></div>}
                </>
              )}
              {!isFiatP && (
                <div className="flex justify-between py-3 text-sm"><span className="text-muted-foreground uppercase">Network</span><span className="font-medium">{tokenConfig.network}</span></div>
              )}
              <div className="flex justify-between py-3 text-sm"><span className="text-muted-foreground uppercase">Fee</span><span className="font-medium">{isFiatP ? '$0.00' : (receipt.token === 'usdt-trc20' ? '1 USDT' : `${receipt.fees} ${tokenConfig.symbol}`)}</span></div>
              <div className="flex justify-between py-3 text-sm"><span className="text-muted-foreground uppercase">Date</span><span className="font-medium">{receipt.date.split(',').slice(1).join(',').trim() || receipt.date} at {receipt.time}</span></div>
              <div className="flex justify-between py-3 text-sm"><span className="text-muted-foreground uppercase">Reference</span><span className="font-mono text-xs">{receipt.txnId}</span></div>
              {receipt.memo && (
                <div className="flex justify-between py-3 text-sm"><span className="text-muted-foreground uppercase">Memo</span><span className="font-medium text-right">{receipt.memo}</span></div>
              )}
            </div>
            <div className="text-center mt-6 text-xs text-muted-foreground">{meta.name} · Secure {methodLabel}</div>
          </div>
        </div>
    );
  }

  // ============ Default / Bitcoin ============
  const titleText = `${methodLabel} Details`;
  const receiptDate = new Date(receipt.date);
  const dateText = Number.isNaN(receiptDate.getTime()) ? receipt.date : `${receiptDate.getFullYear()}-${String(receiptDate.getMonth() + 1).padStart(2, '0')}-${String(receiptDate.getDate()).padStart(2, '0')}`;
  const detailRow = (label: string, value: string, copyable = false) => (
    <div className="btc-receipt-row" key={label}>
      <span className="btc-receipt-muted">{label}</span>
      <span className="flex items-start justify-end gap-1.5">
        <span className={label === 'Txid' ? 'underline' : ''}>{value}</span>
        {copyable && <Copy aria-hidden="true" className="btc-receipt-muted mt-0.5 h-3.5 w-3.5 shrink-0" />}
      </span>
    </div>
  );

  return renderShell(
    <div className={`btc-receipt ${receipt.fontSize === 'android' ? 'text-[13px]' : 'text-xs'}`}>
      <header className="flex items-center justify-between px-4 py-4">
        <ArrowLeft className="btc-receipt-muted h-5 w-5" />
        <h2 className="text-[15px] font-semibold">{titleText}</h2>
        <ScanLine className="btc-receipt-muted h-5 w-5" />
      </header>
      <div className="btc-receipt-summary px-3 pb-7 pt-7 text-center">
        <div className="btc-receipt-muted">Amount</div>
        <div className="mt-1 flex flex-wrap items-baseline justify-center gap-1 break-all text-[26px] leading-tight">
          {receipt.amount}<span className="text-[13px]">{tokenConfig.symbol}</span>
        </div>
        <div className="btc-receipt-status mt-3 text-center text-sm font-medium" data-status={receipt.status}>
          <ReceiptStatus status={receipt.status} />
        </div>
        <p className="btc-receipt-muted mt-3 text-[11px] leading-snug">
          {receipt.status !== 'completed' ? `Your ${methodLabel.toLowerCase()} is ${receipt.status}.` : m === 'deposit' ? 'Crypto received in your wallet. Please check your transaction details.' : 'Crypto transferred out of your wallet. Please contact the recipient platform for your transaction receipt.'}
        </p>
        {m === 'withdrawal' && <p className="btc-receipt-yellow mt-1 text-[11px] font-medium">Why hasn’t my withdrawal arrived?</p>}
      </div>
      <div className="px-3 pt-4">
        {detailRow(`${methodLabel} Wallet`, 'Spot Wallet')}
        {detailRow('Network', tokenConfig.network === 'TRC20' ? 'TRX' : tokenConfig.network)}
        {detailRow('Address', receipt.toAddress, true)}
        {detailRow('Txid', receipt.txnId, true)}
        {detailRow('Network fee', `${receipt.fees} ${tokenConfig.symbol}`)}
        {detailRow('Date', `${dateText} ${receipt.time}`)}
      </div>
      <div className="btc-receipt-banner mx-6 mt-4 flex items-center gap-3 rounded px-3 py-2.5">
        <ShieldCheck className="btc-receipt-yellow h-6 w-6 shrink-0" />
        <span className="text-[10px] leading-snug">Enable one-step withdrawal to withdraw to whitelisted addresses easily.</span>
        <ArrowRight className="btc-receipt-muted h-4 w-4 shrink-0" />
      </div>
      <p className="btc-receipt-yellow mt-5 text-center text-xs font-medium">Need help? View FAQs</p>
      <footer className="mt-auto px-4 pb-2 pt-20">
        <div className="btc-receipt-save flex h-11 items-center justify-center rounded text-sm font-medium">Save Address</div>
        <div className="btc-receipt-home mx-auto mt-7 h-1 w-32 rounded-full" />
      </footer>
    </div>
  );
};

const Row: React.FC<{ k: string; v: React.ReactNode; copyable?: boolean; last?: boolean }> = ({ k, v, copyable, last }) => (
  <div className={`flex items-start justify-between gap-4 py-3.5 ${last ? '' : 'border-b border-[#f5f5f5]'}`}>
    <div className="text-[#707a8a] text-[13px]">{k}</div>
    <div className="flex items-center gap-2 text-[#1e2329] text-[13px] max-w-[60%] text-right break-all">
      {v}
      {copyable && <Copy className="h-3.5 w-3.5 text-[#929aa5] flex-shrink-0" />}
    </div>
  </div>
);

export default ReceiptGenerator;

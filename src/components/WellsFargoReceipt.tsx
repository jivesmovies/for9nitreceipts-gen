import { ArrowLeft, ArrowLeftRight, Bell, Check, Home, Landmark, Menu, Search, User, X } from 'lucide-react';

interface WellsFargoReceiptProps {
  receipt: {
    method: string; amount: string; fees: string; date: string; time: string;
    toAddress: string; txnId: string; status: string; fontSize: string;
    bankName: string; accountNumber: string; memo: string;
  };
}

export function WellsFargoReceipt({ receipt }: WellsFargoReceiptProps) {
  const m = receipt.method;
  const amt = Number(String(receipt.amount).replace(/[^0-9.]/g, '')) || 0;
  const rawFee = Number(receipt.fees);
  const fee = m === 'wire' ? (rawFee >= 1 ? rawFee : 30) : 0;
  const money = (v: number) => `$${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const d = new Date(receipt.date);
  const valid = !Number.isNaN(d.getTime());
  const mmddyyyy = valid ? d.toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' }) : receipt.date;
  const mmddyy = valid ? d.toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: '2-digit' }) : receipt.date;
  const longDate = valid ? d.toLocaleDateString('en-US', { weekday: 'long', month: '2-digit', day: '2-digit', year: 'numeric' }) : receipt.date;
  const status = receipt.status === 'completed' ? 'Completed' : receipt.status === 'pending' ? 'Pending' : 'Failed';
  const name = receipt.toAddress || 'Recipient';
  const acct = (receipt.accountNumber || '0000').slice(-4);
  const ok = receipt.status !== 'failed';
  const StatusIcon = receipt.status === 'failed' ? X : Check;

  if (m === 'wire') {
    const row = (label: string, value: string) => (
      <div className="wf-wire-row" key={label}><span>{label}</span><span>{value}</span></div>
    );
    return (
      <div className="wf-receipt" data-font={receipt.fontSize}>
        <header className="wf-brandbar relative flex h-12 items-center justify-center">
          <ArrowLeft className="absolute left-3 h-6 w-6" />
          <span className="wf-wordmark text-xl">WELLS FARGO</span>
        </header>
        <div className="wf-goldline" />
        <h2 className="wf-title py-3 text-center text-xl">Wire Money - Details</h2>
        <section className="wf-wire flex-1">
          {row('To', `${name}\nUnited States ...${acct}`)}
          {row('From', `EVERYDAY CHECKING ...${acct === '0000' ? '8928' : String((Number(acct) * 7) % 10000).padStart(4, '0')}`)}
          {row('Amount', money(amt))}
          {row('Fees', money(fee))}
          {row('Total from account', money(amt + fee))}
          {row('Send on', mmddyyyy)}
          {row('Deliver by', mmddyyyy)}
          {row("Message to recipient's bank", receipt.memo || '-')}
          {row('Status', status)}
          {row('Confirmation number', receipt.txnId)}
        </section>
        <nav className="wf-tabbar grid grid-cols-5 py-2 text-center text-[11px]">
          <span className="flex flex-col items-center gap-1"><Home className="h-5 w-5" />Accounts</span>
          <span className="flex flex-col items-center gap-1"><Landmark className="h-5 w-5" />Transfer</span>
          <span className="flex flex-col items-center gap-1"><ArrowLeftRight className="h-5 w-5" />Zelle®</span>
          <span className="flex flex-col items-center gap-1"><Landmark className="h-5 w-5" />Deposit</span>
          <span className="flex flex-col items-center gap-1"><Menu className="h-5 w-5" />Menu</span>
        </nav>
      </div>
    );
  }

  if (m === 'payment') {
    const row = (label: string, value: React.ReactNode) => (
      <div className="wf-pay-row" key={label}><span>{label}</span><span className="font-semibold">{value}</span></div>
    );
    return (
      <div className="wf-receipt" data-font={receipt.fontSize}>
        <header className="wf-brandbar flex h-11 items-center justify-between px-3">
          <User className="h-6 w-6" /><span className="wf-wordmark text-lg">WELLS FARGO</span><Menu className="h-6 w-6" />
        </header>
        <div className="wf-subbar relative flex h-11 items-center justify-center text-sm">
          <ArrowLeft className="absolute left-3 h-5 w-5" />Payment Sent
        </div>
        <div className="mt-6 text-center text-2xl">{money(amt)}</div>
        <div className="mt-4 text-center text-lg">Sent to {name}</div>
        <section className="mt-8 flex-1 pr-4">
          {row('Sent', mmddyy)}
          {row('Expected delivery', mmddyy)}
          {row('Status', <span className="wf-link-status">{status}</span>)}
          {row('Confirmation', receipt.txnId)}
        </section>
        <footer className="wf-divider px-2 pb-4 pt-6">
          <div className="wf-close flex h-10 items-center justify-center rounded text-sm">Close</div>
        </footer>
      </div>
    );
  }

  if (m === 'deposit') {
    const row = (label: string, value: string) => (
      <div className="wf-dep-row" key={label}><span>{label}</span><span>{value}</span></div>
    );
    const next = valid ? new Date(d.getTime() + 86400000).toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: '2-digit' }) : mmddyy;
    return (
      <div className="wf-receipt" data-font={receipt.fontSize}>
        <div className="flex items-center justify-between px-5 pt-3"><span className="wf-light text-2xl">Confirmation</span></div>
        <div className={`wf-check mx-auto mt-8 flex h-20 w-20 items-center justify-center rounded-full ${ok ? '' : 'wf-check-failed'}`}><StatusIcon className="h-12 w-12" strokeWidth={2} /></div>
        <p className="mt-6 px-8 text-center text-base font-semibold leading-snug">You made this deposit on {longDate.replace(',', ',')} at {receipt.time} PT.</p>
        <p className="mt-2 text-center text-sm">CONFIRMATION: {receipt.txnId}</p>
        <section className="wf-dep mx-6 mt-5 py-3">
          {row('TO', `${(receipt.bankName && !/chase/i.test(receipt.bankName) ? receipt.bankName : 'BUSINESS CHECKING').toUpperCase()} ...${acct}`)}
          {row('AMOUNT', money(amt))}
          {row('DEPOSIT CREDIT DATE', mmddyy)}
          {row('AVAILABLE', `${money(amt)} on ${next}`)}
        </section>
        <p className="mt-4 px-10 text-center text-sm">A confirmation has been sent to your primary email address and secure inbox.</p>
        <p className="wf-purple mt-4 text-center text-sm font-semibold">What should I do with my check?</p>
        <div className="wf-outline mx-12 mt-5 flex h-10 items-center justify-center rounded-full text-sm font-semibold">Deposit another check</div>
        <nav className="wf-tabbar mt-auto grid grid-cols-5 py-2 text-center text-[11px]">
          <span className="flex flex-col items-center gap-1"><Home className="h-5 w-5" />Accounts</span>
          <span className="wf-active flex flex-col items-center gap-1"><Landmark className="h-5 w-5" />Deposit</span>
          <span className="flex flex-col items-center gap-1"><ArrowLeftRight className="h-5 w-5" />Pay & Transfer</span>
          <span className="flex flex-col items-center gap-1"><Search className="h-5 w-5" />Explore</span>
          <span className="flex flex-col items-center gap-1"><Menu className="h-5 w-5" />Menu</span>
        </nav>
      </div>
    );
  }

  if (m === 'withdrawal') {
    const row = (label: string, value: string, sub?: string) => (
      <div className="wf-sched-row" key={label}><span>{label}</span><span>{value}{sub && <small className="block">{sub}</small>}</span></div>
    );
    return (
      <div className="wf-receipt wf-sched" data-font={receipt.fontSize}>
        <div className={`wf-ring mx-auto mt-6 flex h-16 w-16 items-center justify-center rounded-full ${ok ? '' : 'wf-check-failed'}`}><StatusIcon className="h-9 w-9" strokeWidth={2} /></div>
        <h2 className="mb-5 mt-6 text-center text-2xl font-semibold">{receipt.status === 'completed' ? 'Your transfer is scheduled' : receipt.status === 'pending' ? 'Your transfer is pending' : 'Your transfer failed'}</h2>
        <section className="wf-sched-card">
          {row('From', `Everyday Checking - ${acct}`)}
          {row('To', `${name}${receipt.bankName ? ` - ${receipt.bankName}` : ''}`)}
          {row('Date', valid ? d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : receipt.date)}
          {row('Amount', money(amt))}
          {row('Confirmation #', receipt.txnId)}
        </section>
        <div className="wf-fine space-y-3 px-4 py-5 text-xs leading-relaxed">
          <p>Please make sure there are sufficient funds in the account from which you are withdrawing money in order to avoid a possible fee. If funds are not available on the payment date, we may make additional attempts to process the transfer request.</p>
          <p>You can edit or cancel this payment until 11:59 PM ET the day before this transaction is scheduled. Scheduled payments that fall on a weekend or holiday may not post to your account until the next business day.</p>
        </div>
      </div>
    );
  }

  // transfer (default)
  const row = (label: string, value: string, sub?: string) => (
    <div className="wf-tx-row" key={label}><span>{label}</span><span>{value}{sub && <small className="block">{sub}</small>}</span></div>
  );
  return (
    <div className="wf-receipt" data-font={receipt.fontSize}>
      <header className="flex items-center gap-3 px-4 pt-4">
        <X className="h-6 w-6" />
        <div className="wf-ask flex flex-1 items-center gap-2 rounded-full px-3 py-1.5 text-base"><Search className="h-4 w-4" />Ask Fargo</div>
        <Bell className="h-5 w-5" /><span className="text-sm leading-tight">Sign<br />off</span>
      </header>
      <div className={`wf-check mx-auto mt-8 flex h-20 w-20 items-center justify-center rounded-full ${ok ? '' : 'wf-check-failed'}`}><StatusIcon className="h-12 w-12" strokeWidth={2} /></div>
      <p className="mt-6 px-8 text-center text-base font-semibold leading-snug">Your transaction has been {receipt.status === 'pending' ? 'scheduled' : receipt.status === 'failed' ? 'declined' : 'made'} on {mmddyy} at {receipt.time} Pacific Time.</p>
      <section className="mt-6 px-4">
        {row('From', `Everyday Checking\n...${acct}`)}
        {row('To', `${name}${receipt.bankName ? `\n${receipt.bankName}` : ''}`)}
        {row('How often', 'Once')}
        {row('Send on', mmddyy)}
        {row('Amount', money(amt))}
        {row('Optional memo', receipt.memo || '-')}
        {row('Confirmation', receipt.txnId)}
      </section>
      <div className="wf-divider mx-4 mt-4 pb-6 pt-5 text-center text-sm">
        <p>Transfer cannot be canceled.</p>
        <p className="wf-purple mt-1 underline">Important Information Below</p>
      </div>
    </div>
  );
}

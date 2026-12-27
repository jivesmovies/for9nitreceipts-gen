import { ArrowLeft, Bitcoin, Check, Clock, Coins, DollarSign, Share2, X } from 'lucide-react';

interface CryptoComReceiptProps {
  receipt: {
    method: string; amount: string; fees: string; usdPrice: string;
    date: string; time: string; toAddress: string; txnId: string;
    status: string; fontSize: string; bankName: string; accountNumber: string;
    memo: string; cryptoDepositFiat?: boolean;
  };
  token: { symbol: string; network: string };
}

export function CryptoComReceipt({ receipt, token }: CryptoComReceiptProps) {
  const payment = receipt.method === 'transfer' || receipt.method === 'payment';
  const received = receipt.method === 'payment';
  const deposit = receipt.method === 'deposit';
  const fiat = deposit && receipt.cryptoDepositFiat;
  const amount = Number(receipt.amount) || 0;
  const fee = Number(receipt.fees) || 0;
  const money = (value: number) => value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const usd = money(fiat ? amount : amount * (Number(receipt.usdPrice) || 0));
  const date = new Date(receipt.date);
  const dateText = Number.isNaN(date.getTime()) ? receipt.date : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const statusText = receipt.status === 'completed' ? 'Completed' : receipt.status === 'pending' ? 'Pending' : 'Failed';
  const tokenName = token.symbol === 'BTC' ? 'Bitcoin' : token.symbol === 'ETH' ? 'Ethereum' : token.symbol === 'USDT' ? 'Tether' : 'USD Coin';
  const row = (label: string, value: string, address = false) => (
    <div className="cryptocom-row" key={label}>
      <span>{label}</span><span className={address ? 'cryptocom-address' : ''}>{value}</span>
    </div>
  );

  if (payment) {
    const title = `Payment ${received ? 'Received' : 'Sent'}`;
    return (
      <div className="cryptocom-receipt cryptocom-payment" data-status={receipt.status} data-font={receipt.fontSize}>
        <h2 className="pt-10 text-center text-lg font-semibold">{receipt.status === 'completed' ? title : `${title} · ${statusText}`}</h2>
        <div className="cryptocom-payment-icon mx-auto mt-8 flex items-center justify-center">
          {receipt.status === 'completed' ? <Check className="h-20 w-20" strokeWidth={1.7} /> : receipt.status === 'pending' ? <Clock className="h-20 w-20" strokeWidth={1.7} /> : <X className="h-20 w-20" strokeWidth={1.7} />}
        </div>
        <div className="cryptocom-payment-amount mt-12 text-center">${usd}</div>
        <div className="mt-3 flex items-center justify-center gap-2 text-base">
          <span className="cryptocom-token flex h-6 w-6 items-center justify-center rounded-full" data-token={token.symbol}>
            {token.symbol === 'BTC' ? <Bitcoin className="h-4 w-4" /> : token.symbol === 'ETH' ? <Coins className="h-4 w-4" /> : <DollarSign className="h-4 w-4" />}
          </span>{receipt.amount} {token.symbol}
        </div>
        <p className="mt-6 px-5 text-center text-sm leading-relaxed">Your payment has been {received ? 'received from' : 'sent to'}<br /><span className="break-all">{receipt.toAddress}</span></p>
        <div className="mt-6 flex items-center justify-between px-5 text-sm">
          <span className="flex items-center gap-2"><span className="cryptocom-save-square" />Save address</span>
          <span className="flex items-center gap-2"><Share2 className="h-5 w-5" />Share</span>
        </div>
        <div className="cryptocom-note mx-5 mt-5 rounded-lg px-3 py-4 text-sm">{receipt.memo || 'Add a personal note'}</div>
        <footer className="mt-auto px-5 pb-3 pt-20">
          <div className="cryptocom-payment-close flex h-10 items-center justify-center rounded-lg font-semibold">Close</div>
          <div className="cryptocom-home mx-auto mt-4 h-1 w-32 rounded-full" />
        </footer>
      </div>
    );
  }

  return (
    <div className="cryptocom-receipt" data-font={receipt.fontSize}>
      <header className="cryptocom-header px-5 pb-9 pt-5">
        <ArrowLeft className="mb-7 h-6 w-6" />
        <h2 className="text-2xl leading-snug">{fiat ? 'USD Deposit' : `${deposit ? 'Deposit' : 'Withdraw'} ${token.symbol} (${tokenName})`}</h2>
        {!fiat && <p className="cryptocom-status mt-5 text-base" data-status={receipt.status}>{statusText}</p>}
        <p className="mt-3 text-base">{dateText} at {receipt.time}</p>
      </header>
      <main className="flex flex-1 flex-col px-5 pb-5 pt-10">
        <div className={`cryptocom-amount ${deposit && !fiat ? 'cryptocom-incoming' : ''}`}>
          {fiat ? <><span className="cryptocom-muted text-2xl">$</span>{money(amount)}</> : <>{deposit ? '+' : ''}{receipt.amount}</>}
          <span className="cryptocom-muted ml-2 text-2xl">{fiat ? 'USD' : token.symbol}</span>
        </div>
        {!fiat && <div className={`cryptocom-fiat mt-2 self-start rounded-lg border px-2 py-1 text-sm ${deposit ? 'cryptocom-incoming' : ''}`}>{deposit ? '+' : ''}${usd} USD</div>}
        {fiat ? <>
          <p className="cryptocom-muted mt-9 text-base leading-7">Crypto.com has credited you this amount to buy crypto immediately. We will notify you once this amount is available for withdrawal after it is processed (takes up to 7 business days).</p>
          <p className="cryptocom-muted mt-12 text-xs leading-5">Please Note: Fund availability varies by financial institution and region. It can take up to 30 minutes for the transaction to be available in the USD Fiat Wallet.</p>
          <section className="mt-12">
            <h3 className="cryptocom-details-title">Transaction Detail</h3>
            {row('Deposit From', `${receipt.bankName}\nAccount ending in ${receipt.accountNumber}`)}
            {row('Method', 'Instant Deposit')}
            {row('Reference', receipt.txnId)}
          </section>
        </> : <section className={deposit ? 'mt-10' : 'mt-28'}>
          <h3 className="cryptocom-details-title">{deposit ? 'Deposit' : 'Withdrawal'} details</h3>
          {!deposit && row('Sending', `${receipt.amount} ${token.symbol}`)}
          {row(deposit ? 'Deposit from' : 'Withdraw to', receipt.toAddress, !deposit)}
          {row('Network Type', token.network)}
          {deposit ? <>{row("Sender's Name", receipt.memo || '-')}{row('Wallet Type', '-')}</> : <>{row('Fee', `${receipt.fees} ${token.symbol}`)}{row('Total', `${Number((amount + fee).toFixed(8))} ${token.symbol}`)}</>}
          {row('Transaction ID', receipt.txnId)}
        </section>}
        <div className="cryptocom-home mx-auto mt-auto h-1 w-32 rounded-full" />
      </main>
    </div>
  );
}
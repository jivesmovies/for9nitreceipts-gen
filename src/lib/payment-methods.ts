export const PAYMENT_METHODS = [
  { id: "btc", label: "Bitcoin (BTC)", hint: "BTC network", defaultEnabled: true },
  { id: "usdt", label: "USDT-TRC20", hint: "TRON network", defaultEnabled: true },
  { id: "eth", label: "ETH", hint: "Ethereum mainnet · native ETH", defaultEnabled: true },
  { id: "ltc", label: "Litecoin (LTC)", hint: "LTC network", defaultEnabled: true },
  { id: "sepolia", label: "Sepolia", hint: "Test ETH · no real-world value", defaultEnabled: false },
  { id: "bnb", label: "BNB", hint: "BNB Smart Chain · native BNB", defaultEnabled: false },
] as const;

export function isPaymentMethodEnabled(methodId: string, disabled: Record<string, boolean>) {
  const method = PAYMENT_METHODS.find(({ id }) => id === methodId);
  return method ? !(disabled[methodId] ?? !method.defaultEnabled) : false;
}

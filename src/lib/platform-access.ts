export const CORE_DEFAULT_PLATFORMS = ['bitcoin', 'binance', 'cashapp', 'paypal'] as const;
export const PLATFORM_OPTIONS = [
  { id: 'bitcoin', name: 'Bitcoin Wallet' },
  { id: 'binance', name: 'Binance' },
  { id: 'cashapp', name: 'Cash App' },
  { id: 'paypal', name: 'PayPal' },
  { id: 'coinbase', name: 'Coinbase' },
  { id: 'crypto.com', name: 'Crypto.com' },
  { id: 'wellsfargo', name: 'Wells Fargo' },
  { id: 'bofa', name: 'Bank of America' },
  { id: 'chase', name: 'Chase Bank' },
  { id: 'revolut', name: 'Revolut' },
  { id: 'bybit', name: 'Bybit' },
  { id: 'bitget', name: 'Bitget' },
  { id: 'metamask', name: 'MetaMask' },
  { id: 'trustwallet', name: 'Trust Wallet' },
] as const;
export type ReceiptPlatform = typeof PLATFORM_OPTIONS[number]['id'];
export const ACCESS_OPTIONS = [
  ...PLATFORM_OPTIONS,
  { id: 'sms', name: 'SMS' },
  { id: 'email', name: 'Email' },
  { id: 'boarding_pass', name: 'Boarding Pass' },
] as const;
export const DEFAULT_PLATFORMS: readonly string[] = ACCESS_OPTIONS.map(({ id }) => id);
export const PLATFORM_UNAVAILABLE_MESSAGE = 'Not available at the moment. Contact admin.';
export const AVAILABLE_GROUP_LABEL = 'Available to you';
export const UNAVAILABLE_GROUP_LABEL = 'Not available · contact admin';
// A missing override uses the defaults; an empty override intentionally blocks all platforms.
export function isPlatformAllowed(platform: string, override: readonly string[] | null = null) {
  return (override ?? DEFAULT_PLATFORMS).includes(platform);
}
// Accessible options keep their original order on top; the rest follow below.
export function partitionPlatformOptions<T extends { id: string }>(options: readonly T[], override: readonly string[] | null = null) {
  return {
    available: options.filter(o => isPlatformAllowed(o.id, override)),
    unavailable: options.filter(o => !isPlatformAllowed(o.id, override)),
  };
}
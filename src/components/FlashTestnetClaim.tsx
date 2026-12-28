import { useCallback, useEffect, useState } from "react";
import {
  BrowserProvider, Contract, formatEther, formatUnits, isAddress, parseUnits,
  type Eip1193Provider,
} from "ethers";
import { ExternalLink, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

declare global {
  interface Window {
    ethereum?: Eip1193Provider;
    tronLink?: {
      request: (request: { method: string }) => Promise<unknown>;
      tronWeb?: TronWebLike;
    };
    tronWeb?: TronWebLike;
  }
}

const SEPOLIA_CHAIN_ID = 11155111;
const TRON_CHAIN_ID = 728126428;
const EDU_TOKEN_ABI = [
  "function symbol() view returns (string)",
  "function decimals() view returns (uint8)",
  "function balanceOf(address account) view returns (uint256)",
  "function mint(address to, uint256 amount)",
  "function transfer(address to, uint256 amount) returns (bool)",
];

type TronContractFunction = {
  call: () => Promise<unknown>;
  send: (options: { feeLimit: number }) => Promise<unknown>;
};

type TronTokenContract = {
  symbol: () => TronContractFunction;
  decimals: () => TronContractFunction;
  balanceOf: (address: string) => TronContractFunction;
  transfer: (to: string, amount: string) => TronContractFunction;
};

type TronWebLike = {
  defaultAddress?: { base58?: string };
  fullNode?: { host?: string };
  isAddress?: (address: string) => boolean;
  contract: (abi: readonly object[], address: string) => Promise<TronTokenContract>;
};

type NetworkKey = "sepolia" | "ethereum" | "tron_usdt" | "bnb";
type EnabledNetwork = {
  enabled: boolean;
  contract_address: string | null;
  chain_id: number;
  network_name: string;
  token_symbol: string;
  is_native: boolean;
};

type FlashPublicSettings = {
  contract_address: string | null;
  gas_fee_trc20_wallet: string | null;
  token_symbol: string;
  is_active: boolean;
  chain_id: number;
  network_name: string;
  multi_wallet_enabled: boolean;
  enabled_networks: Record<NetworkKey, EnabledNetwork>;
  withdrawal_tiers: WithdrawalTier[];
  withdrawal_fee_addresses: Record<NetworkKey, string>;
};

type WithdrawalTier = { amount: number; fee_usd: number | null; enabled: boolean };

type ClaimRecord = {
  id: string;
  tx_hash: string;
  destination_wallet: string;
  amount: string;
  token_symbol: string;
  network_key: NetworkKey;
  network_name: string;
  created_at: string;
  tier_usd: number | null;
  fee_amount: number;
  fee_tx_hash: string | null;
  status: string;
};

const NETWORK_KEYS: NetworkKey[] = ["sepolia", "ethereum", "tron_usdt", "bnb"];
const TRON_ADDRESS_REGEX = /^T[1-9A-HJ-NP-Za-km-z]{33}$/;
const FALLBACK_MARKET_PRICES = { ethUsd: 3200, bnbUsd: 600 };

type MarketPrices = typeof FALLBACK_MARKET_PRICES;

function getTierTokenAmount(tierUsd: number, networkKey: NetworkKey, prices: MarketPrices): string {
  if (networkKey === "tron_usdt") return String(tierUsd);
  const usdPrice = networkKey === "bnb" ? prices.bnbUsd : prices.ethUsd;
  return (tierUsd / usdPrice).toFixed(8).replace(/\.?0+$/, "");
}

function formatTokenAmount(amount: string): string {
  return Number(amount).toLocaleString(undefined, { maximumFractionDigits: 8 });
}

const NETWORK_OPTIONS: Record<NetworkKey, { label: string; chainId: number }> = {
  sepolia: { label: "Sepolia (ETH Testnet)", chainId: SEPOLIA_CHAIN_ID },
  ethereum: { label: "ETH (Ethereum Mainnet)", chainId: 1 },
  tron_usdt: { label: "USDT-TRC20 (TRON)", chainId: TRON_CHAIN_ID },
  bnb: { label: "BNB Smart Chain", chainId: 56 },
};

function isNetworkKey(value: string): value is NetworkKey {
  return NETWORK_KEYS.some((key) => key === value);
}

function parseEnabledNetworks(
  value: unknown,
  fallback: Pick<FlashPublicSettings, "contract_address" | "token_symbol"> | null = null,
): Record<NetworkKey, EnabledNetwork> {
  const defaults: Record<NetworkKey, EnabledNetwork> = {
    sepolia: {
      enabled: false,
      contract_address: fallback?.contract_address ?? null,
      chain_id: SEPOLIA_CHAIN_ID,
      network_name: "Sepolia (ETH Testnet)",
      token_symbol: fallback?.token_symbol ?? "EDU",
      is_native: false,
    },
    ethereum: { enabled: false, contract_address: null, chain_id: 1, network_name: "Ethereum Mainnet", token_symbol: "ETH", is_native: true },
    tron_usdt: { enabled: false, contract_address: null, chain_id: TRON_CHAIN_ID, network_name: "TRON Mainnet", token_symbol: "USDT", is_native: false },
    bnb: { enabled: false, contract_address: null, chain_id: 56, network_name: "BNB Smart Chain", token_symbol: "BNB", is_native: true },
  };
  if (typeof value !== "object" || value === null || Array.isArray(value)) return defaults;

  const storedNetworks = value as Record<string, unknown>;
  for (const key of Object.keys(defaults) as NetworkKey[]) {
    const aliases = key === "ethereum"
      ? ["ethereum", "eth"]
      : key === "tron_usdt"
        ? ["tron_usdt", "usdt_trc20"]
        : [key];
    const stored = aliases.map((alias) => storedNetworks[alias]).find((entry) => entry !== undefined && entry !== null);
    if (typeof stored === "boolean") {
      defaults[key].enabled = stored;
      continue;
    }
    if (typeof stored !== "object" || stored === null || Array.isArray(stored)) continue;
    const item = stored as Record<string, unknown>;
    const contractAddress = item.contract_address ?? item.contractAddress;
    defaults[key] = {
      ...defaults[key],
      enabled: item.enabled === true,
      contract_address: typeof contractAddress === "string" ? contractAddress : defaults[key].contract_address,
      chain_id: typeof item.chain_id === "number" ? item.chain_id : defaults[key].chain_id,
      network_name: typeof item.network_name === "string" ? item.network_name : defaults[key].network_name,
      token_symbol: typeof item.token_symbol === "string" ? item.token_symbol : defaults[key].token_symbol,
      is_native: typeof item.is_native === "boolean" ? item.is_native : defaults[key].is_native,
    };
  }
  const trc20ContractAddress = storedNetworks.trc20_contract_address
    ?? storedNetworks.trc20ContractAddress
    ?? storedNetworks.usdt_trc20_contract_address;
  if (!defaults.tron_usdt.contract_address && typeof trc20ContractAddress === "string") {
    defaults.tron_usdt.contract_address = trc20ContractAddress;
  }
  return defaults;
}

const WITHDRAWAL_TIER_AMOUNTS = [1000, 5000, 10000, 25000, 50000, 75000, 100000] as const;
const DEFAULT_WITHDRAWAL_TIERS: WithdrawalTier[] = [
  { amount: 1000, fee_usd: 25, enabled: true },
  { amount: 5000, fee_usd: 50, enabled: true },
  { amount: 10000, fee_usd: 75, enabled: true },
  { amount: 25000, fee_usd: null, enabled: false },
  { amount: 50000, fee_usd: null, enabled: false },
  { amount: 75000, fee_usd: null, enabled: false },
  { amount: 100000, fee_usd: null, enabled: false },
];

function parseWithdrawalTiers(value: unknown): WithdrawalTier[] {
  if (!Array.isArray(value)) return DEFAULT_WITHDRAWAL_TIERS;
  return WITHDRAWAL_TIER_AMOUNTS.map((amount) => {
    const item = value.find((tier) => (
      typeof tier === "object"
      && tier !== null
      && !Array.isArray(tier)
      && "amount" in tier
      && tier.amount === amount
    ));
    if (typeof item !== "object" || item === null || Array.isArray(item)) {
      return DEFAULT_WITHDRAWAL_TIERS.find((tier) => tier.amount === amount) ?? { amount, fee_usd: null, enabled: false };
    }
    const tier = item as Record<string, unknown>;
    const fee = tier.fee_usd;
    return {
      amount,
      fee_usd: typeof fee === "number" && Number.isFinite(fee) && fee >= 0 ? fee : null,
      enabled: tier.enabled === true,
    };
  });
}

function parseWithdrawalFeeAddresses(value: unknown): Record<NetworkKey, string> {
  const addresses: Record<NetworkKey, string> = { sepolia: "", ethereum: "", tron_usdt: "", bnb: "" };
  if (typeof value !== "object" || value === null || Array.isArray(value)) return addresses;
  const stored = value as Record<string, unknown>;
  for (const key of NETWORK_KEYS) {
    const aliases = key === "ethereum"
      ? ["ethereum", "eth"]
      : key === "tron_usdt"
        ? ["tron_usdt", "usdt_trc20"]
        : [key];
    const address = aliases.map((alias) => stored[alias]).find((entry) => typeof entry === "string");
    if (typeof address === "string") addresses[key] = address;
  }
  return addresses;
}

const TRC20_ABI = [
  { constant: true, inputs: [], name: "symbol", outputs: [{ name: "", type: "string" }], type: "function" },
  { constant: true, inputs: [], name: "decimals", outputs: [{ name: "", type: "uint8" }], type: "function" },
  { constant: true, inputs: [{ name: "account", type: "address" }], name: "balanceOf", outputs: [{ name: "", type: "uint256" }], type: "function" },
  { constant: false, inputs: [{ name: "to", type: "address" }, { name: "amount", type: "uint256" }], name: "transfer", outputs: [{ name: "", type: "bool" }], type: "function" },
] as const;

const EVM_CHAIN_PARAMS: Record<Exclude<NetworkKey, "tron_usdt">, {
  chainId: string;
  chainName: string;
  rpcUrls: string[];
  blockExplorerUrls: string[];
}> = {
  sepolia: {
    chainId: "0xaa36a7",
    chainName: "Sepolia",
    rpcUrls: ["https://rpc.sepolia.org"],
    blockExplorerUrls: ["https://sepolia.etherscan.io"],
  },
  ethereum: {
    chainId: "0x1",
    chainName: "Ethereum Mainnet",
    rpcUrls: ["https://cloudflare-eth.com"],
    blockExplorerUrls: ["https://etherscan.io"],
  },
  bnb: {
    chainId: "0x38",
    chainName: "BNB Smart Chain",
    rpcUrls: ["https://bsc-dataseed.binance.org"],
    blockExplorerUrls: ["https://bscscan.com"],
  },
};

function getStringValue(value: unknown): string {
  if (typeof value === "string" || typeof value === "number" || typeof value === "bigint") return String(value);
  if (typeof value === "object" && value !== null && "toString" in value && typeof value.toString === "function") {
    return value.toString();
  }
  throw new Error("The wallet returned an invalid transaction or token value.");
}

function getTronTransactionHash(value: unknown): string {
  if (typeof value === "string" && /^[0-9a-fA-F]{64}$/.test(value)) return value;
  if (typeof value === "object" && value !== null) {
    const record = value as Record<string, unknown>;
    const hash = record.txid ?? record.txID ?? record.transaction_id;
    if (typeof hash === "string" && /^[0-9a-fA-F]{64}$/.test(hash)) return hash;
  }
  throw new Error("TRON wallet did not return a valid transaction ID.");
}

function getTransactionExplorer(networkKey: NetworkKey, txHash: string): string {
  if (networkKey === "tron_usdt") return `https://tronscan.org/#/transaction/${txHash}`;
  if (networkKey === "ethereum") return `https://etherscan.io/tx/${txHash}`;
  if (networkKey === "bnb") return `https://bscscan.com/tx/${txHash}`;
  return `https://sepolia.etherscan.io/tx/${txHash}`;
}

function getManualWalletStorageKey(userId: string, networkKey: NetworkKey): string {
  return `for9nit-wallet:${userId}:${networkKey}`;
}

function isValidWalletAddress(address: string, networkKey: NetworkKey): boolean {
  if (networkKey !== "tron_usdt") return isAddress(address);
  const tronWeb = window.tronLink?.tronWeb ?? window.tronWeb;
  return tronWeb?.isAddress ? tronWeb.isAddress(address) : /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(address);
}

export function FlashTestnetClaim({ userId }: { userId: string }) {
  const { toast } = useToast();
  const [settings, setSettings] = useState<FlashPublicSettings | null>(null);
  const [history, setHistory] = useState<ClaimRecord[]>([]);
  const [walletAddress, setWalletAddress] = useState("");
  const [manualWalletAddress, setManualWalletAddress] = useState("");
  const [manualAddressDraft, setManualAddressDraft] = useState("");
  const [walletInputMode, setWalletInputMode] = useState<"auto" | "manual">("auto");
  const [walletConnectionNote, setWalletConnectionNote] = useState("");
  const [amount, setAmount] = useState("");
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [pendingHash, setPendingHash] = useState("");
  const [pendingNetworkKey, setPendingNetworkKey] = useState<NetworkKey | "">("");
  const [selectedNetworkKey, setSelectedNetworkKey] = useState<NetworkKey | "">("");
  const [recipientWallet, setRecipientWallet] = useState("");
  const [selectedTierAmount, setSelectedTierAmount] = useState<number | null>(null);
  const [feeTransactionHash, setFeeTransactionHash] = useState("");
  const [feeReceiptFile, setFeeReceiptFile] = useState<File | null>(null);
  const [feeReceiptPath, setFeeReceiptPath] = useState("");
  const [feeReceiptInputKey, setFeeReceiptInputKey] = useState(0);
  const [uploadingFeeReceipt, setUploadingFeeReceipt] = useState(false);
  const [gasFeeWalletCopied, setGasFeeWalletCopied] = useState(false);
  const [requestingWithdrawal, setRequestingWithdrawal] = useState(false);
  const [walletBalance, setWalletBalance] = useState("");
  const [gasEstimate, setGasEstimate] = useState("");
  const [transferBusy, setTransferBusy] = useState(false);
  const [marketPrices, setMarketPrices] = useState<MarketPrices>(FALLBACK_MARKET_PRICES);
  const [hasLiveMarketPrices, setHasLiveMarketPrices] = useState(false);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const refreshPrices = async () => {
      try {
        const response = await fetch(
          "https://api.coingecko.com/api/v3/simple/price?ids=ethereum,binancecoin&vs_currencies=usd",
          { signal: controller.signal, headers: { Accept: "application/json" } },
        );
        if (!response.ok) throw new Error(`Market price request failed (${response.status}).`);
        const result = await response.json() as {
          ethereum?: { usd?: unknown };
          binancecoin?: { usd?: unknown };
        };
        const ethUsd = result.ethereum?.usd;
        const bnbUsd = result.binancecoin?.usd;
        const validEthPrice = typeof ethUsd === "number" && Number.isFinite(ethUsd) && ethUsd > 0;
        const validBnbPrice = typeof bnbUsd === "number" && Number.isFinite(bnbUsd) && bnbUsd > 0;
        if (active) {
          setMarketPrices({
            ethUsd: validEthPrice ? ethUsd : FALLBACK_MARKET_PRICES.ethUsd,
            bnbUsd: validBnbPrice ? bnbUsd : FALLBACK_MARKET_PRICES.bnbUsd,
          });
          setHasLiveMarketPrices(validEthPrice && validBnbPrice);
        }
      } catch {
        if (active && !controller.signal.aborted) {
          setMarketPrices(FALLBACK_MARKET_PRICES);
          setHasLiveMarketPrices(false);
        }
      }
    };

    void refreshPrices();
    const refreshInterval = window.setInterval(() => void refreshPrices(), 60_000);
    return () => {
      active = false;
      controller.abort();
      window.clearInterval(refreshInterval);
    };
  }, []);

  const loadHistory = useCallback(async () => {
    const { data, error } = await supabase
      .from("withdrawals")
      .select("id, tx_hash, destination_wallet, amount, token_symbol, network_key, network_name, created_at, tier_usd, fee_amount, fee_tx_hash, status")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) {
      toast({ title: "Could not load claim history", description: error.message, variant: "destructive" });
      return;
    }
    const records = (data ?? []).reduce<ClaimRecord[]>((validRecords, record) => {
      if (isNetworkKey(record.network_key)) validRecords.push({ ...record, network_key: record.network_key });
      return validRecords;
    }, []);
    if (records.length !== (data ?? []).length) {
      toast({ title: "Could not load claim history", description: "A transfer has an unsupported network identifier.", variant: "destructive" });
      return;
    }
    setHistory(records);
  }, [toast, userId]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const { data, error } = await supabase.rpc("get_flash_public_settings");
      if (error) {
        toast({ title: "Could not load testnet settings", description: error.message, variant: "destructive" });
      } else if (active) {
        const row = data?.[0];
        setSettings(row ? {
          ...row,
          enabled_networks: parseEnabledNetworks(row.enabled_networks, row),
          withdrawal_tiers: parseWithdrawalTiers(row.withdrawal_tiers),
          withdrawal_fee_addresses: parseWithdrawalFeeAddresses(row.withdrawal_fee_addresses),
        } : null);
      }
      if (active) {
        await loadHistory();
        setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [loadHistory, toast]);

  useEffect(() => {
    if (!settings?.multi_wallet_enabled) {
      setSelectedNetworkKey("");
      return;
    }
    const enabledNetworks = (Object.keys(NETWORK_OPTIONS) as NetworkKey[])
      .filter((key) => settings.enabled_networks[key]?.enabled);
    setSelectedNetworkKey((current) => current !== "" && enabledNetworks.includes(current)
      ? current
      : enabledNetworks[0] ?? "");
  }, [settings]);

  useEffect(() => {
    setFeeTransactionHash("");
    setFeeReceiptFile(null);
    setFeeReceiptPath("");
    setFeeReceiptInputKey((key) => key + 1);
  }, [selectedNetworkKey]);

  const selectedNetwork = selectedNetworkKey && settings?.enabled_networks[selectedNetworkKey]?.enabled
    ? settings.enabled_networks[selectedNetworkKey]
    : null;

  const availableWithdrawalTiers = settings?.withdrawal_tiers.filter((tier) => (
    tier.enabled && tier.fee_usd !== null && tier.fee_usd > 0
  )) ?? [];
  const selectedWithdrawalTier = availableWithdrawalTiers.find((tier) => tier.amount === selectedTierAmount) ?? null;
  const selectedTokenAmount = selectedNetworkKey && selectedWithdrawalTier
    ? getTierTokenAmount(selectedWithdrawalTier.amount, selectedNetworkKey, marketPrices)
    : "";

  const copyGasFeeWalletAddress = async () => {
    const address = settings?.gas_fee_trc20_wallet;
    if (!address) return;
    try {
      await navigator.clipboard.writeText(address);
      setGasFeeWalletCopied(true);
      window.setTimeout(() => setGasFeeWalletCopied(false), 1800);
      toast({ title: "Gas fee address copied" });
    } catch (error) {
      toast({
        title: "Could not copy fee address",
        description: error instanceof Error ? error.message : "Clipboard access is unavailable.",
        variant: "destructive",
      });
    }
  };

  const gasFeeWalletDisplay = settings?.gas_fee_trc20_wallet ? (
    <div className="rounded-md border bg-background p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold">Gas Fee Wallet (USDT-TRC20)</p>
        <Badge variant="secondary">USDT-TRC20 Network Only</Badge>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        Send the selected processing fee ({selectedWithdrawalTier ? `$${selectedWithdrawalTier.fee_usd?.toFixed(2)} USD` : "select a tier"}) as USDT on TRON to this address.
      </p>
      <div className="mt-2 flex items-center gap-2">
        <code className="min-w-0 flex-1 break-all text-xs">{settings.gas_fee_trc20_wallet}</code>
        <Button type="button" size="sm" variant="outline" onClick={() => void copyGasFeeWalletAddress()}>
          {gasFeeWalletCopied ? "Copied!" : "Copy Address"}
        </Button>
      </div>
    </div>
  ) : (
    <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">
      The USDT-TRC20 gas fee wallet is not configured. Ask an administrator to add one.
    </p>
  );

  useEffect(() => {
    const firstAvailable = settings?.withdrawal_tiers.find((tier) => (
      tier.enabled && tier.fee_usd !== null && tier.fee_usd > 0
    ));
    if (settings?.withdrawal_tiers.some((tier) => (
      tier.amount === selectedTierAmount && tier.enabled && tier.fee_usd !== null && tier.fee_usd > 0
    ))) return;
    setSelectedTierAmount(firstAvailable?.amount ?? null);
  }, [selectedTierAmount, settings?.withdrawal_tiers]);

  const connectWallet = async () => {
    if (!window.ethereum) {
      toast({ title: "Wallet not found", description: "Install a browser wallet that supports Sepolia.", variant: "destructive" });
      return;
    }
    setConnecting(true);
    try {
      let provider = new BrowserProvider(window.ethereum);
      await provider.send("eth_requestAccounts", []);
      let network = await provider.getNetwork();
      if (network.chainId !== BigInt(SEPOLIA_CHAIN_ID)) {
        try {
          await provider.send("wallet_switchEthereumChain", [{ chainId: "0xaa36a7" }]);
        } catch (error) {
          const code = typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
          if (code !== 4902) throw error;
          await provider.send("wallet_addEthereumChain", [{
            chainId: "0xaa36a7",
            chainName: "Sepolia",
            nativeCurrency: { name: "Sepolia Ether", symbol: "ETH", decimals: 18 },
            rpcUrls: ["https://rpc.sepolia.org"],
            blockExplorerUrls: ["https://sepolia.etherscan.io"],
          }]);
          await provider.send("wallet_switchEthereumChain", [{ chainId: "0xaa36a7" }]);
        }
        provider = new BrowserProvider(window.ethereum);
        network = await provider.getNetwork();
      }
      if (network.chainId !== BigInt(SEPOLIA_CHAIN_ID)) {
        throw new Error("Switch the connected wallet to Sepolia (chain 11155111) and try again.");
      }
      const accounts = await provider.send("eth_accounts", []) as string[];
      if (!accounts[0]) throw new Error("The wallet did not return an account.");
      setWalletAddress(accounts[0]);
    } catch (error) {
      toast({
        title: "Could not connect wallet",
        description: error instanceof Error ? error.message : "The wallet connection was rejected.",
        variant: "destructive",
      });
    } finally {
      setConnecting(false);
    }
  };

  useEffect(() => {
    setWalletAddress("");
    setManualWalletAddress("");
    setWalletBalance("");
    setGasEstimate("");
    setRecipientWallet("");
    setManualAddressDraft("");
    if (!userId || !selectedNetworkKey) return;
    try {
      const savedAddress = window.localStorage.getItem(getManualWalletStorageKey(userId, selectedNetworkKey));
      if (savedAddress && isValidWalletAddress(savedAddress, selectedNetworkKey)) {
        setManualWalletAddress(savedAddress);
        setManualAddressDraft(savedAddress);
        setRecipientWallet(savedAddress);
      }
    } catch (error) {
      toast({
        title: "Could not load saved wallet address",
        description: error instanceof Error ? error.message : "Browser storage is unavailable.",
        variant: "destructive",
      });
    }
  }, [selectedNetworkKey, toast, userId]);

  const readTransferBalance = async (
    address: string,
    networkKey: NetworkKey,
    network: EnabledNetwork,
  ): Promise<{ balance: string; gasEstimate: string }> => {
    if (networkKey === "tron_usdt") {
      const tronWeb = window.tronLink?.tronWeb ?? window.tronWeb;
      if (!tronWeb || !network.contract_address) throw new Error("Connect TronLink and configure the USDT-TRC20 contract.");
      const host = tronWeb.fullNode?.host?.toLowerCase() ?? "";
      if (!host.includes("api.trongrid.io") || host.includes("shasta") || host.includes("nile")) {
        throw new Error("Switch TronLink to TRON mainnet before using USDT-TRC20.");
      }
      const token = await tronWeb.contract(TRC20_ABI, network.contract_address);
      const symbol = getStringValue(await token.symbol().call());
      if (symbol !== network.token_symbol) throw new Error(`The configured TRC-20 contract symbol is ${symbol}, not ${network.token_symbol}.`);
      const decimals = Number(getStringValue(await token.decimals().call()));
      if (!Number.isInteger(decimals) || decimals < 0 || decimals > 18) throw new Error("The TRC-20 contract has unsupported decimal precision.");
      const baseUnits = BigInt(getStringValue(await token.balanceOf(address).call()));
      const balance = formatUnits(baseUnits, decimals);
      return { balance, gasEstimate: "Shown by TronLink (TRX)" };
    }

    if (!window.ethereum) throw new Error("Install MetaMask, Trust Wallet, or another EVM browser wallet.");
    const provider = new BrowserProvider(window.ethereum);
    const chain = await provider.getNetwork();
    if (chain.chainId !== BigInt(network.chain_id)) throw new Error(`Switch your wallet to ${network.network_name}.`);
    if (network.is_native) {
      const balanceBaseUnits = await provider.getBalance(address);
      const feeData = await provider.getFeeData();
      const feePerGas = feeData.maxFeePerGas ?? feeData.gasPrice ?? 0n;
      const gasReserve = feePerGas * 21000n * 12n / 10n;
      return {
        balance: formatEther(balanceBaseUnits),
        gasEstimate: feePerGas > 0n ? `~${formatEther(gasReserve)} ${networkKey === "bnb" ? "BNB" : "ETH"}` : "Unavailable; wallet will show fee",
      };
    }
    if (!network.contract_address || !isAddress(network.contract_address)) {
      throw new Error("The selected network does not have a valid token contract configured.");
    }
    const code = await provider.getCode(network.contract_address);
    if (code === "0x") throw new Error("No token contract is deployed at the configured address on this network.");
    const token = new Contract(network.contract_address, EDU_TOKEN_ABI, provider);
    const symbol = await token.symbol() as string;
    if (symbol !== network.token_symbol) throw new Error(`The configured token contract symbol is ${symbol}, not ${network.token_symbol}.`);
    const decimals = Number(await token.decimals());
    if (!Number.isInteger(decimals) || decimals < 0 || decimals > 18) throw new Error("The token contract has unsupported decimal precision.");
    const baseUnits = await token.balanceOf(address) as bigint;
    const balance = formatUnits(baseUnits, decimals);
    let gasDescription = "Unavailable; wallet will show fee";
    try {
      const signer = await provider.getSigner(address);
      const tokenWithSigner = new Contract(network.contract_address, EDU_TOKEN_ABI, signer);
      const sampleAmount = parseUnits("1", decimals);
      const gasLimit = networkKey === "sepolia"
        ? await tokenWithSigner.getFunction("mint").estimateGas(address, sampleAmount)
        : await tokenWithSigner.getFunction("transfer").estimateGas(address, sampleAmount);
      const feeData = await provider.getFeeData();
      const feePerGas = feeData.maxFeePerGas ?? feeData.gasPrice;
      if (!feePerGas) throw new Error("The network did not provide a gas price.");
      gasDescription = `~${formatEther(gasLimit * feePerGas)} ETH`;
    } catch (error) {
      gasDescription = error instanceof Error
        ? `Unavailable (${error.message}); wallet will show fee`
        : "Unavailable; wallet will show fee";
    }
    return { balance, gasEstimate: gasDescription };
  };

  const connectTransferWallet = async () => {
    if (!selectedNetworkKey || !selectedNetwork) return;
    if (selectedNetworkKey === "tron_usdt" && !window.tronLink && !window.tronWeb) {
      setWalletInputMode("manual");
      setWalletConnectionNote("TronLink was not detected. Paste a TRON receiving address below; an admin will send approved withdrawals to it.");
      return;
    }
    if (selectedNetworkKey !== "tron_usdt" && !window.ethereum) {
      setWalletInputMode("manual");
      setWalletConnectionNote("No injected browser wallet was detected. Paste a receiving address below; an admin will send approved withdrawals to it.");
      return;
    }
    setConnecting(true);
    try {
      let address: string;
      if (selectedNetworkKey === "tron_usdt") {
        if (window.tronLink) await window.tronLink.request({ method: "tron_requestAccounts" });
        const tronWeb = window.tronLink?.tronWeb ?? window.tronWeb;
        if (!tronWeb) {
          setWalletInputMode("manual");
          setWalletConnectionNote("TronLink did not expose a wallet in this browser. Paste a TRON receiving address below.");
          return;
        }
        const host = tronWeb.fullNode?.host?.toLowerCase() ?? "";
        if (!host.includes("api.trongrid.io") || host.includes("shasta") || host.includes("nile")) {
          throw new Error("Switch TronLink to TRON mainnet before using USDT-TRC20.");
        }
        address = tronWeb.defaultAddress?.base58 ?? "";
        if (!address || !tronWeb.isAddress?.(address)) throw new Error("The TRON wallet did not return a valid address.");
      } else {
        if (!window.ethereum) throw new Error("Install MetaMask, Trust Wallet, or another EVM browser wallet.");
        const chainSettings = EVM_CHAIN_PARAMS[selectedNetworkKey];
        let provider = new BrowserProvider(window.ethereum);
        await provider.send("eth_requestAccounts", []);
        let chain = await provider.getNetwork();
        if (chain.chainId !== BigInt(selectedNetwork.chain_id)) {
          try {
            await provider.send("wallet_switchEthereumChain", [{ chainId: chainSettings.chainId }]);
          } catch (error) {
            const code = typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
            if (code !== 4902) throw error;
            const nativeCurrency = selectedNetworkKey === "bnb"
              ? { name: "BNB", symbol: "BNB", decimals: 18 }
              : { name: "Ether", symbol: "ETH", decimals: 18 };
            await provider.send("wallet_addEthereumChain", [{
              ...chainSettings,
              nativeCurrency,
            }]);
            await provider.send("wallet_switchEthereumChain", [{ chainId: chainSettings.chainId }]);
          }
          provider = new BrowserProvider(window.ethereum);
          chain = await provider.getNetwork();
        }
        if (chain.chainId !== BigInt(selectedNetwork.chain_id)) throw new Error(`Switch your wallet to ${selectedNetwork.network_name}.`);
        address = await provider.getSigner().then((signer) => signer.getAddress());
      }

      const balance = await readTransferBalance(address, selectedNetworkKey, selectedNetwork);
      setWalletAddress(address);
      setRecipientWallet(address);
      setWalletBalance(balance.balance);
      setGasEstimate(balance.gasEstimate);
      setWalletInputMode("auto");
      setWalletConnectionNote("");
      toast({ title: "Wallet connected", description: `${address.slice(0, 8)}…${address.slice(-6)} · ${selectedNetwork.network_name}` });
    } catch (error) {
      toast({
        title: "Could not connect wallet",
        description: error instanceof Error ? error.message : "The wallet connection or network switch was rejected.",
        variant: "destructive",
      });
    } finally {
      setConnecting(false);
    }
  };

  const saveManualWalletAddress = () => {
    if (!userId || !selectedNetworkKey) {
      toast({ title: "Choose a network first", description: "Select an enabled network before saving a wallet address.", variant: "destructive" });
      return;
    }
    const address = manualAddressDraft.trim();
    if (!isValidWalletAddress(address, selectedNetworkKey)) {
      toast({
        title: "Invalid wallet address",
        description: selectedNetworkKey === "tron_usdt"
          ? "Enter a valid TRON address beginning with T."
          : "Enter a valid EVM address beginning with 0x.",
        variant: "destructive",
      });
      return;
    }
    try {
      window.localStorage.setItem(getManualWalletStorageKey(userId, selectedNetworkKey), address);
    } catch (error) {
      toast({
        title: "Could not save wallet address",
        description: error instanceof Error ? error.message : "Browser storage is unavailable.",
        variant: "destructive",
      });
      return;
    }
    setManualWalletAddress(address);
    setManualAddressDraft(address);
    setRecipientWallet(address);
    setWalletInputMode("manual");
    setWalletConnectionNote("");
    toast({ title: "Wallet address saved", description: `${address.slice(0, 8)}…${address.slice(-6)} is ready to use as a recipient.` });
  };

  const disconnectConnectedWallet = () => {
    setWalletAddress("");
    setWalletBalance("");
    setGasEstimate("");
    if (manualWalletAddress) setRecipientWallet(manualWalletAddress);
    else setRecipientWallet("");
  };

  const disconnectManualWallet = () => {
    if (userId && selectedNetworkKey) {
      try {
        window.localStorage.removeItem(getManualWalletStorageKey(userId, selectedNetworkKey));
      } catch (error) {
        toast({
          title: "Could not remove saved wallet address",
          description: error instanceof Error ? error.message : "Browser storage is unavailable.",
          variant: "destructive",
        });
        return;
      }
    }
    setManualWalletAddress("");
    if (!walletAddress) setRecipientWallet("");
  };

  const selectWithdrawalNetwork = (networkKey: NetworkKey) => {
    if (networkKey === selectedNetworkKey) return;
    if (feeReceiptPath) {
      void supabase.storage.from("deposit-receipts").remove([feeReceiptPath]).then(({ error }) => {
        if (error) {
          toast({ title: "Could not remove proof for previous network", description: error.message, variant: "destructive" });
        }
      });
    }
    setSelectedNetworkKey(networkKey);
  };

  const uploadFeeReceipt = async () => {
    if (!userId || !feeReceiptFile) {
      toast({ title: "Choose payment proof first", variant: "destructive" });
      return;
    }
    const receiptExtensions: Record<string, string> = {
      "application/pdf": "pdf",
      "image/gif": "gif",
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
    };
    const extension = receiptExtensions[feeReceiptFile.type];
    if (!extension) {
      toast({ title: "Unsupported payment proof", description: "Upload a JPEG, PNG, GIF, WebP, or PDF file.", variant: "destructive" });
      return;
    }
    if (feeReceiptFile.size > 10 * 1024 * 1024) {
      toast({ title: "Payment proof is too large", description: "The maximum upload size is 10 MB.", variant: "destructive" });
      return;
    }

    setUploadingFeeReceipt(true);
    try {
      const path = `${userId}/withdrawal-proof-${crypto.randomUUID()}.${extension}`;
      const { error } = await supabase.storage.from("deposit-receipts").upload(path, feeReceiptFile, {
        contentType: feeReceiptFile.type,
        upsert: false,
      });
      if (error) throw error;
      setFeeReceiptPath(path);
      toast({ title: "Payment proof uploaded", description: "The receipt will be included with your withdrawal request." });
    } catch (error) {
      toast({
        title: "Could not upload payment proof",
        description: error instanceof Error ? error.message : "The file upload failed.",
        variant: "destructive",
      });
    } finally {
      setUploadingFeeReceipt(false);
    }
  };

  const requestWithdrawal = async () => {
    if (!userId || !settings || !selectedNetworkKey || !selectedNetwork || !selectedWithdrawalTier || !selectedTokenAmount) {
      toast({ title: "Select an available package and network", variant: "destructive" });
      return;
    }
    if (!Number.isFinite(Number(selectedTokenAmount)) || Number(selectedTokenAmount) <= 0) {
      toast({ title: "Could not calculate token amount", description: "Refresh the page and select the package again.", variant: "destructive" });
      return;
    }
    if (!isValidWalletAddress(recipientWallet.trim(), selectedNetworkKey)) {
      toast({ title: "Invalid recipient address", description: "Connect or save a valid address for the selected network.", variant: "destructive" });
      return;
    }
    const feeAddress = settings.gas_fee_trc20_wallet?.trim() ?? "";
    if (!TRON_ADDRESS_REGEX.test(feeAddress)) {
      toast({ title: "Gas fee wallet not configured", description: "Ask an administrator to configure a valid USDT-TRC20 (TRON) gas fee wallet address.", variant: "destructive" });
      return;
    }
    const validFeeHash = /^[0-9a-fA-F]{64}$/.test(feeTransactionHash.trim());
    if (!validFeeHash) {
      toast({
        title: "Enter the USDT-TRC20 fee transaction hash",
        description: "Paste the 64-character TRON transaction ID after paying the USDT fee to the configured TRON wallet.",
        variant: "destructive",
      });
      return;
    }
    if (!feeReceiptPath) {
      toast({ title: "Upload payment proof first", description: "Upload an image or PDF receipt before submitting the withdrawal request.", variant: "destructive" });
      return;
    }

    setRequestingWithdrawal(true);
    setTransferBusy(true);
    try {
      const { data, error } = await supabase.rpc("request_flash_withdrawal", {
        _network_key: selectedNetworkKey,
        _destination_wallet: recipientWallet.trim(),
        _tier_usd: selectedWithdrawalTier.amount,
        _token_amount: Number(selectedTokenAmount),
        _fee_tx_hash: feeTransactionHash.trim(),
        _fee_receipt_path: feeReceiptPath,
      });
      if (error || !data) {
        toast({
          title: "Could not submit withdrawal request",
          description: error?.message ?? "The server did not return a withdrawal request ID.",
          variant: "destructive",
        });
        return;
      }
      setFeeTransactionHash("");
      setFeeReceiptFile(null);
      setFeeReceiptPath("");
      setFeeReceiptInputKey((key) => key + 1);
      await loadHistory();
      toast({
        title: "Withdrawal request submitted",
        description: `${formatTokenAmount(selectedTokenAmount)} ${selectedNetwork.token_symbol} ($${selectedWithdrawalTier.amount.toLocaleString()} USD package value) is pending admin review.`,
      });
    } catch (error) {
      toast({
        title: "Could not submit withdrawal request",
        description: error instanceof Error ? error.message : "The request failed unexpectedly.",
        variant: "destructive",
      });
    } finally {
      setRequestingWithdrawal(false);
      setTransferBusy(false);
    }
  };

  const claimTokens = async () => {
    if (!settings?.is_active || !settings.contract_address || !walletAddress || !window.ethereum) return;
    if (
      settings.chain_id !== SEPOLIA_CHAIN_ID
      || settings.network_name !== "Sepolia"
      || !isAddress(settings.contract_address)
      || !/^[A-Z][A-Z0-9]{0,7}$/.test(settings.token_symbol)
    ) {
      toast({ title: "Invalid test token configuration", description: "Check the configured Sepolia contract and token symbol.", variant: "destructive" });
      return;
    }
    if (amount.length > 50 || !/^(?:0|[1-9]\d*)(?:\.\d+)?$/.test(amount) || Number(amount) <= 0) {
      toast({ title: "Enter a valid amount", description: "Claim amount must be greater than zero.", variant: "destructive" });
      return;
    }

    setClaiming(true);
    setPendingHash("");
    try {
      const provider = new BrowserProvider(window.ethereum);
      const network = await provider.getNetwork();
      if (network.chainId !== BigInt(SEPOLIA_CHAIN_ID)) {
        throw new Error("Switch your wallet to Sepolia before claiming practice tokens.");
      }

      const bytecode = await provider.getCode(settings.contract_address);
      if (bytecode === "0x") throw new Error("No deployed contract was found at the configured address.");

      const signer = await provider.getSigner();
      const destination = await signer.getAddress();
      if (destination.toLowerCase() !== walletAddress.toLowerCase()) {
        throw new Error("The connected wallet account changed. Connect your wallet again before claiming.");
      }
      const token = new Contract(settings.contract_address, EDU_TOKEN_ABI, signer);
      const symbol = await token.symbol() as string;
      if (symbol !== settings.token_symbol) {
        throw new Error(`The configured Sepolia contract symbol does not match ${settings.token_symbol}.`);
      }

      const decimals = Number(await token.decimals());
      if (!Number.isInteger(decimals) || decimals < 0 || decimals > 18) {
        throw new Error("The token contract has an unsupported decimal precision.");
      }
      const baseUnits = parseUnits(amount, decimals);
      const balanceBefore = await token.balanceOf(destination) as bigint;
      const transaction = await token.mint(destination, baseUnits);
      setPendingHash(transaction.hash);
      setPendingNetworkKey("sepolia");
      const receipt = await transaction.wait();
      if (!receipt || receipt.status !== 1) throw new Error("The testnet claim transaction did not confirm successfully.");
      const balanceAfter = await token.balanceOf(destination) as bigint;
      if (balanceAfter - balanceBefore < baseUnits) {
        throw new Error(`The transaction confirmed, but the wallet did not receive the requested ${settings.token_symbol} amount.`);
      }

      const { error } = await supabase.from("withdrawals").insert({
        user_id: userId,
        destination_wallet: destination,
        tx_hash: transaction.hash,
        amount,
        token_symbol: settings.token_symbol,
        chain_id: SEPOLIA_CHAIN_ID,
      });
      if (error) {
        toast({
          title: "Claim confirmed; history save failed",
          description: `${error.message} Transaction: ${transaction.hash}`,
          variant: "destructive",
        });
        return;
      }

      setPendingHash(transaction.hash);
      setAmount("");
      await loadHistory();
      toast({
        title: `${settings.token_symbol} test tokens claimed`,
        description: `${formatUnits(baseUnits, decimals)} ${settings.token_symbol} confirmed on Sepolia.`,
      });
    } catch (error) {
      toast({
        title: "Testnet claim failed",
        description: error instanceof Error ? error.message : "The wallet or contract rejected the claim.",
        variant: "destructive",
      });
    } finally {
      setClaiming(false);
    }
  };

  return (
    <section className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle className="flex flex-wrap items-center justify-between gap-3">
            <span>{settings?.multi_wallet_enabled ? "For9nit Lab — Token Withdrawal Workflow" : `For9nit Lab · Sepolia ${settings?.token_symbol ?? "practice-token"} claim`}</span>
            <Badge variant={settings?.multi_wallet_enabled ? "default" : "secondary"} className={settings?.multi_wallet_enabled ? "bg-teal-600" : ""}>
              {settings?.multi_wallet_enabled ? "Multi-Wallet Enabled" : "Testnet only · No real value"}
            </Badge>
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            {settings?.multi_wallet_enabled
              ? "Choose a fixed package, submit its USDT service-fee transaction for review, then an admin sends the approved payout from the selected network."
              : "Connect your wallet on Sepolia and sign a mint transaction for practice tokens. This page never handles private keys or submits mainnet transactions."}
          </p>
        </CardHeader>
        <CardContent className="space-y-5">
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading For9nit Lab configuration…</p>
          ) : settings?.multi_wallet_enabled ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold">Step 1: Select package &amp; network</h3>
                  <p className="text-sm text-muted-foreground">Withdrawals are reviewed and paid by an administrator.</p>
                </div>
              </div>

              {selectedNetworkKey && selectedNetwork ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/30 p-4">
                    <div>
                      <p className="text-xs text-muted-foreground">Connected wallet balance</p>
                      <p className="font-semibold">
                        {walletBalance ? `${walletBalance} ${selectedNetwork.token_symbol}` : "Connect a wallet to view"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Selected package payout</p>
                      <p className="font-semibold">
                        {selectedWithdrawalTier
                          ? `${selectedNetworkKey === "tron_usdt" ? "" : "≈ "}${formatTokenAmount(getTierTokenAmount(selectedWithdrawalTier.amount, selectedNetworkKey, marketPrices))} ${selectedNetwork.token_symbol}`
                          : "Choose a package"}
                      </p>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      This balance is informational. Approved payouts come from the Admin's network wallet.
                      {gasEstimate && ` Estimated network fee: ${gasEstimate}`}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label>Select Network &amp; Token</Label>
                    <div className="flex flex-wrap gap-2">
                      {(Object.keys(NETWORK_OPTIONS) as NetworkKey[])
                        .filter((key) => settings.enabled_networks[key]?.enabled)
                        .map((key) => (
                          <button
                            key={key}
                            type="button"
                            aria-pressed={key === selectedNetworkKey}
                            className={`rounded-full px-3 py-1.5 text-sm font-medium transition ${
                              key === selectedNetworkKey
                                ? "bg-primary text-primary-foreground"
                                : "bg-secondary text-secondary-foreground hover:bg-secondary/80"
                            } ${uploadingFeeReceipt || transferBusy ? "cursor-not-allowed opacity-50" : ""}`}
                            onClick={() => selectWithdrawalNetwork(key)}
                            disabled={uploadingFeeReceipt || transferBusy}
                          >
                            {NETWORK_OPTIONS[key].label} - {settings.enabled_networks[key].token_symbol}
                          </button>
                        ))}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      ETH: ${marketPrices.ethUsd.toLocaleString(undefined, { maximumFractionDigits: 2 })} · BNB: ${marketPrices.bnbUsd.toLocaleString(undefined, { maximumFractionDigits: 2 })} ({hasLiveMarketPrices ? "live market prices" : "fallback prices"})
                    </p>
                  </div>

                  <div className="space-y-3">
                    <h4 className="font-semibold">Withdrawal tiers</h4>
                    {availableWithdrawalTiers.length === 0 ? (
                      <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">
                        No withdrawal packages are configured. Ask an administrator to enable a tier.
                      </p>
                    ) : (
                      <div className="grid gap-3 sm:grid-cols-3">
                        {availableWithdrawalTiers.map((tier) => (
                          <button
                            key={tier.amount}
                            type="button"
                            onClick={() => setSelectedTierAmount(tier.amount)}
                            className={`relative rounded-lg border p-4 text-left transition ${
                              selectedTierAmount === tier.amount
                                ? "border-teal-500 bg-teal-50 ring-2 ring-teal-500/20"
                                : "border-border bg-card hover:border-teal-300"
                            }`}
                          >
                            {tier.amount === 5000 && (
                              <Badge className="absolute -top-2 right-3 bg-teal-600">Recommended · Popular</Badge>
                            )}
                            <span className="block text-lg font-semibold">
                              {selectedNetworkKey === "tron_usdt" ? "" : "≈ "}
                              {formatTokenAmount(getTierTokenAmount(tier.amount, selectedNetworkKey, marketPrices))} {selectedNetwork.token_symbol}
                            </span>
                            <span className="mt-1 block text-sm text-muted-foreground">${tier.amount.toLocaleString()} USD package</span>
                            <span className="mt-1 block text-sm text-muted-foreground">Service fee: ${tier.fee_usd?.toFixed(2)} USD</span>
                          </button>
                        ))}
                      </div>
                    )}
                    <p className="text-xs text-muted-foreground">
                      Sepolia FLASH equivalents use the ETH/USD quote for practice only; FLASH has no market value. {hasLiveMarketPrices ? "Prices refresh every minute." : "Showing fallback rates while live prices are unavailable."}
                    </p>
                  </div>

                  <div className="space-y-3 rounded-lg border p-4">
                    <div>
                      <h4 className="font-semibold">Step 2: Connect or paste wallet</h4>
                      <p className="text-xs text-muted-foreground">Your receiving wallet is the destination. The admin wallet signs the payout after approval.</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant={walletInputMode === "auto" ? "default" : "outline"}
                        onClick={() => { setWalletInputMode("auto"); setWalletConnectionNote(""); }}
                        disabled={connecting || transferBusy}
                      >
                        Auto-Connect Wallet
                      </Button>
                      <Button
                        type="button"
                        variant={walletInputMode === "manual" ? "default" : "outline"}
                        onClick={() => setWalletInputMode("manual")}
                        disabled={connecting || transferBusy}
                      >
                        Paste Address Manually
                      </Button>
                    </div>

                    {walletInputMode === "auto" ? (
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-muted/40 p-3">
                        <div className="min-w-0">
                          <p className="text-xs text-muted-foreground">Wallet status · {selectedNetwork.network_name}</p>
                          <p className="break-all font-mono text-sm">
                            {walletAddress
                              ? `Connected: ${walletAddress}`
                              : manualWalletAddress ? `Saved: ${manualWalletAddress}` : "Wallet not connected"}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Button type="button" onClick={() => void connectTransferWallet()} disabled={connecting || transferBusy}>
                            <Wallet className="h-4 w-4" />
                            {connecting ? "Connecting..." : walletAddress ? "Switch Wallet" : "Connect Wallet"}
                          </Button>
                          {walletAddress && (
                            <Button type="button" variant="outline" onClick={disconnectConnectedWallet} disabled={transferBusy}>
                              Disconnect
                            </Button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2 rounded-md bg-muted/40 p-3">
                        {manualWalletAddress && (
                          <Badge className="bg-emerald-600">Wallet Saved &amp; Connected</Badge>
                        )}
                        <Label htmlFor="manual-wallet-address">Receiving wallet address</Label>
                        <div className="flex gap-2">
                          <Input
                            id="manual-wallet-address"
                            value={manualAddressDraft}
                            onChange={(event) => setManualAddressDraft(event.target.value)}
                            placeholder={selectedNetworkKey === "tron_usdt" ? "T..." : "0x..."}
                            autoComplete="off"
                            disabled={transferBusy}
                          />
                          <Button type="button" variant="secondary" onClick={saveManualWalletAddress} disabled={transferBusy}>
                            Save Wallet
                          </Button>
                        </div>
                        {walletConnectionNote && <p className="text-sm text-amber-700">{walletConnectionNote}</p>}
                        {manualWalletAddress && (
                          <Button type="button" variant="ghost" size="sm" onClick={disconnectManualWallet}>
                            Remove saved address
                          </Button>
                        )}
                      </div>
                    )}
                    {walletConnectionNote && walletInputMode === "auto" && (
                      <p className="text-sm text-amber-700">{walletConnectionNote}</p>
                    )}
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <Label htmlFor="transfer-recipient">Recipient Wallet Address</Label>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            const address = walletAddress || manualWalletAddress;
                            if (address) setRecipientWallet(address);
                          }}
                          disabled={(!walletAddress && !manualWalletAddress) || transferBusy}
                        >
                          Use Connected Wallet
                        </Button>
                      </div>
                      <Input
                        id="transfer-recipient"
                        value={recipientWallet}
                        onChange={(event) => setRecipientWallet(event.target.value.trim())}
                        placeholder={selectedNetworkKey === "tron_usdt" ? "T..." : "0x..."}
                        autoComplete="off"
                        disabled={transferBusy}
                      />
                    </div>
                    <div className="space-y-2">
                      {gasFeeWalletDisplay}
                      <Label htmlFor="fee-transaction-hash">USDT-TRC20 fee transaction hash</Label>
                      <Input
                        id="fee-transaction-hash"
                        value={feeTransactionHash}
                        onChange={(event) => setFeeTransactionHash(event.target.value.trim())}
                        placeholder="64-character TRON tx ID"
                        autoComplete="off"
                        disabled={transferBusy}
                      />
                      <p className="text-xs text-muted-foreground">Pay the selected fee as USDT on TRON to the gas fee wallet below, then paste its TRON transaction ID. Admin verifies payment manually.</p>
                    </div>
                  </div>

                  <div className="space-y-2 rounded-lg border p-4">
                    <Label htmlFor="withdrawal-fee-receipt">Payment proof (required)</Label>
                    <Input
                      key={feeReceiptInputKey}
                      id="withdrawal-fee-receipt"
                      type="file"
                      accept=".jpg,.jpeg,.png,.gif,.webp,.pdf,image/jpeg,image/png,image/gif,image/webp,application/pdf"
                      onChange={(event) => {
                        const nextFile = event.target.files?.[0] ?? null;
                        if (feeReceiptPath) {
                          void supabase.storage.from("deposit-receipts").remove([feeReceiptPath]).then(({ error }) => {
                            if (error) {
                              toast({ title: "Could not replace previous proof", description: error.message, variant: "destructive" });
                            }
                          });
                        }
                        setFeeReceiptPath("");
                        setFeeReceiptFile(nextFile);
                      }}
                      disabled={transferBusy || uploadingFeeReceipt}
                    />
                    <p className="text-xs text-muted-foreground">Upload an image or PDF (maximum 10 MB). Upload the proof before submitting your withdrawal request.</p>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="min-w-0 break-all text-sm">
                        {feeReceiptPath ? "Payment proof uploaded" : feeReceiptFile?.name ?? "No payment proof uploaded"}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={uploadFeeReceipt}
                        disabled={!feeReceiptFile || !!feeReceiptPath || uploadingFeeReceipt || transferBusy}
                      >
                        {uploadingFeeReceipt ? "Uploading..." : feeReceiptPath ? "Proof uploaded" : "Upload payment proof"}
                      </Button>
                    </div>
                  </div>

                  <div className="rounded-lg border bg-muted/20 p-4">
                    <h4 className="font-semibold">Step 3: Withdrawal summary</h4>
                    <dl className="mt-3 space-y-2 text-sm">
                      <div className="flex justify-between gap-3"><dt>Package value</dt><dd className="font-medium">{selectedWithdrawalTier ? `$${selectedWithdrawalTier.amount.toLocaleString()} USD` : "Select a package"}</dd></div>
                      <div className="flex justify-between gap-3"><dt>Payout amount</dt><dd className="font-medium">{selectedWithdrawalTier ? `${selectedNetworkKey === "tron_usdt" ? "" : "≈ "}${formatTokenAmount(selectedTokenAmount)} ${selectedNetwork.token_symbol}` : "Select a package"}</dd></div>
                      <div className="flex justify-between gap-3"><dt>Network</dt><dd className="font-medium">{selectedNetwork.network_name}</dd></div>
                      <div className="flex justify-between gap-3"><dt>Service fee</dt><dd className="font-medium">{selectedWithdrawalTier ? `$${selectedWithdrawalTier.fee_usd?.toFixed(2)} USD (USDT)` : "—"}</dd></div>
                      <div className="flex justify-between gap-3 break-all"><dt>Destination</dt><dd className="max-w-[65%] text-right font-mono">{recipientWallet || "Add a receiving address"}</dd></div>
                    </dl>
                  </div>

                  <Button
                    type="button"
                    onClick={requestWithdrawal}
                    disabled={requestingWithdrawal || transferBusy || !selectedWithdrawalTier || !recipientWallet || !feeTransactionHash || !feeReceiptPath || !settings.gas_fee_trc20_wallet}
                    className="w-full bg-teal-600 hover:bg-teal-700"
                  >
                    {requestingWithdrawal ? "Submitting request..." : "Withdraw Funds to Wallet"}
                  </Button>
                </>
              ) : (
                <>
                  {gasFeeWalletDisplay}
                  <p className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-800">
                    Multi-Wallet Transactions are enabled, but no networks are enabled. Ask a super admin to configure a network.
                  </p>
                </>
              )}
            </>
          ) : settings ? (
            <>
              {settings.gas_fee_trc20_wallet && gasFeeWalletDisplay}
              <div className="grid gap-3 rounded-lg border p-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-muted-foreground">Network</p>
                  <p className="font-medium">{settings.network_name} (chain {settings.chain_id})</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Practice token</p>
                  <p className="font-medium">{settings.token_symbol}</p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-xs text-muted-foreground">Contract address</p>
                  <p className="break-all font-mono text-sm">{settings.contract_address || "Not configured"}</p>
                </div>
              </div>

              {!settings.is_active && (
                <p className="text-sm text-amber-700">Practice claims are currently disabled by an administrator.</p>
              )}

              <div className="flex flex-wrap items-end gap-3">
                <Button onClick={connectWallet} disabled={connecting || !settings.is_active}>
                  <Wallet className="h-4 w-4" />
                  {connecting ? "Connecting…" : walletAddress ? `${walletAddress.slice(0, 6)}…${walletAddress.slice(-4)}` : "Connect wallet"}
                </Button>
                {walletAddress && (
                  <Button type="button" variant="outline" onClick={() => setWalletAddress("")} disabled={claiming}>
                    Disconnect
                  </Button>
                )}
                <div className="min-w-40 flex-1 space-y-2">
                  <Label htmlFor="edu-claim-amount">Claim amount ({settings.token_symbol})</Label>
                  <Input
                    id="edu-claim-amount"
                    type="number"
                    min="0"
                    step="any"
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    placeholder="10"
                    disabled={!settings.is_active}
                  />
                </div>
                <Button
                  onClick={claimTokens}
                  disabled={!settings.is_active || !walletAddress || !amount || claiming}
                >
                  {claiming ? "Waiting for Sepolia…" : "Claim practice tokens"}
                </Button>
              </div>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">For9nit Lab settings are not available.</p>
          )}

          {pendingHash && (
            <p className="break-all text-sm">
              Latest transaction:{" "}
              <a
                className="text-primary underline"
                href={getTransactionExplorer(pendingNetworkKey || selectedNetworkKey || "sepolia", pendingHash)}
                target="_blank"
                rel="noreferrer"
              >
                {pendingHash}
              </a>
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>{settings?.multi_wallet_enabled ? "Recent Wallet Transfers" : "Practice claim history"}</CardTitle></CardHeader>
        <CardContent>
          {history.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {settings?.multi_wallet_enabled ? "No wallet transfers yet." : "No Sepolia practice-token claims yet."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-left text-sm">
                <thead className="border-b bg-muted/50 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 font-medium">Token / Network</th>
                    <th className="px-3 py-2 font-medium">Recipient Address</th>
                    <th className="px-3 py-2 font-medium">Amount</th>
                    <th className="px-3 py-2 font-medium">Fee (USD)</th>
                    <th className="px-3 py-2 font-medium">Status</th>
                    <th className="px-3 py-2 font-medium">Fee Tx Hash</th>
                    <th className="px-3 py-2 font-medium">Payout Tx Hash</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {history.map((claim) => {
                    const statusLabel = claim.status === "pending_approval"
                      ? "Pending admin approval"
                      : claim.status === "processing"
                        ? "Processing"
                        : claim.status === "rejected" ? "Rejected" : "Confirmed";
                    const statusClass = claim.status === "confirmed"
                      ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-100"
                      : claim.status === "rejected"
                        ? "bg-rose-100 text-rose-800 hover:bg-rose-100"
                        : "bg-amber-100 text-amber-800 hover:bg-amber-100";
                    return (
                      <tr key={claim.id}>
                        <td className="px-3 py-2">{claim.token_symbol} ({claim.network_name})</td>
                        <td className="max-w-56 truncate px-3 py-2 font-mono" title={claim.destination_wallet}>
                          {claim.destination_wallet}
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          {claim.amount} {claim.token_symbol}
                          {claim.tier_usd !== null && <span className="block text-xs text-muted-foreground">${claim.tier_usd.toLocaleString()} USD package</span>}
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap">${Number(claim.fee_amount).toFixed(2)}</td>
                        <td className="px-3 py-2"><Badge className={statusClass}>{statusLabel}</Badge></td>
                        <td className="px-3 py-2">
                          {claim.fee_tx_hash ? (
                            <a
                              className="inline-flex items-center gap-1 text-primary hover:underline"
                              href={claim.fee_tx_hash.startsWith("0x")
                                ? getTransactionExplorer(claim.network_key, claim.fee_tx_hash)
                                : `https://tronscan.org/#/transaction/${claim.fee_tx_hash}`}
                              target="_blank"
                              rel="noreferrer"
                              title={claim.fee_tx_hash}
                            >
                              {`${claim.fee_tx_hash.slice(0, 8)}…${claim.fee_tx_hash.slice(-6)}`}
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          ) : "—"}
                        </td>
                        <td className="px-3 py-2">
                          {claim.tx_hash ? (
                            <a
                              className="inline-flex items-center gap-1 text-primary hover:underline"
                              href={getTransactionExplorer(claim.network_key, claim.tx_hash)}
                              target="_blank"
                              rel="noreferrer"
                              title={claim.tx_hash}
                            >
                              {`${claim.tx_hash.slice(0, 8)}…${claim.tx_hash.slice(-6)}`}
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          ) : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {settings?.multi_wallet_enabled && (
            <p className="mt-3 text-xs text-muted-foreground">
              Fee payments are submitted for manual review. Admins send approved payouts from the configured network wallet.
            </p>
          )}
        </CardContent>
      </Card>
    </section>
  );
}

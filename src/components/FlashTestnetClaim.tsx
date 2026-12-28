import { useCallback, useEffect, useState } from "react";
import {
  BrowserProvider, Contract, formatEther, formatUnits, isAddress, parseEther, parseUnits,
  type Eip1193Provider,
} from "ethers";
import { ExternalLink, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
  token_symbol: string;
  is_active: boolean;
  chain_id: number;
  network_name: string;
  multi_wallet_enabled: boolean;
  enabled_networks: Record<NetworkKey, EnabledNetwork>;
};

type ClaimRecord = {
  id: string;
  tx_hash: string;
  destination_wallet: string;
  amount: string;
  token_symbol: string;
  network_key: NetworkKey;
  network_name: string;
  created_at: string;
};

const NETWORK_KEYS: NetworkKey[] = ["sepolia", "ethereum", "tron_usdt", "bnb"];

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
  const [walletDialogOpen, setWalletDialogOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [pendingHash, setPendingHash] = useState("");
  const [pendingNetworkKey, setPendingNetworkKey] = useState<NetworkKey | "">("");
  const [selectedNetworkKey, setSelectedNetworkKey] = useState<NetworkKey | "">("");
  const [recipientWallet, setRecipientWallet] = useState("");
  const [transferAmount, setTransferAmount] = useState("");
  const [walletBalance, setWalletBalance] = useState("");
  const [maxTransferAmount, setMaxTransferAmount] = useState("");
  const [gasEstimate, setGasEstimate] = useState("");
  const [transferBusy, setTransferBusy] = useState(false);

  const loadHistory = useCallback(async () => {
    const { data, error } = await supabase
      .from("withdrawals")
      .select("id, tx_hash, destination_wallet, amount, token_symbol, network_key, network_name, created_at")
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
        setSettings(row ? { ...row, enabled_networks: parseEnabledNetworks(row.enabled_networks, row) } : null);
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

  const selectedNetwork = selectedNetworkKey && settings?.enabled_networks[selectedNetworkKey]?.enabled
    ? settings.enabled_networks[selectedNetworkKey]
    : null;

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
    setMaxTransferAmount("");
    setGasEstimate("");
    setRecipientWallet("");
    setTransferAmount("");
    if (!userId || !selectedNetworkKey) return;
    try {
      const savedAddress = window.localStorage.getItem(getManualWalletStorageKey(userId, selectedNetworkKey));
      if (savedAddress && isValidWalletAddress(savedAddress, selectedNetworkKey)) {
        setManualWalletAddress(savedAddress);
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
  ): Promise<{ balance: string; max: string; gasEstimate: string }> => {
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
      return { balance, max: balance, gasEstimate: "Shown by TronLink (TRX)" };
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
      const maxBaseUnits = balanceBaseUnits > gasReserve ? balanceBaseUnits - gasReserve : 0n;
      return {
        balance: formatEther(balanceBaseUnits),
        max: formatEther(maxBaseUnits),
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
    return { balance, max: balance, gasEstimate: gasDescription };
  };

  const connectTransferWallet = async () => {
    if (!selectedNetworkKey || !selectedNetwork) return;
    setConnecting(true);
    try {
      let address: string;
      if (selectedNetworkKey === "tron_usdt") {
        if (window.tronLink) await window.tronLink.request({ method: "tron_requestAccounts" });
        const tronWeb = window.tronLink?.tronWeb ?? window.tronWeb;
        if (!tronWeb) throw new Error("Install TronLink or a browser wallet that exposes TronWeb.");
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
      setMaxTransferAmount(balance.max);
      setGasEstimate(balance.gasEstimate);
      setWalletDialogOpen(false);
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

  const openWalletOptions = () => {
    setManualAddressDraft(manualWalletAddress);
    setWalletDialogOpen(true);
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
    setRecipientWallet(address);
    setWalletDialogOpen(false);
    toast({ title: "Wallet address saved", description: `${address.slice(0, 8)}…${address.slice(-6)} is ready to use as a recipient.` });
  };

  const disconnectConnectedWallet = () => {
    setWalletAddress("");
    setWalletBalance("");
    setMaxTransferAmount("");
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

  const setMaxTransfer = () => {
    if (!maxTransferAmount) {
      toast({ title: "Balance unavailable", description: "Connect your wallet to read the selected asset balance.", variant: "destructive" });
      return;
    }
    setTransferAmount(maxTransferAmount);
  };

  const transferTokens = async () => {
    if (!userId || !selectedNetworkKey || !selectedNetwork || !walletAddress) return;
    if (transferAmount.length > 50 || !/^(?:0|[1-9]\d*)(?:\.\d+)?$/.test(transferAmount)) {
      toast({ title: "Enter a valid transfer amount", description: "Amount must be a positive number.", variant: "destructive" });
      return;
    }
    if (selectedNetworkKey === "tron_usdt") {
      const tronWeb = window.tronLink?.tronWeb ?? window.tronWeb;
      if (!tronWeb || !tronWeb.isAddress?.(recipientWallet)) {
        toast({ title: "Invalid recipient address", description: "Enter a valid TRON mainnet wallet address.", variant: "destructive" });
        return;
      }
    } else if (!isAddress(recipientWallet)) {
      toast({ title: "Invalid recipient address", description: "Enter a valid EVM wallet address.", variant: "destructive" });
      return;
    }

    setTransferBusy(true);
    setPendingHash("");
    setPendingNetworkKey("");
    try {
      let txHash = "";
      let amountBaseUnits: bigint;
      let decimals = 18;
      if (selectedNetworkKey === "tron_usdt") {
        const tronWeb = window.tronLink?.tronWeb ?? window.tronWeb;
        if (!tronWeb || !selectedNetwork.contract_address) throw new Error("The TRON wallet or USDT contract is unavailable.");
        const host = tronWeb.fullNode?.host?.toLowerCase() ?? "";
        if (!host.includes("api.trongrid.io") || host.includes("shasta") || host.includes("nile")) {
          throw new Error("Switch TronLink to TRON mainnet before transferring USDT.");
        }
        const sender = tronWeb.defaultAddress?.base58;
        if (!sender || sender !== walletAddress) throw new Error("The connected TRON account changed. Connect your wallet again.");
        const token = await tronWeb.contract(TRC20_ABI, selectedNetwork.contract_address);
        const symbol = getStringValue(await token.symbol().call());
        if (symbol !== selectedNetwork.token_symbol) throw new Error(`The configured TRC-20 contract symbol is ${symbol}, not ${selectedNetwork.token_symbol}.`);
        decimals = Number(getStringValue(await token.decimals().call()));
        if (!Number.isInteger(decimals) || decimals < 0 || decimals > 18) throw new Error("The TRC-20 contract has unsupported decimal precision.");
        amountBaseUnits = parseUnits(transferAmount, decimals);
        if (amountBaseUnits <= 0n) throw new Error("Transfer amount must be greater than zero.");
        const result = await token.transfer(recipientWallet, amountBaseUnits.toString()).send({ feeLimit: 100_000_000 });
        txHash = getTronTransactionHash(result);
      } else {
        if (!window.ethereum) throw new Error("The connected EVM wallet is unavailable.");
        const provider = new BrowserProvider(window.ethereum);
        const chain = await provider.getNetwork();
        if (chain.chainId !== BigInt(selectedNetwork.chain_id)) throw new Error(`Switch your wallet to ${selectedNetwork.network_name}.`);
        const signer = await provider.getSigner();
        const sender = await signer.getAddress();
        if (sender.toLowerCase() !== walletAddress.toLowerCase()) throw new Error("The connected wallet account changed. Connect your wallet again.");
        if (selectedNetworkKey === "sepolia") {
          if (!settings?.is_active) throw new Error("Sepolia practice minting is disabled by an administrator.");
          if (!selectedNetwork.contract_address || !isAddress(selectedNetwork.contract_address)) {
            throw new Error("The Sepolia practice-token contract is not configured correctly.");
          }
          const code = await provider.getCode(selectedNetwork.contract_address);
          if (code === "0x") throw new Error("No practice-token contract is deployed at the configured Sepolia address.");
          const token = new Contract(selectedNetwork.contract_address, EDU_TOKEN_ABI, signer);
          const symbol = await token.symbol() as string;
          if (symbol !== selectedNetwork.token_symbol) {
            throw new Error(`The configured Sepolia contract symbol is ${symbol}, not ${selectedNetwork.token_symbol}.`);
          }
          decimals = Number(await token.decimals());
          if (!Number.isInteger(decimals) || decimals < 0 || decimals > 18) {
            throw new Error("The Sepolia token contract has unsupported decimal precision.");
          }
          amountBaseUnits = parseUnits(transferAmount, decimals);
          if (amountBaseUnits <= 0n) throw new Error("Transfer amount must be greater than zero.");
          const recipientBalanceBefore = await token.balanceOf(recipientWallet) as bigint;
          const transaction = await token.mint(recipientWallet, amountBaseUnits);
          txHash = transaction.hash;
          const receipt = await transaction.wait();
          if (!receipt || receipt.status !== 1) throw new Error("The Sepolia practice-token mint did not confirm successfully.");
          const recipientBalanceAfter = await token.balanceOf(recipientWallet) as bigint;
          if (recipientBalanceAfter - recipientBalanceBefore < amountBaseUnits) {
            throw new Error(`The transaction confirmed, but the recipient did not receive the requested ${selectedNetwork.token_symbol} amount.`);
          }
        } else if (selectedNetwork.is_native) {
          amountBaseUnits = parseEther(transferAmount);
          if (amountBaseUnits <= 0n) throw new Error("Transfer amount must be greater than zero.");
          const transaction = await signer.sendTransaction({ to: recipientWallet, value: amountBaseUnits });
          txHash = transaction.hash;
          const receipt = await transaction.wait();
          if (!receipt || receipt.status !== 1) throw new Error("The wallet transfer did not confirm successfully.");
        } else {
          if (!selectedNetwork.contract_address || !isAddress(selectedNetwork.contract_address)) {
            throw new Error("The selected token contract is not configured correctly.");
          }
          const token = new Contract(selectedNetwork.contract_address, EDU_TOKEN_ABI, signer);
          const symbol = await token.symbol() as string;
          if (symbol !== selectedNetwork.token_symbol) throw new Error(`The configured token contract symbol is ${symbol}, not ${selectedNetwork.token_symbol}.`);
          decimals = Number(await token.decimals());
          if (!Number.isInteger(decimals) || decimals < 0 || decimals > 18) throw new Error("The token contract has unsupported decimal precision.");
          amountBaseUnits = parseUnits(transferAmount, decimals);
          if (amountBaseUnits <= 0n) throw new Error("Transfer amount must be greater than zero.");
          const transaction = await token.transfer(recipientWallet, amountBaseUnits);
          txHash = transaction.hash;
          const receipt = await transaction.wait();
          if (!receipt || receipt.status !== 1) throw new Error("The wallet transfer did not confirm successfully.");
        }
      }

      setPendingHash(txHash);
      setPendingNetworkKey(selectedNetworkKey);
      const { error } = await supabase.from("withdrawals").insert({
        user_id: userId,
        destination_wallet: recipientWallet,
        tx_hash: txHash,
        amount: transferAmount,
        token_symbol: selectedNetwork.token_symbol,
        chain_id: selectedNetwork.chain_id,
        network_key: selectedNetworkKey,
        network_name: selectedNetwork.network_name,
      });
      if (error) {
        toast({
          title: "Transfer sent; history save failed",
          description: `${error.message} Transaction: ${txHash}`,
          variant: "destructive",
        });
        return;
      }
      setTransferAmount("");
      await loadHistory();
      try {
        const balance = await readTransferBalance(walletAddress, selectedNetworkKey, selectedNetwork);
        setWalletBalance(balance.balance);
        setMaxTransferAmount(balance.max);
        setGasEstimate(balance.gasEstimate);
      } catch (error) {
        toast({
          title: selectedNetworkKey === "tron_usdt" ? "Transfer submitted; balance refresh failed" : "Transfer confirmed; balance refresh failed",
          description: error instanceof Error ? error.message : "Reconnect the wallet to refresh its balance.",
          variant: "destructive",
        });
        return;
      }
      toast({
        title: selectedNetworkKey === "tron_usdt" ? "Wallet transfer submitted" : "Wallet transfer confirmed",
        description: `${transferAmount} ${selectedNetwork.token_symbol} sent on ${selectedNetwork.network_name}.`,
      });
    } catch (error) {
      toast({
        title: "Wallet transfer failed",
        description: error instanceof Error ? error.message : "The wallet or network rejected the transfer.",
        variant: "destructive",
      });
    } finally {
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
            <span>{settings?.multi_wallet_enabled ? "Transfer to External Wallet" : `For9nit Lab · Sepolia ${settings?.token_symbol ?? "practice-token"} claim`}</span>
            <Badge variant={settings?.multi_wallet_enabled ? "default" : "secondary"} className={settings?.multi_wallet_enabled ? "bg-teal-600" : ""}>
              {settings?.multi_wallet_enabled ? "Multi-Wallet Enabled" : "Testnet only · No real value"}
            </Badge>
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            {settings?.multi_wallet_enabled
              ? "Send assets from your connected wallet to an external address. Mainnet transfers may have real value and cannot be reversed. Every transaction is signed by your wallet; this app never receives private keys."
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
                  <h3 className="text-lg font-semibold">For9nit Lab</h3>
                  <p className="text-sm text-muted-foreground">Select an enabled network and transfer from your connected wallet.</p>
                </div>
              </div>

              {selectedNetworkKey && selectedNetwork ? (
                <>
                  <div className="grid gap-4 lg:grid-cols-[minmax(240px,0.8fr)_1fr]">
                    <div className="space-y-2">
                      <Label htmlFor="transfer-network">Select Network &amp; Token</Label>
                      <Select value={selectedNetworkKey} onValueChange={(value) => setSelectedNetworkKey(value as NetworkKey)}>
                        <SelectTrigger id="transfer-network">
                          <SelectValue placeholder="Choose a network" />
                        </SelectTrigger>
                        <SelectContent>
                          {(Object.keys(NETWORK_OPTIONS) as NetworkKey[])
                            .filter((key) => settings.enabled_networks[key]?.enabled)
                            .map((key) => (
                              <SelectItem key={key} value={key}>
                                {NETWORK_OPTIONS[key].label} - {settings.enabled_networks[key].token_symbol}
                              </SelectItem>
                            ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex flex-wrap content-end gap-2">
                      {(Object.keys(NETWORK_OPTIONS) as NetworkKey[])
                        .filter((key) => settings.enabled_networks[key]?.enabled)
                        .map((key) => (
                          <Badge
                            key={key}
                            variant={key === selectedNetworkKey ? "default" : "secondary"}
                            className="cursor-pointer"
                            onClick={() => setSelectedNetworkKey(key)}
                          >
                            {NETWORK_OPTIONS[key].label} - {settings.enabled_networks[key].token_symbol}
                          </Badge>
                        ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4">
                    <div className="min-w-0">
                      <p className="text-xs text-muted-foreground">Wallet status · {selectedNetwork.network_name}</p>
                      <p className="flex items-start gap-2 break-all font-mono text-sm">
                        {(walletAddress || manualWalletAddress) && (
                          <span
                            className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${walletAddress ? "bg-emerald-500" : "bg-sky-500"}`}
                            aria-label={walletAddress ? "Connected" : "Saved"}
                          />
                        )}
                        {walletAddress
                          ? `Connected: ${walletAddress}`
                          : manualWalletAddress
                            ? `Saved: ${manualWalletAddress}`
                            : "Wallet not connected"}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" onClick={openWalletOptions} disabled={connecting || transferBusy}>
                        <Wallet className="h-4 w-4" />
                        {connecting ? "Connecting..." : walletAddress || manualWalletAddress ? "Change / Disconnect" : "Connect Wallet"}
                      </Button>
                    </div>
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
                      <Label htmlFor="transfer-amount">Transfer Amount ({selectedNetwork.token_symbol})</Label>
                      <div className="flex gap-2">
                        <Input
                          id="transfer-amount"
                          type="number"
                          min="0"
                          step="any"
                          value={transferAmount}
                          onChange={(event) => setTransferAmount(event.target.value)}
                          placeholder="0.0"
                          disabled={!walletAddress || transferBusy}
                        />
                        <Button type="button" variant="outline" onClick={setMaxTransfer} disabled={!walletAddress || transferBusy}>
                          Max
                        </Button>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {walletBalance
                          ? `${selectedNetworkKey === "sepolia" ? "Available practice balance" : "Available balance"}: ${walletBalance} ${selectedNetwork.token_symbol}`
                          : "Connect your wallet to view the available balance."}
                        {gasEstimate && ` · Estimated gas: ${gasEstimate}`}
                      </p>
                    </div>
                  </div>

                  {selectedNetworkKey === "sepolia" && !settings.is_active && (
                    <p className="text-sm text-amber-700">Sepolia practice-token minting is disabled by an administrator.</p>
                  )}
                  <Button
                    type="button"
                    onClick={transferTokens}
                    disabled={!walletAddress || !recipientWallet || !transferAmount || transferBusy || (selectedNetworkKey === "sepolia" && !settings.is_active)}
                    className="bg-cyan-600 hover:bg-cyan-700"
                  >
                    {transferBusy ? "Waiting for wallet/network..." : "Transfer Tokens to Wallet"}
                  </Button>
                </>
              ) : (
                <p className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-800">
                  Multi-Wallet Transactions are enabled, but no networks are enabled. Ask a super admin to configure a network.
                </p>
              )}
            </>
          ) : settings ? (
            <>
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

      <Dialog open={walletDialogOpen} onOpenChange={setWalletDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Connect or save a wallet</DialogTitle>
            <DialogDescription>
              Connect a browser wallet to sign transfers, or save an address to autofill the recipient field. A manually saved address cannot sign transactions.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Button
              type="button"
              onClick={() => void connectTransferWallet()}
              disabled={connecting || transferBusy}
              className="w-full"
            >
              <Wallet className="h-4 w-4" />
              {connecting ? "Connecting..." : "Auto-Connect Web3 Wallet"}
            </Button>
            {walletAddress && (
              <Button type="button" variant="outline" className="w-full" onClick={disconnectConnectedWallet}>
                Disconnect connected wallet
              </Button>
            )}
            {manualWalletAddress && (
              <Button type="button" variant="outline" className="w-full" onClick={disconnectManualWallet}>
                Remove saved address
              </Button>
            )}
            <div className="space-y-2">
              <Label htmlFor="manual-wallet-address">Paste &amp; Save Wallet Address Manually</Label>
              <Input
                id="manual-wallet-address"
                value={manualAddressDraft}
                onChange={(event) => setManualAddressDraft(event.target.value)}
                placeholder={selectedNetworkKey === "tron_usdt" ? "T..." : "0x..."}
                autoComplete="off"
                disabled={connecting || transferBusy}
              />
              <Button
                type="button"
                variant="secondary"
                className="w-full"
                onClick={saveManualWalletAddress}
                disabled={connecting || transferBusy}
              >
                Save Wallet
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Card>
        <CardHeader><CardTitle>{settings?.multi_wallet_enabled ? "Recent Wallet Transfers" : "Practice claim history"}</CardTitle></CardHeader>
        <CardContent>
          {history.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {settings?.multi_wallet_enabled ? "No wallet transfers yet." : "No Sepolia practice-token claims yet."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="border-b bg-muted/50 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 font-medium">Token / Network</th>
                    <th className="px-3 py-2 font-medium">Recipient Address</th>
                    <th className="px-3 py-2 font-medium">Amount</th>
                    <th className="px-3 py-2 font-medium">Status</th>
                    <th className="px-3 py-2 font-medium">Tx Hash</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {history.map((claim) => (
                    <tr key={claim.id}>
                      <td className="px-3 py-2">{claim.token_symbol} ({claim.network_name})</td>
                      <td className="max-w-56 truncate px-3 py-2 font-mono" title={claim.destination_wallet}>
                        {claim.destination_wallet}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">{claim.amount} {claim.token_symbol}</td>
                      <td className="px-3 py-2">
                        <Badge className={claim.network_key === "tron_usdt" ? "bg-amber-100 text-amber-800 hover:bg-amber-100" : "bg-emerald-100 text-emerald-800 hover:bg-emerald-100"}>
                          {claim.network_key === "tron_usdt" ? "Submitted" : "Confirmed"}
                        </Badge>
                      </td>
                      <td className="px-3 py-2">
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
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {settings?.multi_wallet_enabled && (
            <p className="mt-3 text-xs text-muted-foreground">
              Transfers are signed in your connected wallet. Verify the recipient and network before sending.
            </p>
          )}
        </CardContent>
      </Card>
    </section>
  );
}

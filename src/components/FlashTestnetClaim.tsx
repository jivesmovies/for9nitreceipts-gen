import { useCallback, useEffect, useState } from "react";
import { BrowserProvider, Contract, formatUnits, isAddress, parseUnits, type Eip1193Provider } from "ethers";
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
  }
}

const SEPOLIA_CHAIN_ID = 11155111;
const EDU_TOKEN_ABI = [
  "function symbol() view returns (string)",
  "function decimals() view returns (uint8)",
  "function balanceOf(address account) view returns (uint256)",
  "function mint(address to, uint256 amount)",
];

type FlashPublicSettings = {
  contract_address: string | null;
  token_symbol: string;
  is_active: boolean;
  chain_id: number;
  network_name: string;
};

type ClaimRecord = {
  id: string;
  tx_hash: string;
  destination_wallet: string;
  amount: string;
  token_symbol: string;
  created_at: string;
};

export function FlashTestnetClaim({ userId }: { userId: string }) {
  const { toast } = useToast();
  const [settings, setSettings] = useState<FlashPublicSettings | null>(null);
  const [history, setHistory] = useState<ClaimRecord[]>([]);
  const [walletAddress, setWalletAddress] = useState("");
  const [amount, setAmount] = useState("");
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [pendingHash, setPendingHash] = useState("");

  const loadHistory = useCallback(async () => {
    const { data, error } = await supabase
      .from("withdrawals")
      .select("id, tx_hash, destination_wallet, amount, token_symbol, created_at")
      .eq("user_id", userId)
      .eq("chain_id", SEPOLIA_CHAIN_ID)
      .order("created_at", { ascending: false })
      .limit(20);

    if (error) {
      toast({ title: "Could not load claim history", description: error.message, variant: "destructive" });
      return;
    }
    setHistory(data ?? []);
  }, [toast, userId]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const { data, error } = await supabase.rpc("get_flash_public_settings");
      if (error) {
        toast({ title: "Could not load testnet settings", description: error.message, variant: "destructive" });
      } else if (active) {
        setSettings(data?.[0] ?? null);
      }
      if (active) {
        await loadHistory();
        setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [loadHistory, toast]);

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
            Sepolia {settings?.token_symbol ?? "practice-token"} claim
            <Badge variant="secondary">Testnet only · No real value</Badge>
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Connect your wallet on Sepolia and sign a mint transaction for practice tokens. This page never handles private keys or submits mainnet transactions.
          </p>
        </CardHeader>
        <CardContent className="space-y-5">
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading testnet configuration…</p>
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
            <p className="text-sm text-muted-foreground">Testnet token settings are not available.</p>
          )}

          {pendingHash && (
            <p className="break-all text-sm">
              Latest transaction:{" "}
              <a className="text-primary underline" href={`https://sepolia.etherscan.io/tx/${pendingHash}`} target="_blank" rel="noreferrer">
                {pendingHash}
              </a>
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Practice claim history</CardTitle></CardHeader>
        <CardContent>
          {history.length === 0 ? (
            <p className="text-sm text-muted-foreground">No Sepolia practice-token claims yet.</p>
          ) : (
            <ul className="divide-y">
              {history.map((claim) => (
                <li key={claim.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium">{claim.amount} {claim.token_symbol ?? settings?.token_symbol ?? "EDU"}</p>
                    <p className="break-all font-mono text-xs text-muted-foreground">{claim.destination_wallet}</p>
                    <p className="text-xs text-muted-foreground">{new Date(claim.created_at).toLocaleString()}</p>
                  </div>
                  <a
                    className="inline-flex items-center gap-1 text-primary hover:underline"
                    href={`https://sepolia.etherscan.io/tx/${claim.tx_hash}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    View transaction <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </section>
  );
}

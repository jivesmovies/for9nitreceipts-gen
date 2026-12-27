import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Receipt,
  Zap,
  Shield,
  Sparkles,
  Check,
  ArrowUp,
  ChevronRight,
  Copy,
  Smartphone,
  Globe,
  Lock,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { motion } from "framer-motion";
import cashappLogo from "@/assets/logos/cashapp.png.asset.json";
import paypalLogo from "@/assets/logos/paypal.png.asset.json";
import coinbaseLogo from "@/assets/logos/coinbase.png.asset.json";
import cryptocomLogo from "@/assets/logos/cryptocom.png.asset.json";
import wellsfargoLogo from "@/assets/logos/wellsfargo.png.asset.json";
import bankofamericaLogo from "@/assets/logos/bankofamerica.png.asset.json";
import chaseLogo from "@/assets/logos/chase.png.asset.json";
import revolutLogo from "@/assets/logos/revolut.png.asset.json";
import binanceLogo from "@/assets/logos/binance.png.asset.json";
import bybitLogo from "@/assets/logos/bybit.png.asset.json";
import bitgetLogo from "@/assets/logos/bitget.png.asset.json";
import metamaskLogo from "@/assets/logos/metamask.png.asset.json";
import trustwalletLogo from "@/assets/logos/trustwallet.png.asset.json";

const platforms = [
  { name: "Cash App", logo: cashappLogo.url },
  { name: "PayPal", logo: paypalLogo.url },
  { name: "Coinbase", logo: coinbaseLogo.url },
  { name: "Crypto.com", logo: cryptocomLogo.url },
  { name: "Wells Fargo", logo: wellsfargoLogo.url },
  { name: "Bank of America", logo: bankofamericaLogo.url },
  { name: "Chase", logo: chaseLogo.url },
  { name: "Revolut", logo: revolutLogo.url },
  { name: "Binance", logo: binanceLogo.url },
  { name: "Bybit", logo: bybitLogo.url },
  { name: "Bitget", logo: bitgetLogo.url },
  { name: "MetaMask", logo: metamaskLogo.url },
  { name: "Trust Wallet", logo: trustwalletLogo.url },
];

const tiers = [
  { name: "Pro", price: "$29", credits: 320, features: ["320 credits", "~40 receipts", "Priority support", "Bulk generate"], popular: true },
  { name: "Studio", price: "$79", credits: 880, features: ["880 credits", "~110 receipts", "All platforms", "Premium support"], popular: false },
  { name: "Business", price: "$99", credits: 1200, features: ["1,200 credits", "~150 receipts", "Team seats", "API access"], popular: false },
];

const containerVariants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.08 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { duration: 0.4 } },
};

export default function Landing() {
  const { user, isAdmin } = useAuth();
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 400);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const scrollToTop = () => window.scrollTo({ top: 0, behavior: "smooth" });

  return (
    <div className="min-h-screen bg-[#0B0F19] text-white relative overflow-x-hidden">
      {/* ambient glows */}
      <div className="pointer-events-none fixed inset-0 z-0">
        <div className="absolute top-[-10%] left-[-10%] h-[500px] w-[500px] rounded-full bg-cyan-500/10 blur-[120px]" />
        <div className="absolute top-[20%] right-[-5%] h-[400px] w-[400px] rounded-full bg-blue-500/10 blur-[100px]" />
        <div className="absolute bottom-[10%] left-[20%] h-[300px] w-[300px] rounded-full bg-emerald-500/8 blur-[90px]" />
      </div>

      {/* Header */}
      <motion.header
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.5 }}
        className="sticky top-0 z-50 border-b border-white/5 bg-[#0B0F19]/80 backdrop-blur-md"
      >
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 font-bold text-lg">
            <img src="/app-icon-192.png" alt="for9nit" className="h-8 w-8 rounded-lg" />
            for9nit
          </Link>
          <nav className="flex items-center gap-3">
            <a href="#platforms" className="text-sm text-gray-400 hover:text-white hidden sm:inline transition-colors">
              Platforms
            </a>
            <a href="#features" className="text-sm text-gray-400 hover:text-white hidden sm:inline transition-colors">
              Features
            </a>
            <a href="#pricing" className="text-sm text-gray-400 hover:text-white hidden sm:inline transition-colors">
              Pricing
            </a>
            {user ? (
              <>
                {isAdmin && (
                  <Link to="/admin">
                    <Button variant="ghost" size="sm" className="text-gray-300 hover:text-white">
                      Admin
                    </Button>
                  </Link>
                )}
                <Link to="/dashboard">
                  <Button size="sm" className="bg-cyan-400 hover:bg-cyan-500 text-[#0B0F19] font-semibold">
                    Dashboard
                  </Button>
                </Link>
              </>
            ) : (
              <>
                <Link to="/auth">
                  <Button variant="ghost" size="sm" className="text-gray-300 hover:text-white">
                    Sign in
                  </Button>
                </Link>
                <Link to="/auth">
                  <Button size="sm" className="bg-cyan-400 hover:bg-cyan-500 text-[#0B0F19] font-semibold">
                    Get started
                  </Button>
                </Link>
              </>
            )}
          </nav>
        </div>
      </motion.header>

      {/* Hero */}
      <section className="relative z-10 max-w-6xl mx-auto px-4 pt-24 pb-20">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6 }}
          >
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-400/10 border border-cyan-400/20 text-cyan-300 text-sm mb-6">
              <Sparkles className="h-4 w-4" /> 8 credits per receipt
            </div>
            <h1 className="text-5xl sm:text-6xl font-extrabold tracking-tight leading-[1.1] mb-6">
              Generate{" "}
              <span className="bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 via-blue-400 to-emerald-400">
                pixel-perfect
              </span>{" "}
              transaction receipts
            </h1>
            <p className="text-lg text-gray-400 max-w-lg mb-8 leading-relaxed">
              Cash App, PayPal, Coinbase, Crypto.com and more. Customize every detail and export as a clean image in seconds.
            </p>
            <div className="flex items-center gap-3">
              <Link to={user ? "/dashboard" : "/auth"}>
                <Button
                  size="lg"
                  className="gap-2 bg-cyan-400 hover:bg-cyan-500 text-[#0B0F19] font-bold px-6"
                >
                  <Zap className="h-4 w-4" /> Start generating
                </Button>
              </Link>
              <a href="#pricing">
                <Button
                  size="lg"
                  variant="outline"
                  className="border-white/10 text-white hover:bg-white/5 hover:border-white/20 px-6"
                >
                  See pricing
                </Button>
              </a>
            </div>

            <div className="mt-10 flex items-center gap-6 text-sm text-gray-500">
              <div className="flex items-center gap-1.5">
                <Check className="h-4 w-4 text-cyan-400" /> No watermark
              </div>
              <div className="flex items-center gap-1.5">
                <Check className="h-4 w-4 text-cyan-400" /> Instant export
              </div>
              <div className="flex items-center gap-1.5">
                <Check className="h-4 w-4 text-cyan-400" /> 15+ platforms
              </div>
            </div>
          </motion.div>

          {/* Receipt mockup */}
          <motion.div
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6, delay: 0.15 }}
            className="relative hidden lg:flex items-center justify-center"
          >
            <div className="relative w-[320px]">
              {/* glow behind */}
              <div className="absolute inset-0 bg-cyan-500/20 blur-[60px] rounded-full scale-110" />
              <div className="relative bg-[#111827] border border-white/10 rounded-3xl p-5 shadow-2xl">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <div className="h-8 w-8 rounded-lg bg-[#00D632] flex items-center justify-center">
                      <span className="text-white font-black text-xs">$</span>
                    </div>
                    <span className="font-bold text-white">Cash App</span>
                  </div>
                  <span className="text-xs text-emerald-400 bg-emerald-400/10 px-2 py-0.5 rounded-full">
                    Completed
                  </span>
                </div>
                <div className="text-center py-4">
                  <div className="text-3xl font-bold text-white">$250.00</div>
                  <div className="text-xs text-gray-400 mt-1">Payment sent</div>
                </div>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between text-gray-400">
                    <span>To</span>
                    <span className="text-white">$johndoe</span>
                  </div>
                  <div className="flex justify-between text-gray-400">
                    <span>Date</span>
                    <span className="text-white">May 27, 2025</span>
                  </div>
                  <div className="flex justify-between text-gray-400">
                    <span>Time</span>
                    <span className="text-white">2:34 PM</span>
                  </div>
                  <div className="flex justify-between text-gray-400">
                    <span>Status</span>
                    <span className="text-emerald-400">Completed</span>
                  </div>
                </div>
                <div className="mt-4 pt-3 border-t border-white/10 flex justify-center">
                  <div className="text-[10px] text-gray-500 font-mono tracking-wider">ID: TXN-8X2P9M4L</div>
                </div>
              </div>

              {/* floating mini receipt */}
              <motion.div
                animate={{ y: [0, -8, 0] }}
                transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                className="absolute -right-8 top-12 w-[200px] bg-[#0B0F19] border border-white/10 rounded-2xl p-4 shadow-xl"
              >
                <div className="flex items-center gap-2 mb-2">
                  <div className="h-6 w-6 rounded bg-[#003087] flex items-center justify-center">
                    <span className="text-white font-bold text-[10px]">P</span>
                  </div>
                  <span className="text-xs font-semibold text-white">PayPal</span>
                </div>
                <div className="text-lg font-bold text-white">$89.50</div>
                <div className="text-[10px] text-gray-400 mt-0.5">Transfer to bank</div>
              </motion.div>
            </div>
          </motion.div>
        </div>
      </section>


      {/* Platforms */}
      <section id="platforms" className="relative z-10 border-t border-white/5 py-20">
        <div className="max-w-6xl mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="text-center mb-12"
          >
            <h2 className="text-3xl font-bold mb-3">Supported platforms</h2>
            <p className="text-gray-400">Choose from 15+ payment and crypto platforms</p>
          </motion.div>

          <motion.div
            variants={containerVariants}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true }}
            className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4"
          >
            {platforms.map((p) => (
              <motion.div
                key={p.name}
                variants={itemVariants}
                className="group relative overflow-hidden rounded-xl border border-white/5 bg-white/[0.03] hover:bg-white/[0.07] hover:border-white/10 transition-all duration-300 p-4 flex items-center gap-3"
              >
                <div className="h-9 w-9 rounded-lg bg-white flex items-center justify-center shrink-0 overflow-hidden">
                  <img
                    src={p.logo}
                    alt={`${p.name} logo`}
                    loading="lazy"
                    width={36}
                    height={36}
                    className="h-full w-full object-contain p-1"
                  />
                </div>
                <span className="text-sm font-medium text-gray-200 group-hover:text-white transition-colors">
                  {p.name}
                </span>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="relative z-10 border-t border-white/5 py-20">
        <div className="max-w-6xl mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="text-center mb-12"
          >
            <h2 className="text-3xl font-bold mb-3">Why for9nit?</h2>
            <p className="text-gray-400">Built for speed, privacy, and realism</p>
          </motion.div>

          <motion.div
            variants={containerVariants}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true }}
            className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6"
          >
            {[
              {
                icon: Copy,
                title: "One-click export",
                body: "Generate receipts in seconds and copy as a high-resolution PNG directly to your clipboard.",
                gradient: "from-cyan-400/20 to-blue-500/20",
              },
              {
                icon: Smartphone,
                title: "iOS & Android styles",
                body: "Switch between iPhone and Android font sizes to match your target device perfectly.",
                gradient: "from-emerald-400/20 to-cyan-400/20",
              },
              {
                icon: Shield,
                title: "Private by default",
                body: "Your data stays in your account. No public sharing, no analytics tracking, no leaks.",
                gradient: "from-violet-400/20 to-purple-500/20",
              },
              {
                icon: Globe,
                title: "15+ platforms",
                body: "From Cash App to Binance, Wells Fargo to MetaMask — all major platforms supported.",
                gradient: "from-amber-400/20 to-orange-500/20",
              },
              {
                icon: Lock,
                title: "Realistic details",
                body: "Transaction IDs, timestamps, blockchain status, bank routing — customize every field.",
                gradient: "from-rose-400/20 to-pink-500/20",
              },
              {
                icon: Zap,
                title: "Credit-based pricing",
                body: "Buy credits once, use them anytime. No subscriptions, no hidden fees, no surprises.",
                gradient: "from-sky-400/20 to-indigo-500/20",
              },
            ].map((f) => (
              <motion.div key={f.title} variants={itemVariants}>
                <Card className="bg-white/[0.03] border-white/5 hover:border-white/10 transition-all duration-300 h-full group">
                  <CardContent className="pt-6">
                    <div
                      className={`h-10 w-10 rounded-xl bg-gradient-to-br ${f.gradient} flex items-center justify-center mb-4`}
                    >
                      <f.icon className="h-5 w-5 text-white" />
                    </div>
                    <h3 className="font-semibold text-lg mb-2 text-white group-hover:text-cyan-300 transition-colors">
                      {f.title}
                    </h3>
                    <p className="text-sm text-gray-400 leading-relaxed">{f.body}</p>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="relative z-10 border-t border-white/5 py-20">
        <div className="max-w-6xl mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="text-center mb-12"
          >
            <h2 className="text-3xl font-bold mb-3">Simple, credit-based pricing</h2>
            <p className="text-gray-400">Each receipt costs 8 credits. Buy what you need.</p>
          </motion.div>

          <motion.div
            variants={containerVariants}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true }}
            className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6"
          >
            {tiers.map((t) => (
              <motion.div key={t.name} variants={itemVariants}>
                <Card
                  className={`relative h-full ${
                    t.popular
                      ? "border-cyan-400/40 bg-cyan-400/[0.04] shadow-[0_0_40px_-12px_rgba(34,211,238,0.2)]"
                      : "border-white/5 bg-white/[0.03]"
                  }`}
                >
                  {t.popular && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-cyan-400 text-[#0B0F19] text-xs font-bold px-3 py-1 rounded-full">
                      Most popular
                    </div>
                  )}
                  <CardContent className="pt-8 pb-6">
                    <h3 className="text-lg font-semibold text-white">{t.name}</h3>
                    <div className="mt-2 mb-1">
                      <span className="text-4xl font-bold text-white">{t.price}</span>
                    </div>
                    <div className="text-sm text-gray-400 mb-5">{t.credits} credits</div>
                    <ul className="space-y-3 mb-6">
                      {t.features.map((f) => (
                        <li key={f} className="flex items-center gap-2 text-sm text-gray-300">
                          <div className="h-5 w-5 rounded-full bg-cyan-400/10 flex items-center justify-center shrink-0">
                            <Check className="h-3 w-3 text-cyan-400" />
                          </div>
                          {f}
                        </li>
                      ))}
                    </ul>
                    <Link to={user ? "/dashboard" : "/auth"} className="block">
                      <Button
                        className={`w-full font-semibold ${
                          t.popular
                            ? "bg-cyan-400 hover:bg-cyan-500 text-[#0B0F19]"
                            : "bg-white/5 hover:bg-white/10 text-white border border-white/10"
                        }`}
                      >
                        Choose {t.name}
                        <ChevronRight className="h-4 w-4 ml-1" />
                      </Button>
                    </Link>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* CTA */}
      <section className="relative z-10 border-t border-white/5 py-20">
        <div className="max-w-3xl mx-auto px-4 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
          >
            <h2 className="text-3xl font-bold mb-4">Ready to generate receipts?</h2>
            <p className="text-gray-400 mb-8">
              Join thousands of users creating pixel-perfect receipts for any platform.
            </p>
            <Link to={user ? "/dashboard" : "/auth"}>
              <Button
                size="lg"
                className="bg-cyan-400 hover:bg-cyan-500 text-[#0B0F19] font-bold px-8"
              >
                <Zap className="h-4 w-4 mr-2" /> Start generating now
              </Button>
            </Link>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative z-10 border-t border-white/5 py-8">
        <div className="max-w-6xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <Receipt className="h-4 w-4" />
            for9nit
          </div>
          <div className="text-sm text-gray-600">
            &copy; {new Date().getFullYear()} for9nit. All rights reserved.
          </div>
        </div>
      </footer>

      {/* Scroll to top / Back to home */}
      {showScrollTop && (
        <motion.button
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.8 }}
          onClick={scrollToTop}
          className="fixed bottom-6 right-6 z-50 h-11 w-11 rounded-full bg-cyan-400/90 hover:bg-cyan-400 text-[#0B0F19] flex items-center justify-center shadow-lg backdrop-blur-sm transition-colors"
          title="Back to top"
        >
          <ArrowUp className="h-5 w-5" />
        </motion.button>
      )}
    </div>
  );
}

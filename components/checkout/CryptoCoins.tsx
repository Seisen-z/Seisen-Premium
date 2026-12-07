// Coins shown when a buyer picks Crypto. Keep in step with the payout wallets in the NOWPayments dashboard.
const COINS: { symbol: string; note?: string }[] = [
  { symbol: 'BTC' },
  { symbol: 'ETH' },
  { symbol: 'USDT', note: 'ERC20' },
  { symbol: 'USDC', note: 'ERC20' },
  { symbol: 'LTC' },
  { symbol: 'SOL' },
  { symbol: 'XRP' },
  { symbol: 'DOGE' },
  { symbol: 'AVAX', note: 'C-Chain' },
  { symbol: 'ADA' },
  { symbol: 'DOT' },
  { symbol: 'LINK', note: 'ERC20' },
];

export default function CryptoCoins({ className = '' }: { className?: string }) {
  return (
    <div className={'rounded-xl border border-white/10 bg-white/[0.03] p-3 ' + className}>
      <p className="mb-2 text-xs font-semibold text-white">Supported coins</p>
      <ul className="flex flex-wrap gap-1.5">
        {COINS.map(coin => (
          <li key={coin.symbol} className="rounded-md border border-white/10 bg-white/[0.06] px-2 py-1 text-[11px] font-medium text-white/85">
            {coin.symbol}
            {coin.note && <span className="ml-1 text-[10px] font-normal text-white/45">{coin.note}</span>}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[11px] leading-relaxed text-white/45">
        You pick your coin on the payment page. More coins may be available there. Stablecoins (USDT, USDC) keep the price steady while you pay.
      </p>
    </div>
  );
}

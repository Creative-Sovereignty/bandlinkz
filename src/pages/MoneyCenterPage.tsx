import { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Copy,
  Download,
  ExternalLink,
  Search,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { BAND_PROFILE } from '../data/bandData';
import { buildSovranlyIpUrl } from '../services/sharronService';
import type { ContractSplit, MoneyState, PageId } from '../types';
import { buildCashAppUrl, copyTextSafe, formatCurrency, generateCryptoHex } from '../utils/crypto';
import { ProGateCard } from '../components/Modals';

interface MoneyCenterPageProps {
  proUnlocked: boolean;
  moneyState: MoneyState;
  setMoneyState: React.Dispatch<React.SetStateAction<MoneyState>>;
  requestStepUp: (actionLabel: string, onApproved: () => void) => void;
  navigate: (page: PageId) => void;
  showToast: (msg: string) => void;
}

const NETWORKS = ['Base Mainnet (L2)', 'Polygon PoS', 'Arbitrum One'];
const EXPENSE_CATEGORIES = [
  'Van & Tour Fuel',
  'Merch Printing',
  'Studio & Mastering',
  'Stage Gear & Strings',
  'Venue Promo',
];

export function MoneyCenterPage({
  proUnlocked,
  moneyState,
  setMoneyState,
  requestStepUp,
  navigate,
  showToast,
}: MoneyCenterPageProps) {
  const [subTab, setSubTab] = useState<'overview' | 'splits' | 'merchant' | 'ledger'>('overview');

  // Smart Contract Split State
  const [draftSplits, setDraftSplits] = useState<ContractSplit[]>(moneyState.contract.splits);
  const [selectedNetwork, setSelectedNetwork] = useState(moneyState.contract.network);
  const [payoutAmount, setPayoutAmount] = useState('1000');

  // Merchant Center State
  const [gigVenue, setGigVenue] = useState('');
  const [gigCity, setGigCity] = useState('Portland, OR');
  const [gigAmount, setGigAmount] = useState('750');
  const [autoSplitOnGig, setAutoSplitOnGig] = useState(false);

  const [expTitle, setExpTitle] = useState('');
  const [expCategory, setExpCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [expRecipient, setExpRecipient] = useState('$PDXSoundCheck');
  const [expAmount, setExpAmount] = useState('145');

  // Ledger State
  const [ledgerQuery, setLedgerQuery] = useState('');
  const [ledgerTypeFilter, setLedgerTypeFilter] = useState<'ALL' | 'IN' | 'OUT'>('ALL');

  if (!proUnlocked) {
    return (
      <ProGateCard
        title="Money Center"
        description="Command all band finances in one place: deploy member percentage smart contracts, collect gig guarantees, pay tour and studio expenses, and export tax-ready ledgers."
        navigate={navigate}
      />
    );
  }

  const totalSplitPct = draftSplits.reduce((sum, m) => sum + Number(m.pct || 0), 0);
  const totalInflow = moneyState.ledger
    .filter((l) => l.type === 'IN')
    .reduce((sum, l) => sum + l.amount, 0);
  const totalOutflow = moneyState.ledger
    .filter((l) => l.type === 'OUT')
    .reduce((sum, l) => sum + Math.abs(l.amount), 0);
  const netProfit = Math.max(0, totalInflow - totalOutflow);
  const estimatedTaxReserve = netProfit * 0.22;

  const handleUpdateSplitPct = (idx: number, raw: string) => {
    const num = Math.max(0, Math.min(100, Number(raw) || 0));
    setDraftSplits((prev) => prev.map((m, i) => (i === idx ? { ...m, pct: num } : m)));
  };

  const handleEqualizeSplits = () => {
    const count = draftSplits.length;
    const base = Math.floor(100 / count);
    const remainder = 100 - base * count;
    setDraftSplits((prev) =>
      prev.map((m, idx) => ({ ...m, pct: base + (idx === 0 ? remainder : 0) })),
    );
  };

  const handleDeployContract = () => {
    if (totalSplitPct !== 100) {
      showToast('Member split percentages must total exactly 100%');
      return;
    }
    requestStepUp(`Deploy Member Smart Contract on ${selectedNetwork}`, () => {
      const newAddr = `0x${generateCryptoHex(2).toUpperCase()}...${generateCryptoHex(2).toUpperCase()}`;
      const newTx = `0x${generateCryptoHex(4)}`;
      setMoneyState((prev) => ({
        ...prev,
        contract: {
          ...prev.contract,
          network: selectedNetwork,
          address: newAddr,
          txHash: newTx,
          deployedAt: new Date().toISOString().slice(0, 10),
          splits: draftSplits.map((d, i) => ({
            ...d,
            earned: prev.contract.splits[i]?.earned ?? d.earned,
          })),
        },
      }));
      showToast(`Smart contract deployed (${newAddr})`);
    });
  };

  const handleDistributePayout = () => {
    const amt = parseFloat(payoutAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      showToast('Enter a valid payout amount');
      return;
    }
    if (amt > moneyState.treasuryBalance) {
      showToast('Amount exceeds available band treasury');
      return;
    }

    requestStepUp(`Distribute ${formatCurrency(amt)} across band members`, () => {
      setMoneyState((prev) => ({
        ...prev,
        treasuryBalance: +(prev.treasuryBalance - amt).toFixed(2),
        contract: {
          ...prev.contract,
          splits: prev.contract.splits.map((m) => ({
            ...m,
            earned: +(m.earned + (amt * m.pct) / 100).toFixed(2),
          })),
        },
        ledger: [
          {
            id: `tx-${Date.now()}`,
            type: 'OUT',
            title: 'Smart Contract Member Distribution',
            category: 'Member Split',
            method: prev.contract.network,
            amount: -amt,
            date: 'Today',
          },
          ...prev.ledger,
        ],
      }));
      showToast(`Distributed ${formatCurrency(amt)} to all ${moneyState.contract.splits.length} members`);
    });
  };

  const handleCreateGig = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(gigAmount);
    if (!gigVenue.trim() || !Number.isFinite(amt) || amt <= 0) {
      showToast('Enter a venue name and valid guarantee amount');
      return;
    }
    setMoneyState((prev) => ({
      ...prev,
      gigs: [
        {
          id: `gig-${Date.now()}`,
          venue: gigVenue.trim(),
          city: gigCity.trim() || 'Tour Stop',
          date: 'Upcoming',
          amount: amt,
          status: 'Pending',
          method: 'Cash App / USDC',
        },
        ...prev.gigs,
      ],
    }));
    setGigVenue('');
    showToast(`Created gig payment link for ${gigVenue.trim()}`);
  };

  const handleCollectGig = (gigId: string) => {
    const gig = moneyState.gigs.find((g) => g.id === gigId);
    if (!gig || gig.status === 'Paid') return;

    setMoneyState((prev) => {
      const updatedSplits = autoSplitOnGig
        ? prev.contract.splits.map((m) => ({
            ...m,
            earned: +(m.earned + (gig.amount * m.pct) / 100).toFixed(2),
          }))
        : prev.contract.splits;

      const nextBalance = autoSplitOnGig
        ? prev.treasuryBalance
        : +(prev.treasuryBalance + gig.amount).toFixed(2);

      return {
        ...prev,
        treasuryBalance: nextBalance,
        breakdown: {
          ...prev.breakdown,
          gigEscrow: +(prev.breakdown.gigEscrow + gig.amount).toFixed(2),
        },
        contract: { ...prev.contract, splits: updatedSplits },
        gigs: prev.gigs.map((g) => (g.id === gigId ? { ...g, status: 'Paid' } : g)),
        ledger: [
          {
            id: `tx-${Date.now()}`,
            type: 'IN',
            title: `${gig.venue} Gig Guarantee${autoSplitOnGig ? ' (Auto-Split)' : ''}`,
            category: 'Gig Collection',
            method: 'Cash App / Merchant',
            amount: gig.amount,
            date: 'Today',
          },
          ...prev.ledger,
        ],
      };
    });

    showToast(
      autoSplitOnGig
        ? `Collected ${formatCurrency(gig.amount)} and auto-split via smart contract`
        : `Deposited ${formatCurrency(gig.amount)} from ${gig.venue} into treasury`,
    );
  };

  const handlePayExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(expAmount);
    if (!expTitle.trim() || !Number.isFinite(amt) || amt <= 0) {
      showToast('Enter an expense description and amount');
      return;
    }
    if (amt > moneyState.treasuryBalance) {
      showToast('Insufficient treasury balance for this expense');
      return;
    }

    const cleanTitle = expTitle.trim();
    const cleanRecipient = expRecipient.trim() || 'Vendor';

    requestStepUp(`Pay Expense: ${formatCurrency(amt)} to ${cleanRecipient}`, () => {
      setMoneyState((prev) => ({
        ...prev,
        treasuryBalance: +(prev.treasuryBalance - amt).toFixed(2),
        ledger: [
          {
            id: `tx-${Date.now()}`,
            type: 'OUT',
            title: `${cleanTitle} (${cleanRecipient})`,
            category: expCategory,
            method: 'Merchant Payout',
            amount: -amt,
            date: 'Today',
          },
          ...prev.ledger,
        ],
      }));
      setExpTitle('');
      showToast(`Paid ${formatCurrency(amt)} to ${cleanRecipient}`);
    });
  };

  const handleExportCsv = () => {
    const rows = [
      ['Date', 'Type', 'Description', 'Category', 'Method', 'Amount'],
      ...moneyState.ledger.map((l) => [
        l.date,
        l.type,
        `"${l.title.replace(/"/g, '""')}"`,
        l.category,
        l.method,
        l.amount.toFixed(2),
      ]),
    ];
    const blob = new Blob([rows.map((r) => r.join(',')).join('\n')], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${BAND_PROFILE.name.replace(/\s+/g, '_')}_MoneyCenter_Ledger.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Financial ledger CSV downloaded');
  };

  const filteredLedger = moneyState.ledger.filter((entry) => {
    const matchesType = ledgerTypeFilter === 'ALL' ? true : entry.type === ledgerTypeFilter;
    const q = ledgerQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      entry.title.toLowerCase().includes(q) ||
      entry.category.toLowerCase().includes(q) ||
      entry.method.toLowerCase().includes(q);
    return matchesType && matchesQuery;
  });

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10 pb-28 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-mono text-bz-accent">
            Band Treasury · Smart Splits · Merchant Center
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-bz-text">
            Money Center
          </h1>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="inline-flex items-center gap-1 p-1 bz-ctrl bg-bz-surface border border-bz-border overflow-x-auto no-scrollbar self-start">
          {(
            [
              { id: 'overview', label: 'Overview' },
              { id: 'splits', label: 'Smart Splits' },
              { id: 'merchant', label: 'Merchant Center' },
              { id: 'ledger', label: 'Ledger & Tax' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`min-h-[38px] px-3.5 bz-ctrl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                subTab === tab.id ? 'bg-bz-accent text-bz-accent-fg' : 'text-bz-muted hover:text-bz-text'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* OVERVIEW TAB */}
      {subTab === 'overview' && (
        <div className="space-y-6">
          <section className="p-6 sm:p-8 bz-card bg-bz-surface border border-bz-border flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="space-y-1.5">
              <p className="text-xs font-mono text-bz-muted">
                Available Band Treasury · {BAND_PROFILE.cashtag} · {BAND_PROFILE.usdcVault}
              </p>
              <p className="font-display text-4xl sm:text-5xl font-extrabold text-bz-text tabular-nums">
                {formatCurrency(moneyState.treasuryBalance)}
              </p>
              <p className="text-xs text-bz-muted">
                Active split contract on {moneyState.contract.network} ({moneyState.contract.address})
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => setSubTab('splits')}
                className="min-h-[44px] px-5 py-2.5 bz-ctrl bg-bz-accent hover:bg-bz-accent-hover text-bz-accent-fg font-semibold text-sm transition-colors"
              >
                Distribute Splits
              </button>
              <button
                type="button"
                onClick={() => setSubTab('merchant')}
                className="min-h-[44px] px-5 py-2.5 bz-ctrl bg-bz-btn hover:bg-bz-btn-hover border border-bz-border-strong text-bz-text font-semibold text-sm transition-colors"
              >
                Collect Gig / Pay Expense
              </button>
            </div>
          </section>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            {[
              { label: 'Cash App Merch & Music', value: moneyState.breakdown.cashApp },
              { label: 'Gig Collections', value: moneyState.breakdown.gigEscrow },
              { label: 'Web3 USDC Vault', value: moneyState.breakdown.web3Usdc },
              { label: 'Streaming Royalties', value: moneyState.breakdown.streaming },
            ].map((item) => (
              <div
                key={item.label}
                className="p-5 bz-sub bg-bz-surface border border-bz-border space-y-1"
              >
                <p className="text-xs text-bz-muted">{item.label}</p>
                <p className="font-display text-2xl font-bold text-bz-text tabular-nums">
                  {formatCurrency(item.value)}
                </p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-6 p-6 bz-card bg-bz-surface border border-bz-border space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-bz-text">Member Share Summary</h2>
                <button
                  type="button"
                  onClick={() => setSubTab('splits')}
                  className="text-xs font-medium text-bz-accent hover:underline"
                >
                  Edit contract
                </button>
              </div>
              <div className="divide-y divide-bz-border">
                {moneyState.contract.splits.map((m) => (
                  <div key={m.memberId} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-bz-text">{m.name}</p>
                      <p className="text-xs text-bz-muted">
                        {m.role} · <span className="font-mono">{m.wallet}</span>
                      </p>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <p className="text-sm font-bold text-bz-accent">{m.pct}%</p>
                      <p className="text-xs text-bz-muted">{formatCurrency(m.earned)} earned</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="lg:col-span-6 p-6 bz-card bg-bz-surface border border-bz-border space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-bz-text">Recent Activity</h2>
                <button
                  type="button"
                  onClick={() => setSubTab('ledger')}
                  className="text-xs font-medium text-bz-accent hover:underline"
                >
                  Full ledger
                </button>
              </div>
              <div className="divide-y divide-bz-border">
                {moneyState.ledger.slice(0, 4).map((entry) => (
                  <div key={entry.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-bz-text truncate">{entry.title}</p>
                      <p className="text-xs text-bz-muted">
                        {entry.category} · {entry.date}
                      </p>
                    </div>
                    <span
                      className={`font-mono text-sm font-bold tabular-nums shrink-0 ${
                        entry.type === 'IN' ? 'text-bz-cash-text' : 'text-bz-text-sec'
                      }`}
                    >
                      {entry.type === 'IN' ? '+' : '-'}
                      {formatCurrency(Math.abs(entry.amount))}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* SMART CONTRACT MEMBER SPLITS TAB */}
      {subTab === 'splits' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-7 p-6 bz-card bg-bz-surface border border-bz-border space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold text-bz-text">
                  Smart Contract Revenue Split
                </h2>
                <p className="text-xs font-mono text-bz-muted mt-0.5">
                  Contract {moneyState.contract.address} · Deployed {moneyState.contract.deployedAt}
                </p>
              </div>
              <button
                type="button"
                onClick={handleEqualizeSplits}
                className="min-h-[36px] px-3 bz-ctrl bg-bz-btn hover:bg-bz-btn-hover text-xs font-medium text-bz-text-sec transition-colors"
              >
                Split Equally (25%)
              </button>
            </div>

            <div className="space-y-3">
              {draftSplits.map((member, idx) => (
                <div
                  key={member.memberId}
                  className="p-4 bz-sub bg-bz-input border border-bz-border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-bz-text">{member.name}</p>
                    <p className="text-xs text-bz-muted">
                      {member.role} · <span className="font-mono">{member.wallet}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={member.pct}
                      onChange={(e) => handleUpdateSplitPct(idx, e.target.value)}
                      aria-label={`${member.name} percentage slider`}
                      className="w-28 accent-bz-accent"
                    />
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={member.pct}
                        onChange={(e) => handleUpdateSplitPct(idx, e.target.value)}
                        aria-label={`${member.name} percentage`}
                        className="w-16 min-h-[38px] px-2 bz-ctrl bg-bz-surface border border-bz-border-strong font-mono text-sm text-right text-bz-text tabular-nums focus:border-bz-accent focus:outline-none"
                      />
                      <span className="font-mono text-xs text-bz-muted">%</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-bz-muted">Total Allocation</span>
                <span
                  className={
                    totalSplitPct === 100
                      ? 'text-bz-cash-text font-bold tabular-nums'
                      : 'text-bz-warn font-bold tabular-nums'
                  }
                >
                  {totalSplitPct}% {totalSplitPct === 100 ? '(Ready to deploy)' : '(Must equal 100%)'}
                </span>
              </div>
              <div className="h-2 bg-bz-input rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    totalSplitPct === 100 ? 'bg-[#00D632]' : 'bg-amber-400'
                  }`}
                  style={{ width: `${Math.min(totalSplitPct, 100)}%` }}
                />
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-bz-border">
              <p className="text-xs text-bz-muted">Settlement Network</p>
              <div className="flex flex-wrap gap-2">
                {NETWORKS.map((net) => (
                  <button
                    key={net}
                    type="button"
                    onClick={() => setSelectedNetwork(net)}
                    className={`min-h-[38px] px-3.5 bz-ctrl text-xs font-medium border transition-colors ${
                      selectedNetwork === net
                        ? 'bg-bz-inverted-bg text-bz-inverted-fg border-bz-inverted-bg font-semibold'
                        : 'bg-bz-input border-bz-border text-bz-muted hover:text-bz-text'
                    }`}
                  >
                    {net}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleDeployContract}
              disabled={totalSplitPct !== 100}
              className="w-full min-h-[48px] px-5 bz-ctrl bg-bz-accent hover:bg-bz-accent-hover disabled:opacity-40 text-bz-accent-fg font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Deploy Updated Smart Contract (Zero-Trust Sign)</span>
            </button>

            <a
              href={buildSovranlyIpUrl({
                band: BAND_PROFILE.name,
                assetType: 'band-split-sheet',
                title: `${BAND_PROFILE.name} Revenue Split Agreement`,
              })}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[42px] px-4 bz-ctrl bg-bz-input hover:bg-bz-btn border border-bz-border text-bz-text-sec hover:text-bz-text text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <span>Register Split Sheet & Catalog Rights on sovranlyIP.com</span>
              <ExternalLink className="w-3.5 h-3.5 text-bz-accent" />
            </a>
          </section>

          {/* Right: Live Payout Distribution Simulator */}
          <section className="lg:col-span-5 p-6 bz-card bg-bz-surface border border-bz-border space-y-5">
            <div>
              <h2 className="font-display text-xl font-bold text-bz-text">Distribute Payout</h2>
              <p className="text-xs text-bz-muted mt-1">
                Available in treasury:{' '}
                <span className="font-mono text-bz-text font-semibold tabular-nums">
                  {formatCurrency(moneyState.treasuryBalance)}
                </span>
              </p>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="payout-amount" className="text-xs text-bz-muted block">
                Distribution Amount (USD / USDC)
              </label>
              <input
                id="payout-amount"
                type="number"
                min={1}
                step="0.01"
                value={payoutAmount}
                onChange={(e) => setPayoutAmount(e.target.value)}
                className="w-full min-h-[46px] px-4 bz-ctrl bg-bz-input border border-bz-border font-mono text-lg font-bold text-bz-text tabular-nums focus:border-bz-accent focus:outline-none"
              />
            </div>

            <div className="p-4 bz-sub bg-bz-input border border-bz-border space-y-2.5">
              <p className="text-xs text-bz-muted">Projected Member Payouts</p>
              {moneyState.contract.splits.map((m) => {
                const amt = Math.max(0, parseFloat(payoutAmount) || 0);
                const share = (amt * m.pct) / 100;
                return (
                  <div
                    key={m.memberId}
                    className="flex items-center justify-between text-xs font-mono tabular-nums"
                  >
                    <span className="text-bz-text-sec">
                      {m.name} ({m.pct}%)
                    </span>
                    <span className="text-bz-cash-text font-bold">{formatCurrency(share)}</span>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleDistributePayout}
              className="w-full min-h-[48px] px-5 bz-ctrl bg-[#00D632] hover:bg-[#00e838] text-zinc-950 font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Send className="w-4 h-4" />
              <span>Execute Split Payout</span>
            </button>
          </section>
        </div>
      )}

      {/* MERCHANT CENTER TAB (Collect Gig Payments + Pay Band Expenses) */}
      {subTab === 'merchant' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Collect Gig Payments */}
          <section className="lg:col-span-7 p-6 bz-card bg-bz-surface border border-bz-border space-y-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-bold text-bz-text">Collect Gig Payments</h2>
                <p className="text-xs text-bz-muted mt-0.5">
                  Send Cash App or USDC payment requests to venues and promoters.
                </p>
              </div>
              <ArrowDownLeft className="w-5 h-5 text-bz-cash-text shrink-0" />
            </div>

            <form onSubmit={handleCreateGig} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <input
                type="text"
                value={gigVenue}
                onChange={(e) => setGigVenue(e.target.value)}
                placeholder="Venue or promoter name"
                className="sm:col-span-5 min-h-[44px] px-3.5 bz-ctrl bg-bz-input border border-bz-border text-sm text-bz-text focus:border-bz-accent focus:outline-none"
              />
              <input
                type="text"
                value={gigCity}
                onChange={(e) => setGigCity(e.target.value)}
                placeholder="City"
                className="sm:col-span-4 min-h-[44px] px-3.5 bz-ctrl bg-bz-input border border-bz-border text-sm text-bz-text focus:border-bz-accent focus:outline-none"
              />
              <input
                type="number"
                value={gigAmount}
                onChange={(e) => setGigAmount(e.target.value)}
                placeholder="Amount"
                className="sm:col-span-3 min-h-[44px] px-3.5 bz-ctrl bg-bz-input border border-bz-border font-mono text-sm text-bz-text tabular-nums focus:border-bz-accent focus:outline-none"
              />
              <div className="sm:col-span-12 flex flex-wrap items-center justify-between gap-3 pt-1">
                <label className="inline-flex items-center gap-2 text-xs text-bz-text-sec cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoSplitOnGig}
                    onChange={(e) => setAutoSplitOnGig(e.target.checked)}
                    className="w-4 h-4 accent-bz-accent rounded"
                  />
                  <span>Auto-split gig payout via smart contract upon collection</span>
                </label>
                <button
                  type="submit"
                  className="min-h-[42px] px-4 bz-ctrl bg-bz-accent hover:bg-bz-accent-hover text-bz-accent-fg font-semibold text-xs transition-colors"
                >
                  Create Gig Invoice
                </button>
              </div>
            </form>

            <div className="space-y-2.5 pt-2 border-t border-bz-border">
              {moneyState.gigs.map((gig) => {
                const payLink = buildCashAppUrl(BAND_PROFILE.cashtag, gig.amount);
                return (
                  <div
                    key={gig.id}
                    className="p-4 bz-sub bg-bz-input border border-bz-border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-bz-text">{gig.venue}</p>
                      <p className="text-xs text-bz-muted">
                        {gig.city} · {gig.date} ·{' '}
                        <span
                          className={
                            gig.status === 'Paid' ? 'text-bz-cash-text font-medium' : 'text-bz-warn'
                          }
                        >
                          {gig.status}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold text-bz-text tabular-nums mr-1">
                        {formatCurrency(gig.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          void copyTextSafe(payLink).then((ok) =>
                            showToast(
                              ok
                                ? `Copied venue payment link (${formatCurrency(gig.amount)})`
                                : 'Clipboard unavailable in this browser.',
                            ),
                          );
                        }}
                        aria-label={`Copy payment link for ${gig.venue}`}
                        className="min-w-[38px] min-h-[38px] bz-ctrl bg-bz-btn hover:bg-bz-btn-hover text-bz-text-sec flex items-center justify-center transition-colors"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      {gig.status === 'Pending' ? (
                        <button
                          type="button"
                          onClick={() => handleCollectGig(gig.id)}
                          className="min-h-[38px] px-3.5 bz-ctrl bg-[#00D632] hover:bg-[#00e838] text-zinc-950 font-semibold text-xs transition-colors whitespace-nowrap"
                        >
                          Collect Payment
                        </button>
                      ) : (
                        <span className="min-h-[38px] px-3 bz-ctrl bg-bz-btn text-bz-cash-text text-xs font-medium inline-flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" />
                          <span>Settled</span>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Pay Band Expenses */}
          <section className="lg:col-span-5 p-6 bz-card bg-bz-surface border border-bz-border space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-bold text-bz-text">Pay Band Expense</h2>
                <p className="text-xs text-bz-muted mt-0.5">
                  Deducts directly from Band Treasury with receipt logging.
                </p>
              </div>
              <ArrowUpRight className="w-5 h-5 text-bz-accent shrink-0" />
            </div>

            <form onSubmit={handlePayExpense} className="space-y-3">
              <div className="space-y-1">
                <label htmlFor="exp-title" className="text-xs text-bz-muted block">
                  Expense Description
                </label>
                <input
                  id="exp-title"
                  type="text"
                  value={expTitle}
                  onChange={(e) => setExpTitle(e.target.value)}
                  placeholder="e.g. Van fuel I-5 Seattle run"
                  className="w-full min-h-[44px] px-3.5 bz-ctrl bg-bz-input border border-bz-border text-sm text-bz-text focus:border-bz-accent focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="exp-cat" className="text-xs text-bz-muted block">
                  Category
                </label>
                <select
                  id="exp-cat"
                  value={expCategory}
                  onChange={(e) => setExpCategory(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 bz-ctrl bg-bz-input border border-bz-border text-sm text-bz-text focus:border-bz-accent focus:outline-none"
                >
                  {EXPENSE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label htmlFor="exp-recipient" className="text-xs text-bz-muted block">
                    Cashtag / Wallet
                  </label>
                  <input
                    id="exp-recipient"
                    type="text"
                    value={expRecipient}
                    onChange={(e) => setExpRecipient(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 bz-ctrl bg-bz-input border border-bz-border font-mono text-xs text-bz-text focus:border-bz-accent focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="exp-amt" className="text-xs text-bz-muted block">
                    Amount (USD)
                  </label>
                  <input
                    id="exp-amt"
                    type="number"
                    min={1}
                    step="0.01"
                    value={expAmount}
                    onChange={(e) => setExpAmount(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 bz-ctrl bg-bz-input border border-bz-border font-mono text-sm text-bz-text tabular-nums focus:border-bz-accent focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full min-h-[48px] px-5 bz-ctrl bg-bz-accent hover:bg-bz-accent-hover text-bz-accent-fg font-display font-bold text-sm transition-colors mt-1"
              >
                Approve & Pay Expense
              </button>
            </form>
          </section>
        </div>
      )}

      {/* LEDGER & TAX RESERVE TAB */}
      {subTab === 'ledger' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-5 bz-sub bg-bz-surface border border-bz-border space-y-1">
              <p className="text-xs text-bz-muted">Recorded Inflow</p>
              <p className="font-display text-2xl font-bold text-bz-cash-text tabular-nums">
                +{formatCurrency(totalInflow)}
              </p>
            </div>
            <div className="p-5 bz-sub bg-bz-surface border border-bz-border space-y-1">
              <p className="text-xs text-bz-muted">Recorded Expenses & Splits</p>
              <p className="font-display text-2xl font-bold text-bz-text tabular-nums">
                -{formatCurrency(totalOutflow)}
              </p>
            </div>
            <div className="p-5 bz-sub bg-bz-surface border border-bz-border space-y-1">
              <p className="text-xs text-bz-muted">Est. Tax Reserve (22% Net)</p>
              <p className="font-display text-2xl font-bold text-bz-accent tabular-nums">
                {formatCurrency(estimatedTaxReserve)}
              </p>
            </div>
          </div>

          <section className="p-6 bz-card bg-bz-surface border border-bz-border space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 text-bz-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={ledgerQuery}
                  onChange={(e) => setLedgerQuery(e.target.value)}
                  placeholder="Search transactions..."
                  className="w-full min-h-[42px] pl-10 pr-4 bz-ctrl bg-bz-input border border-bz-border text-sm text-bz-text focus:border-bz-accent focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-1 p-1 bz-ctrl bg-bz-input border border-bz-border">
                  {(['ALL', 'IN', 'OUT'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setLedgerTypeFilter(t)}
                      className={`min-h-[34px] px-3 bz-ctrl text-xs font-semibold transition-colors ${
                        ledgerTypeFilter === t
                          ? 'bg-bz-inverted-bg text-bz-inverted-fg'
                          : 'text-bz-muted hover:text-bz-text'
                      }`}
                    >
                      {t === 'ALL' ? 'All' : t === 'IN' ? 'Income' : 'Outgoing'}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="min-h-[42px] px-4 bz-ctrl bg-bz-btn hover:bg-bz-btn-hover border border-bz-border-strong text-bz-text text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download CSV</span>
                </button>
              </div>
            </div>

            <div className="divide-y divide-bz-border">
              {filteredLedger.length === 0 ? (
                <p className="py-8 text-center text-sm text-bz-muted">
                  No ledger entries match your search.
                </p>
              ) : (
                filteredLedger.map((entry) => (
                  <div
                    key={entry.id}
                    className="py-3.5 flex items-center justify-between gap-4 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-bz-text truncate">{entry.title}</p>
                      <p className="text-xs text-bz-muted mt-0.5">
                        {entry.category} · {entry.method} · {entry.date}
                      </p>
                    </div>
                    <span
                      className={`font-mono font-bold tabular-nums shrink-0 ${
                        entry.type === 'IN' ? 'text-bz-cash-text' : 'text-bz-text-sec'
                      }`}
                    >
                      {entry.type === 'IN' ? '+' : '-'}
                      {formatCurrency(Math.abs(entry.amount))}
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { Loader2, ShoppingBag, TrendingUp, X } from "lucide-react";
import { api } from "../../convex/_generated/api";
import type { Doc, Id } from "../../convex/_generated/dataModel";

const euro = (value: number) => value.toLocaleString("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: value % 1 ? 2 : 0 });

/**
 * Repère de prix sous « Prix affiché » : fourchette de vente des articles
 * similaires déjà vendus (même catégorie, même matière si possible) et prix
 * typique pour l'état choisi. Un clic applique le prix conseillé.
 */
export function PriceGuideHint({ category, subcategory, subsubcategory, material, condition, excludeId, onApply }: {
  category: string; subcategory: string; subsubcategory: string; material: string; condition: string;
  excludeId?: string; onApply: (price: number) => void;
}) {
  const guide = useQuery(api.klydePricing.priceSuggestion, category ? {
    category, subcategory: subcategory || undefined, subsubcategory: subsubcategory || undefined,
    material: material || undefined, condition: condition || undefined, excludeId,
  } : "skip");
  if (!category) return null;
  if (guide === undefined) return <p className="text-xs text-[var(--muted-foreground)]">Recherche des ventes similaires…</p>;
  if (guide === null) return <p className="text-xs text-[var(--muted-foreground)]">Pas encore assez de ventes similaires (3 minimum) pour proposer un prix.</p>;
  const name = `${guide.label.toLocaleLowerCase("fr-FR")}${guide.fibre ? ` en ${guide.fibre}` : ""}`;
  return <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm">
    <p className="flex items-start gap-2 text-[var(--foreground)]">
      <TrendingUp className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
      <span><strong>{guide.count} {name}</strong> vendu{guide.count > 1 ? "s" : ""}, entre <strong>{euro(guide.low)} et {euro(guide.high)}</strong> le plus souvent{guide.min !== guide.low || guide.max !== guide.high ? ` (de ${euro(guide.min)} à ${euro(guide.max)})` : ""}.</span>
    </p>
    {guide.byCondition.length > 1 && <p className="mt-1.5 pl-6 text-xs text-[var(--muted-foreground)]">{guide.byCondition.map(row => `${row.condition} : ${euro(row.median)} (${row.count})`).join(" · ")}</p>}
    <div className="mt-2 flex flex-wrap items-center gap-2 pl-6">
      <button type="button" onClick={() => onApply(guide.suggested)} className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700">
        Appliquer {euro(guide.suggested)}
      </button>
      <span className="text-xs text-[var(--muted-foreground)]">{guide.condition ? `prix typique en ${guide.condition.condition.toLocaleLowerCase("fr-FR")}` : "prix médian des ventes"}</span>
    </div>
  </div>;
}

/** Rapports : fourchette de vente par catégorie (et par matière). */
export function PriceGuidePanel() {
  const rows = useQuery(api.klydePricing.priceGuide, {});
  const [search, setSearch] = useState("");
  const needle = search.trim().toLocaleLowerCase("fr-FR");
  const shown = (rows ?? []).filter(row => !needle || `${row.category} ${row.label} ${row.fibre ?? ""}`.toLocaleLowerCase("fr-FR").includes(needle));
  return <section className="mt-8 rounded-3xl border border-[var(--border)] bg-[var(--card)] p-5">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-lg font-bold">Fourchettes de prix par catégorie</h2>
        <p className="text-sm text-[var(--muted-foreground)]">D'après les ventes réelles (prix encaissé, retours exclus). Elles orientent le prix proposé dans la fiche article et par l'analyse des photos.</p>
      </div>
      <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Manteau, laine, jean…" aria-label="Filtrer les catégories" className="h-10 w-full rounded-md border border-[var(--border)] bg-[var(--input)] px-3 text-sm outline-none focus:border-[var(--primary)] sm:w-64" />
    </div>
    {rows === undefined ? <p className="mt-4 flex items-center gap-2 text-sm text-[var(--muted-foreground)]"><Loader2 className="h-4 w-4 animate-spin" />Calcul…</p>
      : shown.length === 0 ? <p className="mt-4 text-sm text-[var(--muted-foreground)]">Aucune catégorie avec au moins 2 ventes.</p>
      : <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="border-b border-[var(--border)] text-left text-xs uppercase tracking-wider text-[var(--muted-foreground)]">
            <tr><th className="py-2 pr-3 font-semibold">Catégorie</th><th className="py-2 pr-3 text-right font-semibold">Ventes</th><th className="py-2 pr-3 text-right font-semibold">Fourchette habituelle</th><th className="py-2 pr-3 text-right font-semibold">Médiane</th><th className="py-2 font-semibold">Selon l'état</th></tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">{shown.map(row => <tr key={`${row.category}|${row.label}|${row.fibre ?? ""}`}>
            <td className="py-2 pr-3"><p className={row.fibre ? "pl-4 text-[var(--muted-foreground)]" : "font-semibold"}>{row.fibre ? `↳ en ${row.fibre}` : row.label}</p>{!row.fibre && <p className="text-xs text-[var(--muted-foreground)]">{row.category}</p>}</td>
            <td className="py-2 pr-3 text-right tabular-nums">{row.count}</td>
            <td className="py-2 pr-3 text-right font-semibold tabular-nums">{euro(row.low)} – {euro(row.high)}</td>
            <td className="py-2 pr-3 text-right tabular-nums">{euro(row.median)}</td>
            <td className="py-2 text-xs text-[var(--muted-foreground)]">{row.byCondition.map(item => `${item.condition} ${euro(item.median)} (${item.count})`).join(" · ")}</td>
          </tr>)}</tbody>
        </table>
      </div>}
  </section>;
}

type BundleItem = Pick<Doc<"klydeItems">, "_id" | "title" | "price"> & { thumbUrl?: string | null; photoUrls?: string[] };

/** « Même vente » : un seul prix pour le panier, réparti sur les articles au prorata du prix affiché. */
export function BundleSaleDialog({ items, onClose, onDone }: { items: BundleItem[]; onClose: () => void; onDone: () => void }) {
  const record = useMutation(api.klyde.recordBundleSale);
  const [total, setTotal] = useState(() => {
    const sum = items.reduce((acc, item) => acc + (item.price ?? 0), 0);
    return sum > 0 ? String(sum) : "";
  });
  const [views, setViews] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const amount = Number(total.replace(",", "."));
  const weights = items.every(item => item.price && item.price > 0) ? items.map(item => item.price!) : items.map(() => 1);
  const weightSum = weights.reduce((sum, weight) => sum + weight, 0);
  async function submit() {
    if (!Number.isFinite(amount) || amount <= 0) { setError("Indiquez le prix payé pour le panier."); return; }
    setBusy(true); setError("");
    try {
      await record({ ids: items.map(item => item._id as Id<"klydeItems">), total: amount, viewsAtSale: views.trim() ? Number(views) : undefined });
      onDone();
    } catch (caught) { setError(caught instanceof Error ? caught.message.replace(/^.*Uncaught Error: /s, "").split("\n")[0]! : "Enregistrement impossible."); }
    finally { setBusy(false); }
  }
  return <div role="dialog" aria-modal="true" aria-label="Même vente" className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onKeyDown={event => { if (event.key === "Escape" && !busy) onClose(); }}>
    <div className="w-full max-w-lg rounded-3xl bg-[var(--card)] p-6 text-[var(--foreground)] shadow-2xl">
      <div className="flex items-start justify-between gap-3">
        <h3 className="flex items-center gap-2 text-lg font-bold"><ShoppingBag className="h-5 w-5 text-[var(--primary)]" />Même vente ({items.length} articles)</h3>
        <button type="button" onClick={onClose} disabled={busy} aria-label="Fermer" className="rounded-lg p-1 hover:bg-[var(--muted)]"><X className="h-4 w-4" /></button>
      </div>
      <p className="mt-2 text-sm text-[var(--muted-foreground)]">Un seul acheteur, un seul panier : indiquez le prix encaissé pour l'ensemble. Il est réparti sur chaque article au prorata de son prix affiché, et les articles passent « Vendu » ensemble. L'expédition et l'acceptation d'un article s'appliqueront à tout le panier.</p>
      <label className="mt-4 grid gap-1.5 text-xs font-medium text-[var(--muted-foreground)]">Prix du panier
        <div className="flex items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--input)] px-3 focus-within:border-[var(--primary)]">
          <input autoFocus className="h-12 w-full bg-transparent text-2xl font-bold text-[var(--foreground)] outline-none" inputMode="decimal" value={total} onChange={event => setTotal(event.target.value.replace(/[^\d.,]/g, ""))} placeholder="0" />
          <span className="text-xl font-semibold">€</span>
        </div>
      </label>
      <label className="mt-3 grid gap-1.5 text-xs font-medium text-[var(--muted-foreground)]">Vues au moment de la vente (facultatif)
        <input className="h-10 rounded-md border border-[var(--border)] bg-[var(--input)] px-3 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)]" inputMode="numeric" value={views} onChange={event => setViews(event.target.value.replace(/\D/g, ""))} placeholder="Ex. 102" />
      </label>
      <ul className="mt-4 max-h-56 divide-y divide-[var(--border)] overflow-y-auto rounded-xl border border-[var(--border)]">
        {items.map((item, index) => <li key={item._id} className="flex items-center gap-3 px-3 py-2 text-sm">
          {item.thumbUrl ?? item.photoUrls?.[0] ? <img src={item.thumbUrl ?? item.photoUrls![0]} alt="" className="h-9 w-9 shrink-0 rounded-md object-cover" /> : <span className="h-9 w-9 shrink-0 rounded-md bg-[var(--muted)]" />}
          <span className="min-w-0 flex-1 truncate">{item.title}<span className="block text-xs text-[var(--muted-foreground)]">affiché {item.price ? euro(item.price) : "—"}</span></span>
          <span className="shrink-0 font-semibold tabular-nums">{Number.isFinite(amount) && amount > 0 ? euro(Math.round(amount * weights[index]! / weightSum * 100) / 100) : "—"}</span>
        </li>)}
      </ul>
      {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" onClick={onClose} disabled={busy} className="rounded-md px-3 py-2 text-sm font-medium text-[var(--muted-foreground)] hover:bg-[var(--muted)]">Annuler</button>
        <button type="button" onClick={() => void submit()} disabled={busy} className="inline-flex items-center gap-2 rounded-md bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy && <Loader2 className="h-4 w-4 animate-spin" />}Enregistrer la vente</button>
      </div>
    </div>
  </div>;
}

/** Fiche article : rappel de la « même vente » et séparation possible. */
export function BundleSaleNotice({ item, siblings, canUpdate }: { item: Pick<Doc<"klydeItems">, "_id" | "saleBundleId" | "saleBundleTotal">; siblings: Array<Pick<Doc<"klydeItems">, "_id" | "title" | "actualSalePrice">>; canUpdate: boolean }) {
  const split = useMutation(api.klyde.splitBundleSale);
  const [busy, setBusy] = useState(false);
  if (!item.saleBundleId) return null;
  const others = siblings.filter(sibling => sibling._id !== item._id);
  return <div className="rounded-xl border border-[var(--primary)]/30 bg-[var(--primary)]/5 p-3 text-sm">
    <p className="flex items-center gap-2 font-semibold"><ShoppingBag className="h-4 w-4 text-[var(--primary)]" />Même vente · panier de {euro(item.saleBundleTotal ?? 0)}</p>
    <p className="mt-1 text-xs text-[var(--muted-foreground)]">Avec : {others.length ? others.map(other => `${other.title}${other.actualSalePrice ? ` (${euro(other.actualSalePrice)})` : ""}`).join(", ") : "—"}. L'expédition et l'acceptation s'appliquent à tout le panier.</p>
    {canUpdate && <button type="button" disabled={busy} onClick={() => { if (window.confirm("Séparer ces articles ? Ils gardent leur prix réparti mais avanceront chacun de leur côté.")) { setBusy(true); void split({ bundleId: item.saleBundleId! }).finally(() => setBusy(false)); } }} className="mt-2 rounded-md border border-[var(--border)] px-3 py-1.5 text-xs font-semibold disabled:opacity-50">Séparer la vente</button>}
  </div>;
}

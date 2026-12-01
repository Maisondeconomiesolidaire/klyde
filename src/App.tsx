import { DragEvent, FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { SignedIn, SignedOut, useClerk, useUser } from "@clerk/clerk-react";
import { AuthServiceFallback, AuthSwitch } from "./components/ui/auth-switch";
import { useAction, useMutation, useQuery } from "convex/react";
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Crop,
  Download,
  Heart,
  ImageDown,
  ImagePlus,
  Kanban,
  LayoutGrid,
  List,
  Loader2,
  LogOut,
  Mail,
  Menu,
  Moon,
  Package,
  Scissors,
  Search,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Star,
  Sun,
  Trash2,
  Trophy,
  User,
  Users,
  X,
} from "lucide-react";
import { api } from "../convex/_generated/api";
import type { Doc, Id } from "../convex/_generated/dataModel";
import { cn } from "./lib/cn";
import { UpdateAvailableBanner } from "./components/UpdateAvailableBanner";
import { AppSwitcher } from "./components/AppSwitcher";
import {
  vintedElapsedDays,
  type VacationPeriod,
} from "../convex/lib/klydeVacations";
import { PortalButton } from "./components/PortalButton";
import { HelpButton } from "./components/HelpButton";
import { VintedMailbox } from "./components/VintedMailbox";
import { SalesReports } from "./components/SalesReports";
import { BundleSaleDialog, BundleSaleNotice, PriceGuideHint, PriceGuidePanel } from "./components/PriceGuide";
import { Customers } from "./components/Customers";
import { PhotoRecompressModal } from "./components/PhotoRecompressModal";
import { useKlydeCart } from "./lib/useKlydeCart";
import { useUpload } from "./lib/useUpload";
import { ProfileSync } from "./components/ProfileSync";
import { KLYDE_GENDERS, klydeAverageWeightKg, klydeCategories, klydeSubcategories, klydeSubsubcategories } from "../convex/klydeTaxonomy";

type KlydeStatus =
  | "stock"
  | "stock_b"
  | "en_ligne"
  | "en_cours_envoi"
  | "envoye"
  | "gagne"
  | "magasin"
  | "archive";
type AppTab = "stock" | "prolonges" | "suivi" | "boutique" | "vinted" | "clients" | "rapports" | "archives";

type TrackingTab = "process" | "gagne";
type DetailMode = "article" | "demande";
type ShopRoute = string;

type FormState = {
  photos: Id<"_storage">[];
  previewUrls: string[];
  title: string;
  description: string;
  category: string;
  subcategory: string;
  subsubcategory: string;
  weightKg: string;
  brand: string;
  size: string;
  condition: string;
  color: string;
  material: string;
  price: string;
  actualSalePrice: string;
  viewsAtSale: string;
  /** Date de vente (AAAA-MM-JJ) : celle du rapport mensuel. */
  saleDate: string;
  parcelSize: string;
  gender: string;
  style: string;
  location: string;
  sku: string;
  vinted: boolean;
  outlet: "klyd" | "mobifrip";
  quantity: string;
  aiConfidence?: number;
  aiNotes: string;
};

/** Enseignes disponibles pour un article Klyd. */
const OUTLETS = [
  { value: "klyd", label: "Klyd" },
  { value: "mobifrip", label: "Mobifrip" },
] as const;

type ListedItem = Doc<"klydeItems"> & { photoUrls: string[]; thumbUrl?: string | null };
type ShopItem = ListedItem;

const initialForm: FormState = {
  photos: [],
  previewUrls: [],
  title: "",
  description: "",
  category: "Vêtements",
  subcategory: "",
  subsubcategory: "",
  weightKg: "",
  brand: "",
  size: "",
  condition: "Bon état",
  color: "",
  material: "",
  price: "",
  actualSalePrice: "",
  viewsAtSale: "",
  saleDate: "",
  parcelSize: "Moyen",
  gender: "",
  style: "",
  location: "",
  sku: "",
  vinted: false,
  outlet: "klyd",
  quantity: "1",
  aiNotes: "",
};

const conditions = [
  "Neuf avec étiquette",
  "Neuf sans étiquette",
  "Très bon état",
  "Bon état",
  "Satisfaisant",
];

const categoryTree = {
  Vêtements: [
    "Manteaux et vestes",
    "Blousons et bombers",
    "Doudounes et parkas",
    "Trenchs et imperméables",
    "Pulls et gilets",
    "Sweats",
    "Chemises et blouses",
    "T-shirts et tops",
    "Tops et débardeurs",
    "Robes",
    "Combinaisons",
    "Jupes",
    "Pantalons",
    "Jeans",
    "Chinos et toiles",
    "Shorts",
    "Tailleurs et costumes",
    "Ensembles",
    "Joggings et survêtements",
    "Leggings",
    "Sport",
    "Maillots de bain",
    "Sous-vêtements",
    "Lingerie",
    "Pyjamas",
  ],
  Chaussures: [
    "Baskets",
    "Bottes et bottines",
    "Sandales",
    "Tongs et claquettes",
    "Escarpins",
    "Ballerines",
    "Mocassins",
    "Espadrilles",
    "Chaussures de ville",
    "Chaussures de sport",
    "Chaussons",
  ],
  Accessoires: [
    "Sacs",
    "Sacs à dos",
    "Portefeuilles et maroquinerie",
    "Ceintures",
    "Chapeaux et bonnets",
    "Écharpes et foulards",
    "Gants",
    "Bijoux",
    "Montres",
    "Lunettes",
    "Cravates et nœuds papillon",
    "Accessoires cheveux",
  ],
} as const;

const categories = Object.keys(categoryTree) as Array<keyof typeof categoryTree>;
const genders = [...KLYDE_GENDERS];
const sizes = [
  "XXS",
  "XS",
  "S",
  "M",
  "L",
  "XL",
  "XXL",
  "3XL",
  "34",
  "36",
  "38",
  "40",
  "42",
  "44",
  "46",
  "48",
  "50",
  "Pointure 35-39",
  "Pointure 40-44",
  "Pointure 45+",
  "Unique",
];
const colors = [
  "Noir",
  "Blanc",
  "Beige",
  "Gris",
  "Bleu",
  "Marine",
  "Rouge",
  "Rose",
  "Vert",
  "Jaune",
  "Orange",
  "Violet",
  "Marron",
  "Multicolore",
];
const materials = [
  "Coton",
  "Lin",
  "Laine",
  "Cachemire",
  "Soie",
  "Cuir",
  "Daim",
  "Denim",
  "Polyester",
  "Viscose",
  "Élasthanne",
  "Synthétique",
  "Mélange",
];

const shopMenus = [
  {
    label: "Femme",
    category: "Vêtements",
    gender: "Femme",
    groups: [
      ["Vêtements", ["Manteaux et vestes", "Pulls et gilets", "Chemises et blouses", "T-shirts et tops", "Robes", "Jupes", "Pantalons", "Jeans"]],
      ["Tendances", ["Combinaisons", "Tailleurs et costumes", "Ensembles", "Leggings", "Sport", "Maillots de bain"]],
      ["Lingerie & nuit", ["Lingerie", "Sous-vêtements", "Pyjamas"]],
    ],
  },
  {
    label: "Homme",
    category: "Vêtements",
    gender: "Homme",
    groups: [
      ["Vêtements", ["Manteaux et vestes", "Blousons et bombers", "Pulls et gilets", "Chemises et blouses", "T-shirts et tops", "Pantalons", "Jeans", "Chinos et toiles", "Shorts"]],
      ["Style", ["Sweats", "Tailleurs et costumes", "Joggings et survêtements", "Sport", "Sous-vêtements"]],
    ],
  },
  {
    label: "Chaussures",
    category: "Chaussures",
    groups: [
      ["Femme", ["Baskets", "Escarpins", "Ballerines", "Bottes et bottines", "Sandales", "Espadrilles"]],
      ["Homme", ["Chaussures de ville", "Mocassins", "Chaussures de sport", "Tongs et claquettes"]],
      ["Toutes", ["Chaussons"]],
    ],
  },
  {
    label: "Accessoires",
    category: "Accessoires",
    groups: [
      ["Sacs & maroquinerie", ["Sacs", "Sacs à dos", "Portefeuilles et maroquinerie", "Ceintures"]],
      ["Accessoires", ["Chapeaux et bonnets", "Écharpes et foulards", "Gants", "Cravates et nœuds papillon"]],
      ["Bijoux & montres", ["Bijoux", "Montres", "Lunettes", "Accessoires cheveux"]],
    ],
  },
] as const;

const SHOP_EDITORIAL_COVERS = {
  homme: "https://images.unsplash.com/photo-1617127365659-c47fa864d8bc?auto=format&fit=crop&w=1800&q=85",
  femme: "https://images.unsplash.com/photo-1496747611176-843222e1e57c?auto=format&fit=crop&w=1800&q=85",
} as const;

const processColumns: Array<{ status: KlydeStatus; label: string }> = [
  { status: "en_ligne", label: "En ligne" },
  { status: "en_cours_envoi", label: "En cours d’envoi" },
  { status: "envoye", label: "Envoyé" },
];

function inputClass() {
  return "h-10 w-full rounded-md border border-[var(--border)] bg-[var(--input)] px-3 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)]";
}

function asNumber(value: string) {
  // Un champ laissé vide n'est pas un zéro : `Number("")` vaut 0, ce qui
  // enregistrait un prix encaissé de 0 € sur tout article simplement
  // enregistré sans passer par ce champ.
  if (!value.trim()) return undefined;
  const parsed = Number(value.replace(",", "."));
  return Number.isFinite(parsed) ? parsed : undefined;
}

function formatPrice(value?: number) {
  if (value == null) return "Prix sur demande";
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(value);
}

/** Valeur retardée : utile pour ne pas relancer une requête à chaque frappe. */
function useDebouncedValue<T>(value: T, delayMs: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

function currentRoute(): ShopRoute | "" {
  const hash = window.location.hash.replace(/^#/, "");
  if (hash === "/profil") return "/profil";
  if (hash === "/boutique/panier") return "/boutique/panier" satisfies ShopRoute;
  if (hash === "/boutique/favoris") return "/boutique/favoris" satisfies ShopRoute;
  if (hash.startsWith("/boutique/recherche")) return hash;
  if (hash.startsWith("/boutique/categorie/")) return hash;
  if (hash.startsWith("/boutique/article/")) return hash;
  if (hash === "/boutique") return "/boutique" satisfies ShopRoute;
  return "";
}

function goTo(path: ShopRoute | "") {
  window.location.hash = path;
}

function shopCategoryPath(category: string, subcategory?: string, gender?: string) {
  const params = new URLSearchParams();
  if (subcategory) params.set("sous-categorie", subcategory);
  if (gender) params.set("genre", gender);
  const query = params.toString();
  return `/boutique/categorie/${encodeURIComponent(category)}${query ? `?${query}` : ""}`;
}

function parseShopCategory(route: ShopRoute) {
  const raw = route.replace("/boutique/categorie/", "");
  const [categoryPart, queryString = ""] = raw.split("?");
  const params = new URLSearchParams(queryString);
  return {
    category: decodeURIComponent(categoryPart || ""),
    subcategory: params.get("sous-categorie") ?? "",
    gender: params.get("genre") ?? "",
  };
}

function parseShopArticleId(route: ShopRoute) {
  return decodeURIComponent(route.replace("/boutique/article/", ""));
}

function parseSearchQuery(route: ShopRoute) {
  const [, queryString = ""] = route.split("?");
  return new URLSearchParams(queryString).get("q") ?? "";
}

const normalizeKey = (value: string) => value.normalize("NFC").trim().toLowerCase();

/** Retrouve la clé canonique d'une catégorie, tolérante aux accents/casse (NFC/NFD). */
function findCategoryKey(value: string): keyof typeof categoryTree | null {
  const target = normalizeKey(value);
  return (
    (categories.find((key) => normalizeKey(key) === target) as keyof typeof categoryTree) ?? null
  );
}

/** Champs de fiche pertinents selon la catégorie / sous-catégorie. */
const NO_SIZE_SUBCATEGORIES = new Set([
  "Sacs",
  "Sacs à dos",
  "Portefeuilles et maroquinerie",
  "Bijoux",
  "Montres",
  "Lunettes",
  "Écharpes et foulards",
  "Cravates et nœuds papillon",
  "Accessoires cheveux",
]);
const NO_MATERIAL_SUBCATEGORIES = new Set(["Montres", "Lunettes", "Bijoux"]);

function fieldRelevant(field: "size" | "material", category: string, subcategory: string) {
  if (field === "size") {
    if (category === "Accessoires") {
      // Seuls quelques accessoires ont une taille (ceinture, gants, bonnet...).
      return ["Ceintures", "Gants", "Chapeaux et bonnets"].includes(subcategory);
    }
    return !NO_SIZE_SUBCATEGORIES.has(subcategory);
  }
  if (field === "material") return !NO_MATERIAL_SUBCATEGORIES.has(subcategory);
  return true;
}

function itemStatus(item: ListedItem): KlydeStatus {
  if (item.status === "en_stock" || item.status === "reserve") return "stock";
  if (item.status === "vendu") return "gagne";
  return item.status as KlydeStatus;
}

/**
 * Montant retenu pour le suivi commercial. Dès qu'un article est vendu
 * (« en cours d'envoi »), son prix réellement encaissé est la référence :
 * c'est aussi cette valeur qui alimente les totaux de chaque statut.
 */
function itemRevenue(item: ListedItem): number {
  if (["en_cours_envoi", "envoye", "gagne"].includes(itemStatus(item))) {
    return realPrice(item) ?? 0;
  }
  return item.price ?? 0;
}

/**
 * Prix réel d'un article : le montant encaissé s'il est connu, sinon le prix
 * affiché. Un `actualSalePrice` à 0 est traité comme absent — d'anciens
 * enregistrements en ont posé un par le simple fait d'un champ laissé vide.
 */
/** Jour (AAAA-MM-JJ) d'un instant, à l'heure de Paris ; vide si absent. */
function parisDay(time: number | undefined) {
  return time === undefined ? "" : new Date(time).toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
}

function realPrice(item: { actualSalePrice?: number; price?: number }) {
  return item.actualSalePrice || item.price;
}

function columnRevenue(items: ListedItem[]): number {
  return items.reduce((sum, item) => sum + itemRevenue(item), 0);
}

function formatRevenue(value: number): string {
  return value.toLocaleString("fr-FR", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  });
}

function statusLabel(status: string) {
  const normalized = status === "en_stock" || status === "reserve" ? "stock" : status;
  return (
    {
      stock: "Stock",
      stock_b: "Stock B",
      en_ligne: "En ligne",
      en_cours_envoi: "En cours d’envoi",
      envoye: "Envoyé",
      gagne: "Gagné",
      vendu: "Gagné",
      magasin: "En magasin",
      archive: "Archivé",
    }[normalized] ?? "Stock"
  );
}

/** Classe de la pastille de statut (repris du style boutique recyclerie). */
function statusPillClass(status: string) {
  const normalized = status === "en_stock" || status === "reserve" ? "stock" : status;
  return (
    {
      stock: "bg-[var(--primary)] text-white",
      stock_b: "bg-orange-600 text-white",
      en_ligne: "bg-sky-500 text-white",
      en_cours_envoi: "bg-amber-500 text-white",
      envoye: "bg-violet-500 text-white",
      gagne: "bg-emerald-600 text-white",
      vendu: "bg-emerald-600 text-white",
      magasin: "bg-rose-500 text-white",
      archive: "bg-[var(--muted)] text-[var(--muted-foreground)]",
    }[normalized] ?? "bg-[var(--muted)] text-[var(--muted-foreground)]"
  );
}

/** Pastille de statut ronde, style « boutique ». */
function StatusPill({ status }: { status: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold",
        statusPillClass(status),
      )}
    >
      {statusLabel(status)}
    </span>
  );
}

/** Pastille « Vinted » : l'article est mis en vente sur Vinted. */
function VintedBadge() {
  return (
    <span className="inline-flex items-center rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-600">
      Vinted
    </span>
  );
}

/** Pastille d'enseigne : Klyd ou Mobifrip. */
function OutletBadge({ outlet }: { outlet?: "klyd" | "mobifrip" | null }) {
  const value = outlet ?? "klyd";
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold",
        value === "mobifrip"
          ? "bg-indigo-500/15 text-indigo-600"
          : "bg-[var(--primary)]/12 text-[var(--primary)]",
      )}
    >
      {value === "mobifrip" ? "Mobifrip" : "Klyd"}
    </span>
  );
}

/**
 * Marqueur Vinted pour la liste : logo Vinted sur fond vert si l'article est en
 * vente sur Vinted, sur fond gris sinon.
 */
function VintedFlag({ on }: { on: boolean }) {
  return (
    <span
      title={on ? "En vente sur Vinted" : "Pas encore sur Vinted"}
      className={cn(
        "inline-flex items-center justify-center rounded-md px-2 py-1",
        on ? "bg-emerald-500" : "bg-zinc-400/80",
      )}
    >
      <img src="/vinted.svg" alt="Vinted" className="h-3 w-auto" />
    </span>
  );
}

/** Chips multi-sélection (repris du filtre catégories de la boutique recyclerie). */
function MultiSelectChips({
  options,
  selected,
  onChange,
}: {
  options: string[];
  selected: string[];
  onChange: (next: string[]) => void;
}) {
  const chipClass = (active: boolean) =>
    cn(
      "rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
      active
        ? "border-[var(--primary)] bg-[var(--primary)]/12 text-[var(--primary)]"
        : "border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] hover:bg-[var(--muted)]",
    );
  const toggle = (option: string) =>
    onChange(
      selected.includes(option)
        ? selected.filter((item) => item !== option)
        : [...selected, option],
    );
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={() => onChange([])} className={chipClass(selected.length === 0)}>
        Toutes
      </button>
      {options.map((option) => (
        <button
          key={option}
          type="button"
          onClick={() => toggle(option)}
          className={chipClass(selected.includes(option))}
        >
          {option}
        </button>
      ))}
    </div>
  );
}

function revokeLocalPreview(url: string) {
  if (url.startsWith("blob:")) URL.revokeObjectURL(url);
}

type CropRect = { x: number; y: number; w: number; h: number };
type CropHandle = "move" | "nw" | "ne" | "sw" | "se";
type PhotoAdjustments = {
  rotation: number;
  brightness: number;
  contrast: number;
  saturation: number;
  warmth: number;
};

const DEFAULT_PHOTO_ADJUSTMENTS: PhotoAdjustments = {
  rotation: 0,
  brightness: 100,
  contrast: 100,
  saturation: 100,
  warmth: 0,
};

const PHOTO_FILTERS: Array<{ label: string; values: PhotoAdjustments }> = [
  { label: "Original", values: DEFAULT_PHOTO_ADJUSTMENTS },
  { label: "Pop", values: { rotation: 0, brightness: 104, contrast: 116, saturation: 122, warmth: 4 } },
  { label: "Chaud", values: { rotation: 0, brightness: 104, contrast: 104, saturation: 106, warmth: 28 } },
  { label: "Froid", values: { rotation: 0, brightness: 102, contrast: 108, saturation: 92, warmth: -26 } },
  { label: "Vintage", values: { rotation: 0, brightness: 105, contrast: 90, saturation: 72, warmth: 22 } },
  { label: "N&B", values: { rotation: 0, brightness: 104, contrast: 112, saturation: 0, warmth: 0 } },
];

function clamp01(value: number) {
  return Math.max(0, Math.min(1, value));
}

function PhotoEditor({
  url,
  upload,
  onReplace,
  onClose,
}: {
  url: string;
  upload: (file: File) => Promise<Id<"_storage">>;
  onReplace: (newId: Id<"_storage">, newUrl: string) => void;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<"view" | "crop" | "adjust">("view");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [crop, setCrop] = useState<CropRect>({ x: 0.08, y: 0.08, w: 0.84, h: 0.84 });
  const [adjustments, setAdjustments] = useState<PhotoAdjustments>(DEFAULT_PHOTO_ADJUSTMENTS);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ type: CropHandle; startX: number; startY: number; start: CropRect } | null>(
    null,
  );
  const replaceInputRef = useRef<HTMLInputElement>(null);

  function startDrag(type: CropHandle, event: React.PointerEvent) {
    event.preventDefault();
    event.stopPropagation();
    dragRef.current = { type, startX: event.clientX, startY: event.clientY, start: crop };
    (event.target as HTMLElement).setPointerCapture?.(event.pointerId);
  }

  function moveDrag(event: React.PointerEvent) {
    const drag = dragRef.current;
    const rect = wrapperRef.current?.getBoundingClientRect();
    if (!drag || !rect) return;
    const dx = (event.clientX - drag.startX) / rect.width;
    const dy = (event.clientY - drag.startY) / rect.height;
    const minSize = 0.08;
    let { x, y, w, h } = drag.start;
    if (drag.type === "move") {
      x = clamp01(Math.min(Math.max(x + dx, 0), 1 - w));
      y = clamp01(Math.min(Math.max(y + dy, 0), 1 - h));
    } else {
      let x2 = x + w;
      let y2 = y + h;
      if (drag.type.includes("n")) y = clamp01(Math.min(y + dy, y2 - minSize));
      if (drag.type.includes("s")) y2 = clamp01(Math.max(y2 + dy, y + minSize));
      if (drag.type.includes("w")) x = clamp01(Math.min(x + dx, x2 - minSize));
      if (drag.type.includes("e")) x2 = clamp01(Math.max(x2 + dx, x + minSize));
      w = x2 - x;
      h = y2 - y;
    }
    setCrop({ x, y, w, h });
  }

  function endDrag() {
    dragRef.current = null;
  }

  function updateAdjustment<Key extends keyof PhotoAdjustments>(key: Key, value: number) {
    setAdjustments((current) => ({ ...current, [key]: value }));
  }

  function baseFilter() {
    return `brightness(${adjustments.brightness}%) contrast(${adjustments.contrast}%) saturate(${adjustments.saturation}%)`;
  }

  function previewFilter() {
    const warmthPreview = adjustments.warmth > 0
      ? ` sepia(${adjustments.warmth / 100})`
      : adjustments.warmth < 0
        ? ` hue-rotate(${adjustments.warmth}deg)`
        : "";
    return `${baseFilter()}${warmthPreview}`;
  }

  async function applyCrop() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error("Image introuvable.");
      const blob = await response.blob();
      const bitmap = await createImageBitmap(blob);
      const sx = Math.round(crop.x * bitmap.width);
      const sy = Math.round(crop.y * bitmap.height);
      const sw = Math.max(1, Math.round(crop.w * bitmap.width));
      const sh = Math.max(1, Math.round(crop.h * bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = sw;
      canvas.height = sh;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas indisponible.");
      context.drawImage(bitmap, sx, sy, sw, sh, 0, 0, sw, sh);
      bitmap.close?.();
      const output = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/webp", 0.9),
      );
      if (!output) throw new Error("Export impossible.");
      const file = new File([output], `klyde-rogne-${Date.now()}.webp`, { type: "image/webp" });
      const id = await upload(file);
      onReplace(id, URL.createObjectURL(output));
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Rognage impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function applyAdjustments() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error("Image introuvable.");
      const bitmap = await createImageBitmap(await response.blob());
      const angle = (adjustments.rotation * Math.PI) / 180;
      const cos = Math.abs(Math.cos(angle));
      const sin = Math.abs(Math.sin(angle));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.ceil(bitmap.width * cos + bitmap.height * sin));
      canvas.height = Math.max(1, Math.ceil(bitmap.width * sin + bitmap.height * cos));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas indisponible.");
      context.save();
      context.translate(canvas.width / 2, canvas.height / 2);
      context.rotate(angle);
      context.filter = baseFilter();
      context.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);
      context.restore();
      if (adjustments.warmth !== 0) {
        context.globalCompositeOperation = "soft-light";
        context.fillStyle = adjustments.warmth > 0
          ? `rgba(255, 126, 32, ${Math.abs(adjustments.warmth) / 150})`
          : `rgba(34, 126, 255, ${Math.abs(adjustments.warmth) / 150})`;
        context.fillRect(0, 0, canvas.width, canvas.height);
      }
      bitmap.close?.();
      const output = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/webp", 0.92),
      );
      if (!output) throw new Error("Export impossible.");
      const file = new File([output], `klyde-photo-${Date.now()}.webp`, { type: "image/webp" });
      const id = await upload(file);
      onReplace(id, URL.createObjectURL(output));
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Modification impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function handleReplaceFile(files: FileList | null) {
    const file = Array.from(files ?? []).find((item) => item.type.startsWith("image/"));
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const id = await upload(file);
      onReplace(id, URL.createObjectURL(file));
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Remplacement impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-black/80 p-4 sm:p-8">
      <div className="flex items-center justify-between text-white">
        <h3 className="text-sm font-semibold uppercase tracking-[0.16em]">
          {mode === "crop" ? "Rogner l’image" : mode === "adjust" ? "Ajuster l’image" : "Modifier l’image"}
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md border border-white/30 p-2 text-white"
          aria-label="Fermer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex min-h-0 flex-1 items-center justify-center py-4">
        <div ref={wrapperRef} className="relative inline-block select-none">
          <img
            src={url}
            alt=""
            draggable={false}
            className="max-h-[62vh] max-w-full object-contain transition"
            style={mode === "adjust" ? { filter: previewFilter(), transform: `rotate(${adjustments.rotation}deg)` } : undefined}
          />
          {mode === "crop" ? (
            <div
              className="absolute inset-0 touch-none"
              onPointerMove={moveDrag}
              onPointerUp={endDrag}
              onPointerLeave={endDrag}
            >
              <div className="absolute inset-0 bg-black/45" />
              <div
                className="absolute cursor-move border-2 border-white shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]"
                style={{
                  left: `${crop.x * 100}%`,
                  top: `${crop.y * 100}%`,
                  width: `${crop.w * 100}%`,
                  height: `${crop.h * 100}%`,
                }}
                onPointerDown={(event) => startDrag("move", event)}
              >
                {(["nw", "ne", "sw", "se"] as const).map((corner) => (
                  <span
                    key={corner}
                    onPointerDown={(event) => startDrag(corner, event)}
                    className={cn(
                      "absolute h-4 w-4 rounded-full border-2 border-[#1f1b18] bg-white",
                      corner === "nw" && "-left-2 -top-2 cursor-nwse-resize",
                      corner === "ne" && "-right-2 -top-2 cursor-nesw-resize",
                      corner === "sw" && "-bottom-2 -left-2 cursor-nesw-resize",
                      corner === "se" && "-bottom-2 -right-2 cursor-nwse-resize",
                    )}
                  />
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {error ? (
        <div className="mx-auto mb-3 max-w-md rounded-md bg-red-500/90 px-3 py-2 text-center text-sm text-white">
          {error}
        </div>
      ) : null}

      {mode === "adjust" ? (
        <div className="mx-auto mb-4 grid w-full max-w-2xl gap-4 rounded-2xl bg-white/10 p-4 text-white backdrop-blur">
          <div className="flex gap-2 overflow-x-auto pb-1">
            {PHOTO_FILTERS.map((filter) => (
              <button
                key={filter.label}
                type="button"
                onClick={() => setAdjustments({ ...filter.values, rotation: adjustments.rotation })}
                disabled={busy}
                className="shrink-0 rounded-full border border-white/25 px-3 py-1.5 text-xs font-medium transition hover:bg-white/15 disabled:opacity-50"
              >
                {filter.label}
              </button>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {([
              ["Orientation", "rotation", -180, 180, 0.1, `${adjustments.rotation.toFixed(1)}°`],
              ["Luminosité", "brightness", 0, 200, 1, `${adjustments.brightness}%`],
              ["Contraste", "contrast", 0, 200, 1, `${adjustments.contrast}%`],
              ["Saturation", "saturation", 0, 200, 1, `${adjustments.saturation}%`],
              ["Chaleur", "warmth", -50, 50, 1, adjustments.warmth > 0 ? `+${adjustments.warmth}` : String(adjustments.warmth)],
            ] as const).map(([label, key, min, max, step, value]) => (
              <label key={key} className={cn("grid gap-1.5 text-xs", key === "rotation" && "sm:col-span-2")}>
                <span className="flex items-center justify-between font-medium"><span>{label}</span><span className="text-white/65">{value}</span></span>
                <input
                  type="range"
                  min={min}
                  max={max}
                  step={step}
                  value={adjustments[key]}
                  onChange={(event) => updateAdjustment(key, Number(event.target.value))}
                  disabled={busy}
                  className="h-2 w-full cursor-pointer accent-[var(--primary)] disabled:cursor-not-allowed"
                />
              </label>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setAdjustments(DEFAULT_PHOTO_ADJUSTMENTS)}
            disabled={busy}
            className="justify-self-start text-xs font-semibold text-white/80 underline underline-offset-4 hover:text-white disabled:opacity-50"
          >
            Réinitialiser les réglages
          </button>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-center gap-3">
        <input
          ref={replaceInputRef}
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(event) => void handleReplaceFile(event.target.files)}
        />
        {mode === "view" ? (
          <>
            <button
              type="button"
              onClick={() => setMode("crop")}
              disabled={busy}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-white px-5 text-sm font-semibold text-[#1f1b18] disabled:opacity-50"
            >
              <Scissors className="h-4 w-4" />
              Rogner
            </button>
            <button
              type="button"
              onClick={() => setMode("adjust")}
              disabled={busy}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-white px-5 text-sm font-semibold text-[#1f1b18] disabled:opacity-50"
            >
              <SlidersHorizontal className="h-4 w-4" />
              Ajuster
            </button>
            <button
              type="button"
              onClick={() => replaceInputRef.current?.click()}
              disabled={busy}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-white/40 px-5 text-sm font-semibold text-white disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
              Remplacer
            </button>
          </>
        ) : mode === "crop" ? (
          <>
            <button
              type="button"
              onClick={() => void applyCrop()}
              disabled={busy}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-[var(--primary)] px-5 text-sm font-semibold text-white disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              Appliquer le rognage
            </button>
            <button
              type="button"
              onClick={() => setMode("view")}
              disabled={busy}
              className="inline-flex h-11 items-center justify-center rounded-md border border-white/40 px-5 text-sm font-semibold text-white disabled:opacity-50"
            >
              Annuler
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => void applyAdjustments()}
              disabled={busy}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-[var(--primary)] px-5 text-sm font-semibold text-white disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              Appliquer les réglages
            </button>
            <button
              type="button"
              onClick={() => setMode("view")}
              disabled={busy}
              className="inline-flex h-11 items-center justify-center rounded-md border border-white/40 px-5 text-sm font-semibold text-white disabled:opacity-50"
            >
              Annuler
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function Field({
  label,
  children,
  wide,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  wide?: boolean;
  hint?: string;
}) {
  return (
    <label className={cn("grid gap-1.5", wide && "md:col-span-2")}>
      <span className="text-xs font-medium text-[var(--muted-foreground)]">{label}</span>
      {children}
      {hint ? <span className="text-[11px] leading-4 text-[var(--muted-foreground)]">{hint}</span> : null}
    </label>
  );
}

/** Intitulé du niveau en cours de sélection, par profondeur. */
const TAXONOMY_LEVELS = ["Genre", "Catégorie", "Sous-catégorie", "Sous-sous-catégorie"];

/** Options du niveau suivant pour un chemin partiel de taxonomie. */
function taxonomyOptions(path: string[]): string[] {
  if (path.length === 0) return [...KLYDE_GENDERS];
  if (path.length === 1) return klydeCategories(path[0]);
  if (path.length === 2) return klydeSubcategories(path[0], path[1]);
  if (path.length === 3) return klydeSubsubcategories(path[0], path[1], path[2]);
  return [];
}

/**
 * Sélection de catégorie en cascade, calquée sur Vinted : un seul niveau à
 * l'écran, chaque clic descend d'un cran (Genre → Catégorie → Sous-catégorie →
 * Sous-sous-catégorie) et le choix est validé dès qu'un niveau n'a plus
 * d'enfant.
 */
function CategoryPicker({
  value,
  onChange,
}: {
  value: string[];
  onChange: (path: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string[]>([]);
  const options = taxonomyOptions(draft);

  function choose(option: string) {
    const next = [...draft, option];
    if (taxonomyOptions(next).length === 0) {
      onChange(next);
      setDraft([]);
      setOpen(false);
      return;
    }
    setDraft(next);
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => {
          setDraft([]);
          setOpen(true);
        }}
        className="flex h-10 w-full items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--input)] px-3 text-left text-sm outline-none focus:border-[var(--primary)]"
      >
        <span className={cn("flex-1 truncate", !value.length && "text-[var(--muted-foreground)]")}>
          {value.length ? value.join(" › ") : "Choisir une catégorie"}
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-[var(--muted-foreground)]" />
      </button>
    );
  }

  return (
    <div className="overflow-hidden rounded-md border border-[var(--border)] bg-[var(--card)]">
      <div className="flex items-center gap-2 border-b border-[var(--border)] px-2 py-2">
        <button
          type="button"
          onClick={() => (draft.length ? setDraft(draft.slice(0, -1)) : setOpen(false))}
          className="rounded-md p-1 text-[var(--muted-foreground)] hover:bg-[var(--input)]"
          aria-label={draft.length ? "Niveau précédent" : "Fermer"}
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold">{TAXONOMY_LEVELS[draft.length]}</p>
          {draft.length ? (
            <p className="truncate text-[11px] text-[var(--muted-foreground)]">{draft.join(" › ")}</p>
          ) : null}
        </div>
      </div>
      <ul className="max-h-64 overflow-y-auto">
        {options.map((option) => {
          const isLeaf = taxonomyOptions([...draft, option]).length === 0;
          return (
            <li key={option}>
              <button
                type="button"
                onClick={() => choose(option)}
                className="flex w-full items-center gap-2 border-b border-[var(--border)] px-3 py-2.5 text-left text-sm last:border-b-0 hover:bg-[var(--input)]"
              >
                <span className="flex-1 truncate">{option}</span>
                {isLeaf ? null : (
                  <ChevronRight className="h-4 w-4 shrink-0 text-[var(--muted-foreground)]" />
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Logo({ theme = "light" }: { theme?: "light" | "dark" }) {
  return (
    <img
      src={theme === "dark" ? "/logo-dark.png" : "/logo-light.png"}
      alt="Klyd"
      className="h-12 w-auto object-contain"
    />
  );
}

function ArticleThumb({ item }: { item: ListedItem }) {
  return (
    <img
      src={item.thumbUrl ?? item.photoUrls[0] ?? ""}
      alt=""
      loading="lazy"
      decoding="async"
      className="aspect-square w-full rounded-t-md bg-[var(--muted)] object-cover"
    />
  );
}

const VINTED_EXTENSION_AFTER_MS = 21 * 24 * 60 * 60 * 1000;
function vintedNeedsDecision(item: ListedItem) {
  return Boolean(item.vinted && item.vintedAt && Date.now() - item.vintedAt >= VINTED_EXTENSION_AFTER_MS);
}

/** Les trois issues d'une vente annulée, et ce qu'elles coûtent réellement. */
const RETURN_LABELS: Record<string, string> = {
  retour_client: "Retour aux frais de l'acheteur",
  retour_vendeur: "Retour à nos frais",
  remboursement: "Remboursé, article non restitué",
};

const RETURN_CHOICES = [
  {
    kind: "retour_client" as const,
    label: "Retour aux frais de l'acheteur",
    hint: "L'article ne lui convient pas et il paie son retour : ni gain ni perte.",
  },
  {
    kind: "retour_vendeur" as const,
    label: "Retour à nos frais",
    hint: "L'erreur vient de nous : le port du retour reste à notre charge.",
  },
  {
    kind: "remboursement" as const,
    label: "Remboursé, article gardé",
    hint: "L'acheteur est remboursé et conserve l'article : la somme est perdue.",
  },
];

function euroAmount(value?: number) {
  return (value ?? 0).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
}

function workflowIndex(status: string) {
  return ({ stock: 0, en_ligne: 1, en_cours_envoi: 2, envoye: 3, gagne: 4 }[status] ?? -1);
}

/**
 * Ancienneté d'une annonce Vinted, vacances déduites.
 *
 * Le calcul est celui du backend (`convex/lib/klydeVacations.ts`) : l'écran et
 * l'alerte des trois semaines doivent dire la même chose, sinon l'alerte
 * partirait sur un article que la fiche annonce encore jeune.
 */
function vintedDaysOnline(vintedAt?: number, periods?: readonly VacationPeriod[]) {
  if (!vintedAt) return null;
  return vintedElapsedDays(vintedAt, periods ?? [], Date.now());
}

/** Thème clair/sombre persistant (comme les autres apps de l'écosystème). */
function useKlydeTheme() {
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    const stored = localStorage.getItem("klyd-theme");
    if (stored === "light" || stored === "dark") return stored;
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  });
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  const toggle = () =>
    setTheme((current) => {
      const next = current === "dark" ? "light" : "dark";
      localStorage.setItem("klyd-theme", next);
      return next;
    });
  return { theme, toggle };
}

function AppContent({
  theme,
  toggleTheme,
}: {
  theme: "light" | "dark";
  toggleTheme: () => void;
}) {
  const { user } = useUser();
  const [activeTab, setActiveTab] = useState<AppTab>("stock");
  const [trackingTab, setTrackingTab] = useState<TrackingTab>("process");
  const [form, setForm] = useState<FormState>(initialForm);
  const [editingId, setEditingId] = useState<Id<"klydeItems"> | null>(null);
  const [detailItemId, setDetailItemId] = useState<Id<"klydeItems"> | null>(null);
  const [recompressOpen, setRecompressOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ListedItem | null>(null);
  const [trackingNoteDraft, setTrackingNoteDraft] = useState("");
  const [viewsAtSaleDraft, setViewsAtSaleDraft] = useState("");
  const [shipmentNote, setShipmentNote] = useState("");
  /** Saisie du retour en cours : montant et motif, avant enregistrement. */
  const [returnAmount, setReturnAmount] = useState("");
  const [returnNote, setReturnNote] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [articleSheetOpen, setArticleSheetOpen] = useState(false);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [justSaved, setJustSaved] = useState(false);
  const [editingPhotoIndex, setEditingPhotoIndex] = useState<number | null>(null);
  /** Photo en cours de glissement et case actuellement survolée. */
  const [photoDragIndex, setPhotoDragIndex] = useState<number | null>(null);
  const [photoDropIndex, setPhotoDropIndex] = useState<number | null>(null);
  const [searchText, setSearchText] = useState("");
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedLocation, setSelectedLocation] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<"" | KlydeStatus>("");
  const [selectedGender, setSelectedGender] = useState("");
  const [selectedSize, setSelectedSize] = useState("");
  const [selectedCondition, setSelectedCondition] = useState("");
  const [selectedOutlet, setSelectedOutlet] = useState<"" | "klyd" | "mobifrip">("");
  const [selectedVinted, setSelectedVinted] = useState<"" | "yes" | "no">("");
  const [stockView, setStockView] = useState<"list" | "grid">("list");
  const [selectedItemIds, setSelectedItemIds] = useState<Set<Id<"klydeItems">>>(() => new Set());
  const [bulkActionsOpen, setBulkActionsOpen] = useState(false);
  // « Même vente » : plusieurs articles achetés dans un seul panier.
  const [bundleOpen, setBundleOpen] = useState(false);
  const bulkActionsRef = useRef<HTMLDivElement>(null);
  // Volet « Nouvel article » : publier directement sur la boutique.
  const [publishOnCreate, setPublishOnCreate] = useState(false);
  const [draggedId, setDraggedId] = useState<Id<"klydeItems"> | null>(null);
  const [dropTarget, setDropTarget] = useState<KlydeStatus | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const upload = useUpload();
  const analyzePhotos = useAction(api.klyde.analyzePhotos);
  const createItem = useMutation(api.klyde.create);
  const updateItem = useMutation(api.klyde.update);
  const updateStatus = useMutation(api.klyde.updateStatus);
  const setArchived = useMutation(api.klyde.setArchived);
  const advanceWorkflow = useMutation(api.klyde.advanceWorkflow);
  const updateTrackingNotes = useMutation(api.klyde.updateTrackingNotes);
  const setViewsAtSale = useMutation(api.klyde.setViewsAtSale);
  const vacation = useQuery(api.klyde.vacationState);
  const vacationPeriods: VacationPeriod[] = vacation?.periods ?? [];
  const startVacation = useMutation(api.klyde.startVacation);
  const endVacation = useMutation(api.klyde.endVacation);
  const setReturn = useMutation(api.klyde.setReturn);
  const clearReturn = useMutation(api.klyde.clearReturn);
  const moveToShop = useMutation(api.klyde.moveToShop);
  const extendVintedListing = useMutation(api.klyde.extendVintedListing);
  const removeItem = useMutation(api.klyde.remove);
  const setFeatured = useMutation(api.klyde.setFeatured);
  const setBoutiquePublished = useMutation(api.klyde.setBoutiquePublished);
  const access = useQuery(api.permissions.myAccess);
  // Points masqués pour les utilisateurs : conservés en arrière-plan
  // (ensureMine + awards backend), simplement plus affichés pour le moment.
  const ensurePoints = useMutation(api.points.ensureMine);
  const can = (pageKey: string, action: string) => {
    if (!access) return false;
    if (access.isAdmin || access.bootstrapMode) return true;
    return Boolean(
      access.grants.find((grant) => grant.pageKey === pageKey)?.actions.includes(action),
    );
  };
  const canRead = can("klyde:stock", "read");
  const canCreate = can("klyde:stock", "create");
  const canUpdate = can("klyde:stock", "update");
  const canDelete = can("klyde:stock", "delete");
  const canAnalyze = can("klyde:stock", "analyze");
  const canPublish = canUpdate || can("klyde:boutique", "manage");
  // Boîte Gmail Vinted : lecture, traitement des emails, connexion du compte.
  const canReadVinted = can("klyde:vinted", "read");
  const canUpdateVinted = can("klyde:vinted", "update");
  const canManageVinted = can("klyde:vinted", "manage");
  // Rapports de ventes : lecture du chiffre d'affaires, partage par email.
  const canReadReports = can("klyde:rapports", "read");
  const canShareReports = can("klyde:rapports", "share");
  /** Saisie du chiffre d'affaires magasin : relevé manuel, donc création. */
  const canEnterStoreRevenue = can("klyde:rapports", "create");
  // Clients : reconstitués depuis les emails, complétés à la main.
  const canReadCustomers = can("klyde:clients", "read");
  const canCreateCustomers = can("klyde:clients", "create");
  const canUpdateCustomers = can("klyde:clients", "update");
  const canDeleteCustomers = can("klyde:clients", "delete");
  const canDeleteStoreRevenue = can("klyde:rapports", "delete");

  useEffect(() => { void ensurePoints({}); }, [ensurePoints]);

  // La liste ne renvoie que la photo de couverture : les autres arrivent à
  // l'ouverture de la fiche, et pour elle seule.
  const editingPhotoUrls = useQuery(
    api.klyde.photoUrls,
    editingId ? { id: editingId } : "skip",
  );
  useEffect(() => {
    if (!editingPhotoUrls) return;
    setForm((current) =>
      // Tant que la galerie n'a pas été retouchée : sinon un ajout local
      // serait écrasé par les photos enregistrées.
      current.photos.length === editingPhotoUrls.length
        ? { ...current, previewUrls: editingPhotoUrls }
        : current,
    );
  }, [editingPhotoUrls]);

  // La recherche est serveur : sans ce délai, chaque frappe relançait un
  // balayage du stock et le renvoi de toute la liste.
  const debouncedSearch = useDebouncedValue(searchText, 300);
  const items = useQuery(
    api.klyde.list,
    canRead ? { searchText: debouncedSearch || undefined } : "skip",
  );
  // Les archives vivent hors du stock : elles ne sont chargées qu'à l'ouverture
  // de leur page, avec la même recherche que le reste de l'app.
  const archivedItems = useQuery(
    api.klyde.list,
    canRead && activeTab === "archives"
      ? { searchText: debouncedSearch || undefined, archived: true }
      : "skip",
  );

  const allItems = items ?? [];
  const selectedItems = useMemo(
    () => allItems.filter((item) => selectedItemIds.has(item._id)),
    [allItems, selectedItemIds],
  );
  /** Filtres de la barre latérale, partagés par le stock et les archives. */
  const matchesFilters = useMemo(
    () =>
      (item: ListedItem) => {
        if (selectedCategories.length > 0 && !selectedCategories.includes(item.category)) {
          return false;
        }
        if (selectedLocation && (item.location ?? "") !== selectedLocation) return false;
        if (selectedStatus && item.status !== selectedStatus) return false;
        if (selectedGender && (item.gender ?? "") !== selectedGender) return false;
        if (selectedSize && (item.size ?? "") !== selectedSize) return false;
        if (selectedCondition && item.condition !== selectedCondition) return false;
        if (selectedOutlet && (item.outlet ?? "klyd") !== selectedOutlet) return false;
        if (selectedVinted === "yes" && !item.vinted) return false;
        if (selectedVinted === "no" && item.vinted) return false;
        return true;
      },
    [
      selectedCategories,
      selectedLocation,
      selectedStatus,
      selectedGender,
      selectedSize,
      selectedCondition,
      selectedOutlet,
      selectedVinted,
    ],
  );
  const visibleItems = useMemo(() => allItems.filter(matchesFilters), [allItems, matchesFilters]);
  const visibleArchives = useMemo(
    () => (archivedItems ?? []).filter(matchesFilters),
    [archivedItems, matchesFilters],
  );
  const tabItems = useMemo(() => {
    // Un article prolongé reste dans le Stock : il apparaît aussi dans
    // « Articles prolongés », sans quitter le parcours de vente classique.
    if (activeTab === "stock") return visibleItems;
    if (activeTab === "prolonges") return visibleItems.filter((item) => (item.vintedExtensionCount ?? 0) > 0);
    if (activeTab === "archives") return visibleArchives;
    return visibleItems;
  }, [activeTab, visibleItems, visibleArchives]);
  const availableWeightKg = useMemo(
    () => tabItems.reduce(
      (total, item) => total + (item.weightKg ?? klydeAverageWeightKg(item.category, item.subcategory, item.subsubcategory)) * item.quantity,
      0,
    ),
    [tabItems],
  );
  const availableStockValue = useMemo(
    () => tabItems.reduce((total, item) => total + (item.price ?? 0) * item.quantity, 0),
    [tabItems],
  );
  /**
   * Total réellement encaissé sur la sélection : le prix affiché sert de repli
   * pour un article gagné dont le prix de vente n'a pas été saisi, sinon il
   * compterait pour zéro et minorerait le total.
   */
  const soldValue = useMemo(
    () =>
      tabItems.reduce(
        (total, item) => total + (realPrice(item) ?? 0) * item.quantity,
        0,
      ),
    [tabItems],
  );
  /** Écart entre le prix affiché et le prix obtenu (négatif = vendu moins cher). */
  const soldDelta = soldValue - availableStockValue;
  /** Le comparatif n'a de sens que sur des articles effectivement vendus. */
  const showSoldValue = selectedStatus === "gagne";
  const locationOptions = useMemo(
    () =>
      Array.from(new Set(allItems.map((item) => item.location ?? "").filter(Boolean))).sort((a, b) =>
        a.localeCompare(b, "fr", { numeric: true }),
      ),
    [allItems],
  );
  const processItems = useMemo(
    () => visibleItems.filter((item) => processColumns.some((column) => column.status === itemStatus(item))),
    [visibleItems],
  );
  const wonItems = useMemo(
    () => visibleItems.filter((item) => itemStatus(item) === "gagne"),
    [visibleItems],
  );
  // La fiche et le volet d'édition doivent aussi retrouver un article archivé,
  // qui par construction ne figure pas dans le stock.
  const detailItem = useMemo(
    () =>
      visibleItems.find((item) => item._id === detailItemId) ??
      (archivedItems ?? []).find((item) => item._id === detailItemId) ??
      null,
    [detailItemId, visibleItems, archivedItems],
  );
  // Article en cours d'édition dans la fiche : lu sur `allItems` (pas
  // `visibleItems`) pour que la fiche ne se ferme pas si un filtre l'exclut.
  const sheetItem = useMemo(
    () =>
      allItems.find((item) => item._id === editingId) ??
      (archivedItems ?? []).find((item) => item._id === editingId) ??
      null,
    [allItems, archivedItems, editingId],
  );

  useEffect(() => {
    setSelectedItemIds(new Set());
    setBulkActionsOpen(false);
  }, [activeTab]);

  useEffect(() => {
    if (!bulkActionsOpen) return;
    function closeBulkActions(event: MouseEvent) {
      if (!bulkActionsRef.current?.contains(event.target as Node)) {
        setBulkActionsOpen(false);
      }
    }
    function closeBulkActionsOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setBulkActionsOpen(false);
    }
    document.addEventListener("mousedown", closeBulkActions);
    document.addEventListener("keydown", closeBulkActionsOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeBulkActions);
      document.removeEventListener("keydown", closeBulkActionsOnEscape);
    };
  }, [bulkActionsOpen]);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    if (justSaved) setJustSaved(false);
  }

  /** Chemin complet choisi dans le sélecteur en cascade, poids recalculé. */
  function setTaxonomyPath(path: string[]) {
    const [gender = "", category = "", subcategory = "", subsubcategory = ""] = path;
    setForm((current) => ({
      ...current,
      gender,
      category,
      subcategory,
      subsubcategory,
      weightKg: String(klydeAverageWeightKg(category, subcategory, subsubcategory)),
    }));
    if (justSaved) setJustSaved(false);
  }

  function openNewArticle() {
    setEditingId(null);
    setForm(initialForm);
    setShipmentNote("");
    setPublishOnCreate(false);
    setError(null);
    setDrawerOpen(true);
  }

  function fillFormFromItem(item: ListedItem) {
    setForm({
      photos: item.photos,
      previewUrls: item.photoUrls,
      title: item.title,
      description: item.description,
      category: findCategoryKey(item.category) ?? item.category,
      subcategory: item.subcategory ?? "",
      subsubcategory: item.subsubcategory ?? "",
      weightKg: item.weightKg != null ? String(item.weightKg) : String(klydeAverageWeightKg(item.category, item.subcategory, item.subsubcategory)),
      brand: item.brand ?? "",
      size: item.size ?? "",
      condition: item.condition,
      color: item.color ?? "",
      material: item.material ?? "",
      price: item.price != null ? String(item.price) : "",
      actualSalePrice: item.actualSalePrice ? String(item.actualSalePrice) : "",
      viewsAtSale: item.viewsAtSale != null ? String(item.viewsAtSale) : "",
      saleDate: parisDay(item.saleRecordedAt ?? item.soldAt),
      parcelSize: item.parcelSize ?? "Moyen",
      gender: item.gender ?? "",
      style: item.style ?? "",
      location: item.location ?? "",
      sku: item.sku ?? "",
      vinted: item.vinted ?? false,
      outlet: item.outlet ?? "klyd",
      quantity: String(item.quantity),
      aiConfidence: item.aiConfidence,
      aiNotes: item.aiNotes ?? "",
    });
  }

  /** Ouvre la fiche article plein écran, champs directement modifiables. */
  function openArticleSheet(item: ListedItem) {
    setDetailItemId(null);
    setEditingId(item._id);
    fillFormFromItem(item);
    setActivePhotoIndex(0);
    setJustSaved(false);
    setShipmentNote(item.trackingNotes ?? "");
    setReturnAmount(item.returnAmount !== undefined ? String(item.returnAmount) : "");
    setReturnNote(item.returnNote ?? "");
    setError(null);
    setArticleSheetOpen(true);
  }

  function closeArticleSheet() {
    form.previewUrls.forEach(revokeLocalPreview);
    setArticleSheetOpen(false);
    setEditingPhotoIndex(null);
    setEditingId(null);
    setForm(initialForm);
    setJustSaved(false);
    setError(null);
  }

  function closeDrawer() {
    form.previewUrls.forEach(revokeLocalPreview);
    setDrawerOpen(false);
    setEditingPhotoIndex(null);
    setEditingId(null);
    setForm(initialForm);
    setError(null);
  }

  function openDetail(item: ListedItem, mode: DetailMode) {
    if (mode === "article") {
      openArticleSheet(item);
      return;
    }
    setDetailItemId(item._id);
    setTrackingNoteDraft(item.trackingNotes ?? "");
    setViewsAtSaleDraft(item.viewsAtSale != null ? String(item.viewsAtSale) : "");
  }

  function closeDetail() {
    setDetailItemId(null);
    setTrackingNoteDraft("");
    setViewsAtSaleDraft("");
  }

  function removePhoto(index: number) {
    revokeLocalPreview(form.previewUrls[index] ?? "");
    setForm((current) => ({
      ...current,
      photos: current.photos.filter((_, photoIndex) => photoIndex !== index),
      previewUrls: current.previewUrls.filter((_, photoIndex) => photoIndex !== index),
    }));
  }

  /** Définit la photo `index` comme couverture (première photo de l'article). */
  function setCoverPhoto(index: number) {
    setForm((current) => {
      if (index <= 0 || index >= current.photos.length) return current;
      const photos = current.photos.slice();
      const previewUrls = current.previewUrls.slice();
      const [photo] = photos.splice(index, 1);
      const [url] = previewUrls.splice(index, 1);
      photos.unshift(photo);
      previewUrls.unshift(url);
      return { ...current, photos, previewUrls };
    });
    setActivePhotoIndex(0);
  }

  /**
   * Réordonne les photos par glisser-déposer : la photo `from` est retirée puis
   * réinsérée à la place `to`, ce qui suit ce que voit l'utilisateur pendant le
   * glissement (contrairement à un échange deux à deux).
   */
  function reorderPhotos(from: number, to: number) {
    if (from === to) return;
    setForm((current) => {
      if (from < 0 || from >= current.photos.length) return current;
      if (to < 0 || to >= current.photos.length) return current;
      const photos = current.photos.slice();
      const previewUrls = current.previewUrls.slice();
      const [photo] = photos.splice(from, 1);
      const [url] = previewUrls.splice(from, 1);
      photos.splice(to, 0, photo);
      previewUrls.splice(to, 0, url);
      return { ...current, photos, previewUrls };
    });
    setActivePhotoIndex((current) => {
      if (current === from) return to;
      if (from < current && to >= current) return current - 1;
      if (from > current && to <= current) return current + 1;
      return current;
    });
  }

  function replacePhotoAt(index: number, newId: Id<"_storage">, newUrl: string) {
    setForm((current) => {
      if (index < 0 || index >= current.photos.length) return current;
      revokeLocalPreview(current.previewUrls[index] ?? "");
      const photos = current.photos.slice();
      const previewUrls = current.previewUrls.slice();
      photos[index] = newId;
      previewUrls[index] = newUrl;
      return { ...current, photos, previewUrls };
    });
  }

  function requestDelete(item: ListedItem) {
    setDeleteTarget(item);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const targetId = deleteTarget._id;
    await removeItem({ id: targetId });
    setDeleteTarget(null);
    if (detailItemId === targetId) closeDetail();
    if (articleSheetOpen && editingId === targetId) closeArticleSheet();
  }

  async function moveItem(id: Id<"klydeItems">, status: KlydeStatus) {
    await updateStatus({ id, status });
  }

  async function toggleFeatured(id: Id<"klydeItems">) {
    try {
      await setFeatured({ id });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Mise en avant impossible.");
    }
  }

  async function toggleBoutiquePublished(item: ListedItem) {
    try {
      await setBoutiquePublished({ id: item._id, published: !item.publishedOnBoutique });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Publication Boutique impossible.");
    }
  }

  function toggleItemSelection(id: Id<"klydeItems">) {
    setSelectedItemIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleVisibleItemSelection() {
    setSelectedItemIds((current) => {
      const next = new Set(current);
      const allVisibleSelected = tabItems.length > 0 && tabItems.every((item) => next.has(item._id));
      for (const item of tabItems) {
        if (allVisibleSelected) next.delete(item._id);
        else next.add(item._id);
      }
      return next;
    });
  }

  async function runBulkAction(
    actionKey: string,
    actionLabel: string,
    targets: ListedItem[],
    operation: (item: ListedItem) => Promise<unknown>,
  ) {
    if (targets.length === 0) return;
    setBulkActionsOpen(false);
    setBusy(`bulk-${actionKey}`);
    setError(null);
    try {
      const results = await Promise.allSettled(targets.map(operation));
      const completedIds = targets
        .filter((_, index) => results[index].status === "fulfilled")
        .map((item) => item._id);
      setSelectedItemIds((current) => {
        const next = new Set(current);
        completedIds.forEach((id) => next.delete(id));
        return next;
      });
      const failedCount = results.length - completedIds.length;
      if (failedCount > 0) {
        setError(
          `Échec de l’action « ${actionLabel} » pour ${failedCount} article${failedCount === 1 ? "" : "s"}.`,
        );
      }
    } finally {
      setBusy(null);
    }
  }

  function updateSelectedStatus(status: KlydeStatus, actionLabel: string) {
    return runBulkAction(
      status,
      actionLabel,
      selectedItems,
      (item) => updateStatus({ id: item._id, status }),
    );
  }

  async function publishSelectedOnBoutique(published: boolean) {
    const itemsToPublish = selectedItems.filter((item) => !item.publishedOnBoutique);
    const targets = published
      ? itemsToPublish
      : selectedItems.filter((item) => item.publishedOnBoutique);
    if (published) {
      const itemsWithoutPrice = targets.filter((item) => item.price == null);
      if (itemsWithoutPrice.length > 0) {
        setBulkActionsOpen(false);
        setError(`${itemsWithoutPrice.length} article${itemsWithoutPrice.length > 1 ? "s n'ont" : " n'a"} pas de prix : renseignez-les avant la publication Boutique.`);
        return;
      }
    }
    await runBulkAction(
      published ? "boutique-publish" : "boutique-unpublish",
      published ? "Publier sur la boutique" : "Retirer de la boutique",
      targets,
      (item) => setBoutiquePublished({ id: item._id, published }),
    );
  }

  async function saveTrackingNotes() {
    if (!detailItem) return;
    setBusy("notes");
    try {
      await updateTrackingNotes({
        id: detailItem._id,
        trackingNotes: trackingNoteDraft || undefined,
      });
    } finally {
      setBusy(null);
    }
  }

  async function saveViewsAtSale() {
    if (!detailItem) return;
    setError(null);
    setBusy("views-at-sale");
    try {
      await setViewsAtSale({
        id: detailItem._id,
        viewsAtSale: asNumber(viewsAtSaleDraft),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Enregistrement du nombre de vues impossible.");
    } finally {
      setBusy(null);
    }
  }

  function handleDrop(event: DragEvent, status: KlydeStatus) {
    event.preventDefault();
    const raw = event.dataTransfer.getData("text/plain");
    const id = (raw || draggedId) as Id<"klydeItems"> | null;
    setDraggedId(null);
    setDropTarget(null);
    if (!id) return;
    void moveItem(id, status);
  }

  async function handleFiles(files: FileList | null) {
    const selected = Array.from(files ?? []).filter((file) => file.type.startsWith("image/"));
    if (selected.length === 0) return;
    setError(null);
    setBusy("upload");
    try {
      const uploaded: Id<"_storage">[] = [];
      for (const file of selected) {
        uploaded.push(await upload(file));
      }
      setForm((current) => ({
        ...current,
        photos: [...current.photos, ...uploaded],
        previewUrls: [...current.previewUrls, ...selected.map((file) => URL.createObjectURL(file))],
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload impossible.");
    } finally {
      setBusy(null);
    }
  }

  async function runAnalysis() {
    if (form.photos.length === 0) {
      setError("Ajoute au moins une photo avant l'analyse.");
      return;
    }
    setError(null);
    setBusy("analysis");
    try {
      const result = await analyzePhotos({
        storageIds: form.photos,
        outlet: form.outlet,
      });
      setForm((current) => ({
        ...current,
        title: result.title ?? current.title,
        description: result.description ?? current.description,
        category: result.category ?? current.category,
        subcategory: result.subcategory ?? current.subcategory,
        subsubcategory: result.subsubcategory ?? current.subsubcategory,
        weightKg: result.weightKg != null ? String(result.weightKg) : String(klydeAverageWeightKg(result.category ?? current.category, result.subcategory ?? current.subcategory, result.subsubcategory ?? current.subsubcategory)),
        brand: result.brand ?? "",
        size: result.size ?? "",
        condition: result.condition ?? current.condition,
        color: result.color ?? "",
        material: result.material ?? "",
        price: result.price != null ? String(result.price) : current.price,
        parcelSize: result.parcelSize ?? current.parcelSize,
        gender: result.gender ?? "",
        style: result.style ?? "",
        aiConfidence: result.aiConfidence ?? undefined,
        aiNotes: result.aiNotes ?? "",
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Analyse impossible.");
    } finally {
      setBusy(null);
    }
  }

  /** Télécharge une image (photo d'article ou essayage généré). */
  async function downloadImage(url: string, index: number) {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error();
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      const ext = blob.type.includes("png") ? "png" : blob.type.includes("webp") ? "webp" : "jpg";
      link.download = `${form.sku || form.title || "klyd-article"}-${index + 1}.${ext}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
    } catch {
      setError("Téléchargement de l'image impossible.");
    }
  }

  async function downloadPhotoPack() {
    if (form.previewUrls.length === 0) return;
    setError(null);
    setBusy("photo-pack");
    try {
      const { default: JSZip } = await import("jszip");
      const archive = new JSZip();
      await Promise.all(form.previewUrls.map(async (url, index) => {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`Photo ${index + 1} inaccessible.`);
        const blob = await response.blob();
        const extension = blob.type.includes("png") ? "png" : blob.type.includes("webp") ? "webp" : "jpg";
        archive.file(`${String(index + 1).padStart(2, "0")}-${form.sku || "klyde-article"}.${extension}`, blob);
      }));
      const blob = await archive.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${form.sku || form.title || "klyde-article"}-photos.zip`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Téléchargement du pack impossible.");
    } finally {
      setBusy(null);
    }
  }

  function buildItemPayload() {
    return {
      photos: form.photos,
      title: form.title,
      description: form.description,
      category: form.category,
      subcategory: form.subcategory || undefined,
      subsubcategory: form.subsubcategory || undefined,
      weightKg: asNumber(form.weightKg),
      brand: form.brand || undefined,
      size: (showSizeField && form.size) || undefined,
      condition: form.condition,
      color: form.color || undefined,
      material: (showMaterialField && form.material) || undefined,
      price: asNumber(form.price),
      actualSalePrice: asNumber(form.actualSalePrice),
      viewsAtSale: asNumber(form.viewsAtSale),
      saleDate: form.saleDate || undefined,
      parcelSize: form.parcelSize || undefined,
      gender: form.gender || undefined,
      style: form.style || undefined,
      location: form.location || undefined,
      sku: form.sku || undefined,
      vinted: Boolean(sheetItem && workflowIndex(sheetItem.status) >= workflowIndex("en_ligne")),
      outlet: form.outlet,
      quantity: asNumber(form.quantity),
      aiConfidence: form.aiConfidence,
      aiNotes: form.aiNotes || undefined,
    };
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (form.photos.length === 0) {
      setError("Ajoute au moins une photo.");
      return;
    }
    setError(null);
    setBusy("save");
    try {
      const payload = buildItemPayload();
      if (editingId) {
        await updateItem({ id: editingId, ...payload });
      } else {
        await createItem({ ...payload, publishOnBoutique: publishOnCreate || undefined });
      }
      closeDrawer();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Enregistrement impossible.");
    } finally {
      setBusy(null);
    }
  }

  /** Enregistre la fiche article sans la fermer (édition en place). */
  async function saveArticleSheet() {
    if (!editingId) return;
    if (form.photos.length === 0) {
      setError("Ajoute au moins une photo.");
      return;
    }
    setError(null);
    setBusy("save");
    try {
      await updateItem({ id: editingId, ...buildItemPayload() });
      setJustSaved(true);
      window.setTimeout(() => setJustSaved(false), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Enregistrement impossible.");
    } finally {
      setBusy(null);
    }
  }

  /** Sauvegarde les champs de la fiche puis valide l'étape commerciale suivante. */
  async function advanceArticleWorkflow(status: Exclude<KlydeStatus, "stock" | "stock_b" | "archive">) {
    if (!editingId) return;
    setError(null);
    setBusy("workflow");
    try {
      await updateItem({ id: editingId, ...buildItemPayload() });
      if (status === "envoye") {
        await updateTrackingNotes({ id: editingId, trackingNotes: shipmentNote || undefined });
      }
      await advanceWorkflow({ id: editingId, status, saleDate: status === "en_cours_envoi" ? form.saleDate || parisDay(Date.now()) : undefined });
      setJustSaved(true);
      window.setTimeout(() => setJustSaved(false), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible de valider cette étape.");
    } finally {
      setBusy(null);
    }
  }

  /** Sortie du parcours en ligne : l'article repart en rayon à la boutique. */
  async function sendArticleToShop() {
    if (!editingId) return;
    setError(null);
    setBusy("workflow");
    try {
      await updateItem({ id: editingId, ...buildItemPayload() });
      await moveToShop({ id: editingId });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Remise en magasin impossible.");
    } finally {
      setBusy(null);
    }
  }

  /**
   * Enregistre un retour ou un remboursement sur la vente en cours.
   *
   * Le montant n'est demandé que lorsqu'il reste quelque chose à notre charge :
   * un retour payé par l'acheteur ne coûte rien, lui réclamer une somme ferait
   * saisir un chiffre qui n'existe pas.
   */
  async function recordReturn(kind: "retour_client" | "retour_vendeur" | "remboursement") {
    if (!editingId) return;
    setError(null);
    setBusy("workflow");
    try {
      const parsed = Number(returnAmount.replace(",", "."));
      await setReturn({
        id: editingId,
        kind,
        amount: kind === "retour_client" || !returnAmount.trim() || Number.isNaN(parsed) ? undefined : parsed,
        note: returnNote.trim() || undefined,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Enregistrement du retour impossible.");
    } finally {
      setBusy(null);
    }
  }

  async function cancelReturn() {
    if (!editingId) return;
    setError(null);
    setBusy("workflow");
    try {
      await clearReturn({ id: editingId });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Annulation du retour impossible.");
    } finally {
      setBusy(null);
    }
  }

  /** Revenir à une étape précédente sans effacer les informations déjà saisies. */
  async function returnToWorkflowStep(status: KlydeStatus) {
    if (!editingId) return;
    setError(null);
    setBusy("workflow");
    try {
      await updateStatus({ id: editingId, status });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible de revenir à cette étape.");
    } finally {
      setBusy(null);
    }
  }

  // Le chemin enregistré est affiché tel quel, y compris pour les articles
  // saisis avant l'alignement sur le catalogue Vinted : rien n'est écrasé tant
  // que l'utilisateur n'a pas re-sélectionné une catégorie.
  const taxonomyPath = [form.gender, form.category, form.subcategory, form.subsubcategory].filter(Boolean);

  // Comme sur Vinted, les caractéristiques de l'article n'apparaissent qu'une
  // fois la catégorie descendue jusqu'à son dernier niveau. Les articles
  // antérieurs à l'alignement sur le catalogue Vinted en sont exemptés : leur
  // chemin n'existe plus dans l'arbre et ne pourrait jamais être « complet ».
  const isLegacyTaxonomy = taxonomyPath.length > 0 && !KLYDE_GENDERS.includes(taxonomyPath[0]);
  const taxonomyComplete =
    isLegacyTaxonomy || (taxonomyPath.length >= 3 && taxonomyOptions(taxonomyPath).length === 0);
  const showSizeField = fieldRelevant("size", form.category, form.subcategory);
  const showMaterialField = fieldRelevant("material", form.category, form.subcategory);

  /**
   * Entrée de la barre latérale, au même standard que les autres CRM du
   * groupe : liseré d'accent sur l'onglet courant, survol franc sur les
   * autres, et icône qui suit l'état plutôt que de rester grise.
   */
  const navButton = (tab: AppTab, icon: React.ReactNode, label: string) => {
    const active = activeTab === tab;
    return (
      <button
        type="button"
        onClick={() => setActiveTab(tab)}
        className={cn(
          "flex w-full items-center gap-3 rounded-lg border-l-2 px-3 py-2.5 text-left text-sm font-medium transition-colors",
          active
            ? "border-[var(--primary)] bg-[var(--primary)]/10 text-[var(--primary)]"
            : "border-transparent text-[var(--muted-foreground)] hover:bg-[var(--sidebar-active)] hover:text-[var(--foreground)]",
        )}
      >
        <span
          className={cn(
            "shrink-0 transition-colors",
            active ? "text-[var(--primary)]" : "text-[var(--muted-foreground)]",
          )}
        >
          {icon}
        </span>
        <span className="min-w-0 truncate">{label}</span>
      </button>
    );
  };

  /** Met un article de côté : il quitte le stock et la boutique, sans se perdre. */
  async function archiveItem(id: Id<"klydeItems">) {
    setError(null);
    setBusy(`archive-${id}`);
    try {
      await setArchived({ id, archived: true });
      setDetailItemId((current) => (current === id ? null : current));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Archivage impossible.");
    } finally {
      setBusy(null);
    }
  }

  /** Sortie des archives, avec le statut auquel l'article doit reprendre sa vie. */
  async function restoreItem(id: Id<"klydeItems">, status: KlydeStatus) {
    setError(null);
    setBusy(`restore-${id}`);
    try {
      await updateStatus({ id, status });
      await setArchived({ id, archived: false });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Restauration impossible.");
    } finally {
      setBusy(null);
    }
  }

  const actionButtons = (item: ListedItem) => (
    <div className="grid gap-2">
      {activeTab === "stock" || activeTab === "prolonges" ? (
        itemStatus(item) === "stock" || itemStatus(item) === "archive" ? (
          canPublish ? (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                void moveItem(item._id, "en_ligne");
              }}
              className="inline-flex h-9 items-center justify-center gap-2 rounded-md bg-[var(--primary)] text-sm font-semibold text-white"
            >
              En ligne
            </button>
          ) : null
        ) : canUpdate ? (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              void moveItem(item._id, "stock");
            }}
            className="inline-flex h-9 items-center justify-center rounded-md border border-[var(--border)] text-sm font-medium"
          >
            Remettre en stock
          </button>
        ) : null
      ) : null}
      {activeTab === "archives" ? (
        canUpdate ? (
          <>
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                void restoreItem(item._id, "stock");
              }}
              disabled={busy === `restore-${item._id}`}
              className="inline-flex h-9 items-center justify-center gap-2 rounded-md border border-[var(--border)] text-sm font-medium disabled:opacity-50"
            >
              <ArchiveRestore className="h-4 w-4" />
              Remettre en stock
            </button>
            {canPublish ? (
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  void restoreItem(item._id, "en_ligne");
                }}
                disabled={busy === `restore-${item._id}`}
                className="inline-flex h-9 items-center justify-center gap-2 rounded-md bg-[var(--primary)] text-sm font-semibold text-white disabled:opacity-50"
              >
                Remettre en ligne
              </button>
            ) : null}
          </>
        ) : null
      ) : canUpdate ? (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            void archiveItem(item._id);
          }}
          disabled={busy === `archive-${item._id}`}
          className="inline-flex h-9 items-center justify-center gap-2 rounded-md border border-[var(--border)] text-sm font-medium disabled:opacity-50"
        >
          <Archive className="h-4 w-4" />
          Archiver
        </button>
      ) : null}
      {canDelete ? (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            requestDelete(item);
          }}
          className="inline-flex h-9 items-center justify-center gap-2 rounded-md border border-[var(--border)] text-sm font-medium text-red-600"
        >
          <Trash2 className="h-4 w-4" />
          Supprimer
        </button>
      ) : null}
    </div>
  );

  const articleCard = (
    item: ListedItem,
    draggable = false,
    detailType: DetailMode = "article",
  ) => (
    <article
      key={item._id}
      draggable={draggable}
      onClick={() => openDetail(item, detailType)}
      onDragStart={(event) => {
        setDraggedId(item._id);
        event.dataTransfer.setData("text/plain", item._id);
      }}
      className="relative cursor-pointer overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)]"
    >
      {canPublish && activeTab !== "suivi" && activeTab !== "boutique" ? (
        <label
          className="absolute left-3 top-3 z-10 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/90 shadow-sm backdrop-blur"
          onClick={(event) => event.stopPropagation()}
        >
          <input
            type="checkbox"
            checked={selectedItemIds.has(item._id)}
            onChange={() => toggleItemSelection(item._id)}
            onKeyDown={(event) => event.stopPropagation()}
            className="h-4 w-4 accent-[var(--primary)]"
            aria-label={`Sélectionner ${item.title}`}
          />
        </label>
      ) : null}
      <ArticleThumb item={item} />
      <div className="grid gap-2 p-3">
        <div className="flex items-start justify-between gap-2">
          <h2 className="line-clamp-2 text-sm font-semibold">{item.title}</h2>
          <span className="shrink-0 text-sm font-semibold">
            {activeTab === "suivi" ? formatPrice(itemRevenue(item)) : formatPrice(item.price)}
          </span>
        </div>
        <OutletBadge outlet={item.outlet} />
        <div className="text-xs text-[var(--muted-foreground)]">
          {[item.brand, item.size, item.condition].filter(Boolean).join(" · ")}
        </div>
        <div className="text-xs text-[var(--muted-foreground)]">
          {[item.gender, item.category, item.subcategory, item.subsubcategory, item.color].filter(Boolean).join(" · ")}
        </div>
        <div className="flex items-center justify-between gap-2 pt-1 text-xs text-[var(--muted-foreground)]">
          <span>Stock x{item.quantity}</span>
          <div className="flex items-center gap-1.5">
            <VintedFlag on={Boolean(item.vinted)} />
            <StatusPill status={item.status} />
          </div>
        </div>
        {actionButtons(item)}
        {vintedNeedsDecision(item) && canUpdate ? (
          <div className="grid grid-cols-2 gap-2 border-t border-amber-200 pt-2">
            <button type="button" onClick={(event) => { event.stopPropagation(); void moveItem(item._id, "stock"); }} className="rounded-md border border-amber-300 px-2 py-1.5 text-xs font-semibold text-amber-800">Retirer de Vinted</button>
            <button type="button" onClick={(event) => { event.stopPropagation(); void extendVintedListing({ id: item._id }); }} className="rounded-md bg-amber-500 px-2 py-1.5 text-xs font-semibold text-white">Prolonger en ligne</button>
          </div>
        ) : null}
      </div>
    </article>
  );

  const articleRow = (item: ListedItem) => (
    <tr
      key={item._id}
      onClick={() => openDetail(item, "article")}
      className="cursor-pointer bg-[var(--background)] transition-colors hover:bg-[var(--card)]"
    >
      {canPublish ? (
        <td className="w-12 px-4 py-3" onClick={(event) => event.stopPropagation()}>
          <input
            type="checkbox"
            checked={selectedItemIds.has(item._id)}
            onChange={() => toggleItemSelection(item._id)}
            onKeyDown={(event) => event.stopPropagation()}
            className="h-4 w-4 accent-[var(--primary)]"
            aria-label={`Sélectionner ${item.title}`}
          />
        </td>
      ) : null}
      <td className="px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--muted)]">
            {item.photoUrls[0] ? (
              <img src={item.thumbUrl ?? item.photoUrls[0]} alt={item.title} loading="lazy" decoding="async" className="h-full w-full object-cover" />
            ) : (
              <Package className="h-4 w-4 text-[var(--muted-foreground)]" />
            )}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="line-clamp-1 font-medium">{item.title}</p>
              <OutletBadge outlet={item.outlet} />
            </div>
            <p className="text-xs text-[var(--muted-foreground)]">
              {[item.brand, item.size, item.condition].filter(Boolean).join(" · ") || "—"}
            </p>
          </div>
        </div>
      </td>
      <td className="px-4 py-3 text-[var(--muted-foreground)]">{item.sku || "—"}</td>
      <td className="px-4 py-3 text-[var(--muted-foreground)]">
        {[item.category, item.subcategory, item.subsubcategory].filter(Boolean).join(" · ") || "—"}
      </td>
      <td className="px-4 py-3 text-[var(--muted-foreground)]">{item.location || "—"}</td>
      <td className="px-4 py-3 font-semibold">
        {item.price != null ? `${item.price.toFixed(2)} €` : "—"}
      </td>
      {/* Prix réellement encaissé, renseigné à l'acceptation d'une offre. Tant
          qu'il ne l'est pas, le prix affiché fait foi — il est alors en gris
          pour distinguer un montant constaté d'un montant attendu. */}
      <td className="px-4 py-3 font-semibold">
        {realPrice(item) != null ? (
          <span className={item.actualSalePrice ? "text-emerald-600" : "text-[var(--muted-foreground)]"}>
            {realPrice(item)!.toFixed(2)} €
          </span>
        ) : (
          <span className="font-normal text-[var(--muted-foreground)]">—</span>
        )}
      </td>
      <td className="px-4 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusPill status={item.status} />
          <VintedFlag on={Boolean(item.vinted)} />
        </div>
      </td>
      {/* La sortie des archives doit tenir en un clic, sans ouvrir la fiche. */}
      {activeTab === "archives" ? (
        <td className="px-4 py-3" onClick={(event) => event.stopPropagation()}>
          {canUpdate ? (
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => void restoreItem(item._id, "stock")}
                disabled={busy === `restore-${item._id}`}
                className="inline-flex h-9 items-center justify-center gap-2 rounded-md border border-[var(--border)] px-3 text-sm font-medium disabled:opacity-50"
              >
                <ArchiveRestore className="h-4 w-4" />
                Remettre en stock
              </button>
              {canPublish ? (
                <button
                  type="button"
                  onClick={() => void restoreItem(item._id, "en_ligne")}
                  disabled={busy === `restore-${item._id}`}
                  className="inline-flex h-9 items-center justify-center rounded-md bg-[var(--primary)] px-3 text-sm font-semibold text-white disabled:opacity-50"
                >
                  Remettre en ligne
                </button>
              ) : null}
            </div>
          ) : null}
        </td>
      ) : null}
    </tr>
  );

  const mobileArticleRow = (item: ListedItem) => (
    <article
      key={item._id}
      role="button"
      tabIndex={0}
      onClick={() => openArticleSheet(item)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openArticleSheet(item);
        }
      }}
      className="relative flex min-h-24 cursor-pointer items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-3 text-left transition hover:bg-[var(--muted)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/50"
      aria-label={`Ouvrir la fiche de ${item.title}`}
    >
      {canPublish ? (
        <label
          className="z-10 flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[var(--background)]"
          onClick={(event) => event.stopPropagation()}
        >
          <input
            type="checkbox"
            checked={selectedItemIds.has(item._id)}
            onChange={() => toggleItemSelection(item._id)}
            onKeyDown={(event) => event.stopPropagation()}
            className="h-4 w-4 accent-[var(--primary)]"
            aria-label={`Sélectionner ${item.title}`}
          />
        </label>
      ) : null}
      <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[var(--muted)]">
        {item.photoUrls[0] ? (
          <img src={item.thumbUrl ?? item.photoUrls[0]} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
        ) : (
          <Package className="h-5 w-5 text-[var(--muted-foreground)]" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-start justify-between gap-2">
          <span className="line-clamp-2 text-sm font-semibold">{item.title}</span>
          <span className="shrink-0 text-sm font-semibold">{item.price != null ? `${item.price.toFixed(2)} €` : "—"}</span>
        </span>
        <span className="mt-1 block truncate text-xs text-[var(--muted-foreground)]">
          {[item.brand, item.size, item.condition].filter(Boolean).join(" · ") || "—"}
        </span>
        <span className="mt-2 flex items-center gap-1.5">
          <StatusPill status={item.status} />
          <VintedFlag on={Boolean(item.vinted)} />
        </span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-[var(--muted-foreground)]" />
    </article>
  );

  const kanbanCard = (item: ListedItem) => (
    <article
      key={item._id}
      draggable
      onClick={() => openDetail(item, "demande")}
      onDragStart={(event) => {
        setDraggedId(item._id);
        event.dataTransfer.setData("text/plain", item._id);
      }}
      onDragEnd={() => {
        setDraggedId(null);
        setDropTarget(null);
      }}
      className="grid cursor-grab grid-cols-[56px_1fr] gap-2 rounded-md border border-[var(--border)] bg-[var(--background)] p-2 active:cursor-grabbing"
    >
      <img
        src={item.thumbUrl ?? item.photoUrls[0] ?? ""}
        alt=""
        loading="lazy"
        decoding="async"
        className="h-14 w-14 rounded-md bg-[var(--muted)] object-cover"
      />
      <div className="min-w-0">
        <div className="flex items-start justify-between gap-2">
          <h3 className="line-clamp-2 text-xs font-semibold leading-4">{item.title}</h3>
          <span className="shrink-0 text-xs font-semibold">{formatPrice(itemRevenue(item))}</span>
        </div>
        <div className="mt-1 truncate text-[11px] text-[var(--muted-foreground)]">
          {[item.brand, item.gender, item.size].filter(Boolean).join(" · ") || item.subcategory || item.category}
        </div>
        {canDelete ? (
          <div className="mt-2">
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                requestDelete(item);
              }}
              className="rounded border border-[var(--border)] px-2 py-1 text-[11px] font-medium text-red-600"
            >
              Supprimer
            </button>
          </div>
        ) : null}
      </div>
    </article>
  );

  if (access === undefined) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--background)] text-[var(--muted-foreground)]">
        <Loader2 className="h-5 w-5 animate-spin" />
      </div>
    );
  }

  if (!canRead) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--background)] p-6 text-[var(--foreground)]">
        <div className="w-full max-w-sm rounded-md border border-[var(--border)] bg-[var(--card)] p-6 text-center">
          <Logo theme={theme} />
          <h2 className="mt-4 text-lg font-semibold">Accès au CRM Klyd refusé</h2>
          <p className="mt-2 text-sm text-[var(--muted-foreground)]">
            Votre compte n’a pas les droits nécessaires pour accéder au stock Klyd. Contactez un
            administrateur pour obtenir un accès.
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => goTo("/boutique")}
              className="rounded-md bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-white"
            >
              Voir la boutique
            </button>
            <button type="button" onClick={() => goTo("/profil")} className="rounded-full">
              <KlydeUserAvatar />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen overflow-x-hidden bg-[var(--background)] text-[var(--foreground)]">
      <HelpButton />
      {recompressOpen ? (
        <PhotoRecompressModal onClose={() => setRecompressOpen(false)} />
      ) : null}
      {bundleOpen && selectedItems.length >= 2 ? (
        <BundleSaleDialog
          items={selectedItems}
          onClose={() => setBundleOpen(false)}
          onDone={() => { setBundleOpen(false); setSelectedItemIds(new Set()); }}
        />
      ) : null}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-56 flex-col border-r border-[var(--border)] bg-[var(--sidebar)] md:flex">
        <div className="flex items-center justify-between gap-2 p-4">
          <Logo theme={theme} />
          <AppSwitcher current="klyde" />
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto px-4">
          {navButton("stock", <Package className="h-4 w-4" />, "Stock")}
          {navButton("prolonges", <ArrowRight className="h-4 w-4" />, "Articles prolongés")}
          {navButton("suivi", <Kanban className="h-4 w-4" />, "Suivi")}
          {navButton("boutique", <ShoppingBag className="h-4 w-4" />, "Boutique")}
          {navButton("archives", <Archive className="h-4 w-4" />, "Archives")}
          {canReadVinted ? navButton("vinted", <Mail className="h-4 w-4" />, "Emails Vinted") : null}
          {canReadCustomers ? navButton("clients", <Users className="h-4 w-4" />, "Clients") : null}
          {canReadReports ? navButton("rapports", <BarChart3 className="h-4 w-4" />, "Rapports") : null}
        </nav>
        <div className="space-y-3 border-t border-[var(--border)] p-4">
          <button
            type="button"
            onClick={toggleTheme}
            className="flex w-full items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-sm font-medium transition-colors hover:border-[var(--primary)]/40 hover:bg-[var(--sidebar-active)]"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            {theme === "dark" ? "Mode clair" : "Mode sombre"}
          </button>
          <button
            type="button"
            onClick={() => goTo("/boutique")}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[var(--primary)] px-3 text-sm font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.99]"
          >
            <ShoppingBag className="h-4 w-4" />
            Voir la boutique
          </button>
          <button
            type="button"
            onClick={() => goTo("/profil")}
            className="flex w-full items-center gap-3 rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-left transition-colors hover:border-[var(--primary)]/40 hover:bg-[var(--sidebar-active)]"
          >
            <KlydeUserAvatar />
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">{user?.firstName ?? user?.fullName ?? user?.primaryEmailAddress?.emailAddress ?? "Mon profil"}</span>
            </span>
          </button>
        </div>
      </aside>

      <div className="min-w-0 flex-1 md:pl-56">
        <header className="flex min-h-16 flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-[var(--border)] bg-[var(--background)] px-3 py-3 md:flex-nowrap md:px-6">
          <div className="shrink-0 md:hidden">
            <Logo theme={theme} />
          </div>
          <h1 className="hidden text-lg font-semibold md:block">
            {activeTab === "stock" ? "Stock" : activeTab === "prolonges" ? "Articles prolongés" : activeTab === "boutique" ? "Boutique" : activeTab === "vinted" ? "Emails Vinted" : activeTab === "clients" ? "Clients" : activeTab === "rapports" ? "Rapports" : activeTab === "archives" ? "Archives" : "Suivi"}
          </h1>
          <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-2 sm:gap-3">
            {canUpdate && activeTab === "stock" ? (
              <button
                type="button"
                onClick={() => setRecompressOpen(true)}
                title="Recompresser les photos trop lourdes déjà en ligne"
                className="hidden rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-sm font-medium transition-colors hover:border-[var(--primary)]/40 hover:bg-[var(--muted)] lg:inline-flex lg:items-center lg:gap-2"
              >
                <ImageDown className="h-4 w-4" />
                Alléger les photos
              </button>
            ) : null}
            {canUpdate ? (
              <button
                type="button"
                onClick={() => void (vacation?.active ? endVacation({}) : startVacation({}))}
                title={
                  vacation?.active
                    ? "Reprendre : l'ancienneté des annonces recommence à courir et les alertes repartent."
                    : "Suspendre l'ancienneté des annonces Vinted et les alertes des 3 semaines."
                }
                className={cn(
                  "inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold transition",
                  vacation?.active
                    ? "border-amber-500/50 bg-amber-500/15 text-amber-700 dark:text-amber-300"
                    : "border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] hover:bg-[var(--muted)]",
                )}
              >
                {vacation?.active ? "Mode vacances actif" : "Mode vacances"}
              </button>
            ) : null}
            {canCreate ? (
              <button
                type="button"
                onClick={openNewArticle}
                className="rounded-lg bg-[var(--primary)] px-3 py-2 text-sm font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.99] sm:px-4"
              >
                Nouvel article
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => goTo("/boutique")}
              className="rounded-md border border-[var(--border)] px-3 py-2 text-sm font-semibold md:hidden"
            >
              Boutique
            </button>
            <div className="md:hidden">
              <AppSwitcher current="klyde" />
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-md border border-[var(--border)] p-2 md:hidden"
              aria-label={theme === "dark" ? "Mode clair" : "Mode sombre"}
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button type="button" onClick={() => goTo("/profil")} className="rounded-full md:hidden">
              <KlydeUserAvatar />
            </button>
          </div>
        </header>

        {/*
          Barre d'onglets mobile. Une grille à colonnes fixes tronquait les
          libellés dès qu'un onglet s'ajoutait (et laissait un trou quand un
          onglet était masqué par les droits) : on défile horizontalement, les
          libellés restent entiers quel que soit leur nombre.
        */}
        <div className="no-scrollbar flex overflow-x-auto border-b border-[var(--border)] md:hidden">
          {([
            ["stock", "Stock", true],
            ["suivi", "Suivi", true],
            ["prolonges", "Prolongés", true],
            ["boutique", "Boutique", true],
            ["vinted", "Emails Vinted", canReadVinted],
            ["clients", "Clients", canReadCustomers],
            ["rapports", "Rapports", canReadReports],
          ] as const)
            .filter(([, , visible]) => visible)
            .map(([tab, label]) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={cn(
                  "shrink-0 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-medium transition-colors",
                  activeTab === tab
                    ? "border-[var(--primary)] bg-[var(--muted)] text-[var(--primary)]"
                    : "border-transparent text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]",
                )}
              >
                {label}
              </button>
            ))}
        </div>

        <main className="p-3 sm:p-4 md:p-6">
          {/*
            L'onglet « Emails Vinted » porte ses propres filtres : ni la
            recherche d'article ni le bascule « En cours / Gagné » n'agissent
            sur son contenu.
          */}
          {activeTab === "vinted" || activeTab === "rapports" || activeTab === "clients" ? null : activeTab !== "suivi" && activeTab !== "boutique" ? (
            <div className="mb-6 space-y-4 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4">
              <div className="flex w-full items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--input)] px-3.5">
                <Search className="h-4 w-4 text-[var(--muted-foreground)]" />
                <input
                  className="h-11 min-w-0 flex-1 bg-transparent text-sm outline-none"
                  value={searchText}
                  onChange={(event) => setSearchText(event.target.value)}
                  placeholder="Rechercher par titre, référence…"
                />
              </div>
              <div>
                <p className="mb-2 text-sm font-medium text-[var(--muted-foreground)]">
                  Filtrer par catégorie
                </p>
                <MultiSelectChips
                  options={categories}
                  selected={selectedCategories}
                  onChange={setSelectedCategories}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {(() => {
                  const selectClass =
                    "h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--input)] px-3 text-sm outline-none focus:border-[var(--primary)]";
                  const filterStatuses: KlydeStatus[] = [
                    "stock",
                    "stock_b",
                    "en_ligne",
                    "en_cours_envoi",
                    "envoye",
                    "gagne",
                    "magasin",
                    "archive",
                  ];
                  return (
                    <>
                      <label className="grid gap-1.5">
                        <span className="text-xs font-medium text-[var(--muted-foreground)]">Emplacement</span>
                        <select value={selectedLocation} onChange={(e) => setSelectedLocation(e.target.value)} className={selectClass}>
                          <option value="">Tous</option>
                          {locationOptions.map((location) => (
                            <option key={location} value={location}>{location}</option>
                          ))}
                        </select>
                      </label>
                      <label className="grid gap-1.5">
                        <span className="text-xs font-medium text-[var(--muted-foreground)]">Statut</span>
                        <select value={selectedStatus} onChange={(e) => setSelectedStatus(e.target.value as "" | KlydeStatus)} className={selectClass}>
                          <option value="">Tous</option>
                          {filterStatuses.map((status) => (
                            <option key={status} value={status}>{statusLabel(status)}</option>
                          ))}
                        </select>
                      </label>
                      <label className="grid gap-1.5">
                        <span className="text-xs font-medium text-[var(--muted-foreground)]">Genre</span>
                        <select value={selectedGender} onChange={(e) => setSelectedGender(e.target.value)} className={selectClass}>
                          <option value="">Tous</option>
                          {genders.map((g) => (
                            <option key={g} value={g}>{g}</option>
                          ))}
                        </select>
                      </label>
                      <label className="grid gap-1.5">
                        <span className="text-xs font-medium text-[var(--muted-foreground)]">Taille</span>
                        <select value={selectedSize} onChange={(e) => setSelectedSize(e.target.value)} className={selectClass}>
                          <option value="">Toutes</option>
                          {sizes.map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </label>
                      <label className="grid gap-1.5">
                        <span className="text-xs font-medium text-[var(--muted-foreground)]">État</span>
                        <select value={selectedCondition} onChange={(e) => setSelectedCondition(e.target.value)} className={selectClass}>
                          <option value="">Tous</option>
                          {conditions.map((c) => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                        </select>
                      </label>
                      <label className="grid gap-1.5">
                        <span className="text-xs font-medium text-[var(--muted-foreground)]">Vinted</span>
                        <select value={selectedVinted} onChange={(e) => setSelectedVinted(e.target.value as "" | "yes" | "no")} className={selectClass}>
                          <option value="">Tous</option>
                          <option value="yes">Sur Vinted</option>
                          <option value="no">Pas sur Vinted</option>
                        </select>
                      </label>
                    </>
                  );
                })()}
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
                <div className="flex gap-1">
                  {([
                    ["", "Tous"],
                    ["klyd", "Klyd"],
                    ["mobifrip", "Mobifrip"],
                  ] as const).map(([value, label]) => (
                    <button key={label} type="button" onClick={() => setSelectedOutlet(value)} className={cn("rounded-lg px-3 py-2 text-sm font-semibold transition-colors", selectedOutlet === value ? "bg-[var(--primary)] text-white" : "text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]")}>{label}</button>
                  ))}
                </div>
                <div className="inline-flex rounded-lg border border-[var(--border)] p-1">
                  <button type="button" onClick={() => setStockView("list")} className={cn("rounded-md p-2", stockView === "list" && "bg-[var(--muted)]")} aria-label="Vue liste" title="Vue liste"><List className="h-4 w-4" /></button>
                  <button type="button" onClick={() => setStockView("grid")} className={cn("rounded-md p-2", stockView === "grid" && "bg-[var(--muted)]")} aria-label="Vue grille" title="Vue grille"><LayoutGrid className="h-4 w-4" /></button>
                </div>
              </div>
            </div>
          ) : (
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="flex w-full items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--input)] px-3.5 sm:max-w-md">
                <Search className="h-4 w-4 text-[var(--muted-foreground)]" />
                <input
                  className="h-10 min-w-0 flex-1 bg-transparent text-sm outline-none"
                  value={searchText}
                  onChange={(event) => setSearchText(event.target.value)}
                  placeholder="Rechercher un article"
                />
              </div>
              <div className="inline-flex w-fit rounded-md border border-[var(--border)] p-1">
                <button
                  type="button"
                  onClick={() => setTrackingTab("process")}
                  className={cn("rounded px-3 py-2 text-sm", trackingTab === "process" && "bg-[var(--muted)]")}
                >
                  En cours
                </button>
                <button
                  type="button"
                  onClick={() => setTrackingTab("gagne")}
                  className={cn("rounded px-3 py-2 text-sm", trackingTab === "gagne" && "bg-[var(--muted)]")}
                >
                  Gagné
                </button>
              </div>
            </div>
          )}

          {activeTab === "rapports" ? (
            <>
              <SalesReports
                canShare={canShareReports}
                canEnterStore={canEnterStoreRevenue}
                canDeleteStore={canDeleteStoreRevenue}
              />
              <PriceGuidePanel />
            </>
          ) : activeTab === "vinted" ? (
            <VintedMailbox canUpdate={canUpdateVinted} canManage={canManageVinted} />
          ) : activeTab === "clients" ? (
            <Customers
              canCreate={canCreateCustomers}
              canUpdate={canUpdateCustomers}
              canDelete={canDeleteCustomers}
            />
          ) : activeTab === "boutique" ? (
            <StorefrontSettings canManage={canPublish} />
          ) : (activeTab === "archives" ? archivedItems : items) === undefined ? (
            <div className="flex items-center gap-2 text-sm text-[var(--muted-foreground)]">
              <Loader2 className="h-4 w-4 animate-spin" />
              {activeTab === "archives" ? "Chargement des archives" : "Chargement du stock"}
            </div>
          ) : activeTab !== "suivi" ? (
            tabItems.length === 0 ? (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-8 text-center text-sm text-[var(--muted-foreground)]">
                {activeTab === "archives"
                  ? "Aucun article archivé. Un article mis de côté depuis le stock apparaît ici, prêt à repartir en stock ou en ligne."
                  : "Aucun article."}
              </div>
            ) : (
              <>
                {activeTab === "stock" ? (
                  <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--primary)]/20 bg-[var(--primary)]/5 px-4 py-3">
                      <span className="text-sm font-semibold">Poids estimé disponible</span>
                      <span className="text-lg font-black text-[var(--primary)]">{availableWeightKg.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} kg</span>
                    </div>
                    <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--primary)]/20 bg-[var(--primary)]/5 px-4 py-3">
                      <span className="text-sm font-semibold">{showSoldValue ? "Valeur au prix affiché" : "Valeur du stock"}</span>
                      <span className="text-lg font-black text-[var(--primary)]">{availableStockValue.toLocaleString("fr-FR", { style: "currency", currency: "EUR" })}</span>
                    </div>
                    <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-500/25 bg-emerald-500/5 px-4 py-3">
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold">
                          {showSoldValue ? "Réellement encaissé" : "Valeur du stock réel"}
                        </span>
                        {/* L'écart ne s'affiche qu'une fois un prix réel saisi :
                            sinon il vaut zéro et n'apprend rien. */}
                        {availableStockValue > 0 && soldDelta !== 0 ? (
                          <span className="block text-xs text-[var(--muted-foreground)]">
                            {soldDelta >= 0 ? "+" : "−"}
                            {Math.abs(soldDelta).toLocaleString("fr-FR", { style: "currency", currency: "EUR" })}
                            {" "}({Math.round((soldDelta / availableStockValue) * 100)} %) vs prix affiché
                          </span>
                        ) : null}
                      </span>
                      <span className="shrink-0 text-lg font-black text-emerald-600">{soldValue.toLocaleString("fr-FR", { style: "currency", currency: "EUR" })}</span>
                    </div>
                  </div>
                ) : null}
                {canPublish && selectedItems.length > 0 ? (
                  <div className="mb-4 rounded-2xl border border-[var(--primary)]/25 bg-[var(--primary)]/5 px-4 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-sm font-semibold text-[var(--foreground)]">
                        {selectedItems.length} article{selectedItems.length > 1 ? "s" : ""} sélectionné{selectedItems.length > 1 ? "s" : ""}
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedItemIds(new Set())}
                          disabled={Boolean(busy?.startsWith("bulk-"))}
                          className="rounded-lg px-3 py-2 text-sm font-medium text-[var(--muted-foreground)] hover:bg-[var(--muted)] disabled:opacity-50"
                        >
                          Désélectionner
                        </button>
                        <div ref={bulkActionsRef} className="relative">
                          <button
                            type="button"
                            onClick={() => setBulkActionsOpen((current) => !current)}
                            disabled={Boolean(busy?.startsWith("bulk-"))}
                            aria-haspopup="menu"
                            aria-expanded={bulkActionsOpen}
                            className="inline-flex items-center gap-2 rounded-lg bg-[var(--primary)] px-3 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {busy?.startsWith("bulk-") ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : null}
                            Actions
                            <ChevronDown className={cn("h-4 w-4 transition-transform", bulkActionsOpen && "rotate-180")} />
                          </button>
                          {bulkActionsOpen ? (
                            <div
                              role="menu"
                              className="absolute right-0 z-30 mt-2 w-64 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--card)] py-1 shadow-xl"
                            >
                              {canUpdate ? (
                                <>
                                  <p className="px-3 pb-1 pt-2 text-[10px] font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
                                    Statut des articles
                                  </p>
                                  {[
                                    ["Mettre en ligne sur Vinted", "en_ligne"],
                                    ["Marquer comme vendu", "en_cours_envoi"],
                                    ["Marquer comme expédié", "envoye"],
                                    ["Marquer comme gagné", "gagne"],
                                    ["Remettre en stock", "stock"],
                                  ].map(([label, status]) => (
                                    <button
                                      key={status}
                                      type="button"
                                      role="menuitem"
                                      onClick={() => void updateSelectedStatus(status as KlydeStatus, label)}
                                      className="block w-full px-3 py-2 text-left text-sm hover:bg-[var(--muted)]"
                                    >
                                      {label}
                                    </button>
                                  ))}
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => { setBulkActionsOpen(false); setBundleOpen(true); }}
                                    disabled={selectedItems.length < 2}
                                    title={selectedItems.length < 2 ? "Sélectionnez au moins 2 articles achetés ensemble" : undefined}
                                    className="block w-full px-3 py-2 text-left text-sm font-semibold text-[var(--primary)] hover:bg-[var(--muted)] disabled:cursor-not-allowed disabled:opacity-40"
                                  >
                                    Même vente (un seul panier)…
                                  </button>
                                  <div className="my-1 border-t border-[var(--border)]" />
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => void runBulkAction("shop", "Mettre en magasin", selectedItems, (item) => moveToShop({ id: item._id }))}
                                    className="block w-full px-3 py-2 text-left text-sm hover:bg-[var(--muted)]"
                                  >
                                    Mettre en magasin
                                  </button>
                                </>
                              ) : null}
                              <p className="border-t border-[var(--border)] px-3 pb-1 pt-2 text-[10px] font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
                                Boutique
                              </p>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => void publishSelectedOnBoutique(true)}
                                disabled={selectedItems.every((item) => item.publishedOnBoutique)}
                                className="block w-full px-3 py-2 text-left text-sm hover:bg-[var(--muted)] disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                Publier sur la boutique
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => void publishSelectedOnBoutique(false)}
                                disabled={selectedItems.every((item) => !item.publishedOnBoutique)}
                                className="block w-full px-3 py-2 text-left text-sm hover:bg-[var(--muted)] disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                Retirer de la boutique
                              </button>
                              {canUpdate ? (
                                <>
                                  <div className="my-1 border-t border-[var(--border)]" />
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => void runBulkAction("archive", "Archiver", selectedItems, (item) => setArchived({ id: item._id, archived: true }))}
                                    className="block w-full px-3 py-2 text-left text-sm font-medium text-red-600 hover:bg-red-500/10"
                                  >
                                    Archiver
                                  </button>
                                </>
                              ) : null}
                            </div>
                          ) : null}
                        </div>
                      </div>
                    </div>
                    {error ? (
                      <p role="alert" className="mt-3 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
                        {error}
                      </p>
                    ) : null}
                  </div>
                ) : null}
                {stockView === "grid" ? (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
                    {tabItems.map((item) => articleCard(item))}
                  </div>
                ) : <>
                  <div className="grid gap-2 md:hidden">
                    {tabItems.map((item) => mobileArticleRow(item))}
                  </div>
                  <div className="hidden overflow-x-auto rounded-2xl border border-[var(--border)] md:block">
                  <table className="min-w-[700px] w-full text-sm">
                    <thead className="bg-[var(--card)] text-[var(--muted-foreground)]">
                      <tr>
                        {canPublish ? (
                          <th className="w-12 px-4 py-3 text-left font-medium">
                            <input
                              type="checkbox"
                              checked={tabItems.length > 0 && tabItems.every((item) => selectedItemIds.has(item._id))}
                              onChange={toggleVisibleItemSelection}
                              className="h-4 w-4 accent-[var(--primary)]"
                              aria-label="Sélectionner tous les articles visibles"
                            />
                          </th>
                        ) : null}
                        <th className="px-4 py-3 text-left font-medium">Article</th>
                        <th className="px-4 py-3 text-left font-medium">Référence</th>
                        <th className="px-4 py-3 text-left font-medium">Catégorie</th>
                        <th className="px-4 py-3 text-left font-medium">Emplacement</th>
                        <th className="px-4 py-3 text-left font-medium">Prix</th>
                        <th className="px-4 py-3 text-left font-medium">Prix réel</th>
                        <th className="px-4 py-3 text-left font-medium">Statut</th>
                        {activeTab === "archives" ? (
                          <th className="px-4 py-3 text-right font-medium">Actions</th>
                        ) : null}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {tabItems.map((item) => articleRow(item))}
                    </tbody>
                  </table>
                  </div>
                </>}
              </>
            )
          ) : trackingTab === "gagne" ? (
            wonItems.length === 0 ? (
              <div className="rounded-md border border-[var(--border)] bg-[var(--card)] p-8 text-sm text-[var(--muted-foreground)]">
                Aucun article gagné.
              </div>
            ) : (
              <>
              <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-[var(--primary)]/20 bg-[var(--primary)]/5 px-4 py-3">
                <span className="text-sm font-semibold">Chiffre d'affaires réalisé</span>
                <span className="text-lg font-black text-[var(--primary)]">{formatRevenue(columnRevenue(wonItems))}</span>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                {wonItems.map((item) => (
                  <div key={item._id} className="grid gap-2">
                    {articleCard(item, false, "demande")}
                    {canUpdate ? (
                      <div className="grid gap-2">
                        <button
                          type="button"
                          onClick={() => void moveItem(item._id, "envoye")}
                          className="inline-flex h-9 items-center justify-center gap-2 rounded-md border border-[var(--border)] bg-[var(--card)] text-sm font-semibold text-[var(--foreground)]"
                        >
                          <ArrowLeft className="h-4 w-4" />
                          Annuler « gagné »
                        </button>
                        {/* Un retour se constate ici, sur la vente gagnée :
                            l'ouvrir depuis la fiche seule le rendait introuvable. */}
                        <button
                          type="button"
                          onClick={() => openArticleSheet(item)}
                          className={cn(
                            "inline-flex h-9 items-center justify-center gap-2 rounded-md border text-sm font-semibold",
                            item.returnKind
                              ? "border-rose-500/50 bg-rose-500/10 text-rose-700 dark:text-rose-300"
                              : "border-[var(--border)] bg-[var(--card)] text-[var(--foreground)]",
                          )}
                        >
                          {item.returnKind ? RETURN_LABELS[item.returnKind] : "Retour ou remboursement"}
                        </button>
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
              </>
            )
          ) : (
            <div className="grid gap-4 lg:grid-cols-3">
              {processColumns.map((column) => {
                const columnItems = processItems.filter((item) => itemStatus(item) === column.status);
                return (
                  <section
                    key={column.status}
                    onDragEnter={(event) => {
                      event.preventDefault();
                      if (draggedId) setDropTarget(column.status);
                    }}
                    onDragOver={(event) => {
                      event.preventDefault();
                      if (draggedId && dropTarget !== column.status) {
                        setDropTarget(column.status);
                      }
                    }}
                    onDragLeave={(event) => {
                      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                        setDropTarget((current) => (current === column.status ? null : current));
                      }
                    }}
                    onDrop={(event) => handleDrop(event, column.status)}
                    className={cn(
                      "min-h-72 rounded-md border bg-[var(--card)]",
                      dropTarget === column.status
                        ? "border-[var(--primary)]"
                        : "border-[var(--border)]",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] px-3 py-3">
                      <h2 className="text-sm font-semibold">{column.label}</h2>
                      <div className="flex items-center gap-1.5">
                        <span className="rounded-md bg-[var(--primary)]/10 px-2 py-1 text-xs font-semibold text-[var(--primary)]">
                          {formatRevenue(columnRevenue(columnItems))}
                        </span>
                        <span className="rounded-md bg-[var(--muted)] px-2 py-1 text-xs">
                          {columnItems.length}
                        </span>
                      </div>
                    </div>
                    <div className="grid gap-2 p-2">
                      {dropTarget === column.status ? (
                        <div className="rounded-md border border-dashed border-[var(--primary)] bg-[var(--muted)] px-3 py-2 text-center text-xs font-semibold text-[var(--primary)]">
                          Relâchez
                        </div>
                      ) : null}
                      {columnItems.length === 0 ? (
                        <div className="rounded-md border border-dashed border-[var(--border)] p-4 text-sm text-[var(--muted-foreground)]">
                          Glisse un article ici.
                        </div>
                      ) : (
                        columnItems.map((item) => (
                          <div key={item._id} className="grid gap-2">
                            {kanbanCard(item)}
                            {column.status === "envoye" ? (
                              <button
                                type="button"
                                onClick={() => void moveItem(item._id, "gagne")}
                                className="inline-flex h-9 items-center justify-center gap-2 rounded-md bg-[var(--primary)] text-sm font-semibold text-white"
                              >
                                <Trophy className="h-4 w-4" />
                                Marquer gagné
                              </button>
                            ) : null}
                          </div>
                        ))
                      )}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </main>
      </div>

      {detailItem ? (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/30 p-3">
          <section className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-md border border-[var(--border)] bg-[var(--card)]">
            <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] px-4 py-3">
              <div>
                <h2 className="font-semibold">Fiche demande</h2>
                <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                  {statusLabel(detailItem.status)}
                </p>
              </div>
              <button
                type="button"
                onClick={closeDetail}
                className="rounded-md border border-[var(--border)] p-2"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-4 p-4 md:grid-cols-[220px_1fr]">
              <img
                src={detailItem.thumbUrl ?? detailItem.photoUrls[0] ?? ""}
                alt=""
                className="aspect-square w-full rounded-md bg-[var(--muted)] object-cover"
              />
              <div className="grid gap-4">
                <div>
                  <h3 className="text-xl font-semibold">{detailItem.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-[var(--muted-foreground)]">
                    {detailItem.description}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 text-sm md:grid-cols-3">
                  {[
                    [
                      ["en_cours_envoi", "envoye", "gagne"].includes(itemStatus(detailItem))
                        ? "Prix de vente réel"
                        : "Prix affiché",
                      formatPrice(itemRevenue(detailItem)),
                    ],
                    ["Marque", detailItem.brand ?? "-"],
                    ["Taille", detailItem.size ?? "-"],
                    ["État", detailItem.condition],
                    ["Genre", detailItem.gender ?? "-"],
                    ["Catégorie", detailItem.category],
                    ["Sous-catégorie", detailItem.subcategory ?? "-"],
                    ["Sous-sous-catégorie", detailItem.subsubcategory ?? "-"],
                    ["Poids estimé", `${(detailItem.weightKg ?? klydeAverageWeightKg(detailItem.category, detailItem.subcategory, detailItem.subsubcategory)).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} kg`],
                    ["Couleur", detailItem.color ?? "-"],
                    ["Matière", detailItem.material ?? "-"],
                    ["Référence", detailItem.sku ?? "-"],
                    ["Vinted", detailItem.vinted ? "Oui" : "Non"],
                    ["Quantité", String(detailItem.quantity)],
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-md border border-[var(--border)] p-3">
                      <div className="text-xs text-[var(--muted-foreground)]">{label}</div>
                      <div className="mt-1 font-medium">{value}</div>
                    </div>
                  ))}
                </div>

                <div className="grid gap-2 rounded-md border border-[var(--border)] p-3">
                  <label className="text-sm font-medium" htmlFor="won-item-views">
                    Vues au moment de la vente
                  </label>
                  {canUpdate ? (
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <div className="flex min-w-0 flex-1 items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--input)] px-3 focus-within:border-[var(--primary)]">
                        <input
                          id="won-item-views"
                          className="h-10 min-w-0 flex-1 bg-transparent text-base font-semibold text-[var(--foreground)] outline-none"
                          type="number"
                          inputMode="numeric"
                          min="0"
                          step="1"
                          value={viewsAtSaleDraft}
                          onChange={(event) => setViewsAtSaleDraft(event.target.value)}
                          placeholder="Ex. 102"
                        />
                        <span className="text-sm font-semibold text-[var(--muted-foreground)]">vues</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => void saveViewsAtSale()}
                        disabled={busy === "views-at-sale"}
                        className="h-10 rounded-md bg-[var(--primary)] px-4 text-sm font-semibold text-white disabled:opacity-50"
                      >
                        {busy === "views-at-sale" ? "Enregistrement…" : "Enregistrer"}
                      </button>
                    </div>
                  ) : (
                    <p className="font-medium">
                      {detailItem.viewsAtSale != null ? `${detailItem.viewsAtSale.toLocaleString("fr-FR")} vues` : "Non renseigné"}
                    </p>
                  )}
                  <p className="text-xs text-[var(--muted-foreground)]">
                    Ce champ reste modifiable après le passage de l'article dans « Gagné ».
                  </p>
                </div>

                <div className="grid gap-2">
                  <label className="text-sm font-medium" htmlFor="tracking-notes">
                    Notes de suivi
                  </label>
                  <textarea
                    id="tracking-notes"
                    value={trackingNoteDraft}
                    onChange={(event) => setTrackingNoteDraft(event.target.value)}
                    className="min-h-32 w-full rounded-md border border-[var(--border)] bg-[var(--input)] px-3 py-2 text-sm outline-none focus:border-[var(--primary)]"
                    placeholder="Ajouter une note, un retour client, un numéro de suivi..."
                  />
                  <button
                    type="button"
                    onClick={() => void saveTrackingNotes()}
                    disabled={busy === "notes"}
                    className="h-10 rounded-md bg-[var(--primary)] px-4 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    {busy === "notes" ? "Enregistrement..." : "Enregistrer les notes"}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-col-reverse gap-2 border-t border-[var(--border)] px-4 py-3 sm:flex-row sm:justify-end">
              {canUpdate ? (
                detailItem.archivedAt ? (
                  <button
                    type="button"
                    onClick={() => void restoreItem(detailItem._id, "stock")}
                    disabled={busy === `restore-${detailItem._id}`}
                    className="inline-flex items-center justify-center gap-2 rounded-md border border-[var(--border)] px-4 py-2 text-sm font-medium disabled:opacity-50"
                  >
                    <ArchiveRestore className="h-4 w-4" />
                    Remettre en stock
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void archiveItem(detailItem._id)}
                    disabled={busy === `archive-${detailItem._id}`}
                    className="inline-flex items-center justify-center gap-2 rounded-md border border-[var(--border)] px-4 py-2 text-sm font-medium disabled:opacity-50"
                  >
                    <Archive className="h-4 w-4" />
                    Archiver
                  </button>
                )
              ) : null}
              {canDelete ? (
                <button
                  type="button"
                  onClick={() => requestDelete(detailItem)}
                  className="rounded-md border border-[var(--border)] px-4 py-2 text-sm font-medium text-red-600"
                >
                  Supprimer
                </button>
              ) : null}
            </div>
          </section>
        </div>
      ) : null}

      {articleSheetOpen ? (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-[var(--background)]">
          {/* Barre supérieure : retour, statut, enregistrement en place. */}
          <div className="sticky top-0 z-10 border-b border-[var(--border)] bg-[var(--background)]/90 backdrop-blur">
            <div className="mx-auto flex min-h-16 w-full max-w-6xl items-center gap-3 px-4 py-3 sm:px-6">
              <button
                type="button"
                onClick={closeArticleSheet}
                className="rounded-full border border-[var(--border)] p-2 transition hover:bg-[var(--muted)]"
                aria-label="Retour au stock"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="truncate text-xl font-bold tracking-tight sm:text-2xl">{form.title || "Nouvel article"}</h1>
                  {sheetItem ? <StatusPill status={sheetItem.status} /> : null}
                  {sheetItem && workflowIndex(sheetItem.status) >= workflowIndex("en_ligne") ? <VintedBadge /> : null}
                </div>
                <p className="truncate text-xs text-[var(--muted-foreground)]">
                  {form.sku ? `Réf. ${form.sku}` : "Référence en attente"}
                </p>
              </div>
              {canDelete && sheetItem ? (
                <button
                  type="button"
                  onClick={() => requestDelete(sheetItem)}
                  className="hidden rounded-full border border-[var(--border)] p-2.5 text-red-600 transition hover:bg-red-50 sm:inline-flex"
                  aria-label="Supprimer l’article"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => void saveArticleSheet()}
                disabled={!canUpdate || busy === "save"}
                className={cn(
                  "inline-flex h-10 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold text-white transition disabled:opacity-50",
                  justSaved ? "bg-emerald-600" : "bg-[var(--primary)]",
                )}
              >
                {busy === "save" ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Enregistrement…
                  </>
                ) : justSaved ? (
                  <>
                    <Check className="h-4 w-4" />
                    Enregistré
                  </>
                ) : (
                  "Enregistrer"
                )}
              </button>
            </div>
          </div>

          <div className="mx-auto grid w-full max-w-6xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:items-start">
            {/* Colonne photos : grande image + miniatures, style boutique. */}
            <div className="grid gap-3 lg:sticky lg:top-24">
              <div className="relative overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--muted)]">
                {form.previewUrls.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setEditingPhotoIndex(Math.min(activePhotoIndex, form.previewUrls.length - 1))}
                    className="group block aspect-square w-full"
                    aria-label="Modifier la photo"
                  >
                    <img
                      src={form.previewUrls[Math.min(activePhotoIndex, form.previewUrls.length - 1)]}
                      alt={form.title}
                      className="h-full w-full object-cover"
                    />
                    <span className="pointer-events-none absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-black/60 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-white opacity-0 transition group-hover:opacity-100">
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                      Modifier
                    </span>
                  </button>
                ) : (
                  <div className="flex aspect-square w-full items-center justify-center text-[var(--muted-foreground)]">
                    <Package className="h-10 w-10" />
                  </div>
                )}
                {form.previewUrls.length > 0 ? (
                  <div className="absolute right-3 top-3 flex gap-2">
                    <button type="button" onClick={() => void downloadPhotoPack()} disabled={busy === "photo-pack"} className="inline-flex items-center gap-1.5 rounded-full bg-[var(--primary)] px-3 py-1.5 text-xs font-semibold text-white transition hover:brightness-110 disabled:opacity-60" aria-label="Télécharger le pack de photos">
                      {busy === "photo-pack" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />} Pack photos
                    </button>
                    <button type="button" onClick={() => { const idx = Math.min(activePhotoIndex, form.previewUrls.length - 1); void downloadImage(form.previewUrls[idx], idx); }} className="inline-flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-black/75" aria-label="Télécharger la photo">
                      <Download className="h-3.5 w-3.5" /> Photo
                    </button>
                  </div>
                ) : null}
              </div>

              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                {form.previewUrls.map((url, index) => (
                  <div
                    key={`${url}-${index}`}
                    draggable
                    onDragStart={(event) => {
                      setPhotoDragIndex(index);
                      event.dataTransfer.effectAllowed = "move";
                    }}
                    onDragOver={(event) => {
                      if (photoDragIndex === null) return;
                      event.preventDefault();
                      setPhotoDropIndex(index);
                    }}
                    onDrop={(event) => {
                      event.preventDefault();
                      if (photoDragIndex !== null) reorderPhotos(photoDragIndex, index);
                      setPhotoDragIndex(null);
                      setPhotoDropIndex(null);
                    }}
                    onDragEnd={() => {
                      setPhotoDragIndex(null);
                      setPhotoDropIndex(null);
                    }}
                    className={cn(
                      "group relative cursor-grab active:cursor-grabbing",
                      photoDragIndex === index && "opacity-40",
                      photoDropIndex === index && photoDragIndex !== index && "ring-2 ring-[var(--primary)] rounded-xl",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setActivePhotoIndex(index)}
                      className={cn(
                        "block w-full overflow-hidden rounded-xl border-2 transition",
                        index === activePhotoIndex
                          ? "border-[var(--primary)]"
                          : "border-transparent hover:border-[var(--border)]",
                      )}
                      aria-label={`Voir la photo ${index + 1}`}
                    >
                      <img src={url} alt="" className="aspect-square w-full object-cover" />
                    </button>
                    {index === 0 ? (
                      <span className="pointer-events-none absolute inset-x-1 bottom-1 flex items-center justify-center gap-1 rounded-md bg-[var(--primary)] py-0.5 text-[9px] font-bold uppercase tracking-wide text-white">
                        <Star className="h-2.5 w-2.5 fill-current" />
                        Couverture
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setCoverPhoto(index)}
                        className="absolute left-1 top-1 rounded-full bg-black/70 p-1 text-white opacity-0 transition group-hover:opacity-100"
                        aria-label="Définir comme couverture"
                        title="Définir comme couverture"
                      >
                        <Star className="h-3 w-3" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        removePhoto(index);
                        setActivePhotoIndex((current) => (current >= index && current > 0 ? current - 1 : current));
                      }}
                      className="absolute right-1 top-1 rounded-full bg-black/70 p-1 text-white opacity-0 transition group-hover:opacity-100"
                      aria-label="Supprimer la photo"
                    >
                      <X className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingPhotoIndex(index)}
                      className="absolute inset-x-1 bottom-1 flex items-center justify-center gap-1 rounded-md bg-black/70 py-1 text-[9px] font-semibold uppercase tracking-wide text-white opacity-0 transition group-hover:opacity-100"
                      aria-label="Recadrer ou ajuster la photo"
                      title="Recadrer ou ajuster"
                    >
                      <Crop className="h-3 w-3" />
                      Recadrer
                    </button>
                  </div>
                ))}
                <label className="flex aspect-square cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border)] bg-[var(--card)] text-center text-[var(--muted-foreground)] transition hover:bg-[var(--muted)]">
                  {busy === "upload" ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <ImagePlus className="h-5 w-5" />
                  )}
                  <span className="mt-1 text-[10px] font-semibold">Importer</span>
                  <input
                    className="sr-only"
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(event) => void handleFiles(event.target.files)}
                  />
                </label>
                <label className="flex aspect-square cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border)] bg-[var(--card)] text-center text-[var(--muted-foreground)] transition hover:bg-[var(--muted)] sm:hidden">
                  <Camera className="h-5 w-5" />
                  <span className="mt-1 text-[10px] font-semibold">Photo</span>
                  <input
                    className="sr-only"
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={(event) => void handleFiles(event.target.files)}
                  />
                </label>
              </div>

              <div className="grid gap-2 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-3">
                <p className="text-sm text-[var(--muted-foreground)]">
                  Générez l’annonce à partir des photos ajoutées. Les champs restent modifiables ensuite.
                </p>
                <button
                  type="button"
                  onClick={() => void runAnalysis()}
                  disabled={Boolean(busy) || form.photos.length === 0 || !canAnalyze}
                  title={canAnalyze ? undefined : "Droit de génération d’annonce requis"}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-[var(--primary)] px-3 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {busy === "analysis" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                  {busy === "analysis" ? "Génération..." : "Générer l’annonce depuis les photos"}
                </button>
              </div>
            </div>

            {/* Colonne détails : tous les champs directement modifiables. */}
            <div className="grid gap-5">
              {error ? (
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {error}
                </div>
              ) : null}

              {sheetItem ? (() => {
                const current = workflowIndex(sheetItem.status);
                const steps = [
                  { status: "stock", label: "Article en stock", detail: "Fiche article et photos enregistrées." },
                  { status: "en_ligne", label: "Mis en ligne sur Vinted", detail: sheetItem.vintedAt ? `En ligne depuis ${vintedDaysOnline(sheetItem.vintedAt, vacationPeriods)} jour${vintedDaysOnline(sheetItem.vintedAt, vacationPeriods) === 1 ? "" : "s"}.${vacation?.active ? " Horloge arrêtée (mode vacances)." : ""}` : "Prix affiché et case Vinted requis." },
                  { status: "en_cours_envoi", label: "Vendu", detail: "Renseignez le prix réel et le nombre de vues de l'annonce." },
                  { status: "envoye", label: "Expédié", detail: "Numéro de suivi ou note d'expédition requis." },
                  { status: "gagne", label: "Acheteur a accepté l'article", detail: "Vente définitivement gagnée." },
                ] as const;
                return (
                  <section className="grid gap-3 rounded-3xl border border-[var(--border)] bg-[var(--card)] p-5">
                    <div>
                      <h3 className="text-sm font-semibold">Avancement de la vente</h3>
                      <p className="mt-1 text-xs text-[var(--muted-foreground)]">Chaque étape est sauvegardée et contrôlée avant validation.</p>
                    </div>
                    <BundleSaleNotice item={sheetItem} siblings={sheetItem.saleBundleId ? allItems.filter((other) => other.saleBundleId === sheetItem.saleBundleId) : []} canUpdate={canUpdate} />
                    {sheetItem.status === "stock_b" ? (
                      <p className="rounded-md bg-orange-50 px-3 py-2 text-sm text-orange-800">Cet article est dans le Stock B : il ne suit pas le parcours de vente en ligne.</p>
                    ) : sheetItem.status === "magasin" ? (
                      <div className="grid gap-3">
                        <p className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-800">
                          Cet article est remis en vente à la boutique : il est retiré de Vinted et ne suit plus le parcours en ligne.
                        </p>
                        <button
                          type="button"
                          onClick={() => void returnToWorkflowStep("stock")}
                          disabled={!canUpdate || busy === "workflow"}
                          className="justify-self-start rounded-md border border-[var(--border)] px-3 py-2 text-xs font-semibold text-[var(--foreground)] disabled:opacity-50"
                        >
                          Remettre en stock
                        </button>
                      </div>
                    ) : steps.map((step, index) => {
                      const done = current >= index;
                      const next = current + 1 === index;
                      const target = step.status as Exclude<KlydeStatus, "stock" | "stock_b" | "archive">;
                      return (
                        <div key={step.status} className={cn("rounded-xl border p-3", done ? "border-emerald-500/40 bg-emerald-500/10" : "border-[var(--border)] bg-[var(--background)]")}>
                          <div className="flex items-start gap-3">
                            <span className={cn("mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold", done ? "bg-emerald-600 text-white" : "bg-[var(--muted)] text-[var(--muted-foreground)]")}>{done ? <Check className="h-4 w-4" /> : index + 1}</span>
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold text-[var(--foreground)]">{step.label}</p>
                              <p className="mt-0.5 text-xs text-[var(--muted-foreground)]">{step.detail}</p>
                            </div>
                            {next && index > 0 ? (
                              <button type="button" onClick={() => void advanceArticleWorkflow(target)} disabled={!canUpdate || busy === "workflow"} className="shrink-0 rounded-md bg-[var(--primary)] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">
                                {busy === "workflow" ? "Validation…" : "Valider"}
                              </button>
                            ) : null}
                            {done && index === current && index > 0 ? (
                              <button type="button" onClick={() => void returnToWorkflowStep(steps[index - 1].status)} disabled={!canUpdate || busy === "workflow"} className="shrink-0 rounded-md border border-[var(--border)] px-3 py-2 text-xs font-semibold text-[var(--foreground)] disabled:opacity-50">
                                Décocher
                              </button>
                            ) : null}
                          </div>
                          {step.status === "en_cours_envoi" && next ? (
                            <div className="mt-3 grid gap-3 pl-9 sm:grid-cols-2">
                              <label className="grid gap-1.5 text-xs font-medium text-[var(--muted-foreground)]">
                                Prix de vente réel
                                <div className="flex items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--input)] px-3 focus-within:border-[var(--primary)]">
                                  <input className="h-10 w-full bg-transparent text-base font-semibold text-[var(--foreground)] outline-none" inputMode="decimal" value={form.actualSalePrice} onChange={(event) => update("actualSalePrice", event.target.value)} placeholder="Prix encaissé" />
                                  <span className="font-semibold text-[var(--muted-foreground)]">€</span>
                                </div>
                              </label>
                              <label className="grid gap-1.5 text-xs font-medium text-[var(--muted-foreground)]">
                                Vues au moment de la vente
                                <div className="flex items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--input)] px-3 focus-within:border-[var(--primary)]">
                                  <input className="h-10 w-full bg-transparent text-base font-semibold text-[var(--foreground)] outline-none" type="number" inputMode="numeric" min="0" step="1" value={form.viewsAtSale} onChange={(event) => update("viewsAtSale", event.target.value)} placeholder="Ex. 102" />
                                  <span className="font-semibold text-[var(--muted-foreground)]">vues</span>
                                </div>
                              </label>
                              <label className="grid gap-1.5 text-xs font-medium text-[var(--muted-foreground)]">
                                Date de vente
                                <input className="h-10 rounded-md border border-[var(--border)] bg-[var(--input)] px-3 text-base font-semibold text-[var(--foreground)] outline-none focus:border-[var(--primary)]" type="date" max={parisDay(Date.now())} value={form.saleDate || parisDay(Date.now())} onChange={(event) => update("saleDate", event.target.value)} />
                              </label>
                            </div>
                          ) : null}
                          {step.status === "envoye" && next ? (
                            <label className="mt-3 grid gap-1.5 pl-9 text-xs font-medium text-[var(--muted-foreground)]">
                              Numéro de suivi ou note d'expédition
                              <input className={inputClass()} value={shipmentNote} onChange={(event) => setShipmentNote(event.target.value)} placeholder="Ex. Colissimo 8A…" />
                            </label>
                          ) : null}
                        </div>
                      );
                    })}
                    {/* Sortie du parcours : un invendu repart en rayon plutôt que
                        de rester bloqué « en ligne » indéfiniment. */}
                    {sheetItem.status !== "stock_b" &&
                    sheetItem.status !== "magasin" &&
                    workflowIndex(sheetItem.status) < 2 ? (
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-[var(--border)] p-3">
                        <div>
                          <p className="text-sm font-semibold text-[var(--foreground)]">Remise en vente en magasin</p>
                          <p className="mt-0.5 text-xs text-[var(--muted-foreground)]">
                            L'article sort du parcours Vinted et repart en rayon à la boutique.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void sendArticleToShop()}
                          disabled={!canUpdate || busy === "workflow"}
                          className="shrink-0 rounded-md border border-[var(--border)] px-3 py-2 text-xs font-semibold text-[var(--foreground)] disabled:opacity-50"
                        >
                          {busy === "workflow" ? "Enregistrement…" : "Remettre en magasin"}
                        </button>
                      </div>
                    ) : null}

                    {/* Vente annulée : l'article revient, ou l'acheteur est
                        remboursé. Dans les trois cas la vente sort du chiffre
                        d'affaires ; seul change ce qu'elle nous laisse à payer. */}
                    {workflowIndex(itemStatus(sheetItem)) >= 2 || sheetItem.returnKind ? (
                      sheetItem.returnKind ? (
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-rose-700 dark:text-rose-300">
                              {RETURN_LABELS[sheetItem.returnKind]}
                            </p>
                            <p className="mt-0.5 text-xs text-[var(--muted-foreground)]">
                              {sheetItem.returnKind === "retour_client"
                                ? "Retour à la charge de l'acheteur : ni gain ni perte."
                                : `${euroAmount(sheetItem.returnAmount)} à notre charge.`}
                              {sheetItem.returnNote ? ` · ${sheetItem.returnNote}` : ""}
                            </p>
                            <p className="mt-0.5 text-xs text-[var(--muted-foreground)]">
                              Cette vente ne compte plus dans le chiffre d'affaires.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void cancelReturn()}
                            disabled={!canUpdate || busy === "workflow"}
                            className="shrink-0 rounded-md border border-[var(--border)] px-3 py-2 text-xs font-semibold text-[var(--foreground)] disabled:opacity-50"
                          >
                            Annuler le retour
                          </button>
                        </div>
                      ) : (
                        <div className="grid gap-3 rounded-xl border border-dashed border-[var(--border)] p-3">
                          <div>
                            <p className="text-sm font-semibold text-[var(--foreground)]">Retour ou remboursement</p>
                            <p className="mt-0.5 text-xs text-[var(--muted-foreground)]">
                              La vente sortira du chiffre d'affaires. Indiquez la somme qui reste à votre
                              charge — inutile si l'acheteur paie lui-même son retour.
                            </p>
                          </div>
                          <div className="grid gap-3 sm:grid-cols-2">
                            <label className="grid gap-1.5 text-xs font-medium text-[var(--muted-foreground)]">
                              Somme à votre charge
                              <div className="flex items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--input)] px-3 focus-within:border-[var(--primary)]">
                                <input
                                  className="h-10 w-full bg-transparent text-base font-semibold text-[var(--foreground)] outline-none"
                                  inputMode="decimal"
                                  value={returnAmount}
                                  onChange={(event) => setReturnAmount(event.target.value)}
                                  placeholder="Frais de port, ou somme remboursée"
                                />
                                <span className="font-semibold text-[var(--muted-foreground)]">€</span>
                              </div>
                            </label>
                            <label className="grid gap-1.5 text-xs font-medium text-[var(--muted-foreground)]">
                              Motif (facultatif)
                              <input
                                className={inputClass()}
                                value={returnNote}
                                onChange={(event) => setReturnNote(event.target.value)}
                                placeholder="Ex. taille non conforme"
                              />
                            </label>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {RETURN_CHOICES.map((choice) => (
                              <button
                                key={choice.kind}
                                type="button"
                                onClick={() => void recordReturn(choice.kind)}
                                disabled={!canUpdate || busy === "workflow"}
                                title={choice.hint}
                                className="rounded-md border border-[var(--border)] px-3 py-2 text-xs font-semibold text-[var(--foreground)] disabled:opacity-50 hover:border-rose-500/60"
                              >
                                {choice.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )
                    ) : null}
                  </section>
                );
              })() : null}

              <div className="grid gap-4 rounded-3xl border border-[var(--border)] bg-[var(--card)] p-5">
                <label className="grid gap-1.5">
                  <span className="text-xs font-medium text-[var(--muted-foreground)]">Titre</span>
                  <input
                    className="w-full rounded-md border border-[var(--border)] bg-[var(--input)] px-3 py-2.5 text-lg font-semibold outline-none focus:border-[var(--primary)]"
                    value={form.title}
                    onChange={(event) => update("title", event.target.value)}
                    placeholder="Titre de l’article"
                  />
                </label>
                <label className="grid gap-1.5">
                  <span className="text-xs font-medium text-[var(--muted-foreground)]">Prix affiché</span>
                  <div className="flex items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--input)] px-3 focus-within:border-[var(--primary)]">
                    <input
                      className="h-12 w-full bg-transparent text-2xl font-bold outline-none"
                      inputMode="decimal"
                      value={form.price}
                      onChange={(event) => update("price", event.target.value)}
                      placeholder="0"
                    />
                    <span className="text-xl font-semibold text-[var(--muted-foreground)]">€</span>
                  </div>
                </label>
                <PriceGuideHint category={form.category} subcategory={form.subcategory} subsubcategory={form.subsubcategory} material={form.material} condition={form.condition} excludeId={editingId ?? undefined} onApply={(price) => update("price", String(price))} />
                <label className="grid gap-1.5">
                  <span className="text-xs font-medium text-[var(--muted-foreground)]">Prix de vente réel</span>
                  <div className="flex items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--input)] px-3 focus-within:border-[var(--primary)]">
                    <input className="h-12 w-full bg-transparent text-2xl font-bold outline-none" inputMode="decimal" value={form.actualSalePrice} onChange={(event) => update("actualSalePrice", event.target.value)} placeholder="Prix encaissé" />
                    <span className="text-xl font-semibold text-[var(--muted-foreground)]">€</span>
                  </div>
                  <span className="text-xs text-[var(--muted-foreground)]">À renseigner si une offre est acceptée ; utilisé pour le chiffre d’affaires.</span>
                </label>
                {form.saleDate ? (
                  <label className="grid gap-1.5">
                    <span className="text-xs font-medium text-[var(--muted-foreground)]">Date de vente</span>
                    <input className="h-12 rounded-md border border-[var(--border)] bg-[var(--input)] px-3 text-lg font-semibold outline-none focus:border-[var(--primary)]" type="date" max={parisDay(Date.now())} value={form.saleDate} onChange={(event) => update("saleDate", event.target.value)} />
                    <span className="text-xs text-[var(--muted-foreground)]">Le rapport mensuel compte la vente à cette date, même si vous corrigez le prix plus tard.</span>
                  </label>
                ) : null}
                <label className="grid gap-1.5">
                  <span className="text-xs font-medium text-[var(--muted-foreground)]">Vues au moment de la vente</span>
                  <div className="flex items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--input)] px-3 focus-within:border-[var(--primary)]">
                    <input className="h-12 w-full bg-transparent text-2xl font-bold outline-none" type="number" inputMode="numeric" min="0" step="1" value={form.viewsAtSale} onChange={(event) => update("viewsAtSale", event.target.value)} placeholder="102" />
                    <span className="text-sm font-semibold text-[var(--muted-foreground)]">vues</span>
                  </div>
                  <span className="text-xs text-[var(--muted-foreground)]">Recopiez le compteur affiché sur Vinted lorsque l'article est vendu.</span>
                </label>
              </div>

              <div className="grid gap-4 rounded-3xl border border-[var(--border)] bg-[var(--card)] p-5">
                <h3 className="text-sm font-semibold">Caractéristiques</h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="grid gap-1.5 sm:col-span-2">
                    <span className="text-xs font-medium text-[var(--muted-foreground)]">Catégorie</span>
                    <CategoryPicker value={taxonomyPath} onChange={setTaxonomyPath} />
                  </div>
                  {!taxonomyComplete ? (
                    <p className="rounded-md bg-[var(--input)] px-3 py-2.5 text-xs text-[var(--muted-foreground)] sm:col-span-2">
                      Choisis la catégorie jusqu’au dernier niveau pour afficher les caractéristiques.
                    </p>
                  ) : null}
                  {taxonomyComplete ? (
                    <>
                    <Field label="Poids estimé (kg)" hint="Prérempli selon la sous-sous-catégorie ; modifiable si besoin.">
                      <input className={inputClass()} inputMode="decimal" value={form.weightKg} onChange={(event) => update("weightKg", event.target.value)} />
                    </Field>
                    <Field label="Marque">
                      <input
                        className={inputClass()}
                        value={form.brand}
                        onChange={(event) => update("brand", event.target.value)}
                      />
                    </Field>
                    {showSizeField ? (
                      <Field label="Taille">
                        <select className={inputClass()} value={form.size} onChange={(event) => update("size", event.target.value)}>
                          <option value="">À préciser</option>
                          {sizes.map((size) => (
                            <option key={size} value={size}>
                              {size}
                            </option>
                          ))}
                        </select>
                      </Field>
                    ) : null}
                    <Field label="État">
                      <select className={inputClass()} value={form.condition} onChange={(event) => update("condition", event.target.value)}>
                        {conditions.map((condition) => (
                          <option key={condition}>{condition}</option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Couleur">
                      <select className={inputClass()} value={form.color} onChange={(event) => update("color", event.target.value)}>
                        <option value="">À préciser</option>
                        {colors.map((color) => (
                          <option key={color} value={color}>
                            {color}
                          </option>
                        ))}
                      </select>
                    </Field>
                    {showMaterialField ? (
                      <Field label="Matière">
                        <select className={inputClass()} value={form.material} onChange={(event) => update("material", event.target.value)}>
                          <option value="">À préciser</option>
                          {materials.map((material) => (
                            <option key={material} value={material}>
                              {material}
                            </option>
                          ))}
                        </select>
                      </Field>
                    ) : null}
                    </>
                  ) : null}
                  <Field label="Style">
                    <input className={inputClass()} value={form.style} onChange={(event) => update("style", event.target.value)} />
                  </Field>
                  <Field label="Colis">
                    <select className={inputClass()} value={form.parcelSize} onChange={(event) => update("parcelSize", event.target.value)}>
                      <option>Petit</option>
                      <option>Moyen</option>
                      <option>Grand</option>
                    </select>
                  </Field>
                  <Field label="Emplacement">
                    <input className={inputClass()} value={form.location} onChange={(event) => update("location", event.target.value)} />
                  </Field>
                  <Field label="Référence">
                    <input className={inputClass()} value={form.sku} onChange={(event) => update("sku", event.target.value)} />
                  </Field>
                  <Field label="Quantité">
                    <input className={inputClass()} inputMode="numeric" value={form.quantity} onChange={(event) => update("quantity", event.target.value)} />
                  </Field>
                  <Field label="Enseigne">
                    <select
                      className={inputClass()}
                      value={form.outlet}
                      onChange={(event) => update("outlet", event.target.value as FormState["outlet"])}
                    >
                      {OUTLETS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
              </div>

              <div className="grid gap-4 rounded-3xl border border-[var(--border)] bg-[var(--card)] p-5">
                <label className="grid gap-1.5">
                  <span className="text-sm font-semibold">Description</span>
                  <textarea
                    className="min-h-32 w-full rounded-md border border-[var(--border)] bg-[var(--input)] px-3 py-2 text-sm leading-6 outline-none focus:border-[var(--primary)]"
                    value={form.description}
                    onChange={(event) => update("description", event.target.value)}
                  />
                </label>
              </div>

              {sheetItem?.vintedExtensionCount ? (
                <p className="rounded-3xl border border-amber-200 bg-amber-50 p-5 text-sm font-medium text-amber-900">
                  Annonce Vinted prolongée {sheetItem.vintedExtensionCount} fois.
                </p>
              ) : null}

              {canUpdate && sheetItem && vintedNeedsDecision(sheetItem) ? (
                <div className="grid gap-2 rounded-3xl border border-amber-200 bg-amber-50 p-5 sm:grid-cols-2">
                  <p className="sm:col-span-2 text-sm font-semibold text-amber-900">Cette annonce Vinted est en ligne depuis plus de 3 semaines.</p>
                  <button type="button" onClick={() => void moveItem(sheetItem._id, "stock")} className="h-10 rounded-md border border-amber-300 text-sm font-semibold text-amber-900">Retirer de Vinted</button>
                  <button type="button" onClick={() => void extendVintedListing({ id: sheetItem._id })} className="h-10 rounded-md bg-amber-500 text-sm font-semibold text-white">Prolonger en ligne</button>
                </div>
              ) : null}

              {canPublish && sheetItem ? (
                <label className="flex items-center gap-3 rounded-md border border-[var(--border)] p-3 text-sm font-semibold">
                  <input type="checkbox" checked={Boolean(sheetItem.publishedOnBoutique)} onChange={() => void toggleBoutiquePublished(sheetItem)} className="h-4 w-4 accent-[var(--primary)]" />
                  Mettre en ligne sur la boutique
                </label>
              ) : null}

              {canPublish && sheetItem?.publishedOnBoutique ? (
                <button type="button" onClick={() => void toggleFeatured(sheetItem._id)} className={cn("inline-flex h-11 items-center justify-center gap-2 rounded-md border text-sm font-semibold", sheetItem.featured ? "border-[var(--primary)] bg-[var(--primary)]/10 text-[var(--primary)]" : "border-[var(--border)]")}>
                  <Star className={cn("h-4 w-4", sheetItem.featured && "fill-[var(--primary)]")} />
                  {sheetItem.featured ? "Retirer de la mise en avant" : "Mettre en avant"}
                </button>
              ) : null}

              {canUpdate && sheetItem ? (
                sheetItem.archivedAt ? (
                  <button
                    type="button"
                    onClick={() => void restoreItem(sheetItem._id, "stock")}
                    disabled={busy === `restore-${sheetItem._id}`}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-[var(--border)] px-4 text-sm font-semibold disabled:opacity-50"
                  >
                    <ArchiveRestore className="h-4 w-4" />
                    Remettre en stock
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void archiveItem(sheetItem._id)}
                    disabled={busy === `archive-${sheetItem._id}`}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-[var(--border)] px-4 text-sm font-semibold disabled:opacity-50"
                  >
                    <Archive className="h-4 w-4" />
                    Archiver l’article
                  </button>
                )
              ) : null}
              {canDelete && sheetItem ? (
                <button
                  type="button"
                  onClick={() => requestDelete(sheetItem)}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-red-200 px-4 text-sm font-semibold text-red-600 transition hover:bg-red-50 sm:hidden"
                >
                  <Trash2 className="h-4 w-4" />
                  Supprimer l’article
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {deleteTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-3">
          <section className="w-full max-w-md rounded-md border border-[var(--border)] bg-[var(--card)] p-4">
            <h2 className="font-semibold">Supprimer l’article</h2>
            <p className="mt-2 text-sm leading-6 text-[var(--muted-foreground)]">
              Supprimer définitivement “{deleteTarget.title}” ? Cette action ne peut pas être annulée.
            </p>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-md border border-[var(--border)] px-4 py-2 text-sm font-medium"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={() => void confirmDelete()}
                className="rounded-md bg-red-600 px-4 py-2 text-sm font-semibold text-white"
              >
                Supprimer
              </button>
            </div>
          </section>
        </div>
      ) : null}

      {drawerOpen ? (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-[var(--background)]">
          <form onSubmit={submit} className="flex min-h-full w-full flex-col bg-[var(--background)]">
            <div className="sticky top-0 z-10 border-b border-[var(--border)] bg-[var(--background)]">
              <div className="mx-auto flex min-h-16 w-full max-w-3xl items-center gap-3 px-4 py-3 sm:px-6">
                <button
                  type="button"
                  onClick={closeDrawer}
                  className="rounded-md border border-[var(--border)] p-2"
                  aria-label="Retour"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <h2 className="min-w-0 truncate text-base font-semibold">
                  {editingId ? "Modifier l’article" : "Nouvel article"}
                </h2>
              </div>
            </div>

            <div className="mx-auto grid w-full max-w-3xl gap-4 p-4 sm:p-6">
              <div className="grid gap-2">
                <span className="text-sm font-semibold">Enseigne</span>
                <div className="grid grid-cols-2 gap-2">
                  {OUTLETS.map((o) => (
                    <button
                      key={o.value}
                      type="button"
                      onClick={() => update("outlet", o.value as FormState["outlet"])}
                      aria-pressed={form.outlet === o.value}
                      className={cn(
                        "flex h-14 items-center justify-center rounded-2xl border-2 text-base font-bold transition",
                        form.outlet === o.value
                          ? "border-[var(--primary)] bg-[var(--primary)]/10 text-[var(--primary)]"
                          : "border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] hover:bg-[var(--muted)]",
                      )}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-[var(--muted-foreground)]">
                  L’enseigne choisie détermine le style de l’annonce générée par l’IA.
                </p>
              </div>
              <div className="grid gap-2 sm:grid-cols-[2fr_1fr]">
                <label className="flex min-h-32 cursor-pointer flex-col items-center justify-center rounded-md border border-dashed border-[var(--border)] bg-[var(--card)] p-4 text-center">
                  <ImagePlus className="h-7 w-7 text-[var(--muted-foreground)]" />
                  <span className="mt-2 text-sm font-medium">Importer des photos</span>
                  <input
                    className="sr-only"
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(event) => void handleFiles(event.target.files)}
                  />
                </label>
                <label className="flex min-h-32 cursor-pointer flex-col items-center justify-center rounded-md border border-dashed border-[var(--border)] bg-[var(--card)] p-4 text-center sm:min-h-0">
                  <Camera className="h-7 w-7 text-[var(--muted-foreground)]" />
                  <span className="mt-2 text-sm font-medium">Prendre une photo</span>
                  <input
                    className="sr-only"
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={(event) => void handleFiles(event.target.files)}
                  />
                </label>
              </div>

              {form.previewUrls.length > 0 ? (
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {form.previewUrls.map((url, index) => (
                    <div
                      key={`${url}-${index}`}
                      draggable
                      onDragStart={(event) => {
                        setPhotoDragIndex(index);
                        event.dataTransfer.effectAllowed = "move";
                      }}
                      onDragOver={(event) => {
                        if (photoDragIndex === null) return;
                        event.preventDefault();
                        setPhotoDropIndex(index);
                      }}
                      onDrop={(event) => {
                        event.preventDefault();
                        if (photoDragIndex !== null) reorderPhotos(photoDragIndex, index);
                        setPhotoDragIndex(null);
                        setPhotoDropIndex(null);
                      }}
                      onDragEnd={() => {
                        setPhotoDragIndex(null);
                        setPhotoDropIndex(null);
                      }}
                      className={cn(
                        "group relative cursor-grab active:cursor-grabbing",
                        photoDragIndex === index && "opacity-40",
                        photoDropIndex === index && photoDragIndex !== index && "ring-2 ring-[var(--primary)] rounded-md",
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => setEditingPhotoIndex(index)}
                        className="block w-full overflow-hidden rounded-md border border-[var(--border)]"
                        aria-label="Modifier la photo"
                      >
                        <img
                          src={url}
                          alt=""
                          className="aspect-square w-full object-cover transition group-hover:opacity-90"
                        />
                        <span className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-black/55 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-white opacity-0 transition group-hover:opacity-100">
                          <SlidersHorizontal className="h-3 w-3" />
                          Modifier
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => removePhoto(index)}
                        className="absolute right-1 top-1 rounded-md bg-black/70 p-1 text-white"
                        aria-label="Supprimer la photo"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void downloadImage(url, index)}
                        className="absolute left-1 top-1 rounded-md bg-black/70 p-1 text-white"
                        aria-label="Télécharger la photo"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                      {index === 0 ? (
                        <span className="pointer-events-none absolute left-1 bottom-1 inline-flex items-center gap-1 rounded-md bg-[var(--primary)] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white">
                          <Star className="h-2.5 w-2.5 fill-current" />
                          Couverture
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setCoverPhoto(index)}
                          className="absolute left-1 bottom-1 rounded-md bg-black/70 p-1 text-white"
                          aria-label="Définir comme couverture"
                          title="Définir comme couverture"
                        >
                          <Star className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              ) : null}

              <div className="grid gap-2 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-3">
                <p className="text-sm text-[var(--muted-foreground)]">
                  L’annonce est générée automatiquement à partir des photos ajoutées.
                </p>
                <button
                  type="button"
                  onClick={() => void runAnalysis()}
                  disabled={Boolean(busy) || form.photos.length === 0 || !canAnalyze}
                  title={canAnalyze ? undefined : "Droit de génération d’annonce requis"}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-[var(--primary)] px-4 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {busy === "analysis" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                  {busy === "analysis" ? "Génération..." : "Générer l’annonce depuis les photos"}
                </button>
              </div>

              {error ? (
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {error}
                </div>
              ) : null}

              <div className="grid gap-3 md:grid-cols-2">
                <Field label="Titre" wide>
                  <input
                    className={inputClass()}
                    value={form.title}
                    onChange={(event) => update("title", event.target.value)}
                    required
                  />
                </Field>
                <Field label="Description" wide>
                  <textarea
                    className="min-h-24 w-full rounded-md border border-[var(--border)] bg-[var(--input)] px-3 py-2 text-sm outline-none focus:border-[var(--primary)]"
                    value={form.description}
                    onChange={(event) => update("description", event.target.value)}
                    required
                  />
                </Field>
                <div className="grid gap-1.5 md:col-span-2">
                  <span className="text-xs font-medium text-[var(--muted-foreground)]">Catégorie</span>
                  <CategoryPicker value={taxonomyPath} onChange={setTaxonomyPath} />
                </div>
                {!taxonomyComplete ? (
                  <p className="rounded-md bg-[var(--input)] px-3 py-2.5 text-xs text-[var(--muted-foreground)] md:col-span-2">
                    Choisis la catégorie jusqu’au dernier niveau pour afficher les caractéristiques.
                  </p>
                ) : null}
                {taxonomyComplete ? (
                  <>
                  <Field label="Poids estimé (kg)" hint="Prérempli selon la sous-sous-catégorie ; modifiable si besoin.">
                    <input className={inputClass()} inputMode="decimal" value={form.weightKg} onChange={(event) => update("weightKg", event.target.value)} />
                  </Field>
                  <Field label="Marque">
                    <input className={inputClass()} value={form.brand} onChange={(event) => update("brand", event.target.value)} />
                  </Field>
                  {showSizeField ? (
                    <Field label="Taille">
                      <select className={inputClass()} value={form.size} onChange={(event) => update("size", event.target.value)}>
                        <option value="">À préciser</option>
                        {sizes.map((size) => (
                          <option key={size} value={size}>
                            {size}
                          </option>
                        ))}
                      </select>
                    </Field>
                  ) : null}
                  <Field label="État">
                    <select className={inputClass()} value={form.condition} onChange={(event) => update("condition", event.target.value)}>
                      {conditions.map((condition) => (
                        <option key={condition}>{condition}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Couleur">
                    <select className={inputClass()} value={form.color} onChange={(event) => update("color", event.target.value)}>
                      <option value="">À préciser</option>
                      {colors.map((color) => (
                        <option key={color} value={color}>
                          {color}
                        </option>
                      ))}
                    </select>
                  </Field>
                  {showMaterialField ? (
                    <Field label="Matière">
                      <select className={inputClass()} value={form.material} onChange={(event) => update("material", event.target.value)}>
                        <option value="">À préciser</option>
                        {materials.map((material) => (
                          <option key={material} value={material}>
                            {material}
                          </option>
                        ))}
                      </select>
                    </Field>
                  ) : null}
                  </>
                ) : null}
                <Field label="Prix">
                  <input className={inputClass()} inputMode="decimal" value={form.price} onChange={(event) => update("price", event.target.value)} />
                  <div className="mt-2">
                    <PriceGuideHint category={form.category} subcategory={form.subcategory} subsubcategory={form.subsubcategory} material={form.material} condition={form.condition} onApply={(price) => update("price", String(price))} />
                  </div>
                </Field>
                <Field label="Colis">
                  <select className={inputClass()} value={form.parcelSize} onChange={(event) => update("parcelSize", event.target.value)}>
                    <option>Petit</option>
                    <option>Moyen</option>
                    <option>Grand</option>
                  </select>
                </Field>
                <Field label="Style">
                  <input className={inputClass()} value={form.style} onChange={(event) => update("style", event.target.value)} />
                </Field>
                <Field label="Emplacement">
                  <input className={inputClass()} value={form.location} onChange={(event) => update("location", event.target.value)} />
                </Field>
                <Field label="Référence">
                  <input
                    className={inputClass()}
                    value={form.sku}
                    onChange={(event) => update("sku", event.target.value)}
                    placeholder={editingId ? undefined : "Générée automatiquement si vide"}
                  />
                </Field>
                <Field label="Quantité">
                  <input className={inputClass()} inputMode="numeric" value={form.quantity} onChange={(event) => update("quantity", event.target.value)} />
                </Field>
              </div>

              {canPublish ? (
                <label className="flex items-center justify-between gap-3 rounded-md border border-[var(--border)] bg-[var(--card)] p-3">
                  <span className="grid gap-0.5">
                    <span className="text-sm font-semibold">Mettre en ligne</span>
                    <span className="text-xs text-[var(--muted-foreground)]">
                      Publie directement l’article sur la boutique (prix requis).
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    checked={publishOnCreate}
                    onChange={(event) => setPublishOnCreate(event.target.checked)}
                    className="h-5 w-5 rounded border-[var(--border)] accent-[var(--primary)]"
                  />
                </label>
              ) : null}

              <button
                type="submit"
                disabled={busy === "save" || busy === "upload"}
                className="h-11 rounded-md bg-[var(--primary)] px-4 text-sm font-semibold text-white disabled:opacity-50"
              >
                {busy === "save"
                  ? "Enregistrement..."
                  : editingId
                    ? "Enregistrer les modifications"
                    : publishOnCreate
                      ? "Ajouter et publier sur la boutique"
                      : "Ajouter au stock"}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {(drawerOpen || articleSheetOpen) && editingPhotoIndex !== null && form.previewUrls[editingPhotoIndex] ? (
        <PhotoEditor
          url={form.previewUrls[editingPhotoIndex]}
          upload={upload}
          onReplace={(newId, newUrl) => replacePhotoAt(editingPhotoIndex, newId, newUrl)}
          onClose={() => setEditingPhotoIndex(null)}
        />
      ) : null}
    </div>
  );
}

function useShopWishlist(onAuthRequired: () => void) {
  const { isSignedIn } = useUser();
  const ids = useQuery(api.klyde.myWishlistIds, isSignedIn ? {} : "skip");
  const toggleMutation = useMutation(api.klyde.toggleWishlist);
  const idSet = useMemo(() => new Set((ids ?? []).map(String)), [ids]);

  async function toggle(itemId: string) {
    if (!isSignedIn) {
      onAuthRequired();
      return;
    }
    await toggleMutation({ itemId: itemId as Id<"klydeItems"> });
  }

  return { idSet, toggle };
}

function AuthRequiredModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4">
      <section className="w-full max-w-sm bg-[#f6eee5] p-6 text-center text-[#1f1b18] shadow-[0_28px_80px_rgba(0,0,0,0.22)]">
        <Heart className="mx-auto h-8 w-8 text-[var(--primary)]" />
        <h2 className="mt-4 text-xl font-semibold">Connexion requise</h2>
        <p className="mt-2 text-sm leading-6 text-[#1f1b18]/62">
          Vous devez être connecté pour effectuer cette action.
        </p>
        <button
          type="button"
          onClick={onClose}
          className="mt-6 h-10 rounded-full bg-[#010102] px-6 text-sm font-semibold text-white"
        >
          Compris
        </button>
      </section>
    </div>
  );
}

function MenuLatest({
  category,
  label,
  gender,
  onNavigate,
}: {
  category: string;
  label: string;
  gender?: string;
  onNavigate: () => void;
}) {
  const items = useQuery(api.klyde.latestByCategory, { category, limit: 2 });
  return (
    <div className="hidden md:block">
      <p className="mb-4 text-xs font-semibold uppercase tracking-[0.18em] text-[#1f1b18]/70">
        Derniers articles · {label}
      </p>
      {items && items.length > 0 ? (
        <div className="grid grid-cols-2 gap-3">
          {items.map((item) => (
            <button
              key={item._id}
              type="button"
              onClick={() => {
                goTo(`/boutique/article/${item._id}`);
                onNavigate();
              }}
              className="group text-left"
            >
              <div className="aspect-[3/4] overflow-hidden bg-white">
                {item.photoUrls[0] ? (
                  <img
                    src={item.thumbUrl ?? item.photoUrls[0]}
                    alt={item.title}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-[#1f1b18]/20">
                    <Package className="h-8 w-8" />
                  </div>
                )}
              </div>
              <p className="mt-2 line-clamp-1 text-xs font-medium normal-case tracking-normal">
                {item.title}
              </p>
              <p className="text-xs normal-case tracking-normal text-[var(--primary)]">
                {formatPrice(item.price)}
              </p>
            </button>
          ))}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            goTo(shopCategoryPath(category, undefined, gender));
            onNavigate();
          }}
          className="flex aspect-[3/2] w-full items-center justify-center bg-white"
        >
          <img src="/logo-light.png" alt="Klyd" className="h-full w-full object-contain p-10" />
        </button>
      )}
      <button
        type="button"
        onClick={() => {
          goTo(shopCategoryPath(category, undefined, gender));
          onNavigate();
        }}
        className="mt-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#1f1b18]/70 underline underline-offset-4 hover:text-[var(--primary)]"
      >
        Voir tout {label}
      </button>
    </div>
  );
}

function BoutiqueHeader() {
  const [openMenu, setOpenMenu] = useState<string | null>(null);

  return (
    <header className="sticky top-0 z-30 border-b border-[#1f1b18]/10 bg-white/95 text-[#1f1b18] backdrop-blur">
      <div className="relative flex h-20 items-center justify-between px-5 sm:h-24 sm:px-8">
        <div className="flex items-center gap-5 sm:gap-8">
          <button
            type="button"
            onClick={() => setOpenMenu((menu) => (menu ? null : shopMenus[0]?.label ?? null))}
            className="inline-flex items-center gap-2 text-xs font-medium tracking-[0.04em] hover:opacity-60"
            aria-label="Ouvrir le menu"
          >
            <Menu className="h-5 w-5" />
            <span className="hidden sm:inline">Menu</span>
          </button>
          <button
            type="button"
            onClick={() => goTo("/boutique/recherche")}
            className="inline-flex items-center gap-2 text-xs font-medium tracking-[0.04em] hover:opacity-60"
          >
            <Search className="h-5 w-5" />
            <span className="hidden sm:inline">Recherche</span>
          </button>
        </div>
        <button
          type="button"
          onClick={() => goTo("/boutique")}
          className="absolute left-1/2 -translate-x-1/2"
          aria-label="Accueil Klyde"
        >
          <Logo />
        </button>
        <div className="flex items-center gap-1 sm:gap-4">
          {/* Sur mobile, la boutique occupe tout l'écran : ce bouton est le
              seul chemin vers les autres boutiques du groupe. */}
          <PortalButton className="gap-1.5 text-[11px] tracking-[0.04em] hover:opacity-60 sm:text-xs" />
          <button
            type="button"
            onClick={() => goTo("")}
            className="hidden text-xs font-medium tracking-[0.04em] hover:opacity-60 lg:inline-flex"
          >
            CRM
          </button>
          <button
            type="button"
            onClick={() => goTo("/boutique/favoris")}
            className="inline-flex h-10 w-10 items-center justify-center text-[#1f1b18] hover:opacity-60"
            aria-label="Voir les favoris"
          >
            <Heart className="h-5 w-5" />
          </button>
          <button type="button" onClick={() => goTo("/boutique/panier")} className="inline-flex h-10 w-10 items-center justify-center hover:opacity-60" aria-label="Voir le panier">
            <ShoppingBag className="h-5 w-5" />
          </button>
        </div>
      </div>
      <nav
        onMouseLeave={() => setOpenMenu(null)}
        className="relative border-t border-[#1f1b18]/10 bg-white px-3 text-center text-[11px] font-medium tracking-[0.04em] text-[#1f1b18]/70"
      >
        <div className="no-scrollbar mx-auto flex max-w-[96rem] items-center gap-1 overflow-x-auto sm:justify-center">
          <button
            type="button"
            onClick={() => goTo("/boutique")}
            className="shrink-0 border-b-2 border-[#1f1b18] px-4 py-4"
          >
            Tout voir
          </button>
          {shopMenus.map((menu) => (
            <button
              key={menu.label}
              type="button"
              onMouseEnter={() => setOpenMenu(menu.label)}
              onClick={() =>
                goTo(shopCategoryPath(menu.category, undefined, "gender" in menu ? menu.gender : undefined))
              }
              className="inline-flex shrink-0 items-center gap-1 border-b-2 border-transparent px-4 py-4 hover:border-[#1f1b18]/35"
            >
              {menu.label}
              <ChevronDown className="h-3 w-3" />
            </button>
          ))}
          <button
            type="button"
            onClick={() => goTo("/boutique/favoris")}
            className="shrink-0 border-b-2 border-transparent px-4 py-4 hover:border-[#1f1b18]/35"
          >
            Favoris
          </button>
        </div>
        {openMenu ? (
          <div className="absolute inset-x-0 top-full z-40 border-b border-[#1f1b18]/10 bg-white px-6 py-8 text-left text-[#1f1b18] shadow-[0_24px_60px_rgba(0,0,0,0.08)]">
            <div className="mx-auto grid max-w-[96rem] gap-8 md:grid-cols-[repeat(3,minmax(0,1fr))_300px]">
              {shopMenus
                .find((menu) => menu.label === openMenu)
                ?.groups.map(([title, links]) => (
                  <div key={title}>
                    <h3 className="mb-4 text-xs font-semibold uppercase tracking-[0.18em] text-[#1f1b18]/70">
                      {title}
                    </h3>
                    <div className="grid gap-3">
                      {links.map((link) => {
                        const menu = shopMenus.find((item) => item.label === openMenu);
                        const validSubcategory =
                          menu &&
                          menu.category in categoryTree &&
                          (categoryTree[menu.category as keyof typeof categoryTree] as readonly string[]).includes(link);
                        return (
                          <button
                            key={link}
                            type="button"
                            onClick={() => {
                              const menu = shopMenus.find((item) => item.label === openMenu);
                              if (!menu) return;
                              goTo(
                                shopCategoryPath(
                                  menu.category,
                                  validSubcategory ? link : undefined,
                                  "gender" in menu ? menu.gender : undefined,
                                ),
                              );
                              setOpenMenu(null);
                            }}
                            className="text-left text-sm normal-case tracking-normal text-[#1f1b18]/68 hover:text-[var(--primary)]"
                          >
                            {link}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              {(() => {
                const menu = shopMenus.find((item) => item.label === openMenu);
                if (!menu) return null;
                return (
                  <MenuLatest
                    category={menu.category}
                    label={openMenu}
                    gender={"gender" in menu ? menu.gender : undefined}
                    onNavigate={() => setOpenMenu(null)}
                  />
                );
              })()}
            </div>
          </div>
        ) : null}
      </nav>
    </header>
  );
}

function StorefrontSettings({ canManage }: { canManage: boolean }) {
  const storefront = useQuery(api.klyde.getStorefront);
  const updateStorefront = useMutation(api.klyde.updateStorefront);
  const upload = useUpload();
  const [uploading, setUploading] = useState<"homme" | "femme" | null>(null);
  const [error, setError] = useState("");

  async function changeCover(kind: "homme" | "femme", file?: File) {
    if (!file || !canManage) return;
    setUploading(kind);
    setError("");
    try {
      const storageId = await upload(file);
      if (kind === "homme") await updateStorefront({ hommeCover: storageId });
      else await updateStorefront({ femmeCover: storageId });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Impossible d'enregistrer cette photo.");
    } finally {
      setUploading(null);
    }
  }

  const covers = [
    {
      key: "homme" as const,
      label: "Nouveautés homme",
      description: "Photo de gauche du header de la boutique.",
      image: storefront?.hommeUrl ?? SHOP_EDITORIAL_COVERS.homme,
    },
    {
      key: "femme" as const,
      label: "Nouveautés femme",
      description: "Photo de droite du header de la boutique.",
      image: storefront?.femmeUrl ?? SHOP_EDITORIAL_COVERS.femme,
    },
  ];

  return (
    <section className="mx-auto max-w-5xl">
      <div className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--muted-foreground)]">Personnalisation boutique</p>
        <h2 className="mt-1 text-2xl font-semibold">Header éditorial</h2>
        <p className="mt-2 text-sm text-[var(--muted-foreground)]">Choisissez les deux visuels affichés en plein écran à l'arrivée sur la boutique.</p>
      </div>
      {!canManage ? <p className="mb-5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">Vous pouvez prévisualiser les visuels, mais vous n'avez pas le droit de les modifier.</p> : null}
      {error ? <p className="mb-5 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}
      <div className="grid gap-6 md:grid-cols-2">
        {covers.map((cover) => (
          <article key={cover.key} className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)]">
            <img src={cover.image} alt={cover.label} className="aspect-[4/5] w-full bg-[var(--muted)] object-cover" />
            <div className="p-5">
              <h3 className="font-semibold">{cover.label}</h3>
              <p className="mt-1 text-sm text-[var(--muted-foreground)]">{cover.description}</p>
              <label className={cn("mt-5 inline-flex h-10 cursor-pointer items-center gap-2 rounded-md bg-[var(--primary)] px-4 text-sm font-semibold text-white", (!canManage || uploading !== null) && "cursor-not-allowed opacity-60")}>
                {uploading === cover.key ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
                {uploading === cover.key ? "Import en cours..." : "Changer la photo"}
                <input type="file" accept="image/*" className="sr-only" disabled={!canManage || uploading !== null} onChange={(event) => { void changeCover(cover.key, event.target.files?.[0]); event.currentTarget.value = ""; }} />
              </label>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function BoutiqueShell({ route }: { route: ShopRoute }) {
  const cart = useKlydeCart();
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const wishlist = useShopWishlist(() => setAuthModalOpen(true));
  return (
    <div className="flex min-h-screen flex-col bg-white text-[#1f1b18]">
      <BoutiqueHeader />
      <div className="flex-1">
        {route === "/boutique/panier" ? (
          <CartPage cart={cart} />
        ) : route === "/boutique/favoris" ? (
          <WishlistPage cart={cart} wishlist={wishlist} onAuthRequired={() => setAuthModalOpen(true)} />
        ) : route.startsWith("/boutique/recherche") ? (
          <SearchPage route={route} cart={cart} wishlist={wishlist} />
        ) : route.startsWith("/boutique/categorie/") ? (
          <CategoryPage route={route} cart={cart} wishlist={wishlist} />
        ) : route.startsWith("/boutique/article/") ? (
          <ProductDetailPage route={route} cart={cart} wishlist={wishlist} />
        ) : (
          <BoutiqueCatalog cart={cart} wishlist={wishlist} />
        )}
      </div>
      <BoutiqueFooter />
      {authModalOpen ? <AuthRequiredModal onClose={() => setAuthModalOpen(false)} /> : null}
    </div>
  );
}

function BoutiqueCatalog({
  cart,
  wishlist,
}: {
  cart: ReturnType<typeof useKlydeCart>;
  wishlist: ReturnType<typeof useShopWishlist>;
}) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [gender, setGender] = useState("");
  const [size, setSize] = useState("");
  const storefront = useQuery(api.klyde.getStorefront);
  const items = useQuery(api.klyde.listPublic, {
    searchText: search || undefined,
    category: category || undefined,
    gender: gender || undefined,
    size: size || undefined,
  });
  const heroCovers = storefront === undefined
    ? null
    : ([
        { label: "Nouveautés homme", gender: "Homme", image: storefront.hommeUrl ?? SHOP_EDITORIAL_COVERS.homme, position: "object-[center_28%]" },
        { label: "Nouveautés femme", gender: "Femme", image: storefront.femmeUrl ?? SHOP_EDITORIAL_COVERS.femme, position: "object-[center_35%]" },
      ] as const);

  return (
    <main>
      <section className="grid h-[calc(100svh-8.5rem)] min-h-[36rem] overflow-hidden bg-black text-white md:grid-cols-2 sm:h-[calc(100svh-9.5rem)]">
        {heroCovers === null ? (
          <>
            <div className="animate-pulse bg-white/10" />
            <div className="animate-pulse border-t border-white/10 bg-white/10 md:border-l md:border-t-0" />
          </>
        ) : heroCovers.map((cover) => (
          <button
            key={cover.gender}
            type="button"
            onClick={() => goTo(shopCategoryPath("Vêtements", undefined, cover.gender))}
            className="group relative min-h-0 overflow-hidden text-left"
          >
            <img
              key={cover.image}
              src={cover.image}
              alt={cover.label}
              className={cn("h-full w-full object-cover transition duration-700 group-hover:scale-[1.025]", cover.position)}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/5 to-transparent" />
            <div className="absolute bottom-0 left-0 p-7 sm:p-10">
              <p className="text-2xl font-normal uppercase tracking-[0.035em] sm:text-3xl">{cover.label}</p>
              <span className="mt-8 inline-block border-b border-white/75 pb-1 text-sm text-white/95">Découvrir la sélection</span>
            </div>
          </button>
        ))}
      </section>
      <section id="catalogue" className="bg-white">
        <div className="flex items-center justify-between border-b border-[#1f1b18]/10 px-5 py-3 sm:px-8">
          <p className="text-xs tracking-[0.04em] text-[#1f1b18]/60">Sélection Klyde</p>
          <details className="group relative">
            <summary className="flex h-10 cursor-pointer list-none items-center gap-2 rounded-full bg-[#010102] px-5 text-xs font-medium text-white marker:content-none">
              <Search className="h-4 w-4" />
              Filtres
            </summary>
            <div className="absolute right-0 top-12 z-20 grid w-[min(22rem,calc(100vw-2.5rem))] gap-2 border border-[#1f1b18]/10 bg-white p-3 shadow-xl sm:grid-cols-2">
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="h-11 border border-[#1f1b18]/15 bg-white px-3 text-sm outline-none focus:border-[#1f1b18] sm:col-span-2"
              placeholder="Recherche"
            />
            <select value={category} onChange={(event) => setCategory(event.target.value)} className="h-11 border border-[#1f1b18]/15 bg-white px-3 text-sm">
              <option value="">Catégorie</option>
              {categories.map((item) => <option key={item}>{item}</option>)}
            </select>
            <select value={gender} onChange={(event) => setGender(event.target.value)} className="h-11 border border-[#1f1b18]/15 bg-white px-3 text-sm">
              <option value="">Genre</option>
              {genders.map((item) => <option key={item}>{item}</option>)}
            </select>
            <select value={size} onChange={(event) => setSize(event.target.value)} className="h-11 border border-[#1f1b18]/15 bg-white px-3 text-sm sm:col-span-2">
              <option value="">Taille</option>
              {sizes.map((item) => <option key={item}>{item}</option>)}
            </select>
            </div>
          </details>
        </div>

        {items === undefined ? (
          <div className="flex items-center gap-2 py-16 text-sm text-[#1f1b18]/60">
            <Loader2 className="h-4 w-4 animate-spin" />
            Chargement de la boutique
          </div>
        ) : items.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="text-sm uppercase tracking-[0.22em] text-[#1f1b18]/50">
              Aucun article en ligne pour le moment.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
            {items.map((item) => (
              <ShopProductCard key={item._id} item={item} cart={cart} wishlist={wishlist} />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

function ShopProductCard({
  item,
  cart: _cart,
  wishlist,
}: {
  item: ShopItem;
  cart: ReturnType<typeof useKlydeCart>;
  wishlist: ReturnType<typeof useShopWishlist>;
}) {
  const saved = wishlist.idSet.has(item._id);
  const [photoIndex, setPhotoIndex] = useState(0);
  const hasMultiplePhotos = item.photoUrls.length > 1;
  // La miniature suffit à la carte ; les photos suivantes du carrousel restent pleine taille.
  const currentPhoto = (photoIndex === 0 ? item.thumbUrl : null) ?? item.photoUrls[photoIndex] ?? item.photoUrls[0];

  function previousPhoto() {
    setPhotoIndex((index) => (index - 1 + item.photoUrls.length) % item.photoUrls.length);
  }

  function nextPhoto() {
    setPhotoIndex((index) => (index + 1) % item.photoUrls.length);
  }

  return (
    <article className="group border-b border-r border-[#1f1b18]/10 bg-white">
      <div
        className="relative aspect-square overflow-hidden bg-[#f7f7f5]"
        onMouseEnter={() => hasMultiplePhotos && setPhotoIndex(1)}
        onMouseLeave={() => setPhotoIndex(0)}
      >
        <button
          type="button"
          onClick={() => void wishlist.toggle(item._id)}
          className="absolute right-3 top-3 z-10 inline-flex h-9 w-9 items-center justify-center text-[#1f1b18]/75 transition hover:text-[#1f1b18]"
          aria-label="Sauvegarder l’article"
        >
          <Heart className={cn("h-5 w-5", saved && "fill-[var(--primary)] text-[var(--primary)]")} />
        </button>
        {item.photoUrls[0] ? (
          <button type="button" onClick={() => goTo(`/boutique/article/${item._id}`)} className="block h-full w-full">
            <img
              key={currentPhoto}
              src={currentPhoto}
              alt={item.title}
              loading="lazy"
              decoding="async"
              className="shop-photo-fade h-full w-full object-contain transition duration-700 group-hover:scale-[1.025]"
            />
          </button>
        ) : (
          <div className="flex h-full w-full items-center justify-center text-[#1f1b18]/25">
            <Package className="h-12 w-12" />
          </div>
        )}
        {hasMultiplePhotos ? (
          <>
            <button
              type="button"
              onClick={previousPhoto}
              className="absolute left-2 top-1/2 inline-flex h-10 w-8 -translate-y-1/2 items-center justify-center text-[#1f1b18]/70 opacity-0 transition hover:text-[#1f1b18] group-hover:opacity-100 focus:opacity-100"
              aria-label="Photo précédente"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={nextPhoto}
              className="absolute right-2 top-1/2 inline-flex h-10 w-8 -translate-y-1/2 items-center justify-center text-[#1f1b18]/70 opacity-0 transition hover:text-[#1f1b18] group-hover:opacity-100 focus:opacity-100"
              aria-label="Photo suivante"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
            <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5 opacity-0 transition group-hover:opacity-100">
              {item.photoUrls.slice(0, 5).map((_, index) => (
                <span key={index} className={cn("h-1.5 rounded-full transition-all", index === photoIndex ? "w-4 bg-white" : "w-1.5 bg-white/70")} />
              ))}
            </div>
          </>
        ) : null}
      </div>
      <div className="min-h-[92px] p-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <button
              type="button"
              onClick={() => goTo(`/boutique/article/${item._id}`)}
              className="line-clamp-2 text-left text-sm font-medium tracking-[0.02em] hover:opacity-55"
            >
              {item.title}
            </button>
            <p className="mt-1 text-xs text-[#1f1b18]/55">
              {[item.brand, item.size, item.condition].filter(Boolean).join(" · ")}
            </p>
          </div>
          <p className="shrink-0 text-sm font-medium">{formatPrice(item.price)}</p>
        </div>
      </div>
    </article>
  );
}

function SearchPage({
  route,
  cart,
  wishlist,
}: {
  route: ShopRoute;
  cart: ReturnType<typeof useKlydeCart>;
  wishlist: ReturnType<typeof useShopWishlist>;
}) {
  const query = parseSearchQuery(route);
  const [searchTerm, setSearchTerm] = useState(query);
  const items = useQuery(api.klyde.listPublic, query ? { searchText: query } : "skip");

  function submitSearch(event: FormEvent) {
    event.preventDefault();
    const trimmed = searchTerm.trim();
    if (trimmed) goTo(`/boutique/recherche?q=${encodeURIComponent(trimmed)}`);
  }

  return (
    <main className="mx-auto max-w-[96rem] px-4 py-10 sm:px-6 lg:px-8">
      <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[var(--primary)]">
        Recherche
      </p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">
        {query ? `Résultats pour « ${query} »` : "Rechercher une pièce"}
      </h1>

      <form onSubmit={submitSearch} className="mt-7 flex max-w-xl border-b border-[#1f1b18]">
        <input
          value={searchTerm}
          onChange={(event) => setSearchTerm(event.target.value)}
          placeholder="Rechercher dans la sélection"
          className="h-12 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[#1f1b18]/45"
        />
        <button type="submit" className="inline-flex h-12 w-12 items-center justify-center" aria-label="Lancer la recherche">
          <Search className="h-5 w-5" />
        </button>
      </form>

      {!query ? (
        <p className="mt-10 text-sm text-[#1f1b18]/60">Saisissez un terme pour rechercher dans la sélection.</p>
      ) : items === undefined ? (
        <div className="mt-10 flex items-center gap-2 text-sm text-[#1f1b18]/60">
          <Loader2 className="h-4 w-4 animate-spin" />
          Recherche en cours
        </div>
      ) : items.length === 0 ? (
        <div className="mt-10 border border-[#1f1b18]/10 px-6 py-16 text-center">
          <p className="text-sm uppercase tracking-[0.2em] text-[#1f1b18]/50">
            Aucun article ne correspond à votre recherche.
          </p>
        </div>
      ) : (
        <>
          <p className="mt-3 text-xs uppercase tracking-[0.18em] text-[#1f1b18]/45">
            {items.length} article{items.length > 1 ? "s" : ""}
          </p>
          <div className="mt-8 grid grid-cols-1 gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {items.map((item) => (
              <ShopProductCard key={item._id} item={item} cart={cart} wishlist={wishlist} />
            ))}
          </div>
        </>
      )}
    </main>
  );
}

function BoutiqueFooter() {
  const { isSignedIn } = useUser();
  const access = useQuery(api.permissions.myAccess, isSignedIn ? {} : "skip");
  const hasKlydAccess = Boolean(
    access &&
      (access.isAdmin ||
        access.bootstrapMode ||
        access.grants.some((grant) => grant.pageKey.startsWith("klyde:"))),
  );

  return (
    <footer className="mt-16 border-t border-[#1f1b18]/10 bg-[#010102] text-white/75">
      <div className="mx-auto grid max-w-[96rem] gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1.2fr_1fr_1fr] lg:px-8">
        <div>
          <Logo theme="dark" />
          <p className="mt-4 max-w-xs text-sm leading-6 text-white/55">
            Sélection textile haut de gamme, préparée pièce par pièce.
          </p>
        </div>
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-[0.22em] text-white/45">Boutique</h3>
          <ul className="mt-4 grid gap-2 text-sm">
            <li>
              <button type="button" onClick={() => goTo("/boutique")} className="hover:text-white">
                Nouveautés
              </button>
            </li>
            <li>
              <button type="button" onClick={() => goTo("/boutique/favoris")} className="hover:text-white">
                Favoris
              </button>
            </li>
            <li>
              <button type="button" onClick={() => goTo("/boutique/panier")} className="hover:text-white">
                Panier
              </button>
            </li>
          </ul>
        </div>
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-[0.22em] text-white/45">Maison</h3>
          <ul className="mt-4 grid gap-2 text-sm">
            <li className="text-white/55">Klyd — collection privée</li>
            {hasKlydAccess ? (
              <li>
                <button
                  type="button"
                  onClick={() => goTo("")}
                  className="inline-flex items-center gap-2 font-semibold text-white hover:text-[var(--primary)]"
                >
                  <ShieldCheck className="h-4 w-4" />
                  Espace professionnel
                </button>
              </li>
            ) : null}
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 px-4 py-5 text-center text-xs text-white/40">
        © {new Date().getFullYear()} Klyd
      </div>
    </footer>
  );
}

function CategoryPage({
  route,
  cart,
  wishlist,
}: {
  route: ShopRoute;
  cart: ReturnType<typeof useKlydeCart>;
  wishlist: ReturnType<typeof useShopWishlist>;
}) {
  const parsed = parseShopCategory(route);
  const [size, setSize] = useState("");
  const [color, setColor] = useState("");
  const [material, setMaterial] = useState("");
  const [brand, setBrand] = useState("");
  const [style, setStyle] = useState("");
  const [sort, setSort] = useState("recent");
  const rawItems = useQuery(api.klyde.listPublic, {
    category: parsed.category || undefined,
    subcategory: parsed.subcategory || undefined,
    gender: parsed.gender || undefined,
    size: size || undefined,
    searchText: color || material ? [color, material].filter(Boolean).join(" ") : undefined,
  });
  const brandOptions = useMemo(
    () =>
      Array.from(new Set((rawItems ?? []).map((item) => item.brand).filter((b): b is string => Boolean(b)))).sort(),
    [rawItems],
  );
  const styleOptions = useMemo(
    () =>
      Array.from(new Set((rawItems ?? []).map((item) => item.style).filter((s): s is string => Boolean(s)))).sort(),
    [rawItems],
  );
  const items = useMemo(() => {
    if (!rawItems) return rawItems;
    const filtered = rawItems.filter((item) => {
      if (brand && item.brand !== brand) return false;
      if (style && item.style !== style) return false;
      return true;
    });
    const sorted = [...filtered];
    if (sort === "price-asc") sorted.sort((a, b) => (a.price ?? 0) - (b.price ?? 0));
    else if (sort === "price-desc") sorted.sort((a, b) => (b.price ?? 0) - (a.price ?? 0));
    else sorted.sort((a, b) => b._creationTime - a._creationTime);
    return sorted;
  }, [rawItems, brand, style, sort]);
  const categorySubcategories =
    parsed.category in categoryTree
      ? categoryTree[parsed.category as keyof typeof categoryTree]
      : [];
  const pageTitle = parsed.subcategory || parsed.category || "Catalogue";

  return (
    <main>
      <section className="border-b border-[#1f1b18]/10 px-4 py-8 text-center sm:px-6">
        <div className="mx-auto max-w-[96rem]">
          <div className="mb-5 text-left text-sm italic text-[#1f1b18]/55">
            <button type="button" onClick={() => goTo("/boutique")} className="hover:text-[var(--primary)]">
              Accueil
            </button>
            <span className="mx-2">›</span>
            <span>{parsed.category}</span>
            {parsed.subcategory ? (
              <>
                <span className="mx-2">›</span>
                <span>{parsed.subcategory}</span>
              </>
            ) : null}
          </div>
          <h1 className="text-3xl font-semibold tracking-tight">{pageTitle}</h1>
          <p className="mx-auto mt-5 max-w-4xl text-sm leading-7 text-[#1f1b18]/65">
            Découvrez les pièces Klyd actuellement disponibles dans cette sélection. Chaque article
            est contrôlé, photographié et préparé pour une expérience boutique haut de gamme.
          </p>
          <div className="mx-auto mt-6 flex max-w-5xl flex-wrap justify-center gap-x-5 gap-y-2 text-sm font-semibold underline underline-offset-4">
            {categorySubcategories.map((subcategory) => (
              <button
                key={subcategory}
                type="button"
                onClick={() => goTo(shopCategoryPath(parsed.category, subcategory, parsed.gender))}
                className={cn(
                  "text-[#1f1b18]/72 hover:text-[var(--primary)]",
                  parsed.subcategory === subcategory && "text-[var(--primary)]",
                )}
              >
                {subcategory}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[96rem] px-4 py-6 sm:px-6 lg:px-8">
        <div className="grid gap-3 border-b border-[#1f1b18]/10 pb-6 sm:grid-cols-2 lg:grid-cols-[repeat(5,minmax(0,1fr))_auto]">
          <select value={color} onChange={(event) => setColor(event.target.value)} className="h-11 border border-[#1f1b18]/12 bg-[#f6eee5] px-3 text-sm">
            <option value="">Couleur</option>
            {colors.map((item) => <option key={item}>{item}</option>)}
          </select>
          <select value={material} onChange={(event) => setMaterial(event.target.value)} className="h-11 border border-[#1f1b18]/12 bg-[#f6eee5] px-3 text-sm">
            <option value="">Matière</option>
            {materials.map((item) => <option key={item}>{item}</option>)}
          </select>
          <select value={size} onChange={(event) => setSize(event.target.value)} className="h-11 border border-[#1f1b18]/12 bg-[#f6eee5] px-3 text-sm">
            <option value="">Taille</option>
            {sizes.map((item) => <option key={item}>{item}</option>)}
          </select>
          <select value={brand} onChange={(event) => setBrand(event.target.value)} disabled={brandOptions.length === 0} className="h-11 border border-[#1f1b18]/12 bg-[#f6eee5] px-3 text-sm disabled:text-[#1f1b18]/45">
            <option value="">Marques</option>
            {brandOptions.map((item) => <option key={item}>{item}</option>)}
          </select>
          <select value={style} onChange={(event) => setStyle(event.target.value)} disabled={styleOptions.length === 0} className="h-11 border border-[#1f1b18]/12 bg-[#f6eee5] px-3 text-sm disabled:text-[#1f1b18]/45">
            <option value="">Style</option>
            {styleOptions.map((item) => <option key={item}>{item}</option>)}
          </select>
          <select value={sort} onChange={(event) => setSort(event.target.value)} className="h-11 border border-[#1f1b18]/12 bg-[#f6eee5] px-3 text-sm lg:w-56">
            <option value="recent">Trier : nouveautés</option>
            <option value="price-asc">Prix croissant</option>
            <option value="price-desc">Prix décroissant</option>
          </select>
        </div>

        {items !== undefined ? (
          <p className="pt-5 text-xs uppercase tracking-[0.18em] text-[#1f1b18]/45">
            {items.length} article{items.length > 1 ? "s" : ""}
          </p>
        ) : null}

        {items === undefined ? (
          <div className="flex items-center gap-2 py-16 text-sm text-[#1f1b18]/60">
            <Loader2 className="h-4 w-4 animate-spin" />
            Chargement des articles
          </div>
        ) : items.length === 0 ? (
          <div className="py-16 text-center text-sm uppercase tracking-[0.2em] text-[#1f1b18]/45">
            Aucun article dans cette catégorie.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-x-5 gap-y-10 pt-8 sm:grid-cols-2 lg:grid-cols-4">
            {items.map((item) => (
              <ShopProductCard key={item._id} item={item} cart={cart} wishlist={wishlist} />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

function ProductDetailPage({
  route,
  cart,
  wishlist,
}: {
  route: ShopRoute;
  cart: ReturnType<typeof useKlydeCart>;
  wishlist: ReturnType<typeof useShopWishlist>;
}) {
  const itemId = parseShopArticleId(route);
  const item = useQuery(api.klyde.getPublic, { id: itemId as Id<"klydeItems"> });
  const [selectedPhoto, setSelectedPhoto] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const galleryRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSelectedPhoto(0);
    setLightboxOpen(false);
  }, [itemId]);

  useEffect(() => {
    if (!lightboxOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setLightboxOpen(false);
      if (event.key === "ArrowLeft") {
        setSelectedPhoto((index) => Math.max(0, index - 1));
      }
      if (event.key === "ArrowRight") {
        setSelectedPhoto((index) => Math.min(Math.max((item?.photoUrls.length ?? 1) - 1, 0), index + 1));
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [item?.photoUrls.length, lightboxOpen]);

  if (item === undefined) {
    return (
      <main className="flex min-h-[70vh] items-center justify-center gap-2 text-sm text-[#1f1b18]/60">
        <Loader2 className="h-4 w-4 animate-spin" />
        Chargement de l’article
      </main>
    );
  }

  if (!item) {
    return (
      <main className="mx-auto grid min-h-[70vh] max-w-xl place-items-center px-4 text-center">
        <div>
          <h1 className="text-2xl font-semibold">Article indisponible</h1>
          <button
            type="button"
            onClick={() => goTo("/boutique")}
            className="mt-6 rounded-full bg-[var(--primary)] px-6 py-3 text-sm font-semibold text-white"
          >
            Retour boutique
          </button>
        </div>
      </main>
    );
  }

  const saved = wishlist.idSet.has(item._id);
  const inCart = cart.has(item._id);
  const detailRows = [
    ["Catégorie", item.category],
    ["Sous-catégorie", item.subcategory],
    ["Marque", item.brand],
    ["État", item.condition],
    ["Matière", item.material],
    ["Référence", item.sku],
  ].filter((row): row is [string, string] => Boolean(row[1]));

  function selectPhoto(index: number) {
    setSelectedPhoto(index);
    galleryRef.current?.children[index]?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <main className="bg-white text-[#1f1b18]">
      <section className="grid lg:min-h-[calc(100svh-9.5rem)] lg:grid-cols-[minmax(17rem,.8fr)_minmax(28rem,1.25fr)_minmax(17rem,.8fr)]">
        <aside className="order-2 border-b border-[#1f1b18]/12 p-6 sm:p-10 lg:order-1 lg:border-b-0 lg:border-r lg:p-8 xl:p-12">
          <div className="lg:sticky lg:top-32">
            <div className="mb-10 text-xs text-[#1f1b18]/50">
              <button type="button" onClick={() => goTo("/boutique")} className="hover:text-[#1f1b18]">Accueil</button>
              <span className="mx-2">/</span>
              <button type="button" onClick={() => goTo(shopCategoryPath(item.category, item.subcategory, item.gender))} className="hover:text-[#1f1b18]">{item.category}</button>
            </div>
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#1f1b18]/55">{item.subcategory || item.category}</p>
            <h1 className="mt-5 text-2xl font-medium uppercase leading-tight tracking-[0.02em] sm:text-3xl">{item.title}</h1>
            <p className="mt-6 text-3xl font-medium tracking-tight sm:text-4xl">{formatPrice(item.price)}</p>
            {item.color ? <p className="mt-10 text-sm"><span className="font-semibold">Couleur :</span> {item.color}</p> : null}
            <div className="mt-10 grid overflow-hidden border border-[#1f1b18] sm:grid-cols-[1fr_7.5rem]">
              <div>
                <button type="button" className="flex h-16 w-full items-center justify-between border-b border-[#1f1b18] px-5 text-sm"><span><b>Taille :</b> {item.size || "Unique"}</span><span>›</span></button>
                <button type="button" className="flex h-16 w-full items-center justify-between px-5 text-sm"><b>Guide des tailles</b><span>›</span></button>
              </div>
              <button type="button" onClick={() => (inCart ? goTo("/boutique/panier") : cart.add(item._id))} className="flex min-h-24 items-center justify-center bg-[#010102] px-4 text-center text-sm font-medium text-white">
                {inCart ? "Voir le panier" : "Ajouter"}
              </button>
            </div>
            <p className="mt-8 text-sm leading-6 text-[#1f1b18]/65">Expédition soignée sous 48 h. Article contrôlé avant publication.</p>
          </div>
        </aside>

        <div className="order-1 border-b border-[#1f1b18]/12 bg-[#fafafa] lg:order-2 lg:border-b-0 lg:border-r">
          <div ref={galleryRef} className="klyde-gallery-scroll flex h-[72svh] snap-y snap-mandatory flex-col overflow-y-auto lg:sticky lg:top-[9.5rem] lg:h-[calc(100svh-9.5rem)]">
            {item.photoUrls.length > 0 ? item.photoUrls.map((url, index) => (
              <div key={url} className="flex h-full min-h-full shrink-0 snap-start items-center justify-center p-6 sm:p-10">
                <button
                  type="button"
                  onClick={() => {
                    selectPhoto(index);
                    setLightboxOpen(true);
                  }}
                  className="group relative h-full w-full cursor-zoom-in"
                  aria-label={`Agrandir la photo ${index + 1}`}
                >
                  <img src={url} alt={`${item.title} — vue ${index + 1}`} loading={index === 0 ? "eager" : "lazy"} decoding="async" className="h-full w-full object-contain" />
                  <span className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/65 px-3 py-1.5 text-xs font-medium text-white opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">Agrandir</span>
                </button>
              </div>
            )) : (
              <div className="flex h-full min-h-full items-center justify-center text-[#1f1b18]/25"><Package className="h-16 w-16" /></div>
            )}
          </div>
        </div>

        <aside className="order-3 p-6 sm:p-10 lg:p-8 xl:p-12">
          <div className="lg:sticky lg:top-32">
            <div className="no-scrollbar flex gap-2 overflow-x-auto pb-5">
              {item.photoUrls.map((url, index) => (
                <button key={url} type="button" onClick={() => selectPhoto(index)} className={cn("h-20 w-16 shrink-0 overflow-hidden border bg-[#fafafa]", selectedPhoto === index ? "border-[#1f1b18]" : "border-transparent")}>
                  <img src={url} alt="" loading="lazy" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
            <div className="divide-y divide-[#1f1b18]/12 border-y border-[#1f1b18]/12">
              <details open><summary className="flex cursor-pointer list-none items-center justify-between py-5 text-sm font-medium">Informations et détails <span>›</span></summary><p className="pb-5 text-sm leading-6 text-[#1f1b18]/65">{item.description || "Pièce sélectionnée avec soin par Klyde."}</p></details>
              <details><summary className="flex cursor-pointer list-none items-center justify-between py-5 text-sm font-medium">Entretien du produit <span>›</span></summary><p className="pb-5 text-sm leading-6 text-[#1f1b18]/65">Consultez l’étiquette de l’article pour les instructions d’entretien.</p></details>
            </div>
            <div className="mt-6 flex items-center gap-5">
              <button type="button" onClick={() => void wishlist.toggle(item._id)} className="inline-flex h-10 w-10 items-center justify-center" aria-label="Sauvegarder l’article"><Heart className={cn("h-6 w-6", saved && "fill-[#1f1b18]")} /></button>
            </div>
            <dl className="mt-10 grid gap-3 text-sm">
              {detailRows.map(([label, value]) => <div key={label} className="flex justify-between gap-4"><dt className="text-[#1f1b18]/50">{label}</dt><dd className="text-right font-medium">{value}</dd></div>)}
            </dl>
          </div>
        </aside>
      </section>
      {lightboxOpen && item.photoUrls.length > 0 ? (
        <div
          role="presentation"
          onClick={() => setLightboxOpen(false)}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/90 p-4 sm:p-8"
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label={`Galerie photos : ${item.title}`}
            onClick={(event) => event.stopPropagation()}
            className="relative flex h-full w-full max-w-6xl flex-col"
          >
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              className="absolute right-0 top-0 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full bg-black/60 text-white transition hover:bg-black/80"
              aria-label="Fermer la galerie"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="relative flex min-h-0 flex-1 items-center justify-center px-8 sm:px-16">
              <img
                src={item.photoUrls[selectedPhoto]}
                alt={`${item.title} — vue ${selectedPhoto + 1}`}
                className="h-full max-h-[calc(100svh-11rem)] w-full object-contain"
              />
              {item.photoUrls.length > 1 ? (
                <>
                  <button
                    type="button"
                    onClick={() => setSelectedPhoto((index) => (index - 1 + item.photoUrls.length) % item.photoUrls.length)}
                    className="absolute left-0 inline-flex h-11 w-11 items-center justify-center rounded-full bg-black/60 text-white transition hover:bg-black/80"
                    aria-label="Photo précédente"
                  >
                    <ChevronLeft className="h-6 w-6" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedPhoto((index) => (index + 1) % item.photoUrls.length)}
                    className="absolute right-0 inline-flex h-11 w-11 items-center justify-center rounded-full bg-black/60 text-white transition hover:bg-black/80"
                    aria-label="Photo suivante"
                  >
                    <ChevronRight className="h-6 w-6" />
                  </button>
                </>
              ) : null}
            </div>
            <div className="no-scrollbar mt-4 flex items-center justify-center gap-2 overflow-x-auto pb-1">
              {item.photoUrls.map((url, index) => (
                <button
                  key={url}
                  type="button"
                  onClick={() => setSelectedPhoto(index)}
                  className={cn("h-16 w-12 shrink-0 overflow-hidden border-2 transition", index === selectedPhoto ? "border-white" : "border-transparent opacity-60 hover:opacity-100")}
                  aria-label={`Afficher la photo ${index + 1}`}
                >
                  <img src={url} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
            <p className="mt-3 text-center text-xs font-medium text-white/70">{selectedPhoto + 1} / {item.photoUrls.length}</p>
          </section>
        </div>
      ) : null}
    </main>
  );
}

function WishlistPage({
  cart,
  wishlist,
  onAuthRequired,
}: {
  cart: ReturnType<typeof useKlydeCart>;
  wishlist: ReturnType<typeof useShopWishlist>;
  onAuthRequired: () => void;
}) {
  const { isSignedIn } = useUser();
  const ids = useQuery(api.klyde.myWishlistIds, isSignedIn ? {} : "skip");
  const articles = useQuery(
    api.klyde.getManyPublic,
    ids && ids.length > 0 ? { ids: ids as Id<"klydeItems">[] } : "skip",
  );

  if (!isSignedIn) {
    return (
      <main className="mx-auto grid min-h-[70vh] max-w-xl place-items-center px-4 py-16 text-center">
        <div>
          <Heart className="mx-auto h-12 w-12 text-[var(--primary)]" />
          <h1 className="mt-6 text-3xl font-semibold">Vos favoris</h1>
          <p className="mt-3 text-sm leading-6 text-[#1f1b18]/60">
            Connectez-vous pour retrouver les pièces que vous avez sauvegardées.
          </p>
          <button
            type="button"
            onClick={onAuthRequired}
            className="mt-8 inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[var(--primary)] px-6 text-sm font-semibold text-white"
          >
            Se connecter
          </button>
        </div>
      </main>
    );
  }

  const items = (articles ?? []).filter((item) => item.status === "en_ligne");

  return (
    <main className="mx-auto max-w-[96rem] px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[var(--primary)]">
          Sélection sauvegardée
        </p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight">Mes favoris</h1>
      </div>

      {ids === undefined || (ids.length > 0 && articles === undefined) ? (
        <div className="flex items-center gap-2 py-16 text-sm text-[#1f1b18]/60">
          <Loader2 className="h-4 w-4 animate-spin" />
          Chargement de vos favoris
        </div>
      ) : items.length === 0 ? (
        <div className="grid place-items-center border border-[#1f1b18]/10 px-6 py-20 text-center">
          <Heart className="h-10 w-10 text-[var(--primary)]" />
          <p className="mt-4 text-sm uppercase tracking-[0.2em] text-[#1f1b18]/50">
            Aucun favori pour le moment.
          </p>
          <button
            type="button"
            onClick={() => goTo("/boutique")}
            className="mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[var(--primary)] px-6 text-sm font-semibold text-white"
          >
            Découvrir la boutique
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {items.map((item) => (
            <ShopProductCard key={item._id} item={item} cart={cart} wishlist={wishlist} />
          ))}
        </div>
      )}
    </main>
  );
}

function CartPage({ cart }: { cart: ReturnType<typeof useKlydeCart> }) {
  const { isSignedIn, user } = useUser();
  const clerk = useClerk();
  const submitOrder = useMutation(api.klyde.submitCartOrder);
  const articles = useQuery(api.klyde.getManyPublic, {
    ids: cart.ids as Id<"klydeItems">[],
  });
  const [customer, setCustomer] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
  });
  const [note, setNote] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!user) return;
    setCustomer((current) => ({
      ...current,
      firstName: current.firstName || user.firstName || "",
      lastName: current.lastName || user.lastName || "",
      email: current.email || user.primaryEmailAddress?.emailAddress || "",
    }));
  }, [user]);

  const availableArticles = (articles ?? []).filter((item) => item.status === "en_ligne");
  const unavailableArticles = (articles ?? []).filter((item) => item.status !== "en_ligne");
  const total = availableArticles.reduce((sum, item) => sum + (item.price ?? 0), 0);

  async function validateCart(event: FormEvent) {
    event.preventDefault();
    if (!isSignedIn) {
      clerk.openSignIn({});
      return;
    }
    if (availableArticles.length === 0) return;
    setSubmitting(true);
    setMessage(null);
    try {
      const result = await submitOrder({
        itemIds: availableArticles.map((item) => item._id),
        customer,
        note: note || undefined,
      });
      cart.clear();
      setMessage(`Commande enregistrée. Paiement carte en attente (${formatPrice(result.total)}).`);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Validation impossible.");
    } finally {
      setSubmitting(false);
    }
  }

  if (cart.count === 0 && !message) {
    return (
      <main className="mx-auto grid min-h-[70vh] max-w-xl place-items-center px-4 py-16 text-center">
        <div>
          <ShoppingBag className="mx-auto h-12 w-12 text-[var(--primary)]" />
          <h1 className="mt-6 text-3xl font-semibold">Votre panier est vide</h1>
          <p className="mt-3 text-sm leading-6 text-[#1f1b18]/60">
            Ajoutez une pièce depuis la boutique pour préparer votre commande.
          </p>
          <button
            type="button"
            onClick={() => goTo("/boutique")}
            className="mt-8 inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[var(--primary)] px-6 text-sm font-semibold text-white"
          >
            Découvrir la boutique
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-[96rem] px-4 py-8 sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={() => goTo("/boutique")}
        className="mb-8 inline-flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.16em] text-[#1f1b18]/70"
      >
        <ArrowLeft className="h-4 w-4" />
        Continuer mes achats
      </button>

      <div className="grid gap-10 lg:grid-cols-[1fr_430px] lg:items-start">
        <section>
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[var(--primary)]">
            Votre sélection
          </p>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight">Panier</h1>

          {articles === undefined ? (
            <div className="mt-10 flex items-center gap-2 text-sm text-[#1f1b18]/60">
              <Loader2 className="h-4 w-4 animate-spin" />
              Chargement du panier
            </div>
          ) : (
            <div className="mt-8 grid gap-4">
              {availableArticles.map((item) => (
                <article key={item._id} className="grid grid-cols-[96px_1fr_auto] gap-4 border-b border-[#1f1b18]/10 pb-4">
                  <img src={item.thumbUrl ?? item.photoUrls[0] ?? ""} alt="" loading="lazy" decoding="async" className="h-24 w-24 bg-white object-cover" />
                  <div className="min-w-0">
                    <h2 className="font-semibold">{item.title}</h2>
                    <p className="mt-1 text-sm text-[#1f1b18]/55">
                      {[item.brand, item.size, item.condition].filter(Boolean).join(" · ")}
                    </p>
                    <button
                      type="button"
                      onClick={() => cart.remove(item._id)}
                      className="mt-3 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--primary)]"
                    >
                      Retirer
                    </button>
                  </div>
                  <div className="text-right text-sm font-semibold">{formatPrice(item.price)}</div>
                </article>
              ))}
              {unavailableArticles.map((item) => (
                <article key={item._id} className="flex items-center justify-between border-b border-[#1f1b18]/10 py-3 text-sm text-[#1f1b18]/45">
                  <span>{item.title} n’est plus disponible.</span>
                  <button type="button" onClick={() => cart.remove(item._id)} className="font-semibold">
                    Retirer
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>

        <form onSubmit={validateCart} className="border border-[#1f1b18]/12 bg-[#010102] p-5 text-white sm:p-7">
          <div className="flex items-center justify-between border-b border-white/14 pb-5">
            <h2 className="text-xl font-semibold">Validation</h2>
            <span className="text-xl font-semibold">{formatPrice(total)}</span>
          </div>

          <div className="mt-6 grid gap-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <input required value={customer.firstName} onChange={(event) => setCustomer((current) => ({ ...current, firstName: event.target.value }))} className="h-11 border border-white/14 bg-white/5 px-3 text-sm outline-none focus:border-[var(--primary)]" placeholder="Prénom" />
              <input required value={customer.lastName} onChange={(event) => setCustomer((current) => ({ ...current, lastName: event.target.value }))} className="h-11 border border-white/14 bg-white/5 px-3 text-sm outline-none focus:border-[var(--primary)]" placeholder="Nom" />
            </div>
            <input required type="email" value={customer.email} onChange={(event) => setCustomer((current) => ({ ...current, email: event.target.value }))} className="h-11 border border-white/14 bg-white/5 px-3 text-sm outline-none focus:border-[var(--primary)]" placeholder="Email" />
            <input required value={customer.phone} onChange={(event) => setCustomer((current) => ({ ...current, phone: event.target.value }))} className="h-11 border border-white/14 bg-white/5 px-3 text-sm outline-none focus:border-[var(--primary)]" placeholder="Téléphone" />
            <textarea value={note} onChange={(event) => setNote(event.target.value)} className="min-h-24 border border-white/14 bg-white/5 px-3 py-3 text-sm outline-none focus:border-[var(--primary)]" placeholder="Note optionnelle" />
          </div>

          <button
            type="submit"
            disabled={submitting || availableArticles.length === 0}
            className="mt-6 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--primary)] px-5 text-sm font-semibold uppercase tracking-[0.16em] text-white disabled:opacity-50"
          >
            {isSignedIn ? <Check className="h-4 w-4" /> : <User className="h-4 w-4" />}
            {submitting ? "Validation..." : isSignedIn ? "Valider le panier" : "Se connecter pour valider"}
          </button>

          <button
            type="button"
            disabled
            className="mt-3 h-12 w-full rounded-full border border-white/18 px-5 text-sm font-semibold uppercase tracking-[0.16em] text-white/35"
          >
            Paiement par carte
          </button>
          <p className="mt-3 text-xs leading-5 text-white/45">
            Le paiement par carte sera activé après branchement Stripe.
          </p>
          {message ? (
            <div className="mt-5 border border-white/14 bg-white/5 px-3 py-3 text-sm text-white/80">
              {message}
            </div>
          ) : null}
        </form>
      </div>
    </main>
  );
}

function KlydeUserAvatar({ large = false }: { large?: boolean }) {
  const { user } = useUser();
  const name = user?.fullName ?? user?.primaryEmailAddress?.emailAddress ?? "Moi";
  return (
    <span className={cn("flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--primary)] font-semibold text-white", large ? "h-24 w-24 text-2xl" : "h-9 w-9 text-xs")}>
      {user?.imageUrl ? <img src={user.imageUrl} alt="" className="h-full w-full object-cover" /> : name.slice(0, 2).toUpperCase()}
    </span>
  );
}

function KlydeProfilePage() {
  const { user, isLoaded } = useUser();
  const { signOut } = useClerk();
  const fileRef = useRef<HTMLInputElement>(null);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");

  if (!isLoaded) {
    return <div className="grid min-h-screen place-items-center bg-[var(--background)] text-[var(--muted-foreground)]"><Loader2 className="h-5 w-5 animate-spin" /></div>;
  }
  if (!user) return null;

  const accountUser = user;
  const currentFirstName = firstName || accountUser.firstName || "";
  const currentLastName = lastName || accountUser.lastName || "";
  const email = accountUser.primaryEmailAddress?.emailAddress ?? "";
  const displayName = [accountUser.firstName, accountUser.lastName].filter(Boolean).join(" ") || email || "Mon profil";

  async function saveProfile() {
    setSaving(true);
    setMessage("");
    try {
      await accountUser.update({ firstName: currentFirstName.trim(), lastName: currentLastName.trim() });
      await accountUser.reload();
      setMessage("Profil enregistré.");
    } catch {
      setMessage("Impossible d'enregistrer le profil.");
    } finally {
      setSaving(false);
    }
  }

  async function changePhoto(file?: File) {
    if (!file) return;
    setUploading(true);
    setMessage("");
    try {
      await accountUser.setProfileImage({ file });
      await accountUser.reload();
      setMessage("Photo mise à jour.");
    } catch {
      setMessage("Impossible de mettre à jour la photo.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[var(--background)] p-4 text-[var(--foreground)] sm:p-8">
      <button type="button" onClick={() => goTo("")} className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-[var(--muted-foreground)]">
        <ArrowLeft className="h-4 w-4" /> Retour au CRM
      </button>
      <section className="mx-auto max-w-2xl rounded-md border border-[var(--border)] bg-[var(--card)] p-5">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <KlydeUserAvatar large />
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-semibold">{displayName}</h1>
            <p className="text-sm text-[var(--muted-foreground)]">{email}</p>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(event) => changePhoto(event.target.files?.[0])} />
            <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} className="mt-3 inline-flex h-10 items-center gap-2 rounded-md border border-[var(--border)] px-4 text-sm font-semibold">
              <Camera className="h-4 w-4" /> {uploading ? "Envoi..." : "Changer la photo"}
            </button>
          </div>
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium">Prénom<input className={inputClass()} value={currentFirstName} onChange={(event) => setFirstName(event.target.value)} /></label>
          <label className="text-sm font-medium">Nom<input className={inputClass()} value={currentLastName} onChange={(event) => setLastName(event.target.value)} /></label>
          <label className="text-sm font-medium sm:col-span-2">Email<input className={inputClass()} value={email} disabled /></label>
        </div>
        {message ? <p className="mt-4 rounded-md bg-[var(--muted)] p-3 text-sm">{message}</p> : null}
        <div className="mt-6 flex flex-wrap justify-between gap-3 border-t border-[var(--border)] pt-4">
          <button type="button" onClick={() => void signOut({ redirectUrl: "/" })} className="inline-flex h-10 items-center gap-2 rounded-md border border-[var(--border)] px-4 text-sm font-semibold">
            <LogOut className="h-4 w-4" /> Se déconnecter
          </button>
          <button type="button" onClick={saveProfile} disabled={saving} className="h-10 rounded-md bg-[var(--primary)] px-4 text-sm font-semibold text-white disabled:opacity-60">
            {saving ? "Enregistrement..." : "Enregistrer"}
          </button>
        </div>
      </section>
    </main>
  );
}

/** Keep the app's profile hash separate from Clerk's verification-step hashes. */
function ProfileSignInRedirect() {
  useEffect(() => {
    window.location.replace(`/?auth=signin&redirect_url=${encodeURIComponent("/#/profil")}`);
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center">
      <p role="status" className="flex items-center gap-2 text-sm text-[var(--muted-foreground)]">
        <Loader2 className="h-4 w-4 animate-spin" />
        Ouverture du formulaire de connexion…
      </p>
    </main>
  );
}

export default function App() {
  const [route, setRoute] = useState(() => currentRoute());
  const { theme, toggle: toggleTheme } = useKlydeTheme();

  useEffect(() => {
    function syncRoute() {
      setRoute(currentRoute());
    }
    window.addEventListener("hashchange", syncRoute);
    return () => window.removeEventListener("hashchange", syncRoute);
  }, []);

  if (route === "/profil") {
    return (
      <>
        <ProfileSync app="klyde" />
        <UpdateAvailableBanner appName="Klyde" />
        <AuthServiceFallback />
        <SignedOut>
          <ProfileSignInRedirect />
        </SignedOut>
        <SignedIn>
          <KlydeProfilePage />
        </SignedIn>
      </>
    );
  }

  if (route) {
    return (
      <>
        <ProfileSync app="klyde" />
        <UpdateAvailableBanner appName="Klyde" />
        <BoutiqueShell route={route} />
      </>
    );
  }

  return (
    <>
      <ProfileSync app="klyde" />
        <UpdateAvailableBanner appName="Klyde" />
      <AuthServiceFallback />
      <SignedOut>
        <AuthSwitch appName="Klyde" logoSrc="/logo-light.png" />
      </SignedOut>
      <SignedIn>
        <AppContent theme={theme} toggleTheme={toggleTheme} />
      </SignedIn>
    </>
  );
}

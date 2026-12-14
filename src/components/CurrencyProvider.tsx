"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type CurrencyInfo = {
  code: string;
  symbol: string;
  name: string;
  rate: number; // 1 KES = rate
};

type CurrencyContextValue = {
  /** Selected currency code (e.g. "USD"). */
  currency: string;
  /** All supported currencies with their rates. */
  currencies: CurrencyInfo[];
  /** Convert a KES amount to the selected currency, formatted. */
  format: (amountKES: number) => string;
  /** Switch currency (persists via localStorage). */
  setCurrency: (code: string) => void;
  /** True until rates load (renders KSh fallback in Price). */
  loading: boolean;
};

const CurrencyContext = createContext<CurrencyContextValue>({
  currency: "KES",
  currencies: [],
  format: (n) => `KSh ${n.toLocaleString()}`,
  setCurrency: () => {},
  loading: true,
});

const LS_KEY = "tp_currency";

/** Detect a sensible currency from the browser's language/locale. */
function detectCurrency(): string {
  if (typeof navigator === "undefined") return "KES";
  const langs = [navigator.language, ...(navigator.languages || [])].join(",").toLowerCase();
  if (langs.includes("et") || langs.includes("am")) return "ETB";
  if (langs.includes("ke") || langs.includes("sw")) return "KES";
  if (langs.includes("tz")) return "TZS";
  if (langs.includes("ug")) return "UGX";
  if (langs.includes("ng")) return "NGN";
  if (langs.includes("gb")) return "GBP";
  if (langs.includes("de") || langs.includes("fr") || langs.includes("eu")) return "EUR";
  if (langs.includes("us") || langs.includes("ca")) return "USD";
  return "ETB"; // East-Africa-first default
}

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const [currencies, setCurrencies] = useState<CurrencyInfo[]>([]);
  const [currency, setCurrencyState] = useState<string>("KES");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const saved = typeof window !== "undefined" ? localStorage.getItem(LS_KEY) : null;

    fetch("/api/currency")
      .then((r) => r.json())
      .then((data: { currencies?: CurrencyInfo[] }) => {
        if (cancelled) return;
        const list = Array.isArray(data.currencies) ? data.currencies : [];
        setCurrencies(list);
        if (saved && list.some((c) => c.code === saved)) {
          setCurrencyState(saved);
        } else {
          const detected = detectCurrency();
          setCurrencyState(list.some((c) => c.code === detected) ? detected : "KES");
        }
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) {
          setCurrencyState("KES");
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const setCurrency = useCallback((code: string) => {
    setCurrencyState(code);
    try {
      localStorage.setItem(LS_KEY, code);
    } catch {
      /* private mode etc. */
    }
  }, []);

  const format = useCallback(
    (amountKES: number) => {
      if (amountKES === 0) return "Free";
      const info = currencies.find((c) => c.code === currency);
      if (!info) return `KSh ${amountKES.toLocaleString()}`;
      const v = amountKES * info.rate;
      return `${info.symbol} ${v.toLocaleString(undefined, { maximumFractionDigits: v < 10 ? 2 : 0 })}`;
    },
    [currencies, currency]
  );

  const value = useMemo(
    () => ({ currency, currencies, format, setCurrency, loading }),
    [currency, currencies, format, setCurrency, loading]
  );

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export function useCurrency() {
  return useContext(CurrencyContext);
}

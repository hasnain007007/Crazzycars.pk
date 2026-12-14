"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

const CustomerContext = createContext(null);

/** Stable fallback when `useCustomer` runs outside `CustomerProvider` (avoids crashes / "not a function"). */
const OUTSIDE_PROVIDER_CUSTOMER = Object.freeze({
  customer: null,
  loading: false,
  login: async () => ({ success: false, error: "Auth unavailable" }),
  register: async () => ({ success: false, error: "Auth unavailable" }),
  logout: async () => {},
  setCustomer: () => {},
  refresh: async () => {},
});

export function CustomerProvider({ children }) {
  const [customer, setCustomer] = useState(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/customer/me?soft=1", {
        credentials: "include",
        cache: "no-store",
      });

      if (res.status === 401) {
        setCustomer(null);
        return;
      }

      const data = await res.json();
      if (data.success && data.customer) {
        setCustomer(data.customer);
      } else {
        setCustomer(null);
      }
    } catch {
      setCustomer(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        // The session cookie is httpOnly, so document.cookie can never see it — a cookie
        // check here made every signed-in customer look signed out after a reload (and
        // bounced them from /account pages to login). Ask the server; ?soft=1 answers a
        // guest with 200 { customer: null } instead of a console-logged 401.
        const res = await fetch("/api/customer/me?soft=1", {
          credentials: "include",
          cache: "no-store",
        });

        if (res.status === 401) {
          setCustomer(null);
          setLoading(false);
          return;
        }

        const data = await res.json();
        if (data.success && data.customer) {
          setCustomer(data.customer);
          try {
            const { syncWishlistWithAccount } = await import("@/lib/wishlistClient");
            await syncWishlistWithAccount();
          } catch {
            /* non-fatal */
          }
        } else {
          setCustomer(null);
        }
      } catch {
        setCustomer(null);
      } finally {
        setLoading(false);
      }
    };

    // Defer session probe until idle so home/PDP hydration is not competing with /api/customer/me.
    let idleId = 0;
    let timeoutId = 0;
    const start = () => {
      if (typeof window !== "undefined" && typeof window.requestIdleCallback === "function") {
        idleId = window.requestIdleCallback(() => checkAuth(), { timeout: 2500 });
      } else {
        timeoutId = window.setTimeout(checkAuth, 800);
      }
    };
    start();
    return () => {
      if (idleId && typeof window !== "undefined" && typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(idleId);
      }
      if (timeoutId) window.clearTimeout(timeoutId);
    };
  }, []);

  const login = useCallback(async (email, password) => {
    try {
      const res = await fetch("/api/customer/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (data.success) {
        if (data.customer) setCustomer(data.customer);
        try {
          const { syncWishlistWithAccount } = await import("@/lib/wishlistClient");
          await syncWishlistWithAccount();
        } catch {
          /* non-fatal */
        }
        return { success: true, customer: data.customer };
      }
      return { success: false, error: data.error || "Login failed" };
    } catch (e) {
      console.error("[CustomerAuth] login fetch error:", e);
      return { success: false, error: e?.message || "Login failed" };
    }
  }, []);

  const register = useCallback(async (formData) => {
    try {
      const res = await fetch("/api/customer/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      if (data.success) {
        if (data.customer) setCustomer(data.customer);
        try {
          const { syncWishlistWithAccount } = await import("@/lib/wishlistClient");
          await syncWishlistWithAccount();
        } catch {
          /* non-fatal */
        }
        return { success: true, customer: data.customer };
      }
      return { success: false, error: data.error || "Registration failed" };
    } catch (e) {
      console.error("[CustomerAuth] register fetch error:", e);
      return { success: false, error: e?.message || "Registration failed" };
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await fetch("/api/customer/logout", {
        method: "POST",
        credentials: "include",
      });
    } catch (e) {
      console.error("Logout error:", e);
    }

    setCustomer(null);

    try {
      localStorage.removeItem("store_settings");
      localStorage.removeItem("customer_cache");
    } catch {
      // ignore
    }

    window.location.href = "/account/login";
  }, []);

  const value = useMemo(
    () => ({
      customer,
      loading,
      login,
      register,
      logout,
      setCustomer,
      refresh,
    }),
    [customer, loading, login, register, logout, refresh]
  );

  return <CustomerContext.Provider value={value}>{children}</CustomerContext.Provider>;
}

export function useCustomer() {
  const ctx = useContext(CustomerContext);
  if (!ctx) {
    return OUTSIDE_PROVIDER_CUSTOMER;
  }
  return ctx;
}

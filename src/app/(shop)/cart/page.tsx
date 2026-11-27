"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Layout from "@/components/layout/Layout";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { isAuthenticated } from "@/redux/slices/auth.slice";
import { addToCart, CartItem, increaseQuantity } from "@/redux/slices/cart.slice";
import { getApiV1BaseUrl } from "@/lib/chatbotApi";
import { toasterError, toasterSuccess } from "@/components/core/Toaster";

interface CartLinkItem {
  productId: number;
  quantity: number;
}

function parseCartQuery(searchParams: URLSearchParams): CartLinkItem[] {
  const addId = Number(searchParams.get("add"));
  const addQty = Math.max(1, Number(searchParams.get("qty")) || 1);
  if (Number.isFinite(addId) && addId > 0) {
    return [{ productId: addId, quantity: addQty }];
  }

  const itemsRaw = searchParams.get("items");
  if (itemsRaw) {
    try {
      const parsed = JSON.parse(itemsRaw);
      if (Array.isArray(parsed)) {
        return parsed
          .map((entry) => ({
            productId: Number(entry?.productId),
            quantity: Math.max(1, Number(entry?.quantity) || 1),
          }))
          .filter(
            (entry) => Number.isFinite(entry.productId) && entry.productId > 0
          );
      }
    } catch {
      return [];
    }
  }
  return [];
}

function CartDeepLinkContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const dispatch = useAppDispatch();
  const authenticated = useAppSelector(isAuthenticated);
  const cartItems = useAppSelector((state) => state.cart.items);
  const [statusText, setStatusText] = useState("Preparing your cart...");

  useEffect(() => {
    let cancelled = false;

    async function processCartLink() {
      const requested = parseCartQuery(searchParams);
      if (requested.length === 0) {
        router.replace("/shop-cart");
        return;
      }

      if (!authenticated) {
        try {
          const first = requested[0];
          const res = await fetch(
            `${getApiV1BaseUrl()}/product/${first.productId}`,
            { cache: "no-store" }
          );
          const json = await res.json().catch(() => null);
          const product = json?.data || {
            id: first.productId,
            description: `Product #${first.productId}`,
            price: 0,
          };
          sessionStorage.setItem(
            "pendingAction",
            JSON.stringify({
              type: "cart",
              product,
              quantity: first.quantity,
              redirectTo: "/shop-cart",
              createdAt: Date.now(),
            })
          );
        } catch {
          // Ignore fetch failure before login redirect
        }
        if (!cancelled) {
          router.replace("/login?pendingAction=1");
        }
        return;
      }

      try {
        const apiBase = getApiV1BaseUrl();
        const results = await Promise.all(
          requested.map(async ({ productId, quantity }) => {
            const res = await fetch(`${apiBase}/product/${productId}`, {
              cache: "no-store",
            });
            const json = await res.json().catch(() => null);
            return {
              productId,
              quantity,
              product: json?.data ?? null,
            };
          })
        );

        if (cancelled) return;

        results.forEach(({ productId, quantity, product }) => {
          const existing = (cartItems || []).find(
            (item: CartItem) => Number(item.id) === Number(productId)
          );
          if (existing) {
            for (let i = 0; i < quantity; i++) {
              dispatch(increaseQuantity(productId));
            }
          } else {
            dispatch(
              addToCart({
                ...(product || {
                  id: productId,
                  description: `Product #${productId}`,
                  price: 0,
                }),
                id: productId,
                quantity,
              })
            );
          }
        });

        toasterSuccess("Plants added to your cart.");
        router.replace("/shop-cart");
      } catch {
        if (!cancelled) {
          setStatusText("Unable to load one or more products.");
          toasterError("Unable to load cart items. Redirecting to cart...");
          router.replace("/shop-cart");
        }
      }
    }

    void processCartLink();
    return () => {
      cancelled = true;
    };
  }, [authenticated, cartItems, dispatch, router, searchParams]);

  return (
    <section className="mt-50 mb-50">
      <div className="container text-center py-5">
        <h4>{statusText}</h4>
      </div>
    </section>
  );
}

/**
 * Handles backend chatbot deep-links (/cart?add=<id>&qty=<q> and /cart?items=[...])
 * and forwards into the storefront's /shop-cart experience.
 */
export default function CartDeepLinkPage() {
  return (
    <Layout parent="Home" sub="Cart">
      <Suspense
        fallback={
          <section className="mt-50 mb-50">
            <div className="container text-center py-5">
              <h4>Preparing your cart...</h4>
            </div>
          </section>
        }
      >
        <CartDeepLinkContent />
      </Suspense>
    </Layout>
  );
}

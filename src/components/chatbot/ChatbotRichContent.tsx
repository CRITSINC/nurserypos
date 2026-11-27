"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Mail,
  ShoppingCart,
  Sprout,
  X,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { isAuthenticated } from "@/redux/slices/auth.slice";
import { addToCart, CartItem, increaseQuantity } from "@/redux/slices/cart.slice";
import { toasterError, toasterSuccess } from "@/components/core/Toaster";
import type {
  CartPayload,
  ChatAttribution,
  HandoffPayload,
  HandoffRequest,
  HandoffResponse,
  LayoutPayload,
  ProductCard,
  ProductCardVariant,
} from "@/types/chatbot.types";
import { STAFF_CONTACT_EMAIL } from "./chatData";
import styles from "./PlantAssistant.module.css";

function renderFormattedTextSegment(segment: string, keyPrefix: string) {
  const boldParts = segment.split(/(\*\*[^*]+\*\*)/g);
  return boldParts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <strong key={`${keyPrefix}-b-${i}`}>{part.slice(2, -2)}</strong>;
    }
    return <React.Fragment key={`${keyPrefix}-t-${i}`}>{part}</React.Fragment>;
  });
}

/**
 * Replaces [[P1]], [[P2]] placeholders with clickable plant reference badges.
 * Never displays raw [[P1]] brackets to the customer.
 */
export function formatMessageWithPlantRefs(
  text: string,
  cards: ProductCard[] | null | undefined,
  onSelectRef?: (ref: string) => void
) {
  const cardMap = new Map((cards || []).map((c) => [c.ref, c]));
  return text.split(/(\[\[P\d+\]\])/g).map((part, idx) => {
    const match = part.match(/^\[\[(P\d+)\]\]$/);
    if (!match) {
      return (
        <React.Fragment key={`seg-${idx}`}>
          {renderFormattedTextSegment(part, `seg-${idx}`)}
        </React.Fragment>
      );
    }
    const ref = match[1];
    const card = cardMap.get(ref);
    if (!card) {
      return (
        <span key={`ref-${idx}`} className={styles.inlinePlantRefStatic}>
          {ref}
        </span>
      );
    }
    return (
      <button
        key={`ref-${idx}`}
        type="button"
        className={styles.inlinePlantRefBtn}
        onClick={() => onSelectRef?.(ref)}
        title={`Jump to ${card.name}`}
      >
        {card.name}
      </button>
    );
  });
}

function normalizeVariants(card: ProductCard): ProductCardVariant[] {
  const source =
    (card.availableVariants && card.availableVariants.length > 0
      ? card.availableVariants
      : card.variants) || [];
  return source.map((v) => ({
    ...v,
    size: v.size ?? v.sizeLabel ?? "Standard",
  }));
}

function buildCartItemFromProduct(params: {
  productId: number;
  name: string;
  price: number;
  sku?: string | null;
  imageUrl?: string | null;
  quantity: number;
  sizeLabel?: string | null;
}) {
  return {
    id: params.productId,
    description: params.sizeLabel
      ? `${params.name} (${params.sizeLabel})`
      : params.name,
    price: params.price,
    system_sku: params.sku || undefined,
    images: params.imageUrl ? [{ lightspeed_url: params.imageUrl }] : [],
    quantity: params.quantity,
  };
}

export function ChatbotProductCard({
  card,
  compact = false,
  highlighted = false,
  onAskStaff,
}: {
  card: ProductCard;
  compact?: boolean;
  highlighted?: boolean;
  onAskStaff: (prefillMessage: string) => void;
}) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const authenticated = useAppSelector(isAuthenticated);
  const cartItems = useAppSelector((state) => state.cart.items);

  const variants = useMemo(() => normalizeVariants(card), [card]);
  const initialVariantKey =
    card.selectedVariant?.variantKey || variants[0]?.variantKey || "";
  const [selectedKey, setSelectedKey] = useState(initialVariantKey);

  const activeVariant =
    variants.find((v) => v.variantKey === selectedKey) || variants[0];

  const activeProductId =
    activeVariant?.productId ?? card.selectedVariant?.productId ?? card.productId;
  const activePrice =
    activeVariant?.price ?? card.selectedVariant?.price ?? card.price;
  const activeSku = activeVariant?.sku ?? card.sku;
  const activeSize =
    activeVariant?.size ?? card.selectedVariant?.size ?? null;

  const isNetpsOnly =
    card.availabilityTier === "netps_only" || activeProductId === 0;
  const isOutOfStock = card.availabilityTier === "out_of_stock";

  const imageUrl = card.image?.url || card.photos?.[0] || null;

  const handleAddToCart = () => {
    const qty = card.quantity?.suggested && card.quantity.suggested > 0
      ? card.quantity.suggested
      : 1;
    const cartPayload = buildCartItemFromProduct({
      productId: activeProductId,
      name: card.name,
      price: Number(activePrice || 0),
      sku: activeSku,
      imageUrl,
      quantity: qty,
      sizeLabel: activeSize,
    });

    if (!authenticated) {
      sessionStorage.setItem(
        "pendingAction",
        JSON.stringify({
          type: "cart",
          product: cartPayload,
          quantity: qty,
          redirectTo: window.location.pathname,
          createdAt: Date.now(),
        })
      );
      router.push("/login?pendingAction=1");
      return;
    }

    const existing = (cartItems || []).find(
      (item: CartItem) => Number(item.id) === Number(activeProductId)
    );
    if (existing) {
      for (let i = 0; i < qty; i++) {
        dispatch(increaseQuantity(activeProductId));
      }
    } else {
      dispatch(addToCart(cartPayload));
    }
    toasterSuccess(`Added ${card.name} to cart.`);
  };

  const badgeList = [
    ...(card.nativeOriginLabel ? [card.nativeOriginLabel] : []),
    ...(card.badges || []).filter((b) => b !== card.nativeOriginLabel),
  ];

  const attrEntries = [
    card.attributes?.sun ? `Sun: ${card.attributes.sun}` : null,
    card.attributes?.moisture ? `Moisture: ${card.attributes.moisture}` : null,
    card.attributes?.zone ? `Zone: ${card.attributes.zone}` : null,
    card.attributes?.height ? `Height: ${card.attributes.height}` : null,
    card.attributes?.spread ? `Spread: ${card.attributes.spread}` : null,
  ].filter(Boolean) as string[];

  const plantDescription = card.shortDescription || card.description;

  return (
    <div
      id={`chatbot-card-${card.ref}`}
      className={`${styles.plantCard} ${compact ? styles.plantCardCompact : ""} ${
        highlighted ? styles.plantCardHighlighted : ""
      }`}
    >
      {imageUrl ? (
        <div className={styles.plantCardMedia}>
          {/* Direct NetPS hotlink without Next.js server image proxying (NetPS Rule R5) */}
          <img
            src={imageUrl}
            alt={card.name}
            loading="lazy"
            className={styles.plantCardImg}
          />
          <span className={`${styles.plantRefBadge} ${styles.plantRefOverlay}`}>
            {card.ref}
          </span>
        </div>
      ) : (
        <div className={styles.plantCardMediaFallback}>
          <Sprout size={32} />
          <span className={`${styles.plantRefBadge} ${styles.plantRefOverlay}`}>
            {card.ref}
          </span>
        </div>
      )}

      <div className={styles.plantCardHeaderInfo}>
        <div className={styles.plantCardTitleRow}>
          <h4 className={styles.plantCardName}>{card.name}</h4>
        </div>

        {card.botanicName && (
          <p className={styles.plantBotanicName}>{card.botanicName}</p>
        )}

        {!isNetpsOnly ? (
          <div className={styles.plantPriceStockRow}>
            <span className={styles.plantPrice}>
              ${Number(activePrice || 0).toFixed(2)}{" "}
              <span className={styles.plantCurrency}>
                {card.currency || "CAD"}
              </span>
            </span>
            <span
              className={`${styles.plantStockNote} ${
                isOutOfStock ? styles.plantStockOut : styles.plantStockIn
              }`}
            >
              {card.stockNote ||
                (isOutOfStock
                  ? "Currently out of stock — check with nursery staff"
                  : "In stock")}
            </span>
          </div>
        ) : (
          <p className={styles.plantNetpsOnlyNotice}>
            Currently Not Available in our Catalog
          </p>
        )}
      </div>

      {badgeList.length > 0 && (
        <div className={styles.plantBadgesRow}>
          {badgeList.map((badge) => (
            <span key={badge} className={styles.plantBadgePill}>
              {badge}
            </span>
          ))}
        </div>
      )}

      {attrEntries.length > 0 && (
        <div className={styles.plantAttrRow}>
          {attrEntries.map((attr) => (
            <span key={attr} className={styles.plantAttrPill}>
              {attr}
            </span>
          ))}
        </div>
      )}

      {plantDescription && (
        <p className={styles.plantDesc}>{plantDescription}</p>
      )}

      {card.quantity && (card.quantity.suggested || card.quantity.note) && (
        <div className={styles.plantQtyBox}>
          {card.quantity.suggested !== null && (
            <strong>Suggested qty: {card.quantity.suggested}</strong>
          )}
          {card.quantity.footprintSqFt !== null && (
            <span> · ~{card.quantity.footprintSqFt} sq ft each</span>
          )}
          {card.quantity.note && <span> ({card.quantity.note})</span>}
        </div>
      )}

      {card.cautions && card.cautions.length > 0 && (
        <div className={styles.plantCautionBox}>
          <AlertTriangle size={14} className="shrink-0" />
          <span>{card.cautions.join(" ")}</span>
        </div>
      )}

      {!isNetpsOnly && variants.length > 1 && (
        <div className={styles.plantVariantRow}>
          <label className={styles.plantVariantLabel}>Size:</label>
          <select
            className={styles.plantVariantSelect}
            value={activeVariant?.variantKey || ""}
            onChange={(e) => setSelectedKey(e.target.value)}
            aria-label={`Select container size for ${card.name}`}
          >
            {variants.map((v) => (
              <option key={v.variantKey} value={v.variantKey}>
                {v.size} — ${Number(v.price || 0).toFixed(2)}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className={styles.plantCardActions}>
        {isNetpsOnly ? (
          <button
            type="button"
            className={styles.plantActionSecondary}
            onClick={() =>
              onAskStaff(
                `I'm interested in ordering ${card.name}${
                  card.botanicName ? ` (${card.botanicName})` : ""
                }. Is this available to order?`
              )
            }
          >
            <Mail size={13} />
            <span>Ask Staff About Ordering</span>
          </button>
        ) : isOutOfStock ? (
          <button
            type="button"
            className={styles.plantActionSecondary}
            onClick={() =>
              onAskStaff(
                `Can you let me know when ${card.name}${
                  activeSku ? ` (SKU: ${activeSku})` : ""
                } will be back in stock?`
              )
            }
          >
            <Mail size={13} />
            <span>Ask Staff About Restock</span>
          </button>
        ) : (
          <>
            <button
              type="button"
              className={styles.plantActionPrimary}
              onClick={handleAddToCart}
            >
              <ShoppingCart size={13} />
              <span>Add to Cart</span>
            </button>
            <Link
              href={card.url || `/products/${activeProductId}`}
              className={styles.plantActionLink}
            >
              <span>View</span>
              <ExternalLink size={12} />
            </Link>
          </>
        )}
      </div>
    </div>
  );
}

export function ChatbotLayoutCard({ layout }: { layout: LayoutPayload }) {
  return (
    <div className={styles.richPanelCard}>
      <div className={styles.richPanelHeader}>
        <strong>
          {layout.isContainer ? "Container Plan" : "Garden Bed Layout"}
        </strong>
        <span className={styles.richPanelMeta}>
          {layout.areaSqFt} sq ft · {layout.totalPlants} plants
        </span>
      </div>

      {!layout.isContainer && layout.rows && layout.rows.length > 0 && (
        <div className={styles.layoutRowsList}>
          {layout.rows.map((row) => (
            <div key={row.rowName} className={styles.layoutRowBox}>
              <div className={styles.layoutRowTitle}>
                <span className={styles.layoutRowName}>{row.rowName} row</span>
                <span className={styles.layoutRowMetrics}>
                  {row.areaPercent}% ({row.areaSqFt} sq ft)
                </span>
              </div>
              <ul className={styles.layoutItemsUl}>
                {row.items.map((item, idx) => (
                  <li key={`${row.rowName}-${idx}`}>
                    <strong>{item.name}</strong> × {item.quantity}
                    {item.footprintSqFt
                      ? ` (~${item.footprintSqFt} sq ft)`
                      : ""}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {layout.summaryText && (
        <p className={styles.richPanelSummary}>{layout.summaryText}</p>
      )}
    </div>
  );
}

export function ChatbotCartCard({ cart }: { cart: CartPayload }) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const authenticated = useAppSelector(isAuthenticated);
  const cartItems = useAppSelector((state) => state.cart.items);

  const handleAddAll = () => {
    if (!cart.items?.length) return;

    if (!authenticated) {
      const targetUrl =
        cart.cartUrl ||
        `/cart?items=${encodeURIComponent(
          JSON.stringify(
            cart.items.map((i) => ({
              productId: i.productId,
              quantity: i.quantity,
            }))
          )
        )}`;
      router.push(targetUrl);
      return;
    }

    cart.items.forEach((item) => {
      const existing = (cartItems || []).find(
        (c: CartItem) => Number(c.id) === Number(item.productId)
      );
      if (existing) {
        for (let i = 0; i < (item.quantity || 1); i++) {
          dispatch(increaseQuantity(item.productId));
        }
      } else {
        dispatch(
          addToCart(
            buildCartItemFromProduct({
              productId: item.productId,
              name: item.name || `Plant #${item.productId}`,
              price: Number(item.price || 0),
              sku: item.sku,
              quantity: item.quantity || 1,
              sizeLabel: item.sizeLabel,
            })
          )
        );
      }
    });

    toasterSuccess("Items added to your shopping cart.");
    router.push("/shop-cart");
  };

  return (
    <div className={styles.richPanelCard}>
      <div className={styles.richPanelHeader}>
        <strong>Suggested Cart Summary</strong>
        {typeof cart.subtotal === "number" && (
          <span className={styles.richPanelMeta}>
            Subtotal: ${cart.subtotal.toFixed(2)} CAD
          </span>
        )}
      </div>

      <ul className={styles.cartItemsList}>
        {cart.items.map((item, idx) => (
          <li key={`${item.productId}-${idx}`} className={styles.cartItemRow}>
            <div>
              <span className={styles.cartItemName}>
                {item.name || `Product #${item.productId}`}
              </span>
              {item.sizeLabel && (
                <span className={styles.cartItemSize}> ({item.sizeLabel})</span>
              )}
              <span className={styles.cartItemQty}> × {item.quantity}</span>
            </div>
            {typeof item.lineTotal === "number" ? (
              <span className={styles.cartItemPrice}>
                ${item.lineTotal.toFixed(2)}
              </span>
            ) : typeof item.price === "number" ? (
              <span className={styles.cartItemPrice}>
                ${(item.price * item.quantity).toFixed(2)}
              </span>
            ) : null}
          </li>
        ))}
      </ul>

      {cart.disclaimer && (
        <p className={styles.cartDisclaimer}>{cart.disclaimer}</p>
      )}

      <div className={styles.plantCardActions}>
        <button
          type="button"
          className={styles.plantActionPrimary}
          onClick={handleAddAll}
        >
          <ShoppingCart size={13} />
          <span>Add All &amp; View Cart</span>
        </button>
      </div>
    </div>
  );
}

export function ChatbotHandoffBanner({
  handoff,
  onOpenModal,
}: {
  handoff: HandoffPayload;
  onOpenModal: (prefill?: string) => void;
}) {
  return (
    <div className={styles.handoffBanner}>
      <div className={styles.handoffBannerText}>
        <strong>Need Nursery Staff Help?</strong>
        <p>
          {handoff.reason
            ? `${handoff.reason}. `
            : "Our garden centre specialists are happy to assist. "}
          Reach us at{" "}
          <a href={`mailto:${handoff.email || STAFF_CONTACT_EMAIL}`}>
            {handoff.email || STAFF_CONTACT_EMAIL}
          </a>
          .
        </p>
      </div>
      <button
        type="button"
        className={styles.plantActionSecondary}
        onClick={() => onOpenModal(handoff.reason || "")}
      >
        <Mail size={13} />
        <span>Contact Nursery Staff</span>
      </button>
    </div>
  );
}

export function ChatbotAttributionAndDisclaimer({
  attribution,
  disclaimer,
}: {
  attribution?: ChatAttribution | null;
  disclaimer?: string;
}) {
  if (!attribution && !disclaimer) return null;
  return (
    <div className={styles.metaFooterNotes}>
      {attribution && (
        <a
          href={attribution.href}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.netpsAttributionLink}
        >
          {attribution.text}
        </a>
      )}
      {disclaimer && <p className={styles.guidanceDisclaimer}>{disclaimer}</p>}
    </div>
  );
}

function HandoffModalBody({
  initialMessage = "",
  onClose,
  onSubmit,
}: {
  initialMessage?: string;
  onClose: () => void;
  onSubmit: (payload: HandoffRequest) => Promise<HandoffResponse>;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState(initialMessage);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<HandoffResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Please enter your name.");
      return;
    }
    if (!email.trim() || !email.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!message.trim()) {
      setError("Please enter a short message for our nursery team.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await onSubmit({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
        message: message.trim(),
      });
      setResult(res);
      toasterSuccess("Your inquiry has been sent to our garden centre team.");
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Unable to send inquiry. Please try again.";
      setError(msg);
      toasterError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className={styles.handoffModalBackdrop}
      role="dialog"
      aria-modal="true"
      aria-label="Contact Glen Echo Nursery Staff"
    >
      <div className={styles.handoffModalCard}>
        <div className={styles.handoffModalHeader}>
          <div>
            <h4>Contact Nursery Staff</h4>
            <p>
              Our team at {STAFF_CONTACT_EMAIL} receives your chat context
              automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={styles.handoffModalClose}
            aria-label="Close staff contact form"
          >
            <X size={18} />
          </button>
        </div>

        {result ? (
          <div className={styles.handoffSuccessBox}>
            <CheckCircle2 size={28} color="#17612B" />
            <h5>Inquiry Sent</h5>
            <p>
              {result.message ||
                `Your request (${result.status}) has been forwarded to ${result.email}.`}
            </p>
            <button
              type="button"
              onClick={onClose}
              className={styles.plantActionPrimary}
            >
              Back to Chat
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className={styles.handoffForm}>
            {error && <p className={styles.handoffFormError}>{error}</p>}

            <label className={styles.handoffField}>
              <span>Name *</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Jane Smith"
                required
              />
            </label>

            <label className={styles.handoffField}>
              <span>Email *</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="jane@example.com"
                required
              />
            </label>

            <label className={styles.handoffField}>
              <span>Phone (optional)</span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="519-555-0199"
              />
            </label>

            <label className={styles.handoffField}>
              <span>How can we help? *</span>
              <textarea
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Plant availability, special orders, or garden advice..."
                required
              />
            </label>

            <div className={styles.handoffFormActions}>
              <button
                type="button"
                onClick={onClose}
                className={styles.handoffCancelBtn}
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                type="submit"
                className={styles.plantActionPrimary}
                disabled={submitting}
              >
                {submitting ? "Sending..." : "Send to Nursery Team"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export function ChatbotHandoffModal({
  open,
  initialMessage = "",
  onClose,
  onSubmit,
}: {
  open: boolean;
  initialMessage?: string;
  onClose: () => void;
  onSubmit: (payload: HandoffRequest) => Promise<HandoffResponse>;
}) {
  if (!open) return null;
  return (
    <HandoffModalBody
      key={initialMessage}
      initialMessage={initialMessage}
      onClose={onClose}
      onSubmit={onSubmit}
    />
  );
}

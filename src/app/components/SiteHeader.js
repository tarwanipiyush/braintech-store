
"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useCart } from "@/context/CartContext";
import { createClient } from "@/lib/supabase/client";

/* Pages that use their own layout and should not show the store header. */
const HIDDEN_ON = ["/cart", "/login", "/register", "/forgot-password"];

const GAMING_CATEGORIES = ["Mouse", "Keyboards", "Headphones", "Mousepad"];

const COMPONENT_CATEGORIES = [
  "Processors",
  "Motherboards",
  "Graphic Cards",
  "PC Cabinet",
  "Power Supply",
  "CPU Cooler",
  "RAM",
  "SSD",
];

const CATEGORY_ORDER = [
  "Processors",
  "Motherboards",
  "Graphic Cards",
  "PC Cabinet",
  "Power Supply",
  "CPU Cooler",
  "RAM",
  "SSD",
  "Mouse",
  "Keyboards",
  "Headphones",
  "Mousepad",
  "Monitors",
  "Laptops",
  "PC Builds",
];

const money = (value) =>
  `₹${new Intl.NumberFormat("en-IN").format(value ?? 0)}`;

const shopLink = (params) =>
  `/shop?${new URLSearchParams(params).toString()}`;

/* ---------- Product normalization ---------- */

const inferBrand = (name = "") => {
  const firstWord = name.trim().split(/\s+/)[0] || "";

  const ignoredWords = [
    "THE",
    "GAMING",
    "CUSTOM",
    "BUILT",
    "FEATURED",
  ];

  if (
    firstWord === firstWord.toUpperCase() &&
    /^[A-Z0-9-]+$/.test(firstWord) &&
    firstWord.length >= 2 &&
    !ignoredWords.includes(firstWord)
  ) {
    return firstWord;
  }

  return "";
};

const toBoolean = (value) =>
  value === true || value === 1 || value === "1";

const normalizeProduct = (item) => ({
  ...item,
  id: item.id,
  name: item.name,
  brand: item.brand || inferBrand(item.name),
  category: item.category || "",
  price: Number(item.price) || 0,
  oldPrice: Number(item.compare_at_price) || 0,
  image: item.image_url || item.image || "/placeholder.png",
  stockQuantity: Math.max(0, Number(item.stock_quantity) || 0),
  isActive: toBoolean(item.is_active),
  isSpecialOffer: toBoolean(item.is_special_offer),
});

const byCategory = (list, name) =>
  list.filter(
    (product) =>
      product.category.toLowerCase() === name.toLowerCase()
  );

const discount = (product) => {
  if (!product.oldPrice || product.oldPrice <= product.price) return 0;

  return Math.round(
    ((product.oldPrice - product.price) / product.oldPrice) * 100
  );
};

/* ---------- Wishlist count ---------- */

function subscribeWishlist(callback) {
  if (typeof window === "undefined") return () => {};

  window.addEventListener("storage", callback);
  window.addEventListener("braintech-wishlist", callback);

  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("braintech-wishlist", callback);
  };
}

function readWishlistRaw() {
  try {
    return localStorage.getItem("braintech-wishlist") || "[]";
  } catch {
    return "[]";
  }
}

/* ---------- Dropdown content ---------- */

function buildMenus(catalogue) {
 const availableProducts = catalogue.filter(
  (product) => product.isActive
);
  const groups = new Map();

  byCategory(availableProducts, "PC Builds").forEach((product) => {
    const name = product.name.includes(" — ")
      ? product.name.split(" — ")[0]
      : "Featured builds";

    groups.set(name, [
      ...(groups.get(name) || []),
      product,
    ]);
  });

  const buildColumns = [];
  const featured = [];

  groups.forEach((items, title) => {
    if (items.length >= 3) {
      buildColumns.push({
        title,
        href: shopLink({ q: title }),
        items: items.slice(0, 3),
      });
    } else {
      featured.push(...items);
    }
  });

  if (featured.length) {
    buildColumns.push({
      title: "Featured builds",
      href: shopLink({ category: "PC Builds" }),
      items: featured.slice(0, 3),
    });
  }

  return {
    Streaming: {
      kind: "cards",
      title: "Streaming-ready PCs",
      items: availableProducts
        .filter((product) => /streaming/i.test(product.name))
        .slice(0, 4),
      viewAll: {
        label: "View all streaming PCs",
        href: shopLink({ q: "Streaming" }),
      },
    },

    "Gaming Gears": {
      kind: "columns",
      columns: GAMING_CATEGORIES.map((name) => ({
        title: name,
        href: shopLink({ category: name }),
        items: byCategory(availableProducts, name).slice(0, 3),
      })),
      viewAll: {
        label: "View all gaming gear",
        href: shopLink({ category: "Gaming Gears" }),
      },
    },

    Components: {
      kind: "columns",
      columns: COMPONENT_CATEGORIES.map((name) => ({
        title: name,
        href: shopLink({ category: name }),
        items: byCategory(availableProducts, name).slice(0, 3),
      })),
      viewAll: {
        label: "View all components",
        href: shopLink({ category: "Components" }),
      },
    },

    "PC Builds": {
      kind: "columns",
      columns: buildColumns.slice(0, 8),
      viewAll: {
        label: "View all PC builds",
        href: shopLink({ category: "PC Builds" }),
      },
    },

    Monitors: {
      kind: "cards",
      title: "Gaming & creator monitors",
      items: byCategory(availableProducts, "Monitors").slice(0, 4),
      viewAll: {
        label: "View all monitors",
        href: shopLink({ category: "Monitors" }),
      },
    },

    "Special Offers": {
      kind: "cards",
      title: "Special offers",
      badge: true,
      items: availableProducts
        .filter((product) => product.isSpecialOffer)
        .sort((a, b) => discount(b) - discount(a))
        .slice(0, 4),
      viewAll: {
        label: "View all offers",
        href: shopLink({ special: "1" }),
      },
    },
  };
}

/* ---------- Product components ---------- */

function ProductRow({ product, onNavigate }) {
  return (
    <Link
      href={`/products/${product.id}`}
      className="bt-prod"
      onClick={onNavigate}
    >
      <img src={product.image} alt={product.name} loading="lazy" />

      <span>
        <b>{product.name}</b>
        <em>{money(product.price)}</em>

        {product.stockQuantity <= 0 && (
          <small className="bt-stock-out">Out of Stock</small>
        )}
      </span>
    </Link>
  );
}

function ProductCard({ product, badge, onNavigate }) {
  return (
    <Link
      href={`/products/${product.id}`}
      className="bt-card"
      onClick={onNavigate}
    >
      <span className="bt-card-img">
        <img src={product.image} alt={product.name} loading="lazy" />

        {badge && discount(product) > 0 && (
          <i>-{discount(product)}%</i>
        )}
      </span>

      <b>{product.name}</b>
      {product.stockQuantity <= 0 && (
  <small className="bt-stock-out">Out of Stock</small>
)}

      <span className="bt-card-price">
        {money(product.price)}{" "}
        {product.oldPrice > product.price && (
          <del>{money(product.oldPrice)}</del>
        )}
      </span>
    </Link>
  );
}

function ViewAll({ link, onNavigate }) {
  return (
    <Link
      href={link.href}
      className="bt-viewall"
      onClick={onNavigate}
    >
      {link.label} →
    </Link>
  );
}

function Panel({ menu, onNavigate }) {
  if (!menu) return null;

  const columns =
    menu.kind === "columns"
      ? menu.columns
      : [
          {
            title: menu.title,
            href: menu.viewAll.href,
            items: menu.items || [],
          },
        ];

  return (
    <div className="bt-mega-grid">
      {columns.map((column) => (
        <div className="bt-mega-column" key={column.title}>
          <Link
            href={column.href}
            className="bt-mega-heading"
            onClick={onNavigate}
          >
            {column.title}
          </Link>

          {column.items.map((product) => (
            <Link
              key={product.id}
              href={`/products/${product.id}`}
              className="bt-mega-link"
              onClick={onNavigate}
            >
              {product.name}
              {menu.badge && discount(product) > 0 && (
                <span className="bt-mega-discount">
                  -{discount(product)}%
                </span>
              )}
            </Link>
          ))}
        </div>
      ))}

      <Link
        href={menu.viewAll.href}
        className="bt-mega-viewall"
        onClick={onNavigate}
      >
        {menu.viewAll.label} →
      </Link>
    </div>
  );
}

/* ---------- Dynamic Browse Categories mega menu ---------- */

function BrowsePanel({ catalogue, onNavigate }) {
 const availableProducts = useMemo(
  () => catalogue.filter((product) => product.isActive),
  [catalogue]
);

  const categories = useMemo(() => {
    const available = [
      ...new Set(
        availableProducts
          .map((product) => product.category.trim())
          .filter(Boolean)
      ),
    ];

    return available.sort((a, b) => {
      const aIndex = CATEGORY_ORDER.findIndex(
        (item) => item.toLowerCase() === a.toLowerCase()
      );

      const bIndex = CATEGORY_ORDER.findIndex(
        (item) => item.toLowerCase() === b.toLowerCase()
      );

      if (aIndex === -1 && bIndex === -1) {
        return a.localeCompare(b);
      }

      if (aIndex === -1) return 1;
      if (bIndex === -1) return -1;

      return aIndex - bIndex;
    });
  }, [availableProducts]);

  const [active, setActive] = useState("");

  useEffect(() => {
    if (
      !categories.some(
        (category) =>
          category.toLowerCase() === active.toLowerCase()
      )
    ) {
      setActive(categories[0] || "");
    }
  }, [categories, active]);

  const categoryProducts = useMemo(
    () =>
      availableProducts.filter(
        (product) =>
          product.category.toLowerCase() === active.toLowerCase()
      ),
    [availableProducts, active]
  );

  const columns = useMemo(() => {
    const groups = new Map();

    categoryProducts.forEach((product) => {
      const brand = product.brand?.trim() || "Other Products";

      if (!groups.has(brand)) {
        groups.set(brand, []);
      }

      groups.get(brand).push(product);
    });

    return [...groups.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([brand, products]) => ({
        title:
          brand === "Other Products"
            ? `More ${active}`
            : `${brand} ${active}`,
        brand,
        products: products.sort((a, b) =>
          a.name.localeCompare(b.name)
        ),
      }));
  }, [categoryProducts, active]);

  return (
    <div className="bt-browse">
      <ul className="bt-browse-list">
        {categories.map((category) => (
          <li key={category}>
            <Link
              href={shopLink({ category })}
              className={
                category.toLowerCase() === active.toLowerCase()
                  ? "active"
                  : ""
              }
              onMouseEnter={() => setActive(category)}
              onFocus={() => setActive(category)}
              onClick={onNavigate}
            >
              <span>▦</span>
              {category}
              <i>›</i>
            </Link>
          </li>
        ))}
      </ul>

      <div className="bt-browse-products">
        <p className="bt-panel-title">
          {active || "Browse Categories"}
        </p>

        {columns.length > 0 ? (
          <div className="bt-cols">
            {columns.map((column) => (
              <div className="bt-col" key={column.brand}>
                <Link
                  href={shopLink({
                    category: active,
                    ...(column.brand !== "Other Products"
                      ? { q: column.brand }
                      : {}),
                  })}
                  className="bt-coltitle"
                  onClick={onNavigate}
                >
                  {column.title}
                </Link>

                {column.products.map((product) => (
                  <Link
                    key={product.id}
                    href={`/products/${product.id}`}
                    className="bt-subcategory-link"
                    onClick={onNavigate}
                  >
                    {product.name}
                  </Link>
                ))}
              </div>
            ))}
          </div>
        ) : (
          <p>No products are currently available in this category.</p>
        )}

        {active && (
          <ViewAll
            link={{
              label: `View all ${active}`,
              href: shopLink({ category: active }),
            }}
            onNavigate={onNavigate}
          />
        )}
      </div>
    </div>
  );
}

/* ---------- Navigation item ---------- */

function NavItem({
  id,
  openKey,
  onOpen,
  onLeave,
  onClose,
  className = "",
  hasMenu = true,
  children,
}) {
  const events = hasMenu
    ? {
        onMouseEnter: () => onOpen(id),
        onMouseLeave: onLeave,
        onFocus: () => onOpen(id),
        onBlur: (event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) {
            onLeave();
          }
        },
        onKeyDown: (event) => {
          if (event.key === "Escape") onClose();
        },
      }
    : {};

  return (
    <div
      className={`bt-item ${className} ${
        openKey === id ? "is-open" : ""
      }`}
      {...events}
    >
      {children}
    </div>
  );
}

/* ---------- Main navigation ---------- */

const NAV = [
  { key: "Home", href: "/" },
  {
    key: "Streaming",
    href: shopLink({ q: "Streaming" }),
    menu: true,
  },
  {
    key: "Gaming Gears",
    href: shopLink({ category: "Gaming Gears" }),
    menu: true,
  },
  {
    key: "Components",
    href: shopLink({ category: "Components" }),
    menu: true,
  },
  {
    key: "PC Builds",
    href: shopLink({ category: "PC Builds" }),
    menu: true,
  },
  {
    key: "Monitors",
    href: shopLink({ category: "Monitors" }),
    menu: true,
  },
  {
    key: "Special Offers",
    href: shopLink({ special: "1" }),
    menu: true,
  },
  {
    key: "Build It Yourself",
    href: "/build-it-yourself",
    badge: "NEW",
  },
];

/* ---------- Main header ---------- */

export default function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { cartCount } = useCart();

  /* Supabase authentication */
  const [supabase] = useState(() => createClient());
  const [user, setUser] = useState(null);
  const [accountOpen, setAccountOpen] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function loadSession() {
      const { data, error } = await supabase.auth.getSession();

      if (!mounted) return;

      if (!error) {
        setUser(data.session?.user ?? null);
      }
    }

    loadSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (mounted) {
        setUser(session?.user ?? null);
        setAccountOpen(false);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

  async function handleSignOut() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error("Sign out failed:", error.message);
      return;
    }

    setAccountOpen(false);
    setUser(null);
    router.replace("/");
    router.refresh();
  }

  /* Search and navigation state */
  const [search, setSearch] = useState("");
  const [openKey, setOpenKey] = useState(null);
  const [pinned, setPinned] = useState(false);
  const closeTimer = useRef(null);

  /* Live product catalogue */
  const [catalogue, setCatalogue] = useState([]);

  useEffect(() => {
    let mounted = true;

    async function loadCatalogue() {
      try {
        const response = await fetch("/api/store/products", {
          cache: "no-store",
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(
            data.message || "Unable to load products"
          );
        }

        if (mounted) {
          setCatalogue(
            (data.products || []).map(normalizeProduct)
          );
        }
      } catch (error) {
        console.error(
          "Header catalogue loading failed:",
          error
        );
      }
    }

    loadCatalogue();

    return () => {
      mounted = false;
    };
  }, []);

  const menus = useMemo(
    () => buildMenus(catalogue),
    [catalogue]
  );

  /* Wishlist state */
  const wishlistRaw = useSyncExternalStore(
    subscribeWishlist,
    readWishlistRaw,
    () => "[]"
  );

  const wishlistCount = useMemo(() => {
    try {
      const list = JSON.parse(wishlistRaw);
      return Array.isArray(list) ? list.length : 0;
    } catch {
      return 0;
    }
  }, [wishlistRaw]);

  /* Close a pinned category menu when clicking outside or pressing Escape. */
  useEffect(() => {
    if (!pinned) return undefined;

    function onDown(event) {
      if (!event.target.closest?.(".bt-nav")) {
        setPinned(false);
        setOpenKey(null);
      }
    }

    function onKey(event) {
      if (event.key === "Escape") {
        setPinned(false);
        setOpenKey(null);
      }
    }

    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);

    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [pinned]);

  /* Close header dropdown when navigating to a different page. */
  useEffect(() => {
    setAccountOpen(false);
    setOpenKey(null);
    setPinned(false);
  }, [pathname]);

  if (
    HIDDEN_ON.some(
      (route) =>
        pathname === route || pathname.startsWith(`${route}/`)
    )
  ) {
    return null;
  }

  function openMenu(key) {
    window.clearTimeout(closeTimer.current);
    setOpenKey(key);
  }

  function scheduleClose() {
    if (pinned) return;

    window.clearTimeout(closeTimer.current);

    closeTimer.current = window.setTimeout(() => {
      setOpenKey(null);
    }, 160);
  }

  function closeNow() {
    window.clearTimeout(closeTimer.current);
    setPinned(false);
    setOpenKey(null);
  }

  function toggleBrowse() {
    window.clearTimeout(closeTimer.current);

    if (pinned) {
      setPinned(false);
      setOpenKey(null);
    } else {
      setPinned(true);
      setOpenKey("browse");
    }
  }

  function submitSearch(event) {
    event.preventDefault();

    const query = search.trim();

    router.push(query ? shopLink({ q: query }) : "/shop");
  }

  function goHome(event) {
    closeNow();

    if (pathname === "/") {
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  return (
    <>
      <div className="announcement">
        <span>
          YOUR ONE-STOP DESTINATION FOR COMPUTER HARDWARE
        </span>

        <span className="announcement-right">
          Expert help · Genuine components · Built for performance
        </span>
      </div>

      <header className="site-header">
        <div className="header-main">
          <Link
            href="/"
            className="brand"
            aria-label="Brain Tech PC home"
          >
            <span className="brand-mark">B</span>

            <span>
              <b>BRAINTECH</b>
              <small>PC COMPONENTS & BUILDS</small>
            </span>
          </Link>

          <form className="search-box" onSubmit={submitSearch}>
            <span className="search-icon">⌕</span>

            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search processors, graphics cards, monitors..."
              aria-label="Search products"
            />

            <button type="submit">Search</button>
          </form>

          <div className="header-actions">
            <Link href="/#categories" className="header-action">
              <span>☷</span>
              <small>Categories</small>
            </Link>

            <Link
              href="/shop?wishlist=1"
              className="header-action"
            >
              <span>
                ♡<i>{wishlistCount}</i>
              </span>
              <small>Wishlist</small>
            </Link>

            <Link
              href="/cart"
              className="header-action cart-header-action"
            >
              <span className="cart-header-icon">
                🛒
                <i key={cartCount} className="cart-count-badge">
                  {cartCount}
                </i>
              </span>

              <small>
                Cart <b className="cart-items-label">({cartCount})</b>
              </small>
            </Link>

            {/* Signed-in account menu or signed-out auth links */}
            {user ? (
              <div className="account-header-menu">
                <button
                  type="button"
                  className="account-icon-button"
                  aria-label="Open account menu"
                  aria-expanded={accountOpen}
                  onClick={() =>
                    setAccountOpen((open) => !open)
                  }
                >
                  <span className="account-user-icon">♙</span>
                  <span className="account-button-label">
                    Account
                  </span>
                  <span className="account-chevron">▾</span>
                </button>

                {accountOpen && (
                  <div className="account-dropdown">
                    <div className="account-dropdown-user">
                      <strong>My Account</strong>
                      <small>
                        {user.email || "Signed-in customer"}
                      </small>
                    </div>

                    <Link
                      href="/my-orders"
                      className="account-dropdown-link"
                      onClick={() => setAccountOpen(false)}
                    >
                      <span>📦</span>
                      My Orders
                    </Link>

                    <Link
                      href="/my-addresses"
                      className="account-dropdown-link"
                      onClick={() => setAccountOpen(false)}
                    >
                      <span>📍</span>
                      Saved Addresses
                    </Link>

                    <button
                      type="button"
                      className="account-dropdown-link account-signout-button"
                      onClick={handleSignOut}
                    >
                      <span>↪</span>
                      Sign Out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="auth-header-links">
                <Link
                  href="/login"
                  className="auth-login-link"
                >
                  Sign In
                </Link>

                <Link
                  href="/register"
                  className="auth-register-link"
                >
                  Create Account
                </Link>
              </div>
            )}
          </div>
        </div>

        <nav className="bt-nav" aria-label="Main navigation">
          <div className="bt-nav-inner">
            {/* Browse Categories */}
            <NavItem
              id="browse"
              openKey={openKey}
              onOpen={openMenu}
              onLeave={scheduleClose}
              onClose={closeNow}
            >
              <button
                type="button"
                className={`bt-link bt-browse-btn ${
                  pinned ? "is-pinned" : ""
                }`}
                onClick={toggleBrowse}
                aria-haspopup="true"
                aria-expanded={openKey === "browse"}
              >
                ☰ <span>Browse Categories</span>
                <i className="bt-chevron">▾</i>
              </button>

              {openKey === "browse" && (
                <div
                  className="bt-panel bt-panel-wide"
                  role="menu"
                >
                  <BrowsePanel
                    catalogue={catalogue}
                    onNavigate={closeNow}
                  />
                </div>
              )}
            </NavItem>

            {NAV.map((item) => (
              <NavItem
                key={item.key}
                id={item.key}
                openKey={openKey}
                onOpen={openMenu}
                onLeave={scheduleClose}
                onClose={closeNow}
                hasMenu={Boolean(item.menu)}
              >
                <Link
                  href={item.href}
                  className={`bt-link ${
                    item.key === "Home" && pathname === "/"
                      ? "is-current"
                      : ""
                  }`}
                  onClick={
                    item.key === "Home" ? goHome : closeNow
                  }
                >
                  {item.key}

                  {item.badge && (
                    <em className="bt-badge">{item.badge}</em>
                  )}

                  {item.menu && (
                    <i className="bt-chevron">▾</i>
                  )}
                </Link>

                {item.menu && openKey === item.key && (
                  <div className="bt-panel" role="menu">
                    <Panel
                      menu={menus[item.key]}
                      onNavigate={closeNow}
                    />
                  </div>
                )}
              </NavItem>
            ))}

            {/* Build Animation */}
            <NavItem
              id="anim"
              openKey={openKey}
              hasMenu={false}
              className="bt-item-anim"
            >
              <Link
                href="/pc-assembly"
                className="bt-link bt-anim"
                onClick={closeNow}
              >
                <span className="bt-anim-dot">▶</span>
                Build Animation
              </Link>
            </NavItem>
          </div>
        </nav>
      </header>
    </>
  );
}

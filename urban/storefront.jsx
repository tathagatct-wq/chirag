import { Avatar } from "./account";
import React, { useState, useRef, useEffect } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Truck,
  Heart,
  Search,
  Menu,
  ShoppingBag,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  MapPin,
  Phone,
  Mail,
  Clock,
  Package,
  MessageCircle,
  MessageCircleMore,
  Send,
  X,
  Pause,
  Play,
  Check,
  Plus,
  ShieldCheck,
  Headphones,
  Wallet,
  ArrowUp,
} from "lucide-react";
export function Picture({ p }) {
  if (!p.rect) return <img loading="lazy" src={p.image} alt={p.name} />;
  const [x, y, w, h] = p.rect;
  return (
    <span
      role="img"
      aria-label={p.name}
      className="tile"
      style={{
        aspectRatio: w + "/" + h,
        backgroundImage: "url(" + p.image + ")",
        backgroundSize: 153600 / w + "% " + 102400 / h + "%",
        backgroundPosition:
          (100 * x) / (1536 - w) + "% " + (100 * y) / (1024 - h) + "%",
      }}
    />
  );
}
export function Logo({ home }) {
  return (
    <a className="logo" href="#" onClick={home}>
      <span className="mark">
        <i />
        <i />
      </span>
      <span>
        URBAN MOBILE<small>ACCESSORIES</small>
      </span>
    </a>
  );
}
export function Header({
  customer,
  open,
  home,
  browse,
  count,
  likes,
  cats,
  settings,
  jump,
}) {
  const [drop, set] = useState("");
  const box = useRef();
  useEffect(() => {
    function away(e) {
      if (!box.current?.contains(e.target) || e.key === "Escape") set("");
    }
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", away);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", away);
    };
  }, []);
  const go = (fn) => () => {
    set("");
    fn();
  };
  const links = (
    <>
      <button className="current" onClick={go(home)}>
        Home
      </button>
      <button
        onClick={() => set(drop === "shop" ? "" : "shop")}
        aria-expanded={drop === "shop"}
      >
        Shop <ChevronDown />
      </button>
      <button onClick={go(() => jump("selling"))}>Best Sellers</button>
      <button onClick={go(() => open("About us"))}>About Us</button>
      <button onClick={go(() => open("Contact us"))}>Contact</button>
    </>
  );
  return (
    <>
      <div className="strip">
        <div className="wrap row">
          <button onClick={() => open("Contact us")}>
            <MapPin /> {settings.address?.slice(0, 50)}
          </button>
          <small>
            <Truck /> Free delivery on orders ₹999+
          </small>
          <button onClick={() => open("Track order")}>
            <Package /> Track order
          </button>
        </div>
      </div>
      <header ref={box}>
        <div className="wrap row">
          <button
            className="hamb"
            aria-label="Menu"
            onClick={() => set(drop ? "" : "menu")}
          >
            <Menu />
          </button>
          <Logo home={go(home)} />
          <div className="links">{links}</div>
          <div className="tools">
            <button aria-label="Search" onClick={go(() => open("Search"))}>
              <Search />
            </button>
            <button
              aria-label={customer ? "My account" : "Sign in or sign up"}
              title={customer ? "My account" : "Sign in or sign up"}
              onClick={go(() => open(customer ? "My account" : "Sign in"))}
            >
              <Avatar customer={customer} />
            </button>
            <button aria-label="Wishlist" onClick={go(() => browse("Saved"))}>
              <Heart fill={likes.length ? "currentColor" : "none"} />
            </button>
            <button
              aria-label="Shopping bag"
              onClick={go(() => open("Your bag"))}
            >
              <ShoppingBag />
              <b>{count}</b>
            </button>
          </div>
          {drop && (
            <div className="dropdown">
              {drop === "menu" ? (
                links
              ) : (
                <>
                  {["All", ...cats].map((c) => (
                    <button key={c} onClick={go(() => browse(c))}>
                      {c === "All" ? "All products" : c}
                      <ChevronRight />
                    </button>
                  ))}
                </>
              )}
            </div>
          )}
        </div>
      </header>
    </>
  );
}
export function Hero({ browse }) {
  return (
    <section className="hero">
      <div className="wrap">
        <div className="tag">Urban Mobile Accessories</div>
        <h1>
          Upgrade Your
          <br />
          <span>Tech Lifestyle</span>
        </h1>
        <p>Premium accessories. Powerful performance.</p>
        <div className="heroactions">
          <button className="dark" onClick={() => browse("All")}>
            Shop Now <ArrowRight />
          </button>
          <button
            className="explore"
            onClick={() =>
              document
                .querySelector("#selling")
                ?.scrollIntoView({ behavior: "smooth" })
            }
          >
            Best sellers <ChevronRight />
          </button>
        </div>
      </div>
    </section>
  );
}
export function Slider({ items, card, browse, blocked }) {
  const ref = useRef(),
    [pause, setPause] = useState(
      () => matchMedia("(prefers-reduced-motion: reduce)").matches,
    ),
    [hover, setHover] = useState(false);
  function move(d) {
    const el = ref.current;
    if (!el || !el.children[1]) return;
    let step = el.children[1].offsetLeft - el.children[0].offsetLeft;
    const end = el.scrollWidth - el.clientWidth;
    el.scrollTo({
      left:
        d > 0 && el.scrollLeft >= end - 2
          ? 0
          : d < 0 && el.scrollLeft < 2
            ? end
            : el.scrollLeft + d * step,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  useEffect(() => {
    if (pause || hover || blocked) return;
    const t = setInterval(() => {
      if (!document.hidden && ref.current?.getBoundingClientRect().bottom > 0)
        move(1);
    }, 4800);
    return () => clearInterval(t);
  }, [pause, hover, blocked]);
  if (!items.length) return null;
  return (
    <section
      className="wrap selling"
      id="selling"
      aria-label="Top selling products"
    >
      <div className="row sectiontitle">
        <h2>Top Selling Products</h2>
        <div className="controls">
          <button className="all" onClick={() => browse("All")}>
            View all <ArrowUpRight />
          </button>
          <button aria-label="Previous products" onClick={() => move(-1)}>
            <ChevronLeft />
          </button>
          <button aria-label="Next products" onClick={() => move(1)}>
            <ChevronRight />
          </button>
        </div>
      </div>
      <div
        className="rail"
        ref={ref}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        onFocus={() => setHover(true)}
        onBlur={() => setHover(false)}
        onTouchStart={() => setPause(true)}
      >
        {items.map(card)}
      </div>
      <button className="pause" onClick={() => setPause(!pause)}>
        {pause ? <Play /> : <Pause />}
        {pause ? "Play" : "Pause"} slideshow
      </button>
    </section>
  );
}
export function Contact({ settings: s }) {
  return (
    <div className="contacts">
      <a
        href={
          "https://www.google.com/maps/search/?api=1&query=" +
          encodeURIComponent(s.address)
        }
        target="_blank"
        rel="noreferrer"
      >
        <MapPin />
        {s.address}
      </a>
      {s.phone && (
        <a href={"tel:" + s.phone.replace(/[^+\d]/g, "")}>
          <Phone />
          {s.phone}
        </a>
      )}
      {s.email && (
        <a href={"mailto:" + s.email}>
          <Mail />
          {s.email}
        </a>
      )}
      <span>
        <Clock />
        {s.hours}
      </span>
    </div>
  );
}
export function paymentCopy({ cod, upi }) {
  if (cod && upi)
    return {
      title: "UPI or cash",
      hint: "Choose at checkout",
      answer:
        "You can pay online via UPI or choose cash on delivery at checkout.",
    };
  if (cod)
    return {
      title: "Cash on delivery",
      hint: "Pay when it arrives",
      answer:
        "Choose cash on delivery at checkout and pay when your order arrives. Online UPI payments are currently unavailable.",
    };
  if (upi)
    return {
      title: "Pay online via UPI",
      hint: "Prepaid orders only",
      answer: "You can pay online via UPI. We accept prepaid orders only.",
    };
  return {
    title: "Prepaid orders only",
    hint: "Checkout paused",
    answer:
      "We accept prepaid orders only. UPI checkout is temporarily unavailable. Please contact the store.",
  };
}
export function Bottom({ settings: s, open, browse, home, jump, paymentInfo }) {
  return (
    <>
      <section className="benefits wrap">
        {[
          [Truck, "Free delivery", "Orders of ₹999 or more"],
          [Wallet, paymentInfo.title, paymentInfo.hint],
          [Package, "Track your order", "Check your latest status"],
          [Headphones, "Store support", "Talk to our team"],
        ].map(([Icon, title, txt], i) => (
          <button
            key={title}
            onClick={() =>
              open(
                i < 2
                  ? "Shipping & payment"
                  : i === 2
                    ? "Track order"
                    : "Contact us",
              )
            }
          >
            <Icon />
            <span>
              {title}
              <small>{txt}</small>
            </span>
          </button>
        ))}
      </section>
      <section className="faq wrap" id="faq">
        <div>
          <h2>Frequently asked questions</h2>
          <p>Need help choosing the right accessory?</p>
          <button className="accent" onClick={() => open("Contact us")}>
            Ask our team <ArrowRight />
          </button>
        </div>
        <div>
          {[
            [
              "How much does shipping cost?",
              "Delivery is free for orders of ₹999 or more. For smaller orders, delivery is ₹59.",
            ],
            ["How can I pay for my order?", paymentInfo.answer],
            [
              "How do I track an order?",
              "Open My orders or enter your order ID and delivery phone number in Track order. Once a partner is assigned, you’ll see their name and a call button.",
            ],
            ["Can I cancel or return an order?", s.returns],
            ["Where is your store?", s.address + ". " + s.hours],
          ].map(([q, a]) => (
            <details key={q}>
              <summary>
                {q}
                <Plus />
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>
      <footer>
        <div className="wrap">
          <div className="columns">
            <div>
              <Logo home={home} />
              <p>
                Mobile essentials, personal audio and everyday gadgets. Visit us
                for help finding accessories that fit your device.
              </p>
            </div>
            <div>
              <h3>Quick links</h3>
              <button onClick={home}>Home</button>
              <button onClick={() => browse("All")}>Shop all</button>
              <button onClick={() => jump("selling")}>Best sellers</button>
              <button onClick={() => open("About us")}>About us</button>
              <button onClick={() => open("Contact us")}>Contact us</button>
            </div>
            <div>
              <h3>Customer support</h3>
              <button onClick={() => open("Track order")}>Track order</button>
              <button onClick={() => open("Shipping & payment")}>
                Shipping & payment
              </button>
              <button onClick={() => open("Returns & cancellations")}>
                Returns & cancellations
              </button>
              <button onClick={() => open("Privacy")}>Privacy</button>
              <button onClick={() => jump("faq")}>FAQs</button>
            </div>
            <div>
              <h3>Visit our store</h3>
              <Contact settings={s} />
            </div>
          </div>
          <div className="row bottom">
            <span>© {new Date().getFullYear()} Urban Mobile Accessories</span>
            <a href="#admin">Admin panel</a>
            <button aria-label="Back to top" onClick={home}>
              <ArrowUp />
            </button>
          </div>
        </div>
      </footer>
    </>
  );
}
export function Chat({
  settings: s,
  open,
  products,
  home,
  browse,
  count,
  paymentInfo,
}) {
  const [visible, V] = useState(false),
    [chat, H] = useState([]),
    [query, Q] = useState("");
  const thread = useRef();
  useEffect(() => {
    if (thread.current) thread.current.scrollTop = thread.current.scrollHeight;
  }, [chat, visible]);
  function ask(v) {
    const text = v.trim();
    if (!text) return;
    const words = text
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter(
        (w) =>
          w.length >= 3 &&
          ![
            "the",
            "have",
            "can",
            "you",
            "any",
            "are",
            "for",
            "show",
            "what",
            "price",
            "available",
            "mil",
            "hai",
            "kya",
            "kitne",
            "kaise",
            "chahiye",
            "rate",
            "please",
            "much",
            "how",
            "your",
          ].includes(w),
      );
    const match = words.length
      ? products
          .filter(
            (p) =>
              p.stock &&
              words.every((w) =>
                [p.name, p.category].join(" ").toLowerCase().includes(w),
              ),
          )
          .slice(0, 3)
      : [];
    const reply = /track|order status|order kaha/i.test(text)
      ? "Use your order ID and the phone number you entered at checkout."
      : /cash|cod|pay|upi/i.test(text)
        ? paymentInfo.answer
        : /delivery|shipping|delivery charge/i.test(text)
          ? "Delivery is ₹59, or free on orders of ₹999 or more."
          : /return|cancel|refund/i.test(text)
            ? s.returns
            : /open|store|address|hours|location|contact|shop|timing|dukan|dukaan|pata|number/i.test(
                  text,
                )
              ? [s.address, s.hours, s.phone, s.email]
                  .filter(Boolean)
                  .join(" · ")
              : match.length
                ? match
                    .map(
                      (p) => p.name + " — ₹" + p.price.toLocaleString("en-IN"),
                    )
                    .join("\n")
                : "I can help with store hours, shipping, payments and returns. Send your question to our team for a personal reply.";
    H((prev) => [...prev, { text, reply }]);
    Q("");
  }
  return (
    <div className="chat">
      {visible && (
        <section aria-label="Urban assistant">
          <div className="chathead row">
            <MessageCircleMore />
            <div>
              Urban Assistant<small>Automated store help</small>
            </div>
            <button aria-label="Close chat" onClick={() => V(false)}>
              <X />
            </button>
          </div>
          <div className="thread" ref={thread} aria-live="polite">
            <p>Hi! What can I help you find today?</p>
            {chat.map(({ text, reply }, i) => (
              <React.Fragment key={i}>
                <p className="mine">{text}</p>
                <p>{reply}</p>
              </React.Fragment>
            ))}
          </div>
          <div className="suggest">
            {["Delivery", "Store hours", "Returns"].map((q) => (
              <button key={q} onClick={() => ask(q)}>
                {q}
              </button>
            ))}
            <button
              onClick={() => {
                V(false);
                open("Track order");
              }}
            >
              Track order
            </button>
          </div>
          <button
            className="human"
            onClick={() => {
              V(false);
              open("Send enquiry", {
                source: "Chat",
                message: query || chat.at(-1)?.text || "",
              });
            }}
          >
            Send enquiry to team <ArrowRight />
          </button>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              ask(query);
            }}
          >
            <input
              placeholder="Ask about products or delivery"
              value={query}
              maxLength="400"
              onChange={(e) => Q(e.target.value)}
            />
            <button aria-label="Send question">
              <Send />
            </button>
          </form>
        </section>
      )}
      {!visible && (
        <div className="dock">
          <button onClick={home}>
            <ArrowUp />
            Top
          </button>
          <button onClick={() => browse("All")}>
            <ShoppingBag />
            Shop
          </button>
          <button onClick={() => browse("Saved")}>
            <Heart />
            Saved
          </button>
          <button onClick={() => open("Your bag")}>
            <Package />
            Bag ({count})
          </button>
          <button
            className="bubble"
            aria-label="Open chat"
            onClick={() => V(true)}
          >
            <MessageCircleMore />
            <span>Chat</span>
          </button>
        </div>
      )}
    </div>
  );
}

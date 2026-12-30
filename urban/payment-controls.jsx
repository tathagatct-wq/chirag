import React, { useEffect, useState } from "react";
import {
  Banknote,
  CreditCard,
  Check,
  Search,
  ChevronLeft,
  ChevronRight,
  UsersRound,
  ShieldCheck,
  ArrowUpRight,
} from "lucide-react";

export function PaymentPolicy({ settings, change, busy, go }) {
  const { codDefault, exceptionCount, paymentRevision } = settings;
  const mode = codDefault ? "both" : "prepaid";
  function apply(next, all = false) {
    const label = next === "both" ? "Prepaid + COD" : "Prepaid only";
    const message = all
      ? "Apply “" +
        label +
        "” to everyone? This clears all individual payment rules. Existing orders will stay the same."
      : "Set “" +
        label +
        "” as the default for new and existing customers? Individual rules will stay in place.";
    if (confirm(message))
      change(
        "payments",
        {
          scope: all ? "everyone" : "store",
          mode: next,
          revision: paymentRevision,
        },
        all
          ? "All customers follow the store default"
          : "Default payment options updated",
      );
  }
  return (
    <section className="panel payPolicy">
      <div className="policyHead">
        <span>
          <ShieldCheck />
        </span>
        <div>
          <h3>Store payment options</h3>
          <p>
            Choose the default for new orders. Individual profile settings take
            priority.
          </p>
        </div>
      </div>
      <div
        className="methodGrid"
        role="group"
        aria-label="Default payment options"
      >
        {[
          [
            "prepaid",
            CreditCard,
            "Prepaid only",
            "Collect payment before dispatch.",
          ],
          [
            "both",
            Banknote,
            "Prepaid + COD",
            "Also let customers pay on delivery.",
          ],
        ].map(([key, Icon, label, help]) => (
          <button
            type="button"
            key={key}
            aria-pressed={mode === key}
            disabled={busy}
            onClick={() => {
              if (key !== mode) apply(key);
            }}
          >
            <Icon />
            <span>
              <b>{label}</b>
              <small>{help}</small>
            </span>
            <i>{mode === key && <Check />}</i>
          </button>
        ))}
      </div>
      {!settings.upi && (
        <p className="noUpi">
          UPI is not configured. Only customers with COD enabled can order.
        </p>
      )}
      <div className="policyFoot">
        <small>
          {exceptionCount === 0
            ? "Everyone follows the store default."
            : exceptionCount +
              " individual " +
              (exceptionCount === 1 ? "rule" : "rules") +
              " in effect."}
        </small>
        {exceptionCount > 0 && (
          <button
            type="button"
            className="accent"
            disabled={busy}
            onClick={() => apply(mode, true)}
          >
            Apply default to everyone
          </button>
        )}
        {go && (
          <button
            type="button"
            className="accent"
            onClick={() => go("Customers")}
          >
            Manage profiles <ArrowUpRight />
          </button>
        )}
      </div>
    </section>
  );
}

export function Customers({ api, settings, q, Q, busy, change }) {
  const [data, setData] = useState(null),
    [error, setError] = useState(""),
    [filter, setFilter] = useState("all"),
    [page, setPage] = useState(0);
  useEffect(() => {
    let current = true;
    api("admin/customers")
      .then((result) => {
        if (current) {
          setError("");
          setData(result);
        }
      })
      .catch((e) => {
        if (current) setError(e.message);
      });
    return () => {
      current = false;
    };
  }, [api, settings]);
  const people = data?.people || [];
  const search = q.trim().toLowerCase();
  const byId = /^[a-f0-9]{32}$/.test(search);
  const number = search
    .replace(/[ ()-]/g, "")
    .replace(/^(?:\+91|91(?=\d{10}$))/, "");
  const rows = people.filter((p) => {
    if (byId) return p.id === search;
    if (filter === "custom" && p.rule === "inherit") return false;
    if ((filter === "both" && !p.cod) || (filter === "prepaid" && p.cod))
      return false;
    if (number && p.phone?.includes(number)) return true;
    return [p.name, p.email].some((value) =>
      value?.toLowerCase().includes(search),
    );
  });
  const size = 12,
    last = Math.max(0, Math.ceil(rows.length / size) - 1),
    current = Math.min(last, page);
  const stale = data && data.paymentRevision !== settings.paymentRevision;
  return (
    <div className="peoplePage">
      <PaymentPolicy {...{ settings, busy, change }} />
      <section className="panel people">
        <div className="policyHead">
          <span>
            <UsersRound />
          </span>
          <div>
            <h3>Customer profiles {data && <em>{people.length}</em>}</h3>
            <p>
              Choose a payment rule beside a customer. Changes save immediately.
            </p>
          </div>
        </div>
        {byId ? (
          <div className="peopleTools">
            <button type="button" className="accent" onClick={() => Q("")}>
              <ChevronLeft /> Show all customers
            </button>
          </div>
        ) : (
          <div className="peopleTools">
            <label>
              <Search />
              <input
                type="search"
                aria-label="Search customers"
                placeholder="Name, mobile or email"
                value={q}
                onChange={(e) => {
                  Q(e.target.value);
                  setPage(0);
                }}
              />
            </label>
            <select
              aria-label="Filter payment options"
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value);
                setPage(0);
              }}
            >
              <option value="all">All customers</option>
              <option value="custom">Individual rules</option>
              <option value="both">COD enabled</option>
              <option value="prepaid">Prepaid only</option>
            </select>
          </div>
        )}
        {error ? (
          <p role="alert">{error}</p>
        ) : !data ? (
          <p>Loading customers…</p>
        ) : !rows.length ? (
          <p>
            {people.length
              ? "No matching customers."
              : "Profiles will appear when customers sign up."}
          </p>
        ) : (
          <>
            <div className="person personHead">
              <b>Customer</b>
              <b>Checkout</b>
              <b>Profile setting</b>
            </div>
            {rows.slice(current * size, (current + 1) * size).map((p) => (
              <div className="person" key={p.id}>
                <div className="contactName">
                  <i>
                    {(p.name || "?")
                      .trim()
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((n) => n[0])
                      .join("")
                      .toUpperCase()}
                  </i>
                  <div>
                    <b>{p.name}</b>
                    {p.phone && <small>+91 {p.phone}</small>}
                    {p.email && <small>{p.email}</small>}
                  </div>
                </div>
                <span className={p.cod ? "available" : "off"}>
                  {p.cod
                    ? settings.upi
                      ? "UPI + COD"
                      : "COD only"
                    : settings.upi
                      ? "Prepaid only"
                      : "Unavailable"}
                </span>
                <select
                  aria-label={"Payment rule for " + p.name}
                  disabled={busy || stale}
                  value={p.rule}
                  onChange={(e) =>
                    change(
                      "payments",
                      {
                        scope: "customer",
                        mode: e.target.value,
                        id: p.id,
                        revision: data.paymentRevision,
                      },
                      "Payment rule saved for " + p.name,
                    )
                  }
                >
                  <option value="inherit">Store default</option>
                  <option value="prepaid">Prepaid only</option>
                  <option value="both">Prepaid + COD</option>
                </select>
              </div>
            ))}
            {rows.length > size && (
              <div className="policyFoot">
                <small>
                  Page {current + 1} of {last + 1}
                </small>
                <div className="actions">
                  <button
                    disabled={current === 0}
                    aria-label="Previous customers"
                    onClick={() => setPage(current - 1)}
                  >
                    <ChevronLeft />
                  </button>
                  <button
                    disabled={current === last}
                    aria-label="Next customers"
                    onClick={() => setPage(current + 1)}
                  >
                    <ChevronRight />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}

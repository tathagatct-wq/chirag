import React, { useState } from "react";
import { BadgePercent } from "lucide-react";
export function discount(mrp, price) {
  if (!(mrp > 0 && price > 0 && price < mrp)) return 0;
  const percent = (100 * (mrp - price)) / mrp;
  return Number(percent.toFixed(percent < 0.1 || percent > 99.9 ? 4 : 1));
}
export function Pricing({ item }) {
  const [mrp, M] = useState(item.mrp ?? ""),
    [price, P] = useState(item.price ?? "");
  const valid = +price > 0 && +mrp >= +price;
  return (
    <div className="pricing">
      <div className="row">
        <label>
          MRP (₹)
          <input
            type="number"
            required
            name="mrp"
            min="1"
            max="1000000"
            value={mrp}
            onChange={(e) => M(e.target.value)}
            placeholder="1,000"
          />
        </label>
        <label>
          Sale price (₹)
          <input
            required
            type="number"
            name="price"
            min="1"
            max={mrp || 1000000}
            value={price}
            onChange={(e) => P(e.target.value)}
            placeholder="700"
          />
        </label>
      </div>
      <output aria-live="polite" className={valid ? "valid" : ""}>
        <BadgePercent />
        {valid ? (
          <>
            <b>{discount(+mrp, +price)}% OFF</b>Customer saves ₹
            {(mrp - price).toLocaleString("en-IN")}
          </>
        ) : mrp && price ? (
          "Price must be positive and no higher than MRP."
        ) : (
          "Enter both prices to see the discount."
        )}
      </output>
    </div>
  );
}

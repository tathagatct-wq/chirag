// The first catalog sheet is a sprite. Each rectangle is [left, top, width, height].
const collection = [
  [
    "Multimedia Tower Speaker",
    "Audio",
    2499,
    "A floor-standing speaker with Bluetooth, USB, FM, AUX and a remote for your home audio setup.",
    [16, 19, 303, 319],
  ],
  [
    "Foldable Dual Camera Drone",
    "Gadgets",
    2999,
    "A foldable camera drone with controller and travel case. Includes altitude hold and one-key return.",
    [337, 20, 275, 317],
  ],
  [
    "Microfiber Cloths · Pack of 6",
    "Essentials",
    199,
    "Six soft, reusable 40 × 40 cm cloths for screens, glasses and everyday cleaning.",
    [629, 19, 284, 318],
  ],
  [
    "Wireless Game Controller",
    "Gaming",
    799,
    "Wireless gamepad with a built-in display, rechargeable battery and vibration feedback. Ask us about device compatibility.",
    [930, 20, 279, 317],
  ],
  [
    "Keephone Kevlar Power Bank",
    "Power Banks",
    1299,
    "A slim 10,000 mAh power bank with a textured finish and support for PD and QC charging.",
    [1225, 19, 294, 318],
  ],
  [
    "3-Head Fascia Massage Gun",
    "Gadgets",
    1199,
    "Compact handheld massager with three heads and adjustable speeds for home or travel.",
    [16, 534, 286, 282],
  ],
  [
    "M11 Handheld Mini Fan",
    "Gadgets",
    499,
    "A portable rechargeable fan with three speed settings and a digital display. Colour varies by availability.",
    [321, 535, 272, 281],
  ],
  [
    "Silver Key Chain Collection",
    "Keychains",
    149,
    "Sports and character designs with a metal ring. Price per piece. Contact us to check the available designs.",
    [614, 535, 306, 281],
  ],
  [
    "Starbucks Cup Key Chain",
    "Keychains",
    199,
    "A miniature green coffee cup with a strap and metal ring for keys or bags. Price per piece.",
    [938, 535, 280, 281],
  ],
  [
    "Kids Walkie Talkie · Pair",
    "Toys",
    599,
    "A pair of colourful handheld walkie talkies with screens for indoor and outdoor play.",
    [1237, 535, 282, 281],
  ],
].map(([name, category, price, description, rect], i) => ({
  id: "range-" + i,
  name,
  category,
  price,
  mrp: price,
  description,
  rect,
  stock: 5,
  image: "/img/range.webp",
}));

function upgrade(s) {
  s.enquiries ??= [];
  s.giftClaims ??= {};
  s.riders ??= [];
  s.settings ??= {
    address: "Karol Bagh, New Delhi",
    email: "",
    phone: "+91 95609 50331",
    hours: "Mon – Sat, 9 am – 8 pm · Sunday closed",
    returns:
      "For a return or cancellation request, contact us with your order ID. Our team will check the order and confirm the options available.",
  };
  if (!s.catalogV2) {
    const additions = collection.filter(
      (p) =>
        !s.products.some(
          (x) => x.id === p.id || x.name.toLowerCase() === p.name.toLowerCase(),
        ),
    );
    s.products.unshift(...structuredClone(additions));
    const picks = [
      "2",
      "1",
      "7",
      "4",
      "range-1",
      "range-6",
      "range-0",
      "range-4",
    ];
    for (const p of s.products) p.featured = picks.includes(p.id);
    s.catalogV2 = true;
  }
}
module.exports = upgrade;

# BLOOM

**Every Flower Has a Feeling.** BLOOM is a responsive flower-shop storefront prototype. Customers can discover arrangements, build an order, and follow its status; a separate admin dashboard provides tools for managing the demo store.

> **Prototype notice:** BLOOM is a front-end-only demonstration. It has no server, database, payment gateway, or courier integration. Accounts, products, carts, orders, and other changes are stored in the browser's `localStorage` and are not shared between browsers or devices.

## Features

### Storefront

- Indonesian and English interface, with the selected language remembered in the browser.
- Responsive home page with featured arrangements and a bouquet matcher for occasion/feeling, style, and size.
- Product catalog with search, feeling and arrangement-type filters, and sorting by popularity, newest, or price.
- Product pages with arrangement size options, related products, customer reviews, and helpful-review votes.
- Shopping cart with quantity controls, wishlist, and a checkout flow for recipient, delivery, and payment details.
- Demo coupons: `BLOOM10`, `FIRSTBLOOM` (minimum purchase Rp300.000), and `FREESHIP`.
- Order history, payment confirmation screens, and order tracking with status timelines.
- Theme and color preferences saved in the browser.

### Admin dashboard

The admin page includes an overview and sections for products, orders, promotions/coupons, and customers/reviews. It supports demo CRUD workflows such as editing products and stock, changing order statuses, managing coupons, and moderating reviews.

## Pages

| Page | File | Purpose |
| --- | --- | --- |
| Home | [`index.html`](index.html) | Featured products, bouquet matcher, and store introduction |
| Catalog | [`catalog.html`](catalog.html) | Search, filter, and sort arrangements |
| Product | [`product.html`](product.html) | Product details, sizes, and reviews; accepts a product ID in the URL |
| Cart | [`cart.html`](cart.html) | Review and edit cart items |
| Checkout | [`checkout.html`](checkout.html) | Enter recipient and delivery details and place a demo order |
| Payment | [`payment.html`](payment.html) | View payment instructions and simulate confirmation |
| Orders | [`orders.html`](orders.html) | View the signed-in demo user's orders |
| Tracking | [`tracking.html`](tracking.html) | Look up an order and view its tracking timeline |
| Wishlist | [`wishlist.html`](wishlist.html) | View saved products |
| Login | [`login.html`](login.html) | Sign in to a demo account |
| Register | [`register.html`](register.html) | Create a browser-local demo account |
| Admin | [`admin.html`](admin.html) | Manage the demo store |

## Run locally

No package installation or build step is required. Serve the project folder over HTTP, then open the home page in a browser.

For example, with Python installed:

```powershell
py -m http.server 8000
```

Open <http://localhost:8000>. Alternatively, open the project in VS Code and use the Live Server extension.

The interface loads fonts and Material Symbols from Google Fonts, so an internet connection is needed for those assets. The rest of the site is served from this project.

## Demo admin account

On a fresh browser origin, the seeded admin account is:

- **Email:** `admin@bloom.id`
- **Password:** `admin123`

This account is for local demonstration only. Do not reuse the credentials or enter real customer, account, or payment information.

## Technology and data

- HTML, CSS, and vanilla JavaScript; no framework or package manager is required.
- Browser `localStorage` is the data layer. The `bloom.` key prefix is used for application data.
- Initial product, review, and order examples are provided in [`js/data.js`](js/data.js) and seeded by [`js/store.js`](js/store.js).
- Payment methods, delivery options, sizes, order statuses, and default coupons are demo flows. Payment confirmation and shipment progress do not contact real providers.
- The password hashing and client-side role checks are demonstration code, not production authentication or security controls.

To clear this site's demo data for the current browser origin, open the browser developer console on the site and run:

```js
Object.keys(localStorage)
  .filter((key) => key.startsWith('bloom.'))
  .forEach((key) => localStorage.removeItem(key));
location.reload();
```

This removes BLOOM data stored for the current origin; it does not affect other browsers or devices.

## Project structure

```text
.
├── assets/
│   ├── featured/       # Homepage banner images
│   └── products/       # Product images (p01.jpg, p02.jpg, ...)
├── css/
│   ├── tokens.css      # Design tokens and theme variables
│   ├── base.css        # Shared layout and components
│   ├── home.css        # Homepage styles
│   └── styles.css      # Shared page and storefront styles
├── js/
│   ├── data.js         # Seed catalog, reviews, and demo orders
│   ├── store.js        # localStorage data layer and demo business rules
│   ├── i18n.js         # Indonesian/English translations
│   ├── color-engine.js # Theme and color preferences
│   ├── ui.js           # Shared UI helpers and interactions
│   ├── home.js         # Homepage interactions
│   ├── catalog.js      # Catalog behavior
│   ├── product.js      # Product details and reviews
│   ├── admin.js        # Admin dashboard
│   ├── app.js          # Shared application behavior
│   └── motion.js       # Motion and interaction effects
├── index.html
├── catalog.html
├── product.html
├── cart.html
├── checkout.html
├── payment.html
├── orders.html
├── tracking.html
├── wishlist.html
├── login.html
├── register.html
└── admin.html
```

Product image paths follow `assets/products/<product-id>.jpg` (for example, `p01.jpg`). If an image is unavailable, the product data layer can display a generated floral placeholder.

## Deployment

Because this is a static site, it can be hosted on GitHub Pages or another static web host. For GitHub Pages, select the `main` branch and repository root as the publishing source in the repository's **Settings → Pages**. No backend configuration is provided; browser-local demo data remains specific to each visitor's browser.

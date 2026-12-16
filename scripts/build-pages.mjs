#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(process.cwd());
const PRODUCTS_PATH = path.join(ROOT, 'data', 'products.json');
const products = JSON.parse(fs.readFileSync(PRODUCTS_PATH, 'utf8'));
const TODAY = '2026-12-15';

const SKIN_GUIDES = [
  {
    slug: 'oily-skin',
    skinType: 'Oily',
    title: 'Best K-Beauty for Oily Skin — Verified Buyer Reviews',
    headline: 'Best K-Beauty for Oily Skin',
    description: 'Lightweight Korean sunscreens, non-clogging cleansers, soothing toners, and gel moisturizers reviewed by real purchase-verified buyers with oily skin.',
    intro: 'Oily skin needs hydration without heavy occlusives. Browse curated Korean skincare suited for excess sebum and congested pores, backed by receipt-verified reviews from oily-skin shoppers.'
  },
  {
    slug: 'dry-skin',
    skinType: 'Dry',
    title: 'Best K-Beauty for Dry Skin — Verified Buyer Reviews',
    headline: 'Best K-Beauty for Dry Skin',
    description: 'Ceramide barrier creams, hyaluronic acid serums, and milky Korean toners rated by real purchase-verified buyers with dry or flaky skin.',
    intro: 'Dry and dehydrated skin thrives on ceramides, panthenol, and layered humectants. Explore top Korean barrier creams and hydrating serums rated by verified dry-skin buyers.'
  },
  {
    slug: 'combination-skin',
    skinType: 'Combination',
    title: 'Best K-Beauty for Combination Skin — Verified Buyer Reviews',
    headline: 'Best K-Beauty for Combination Skin',
    description: 'Balanced Korean skincare picks for oily T-zones and dry cheeks, reviewed by verified buyers with combination skin.',
    intro: 'Finding products that hydrate dry cheeks without triggering T-zone shine is tricky. See which K-beauty staples real buyers with combination skin actually repurchase.'
  },
  {
    slug: 'sensitive-skin',
    skinType: 'Sensitive',
    title: 'Best K-Beauty for Sensitive Skin — Verified Buyer Reviews',
    headline: 'Best K-Beauty for Sensitive Skin',
    description: 'Fragrance-free centella ampoules, ceramide cleansers, and barrier-repair Korean skincare reviewed by real buyers with sensitive or redness-prone skin.',
    intro: 'Sensitive, reactive, or retinoid-irritated skin needs gentle, low-pH, fragrance-free formulas. Browse derm-loved K-beauty picks vetted by verified sensitive-skin shoppers.'
  },
  {
    slug: 'normal-skin',
    skinType: 'Normal',
    title: 'Best K-Beauty for Normal Skin — Verified Buyer Reviews',
    headline: 'Best K-Beauty for Normal Skin',
    description: 'Everyday Korean sunscreens, glass-skin essences, and brightening serums reviewed by purchase-verified buyers with normal skin.',
    intro: 'Looking for daily K-beauty staples that maintain glow, tone, and UV protection without gimmicks? Explore verified buyer verdicts for normal skin.'
  }
];

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function skinToSlug(skin) {
  return `${skin.toLowerCase()}-skin`;
}

function renderHead({ title, description, canonical, jsonLd }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="robots" content="index, follow">
<link rel="canonical" href="${esc(canonical)}">
<link rel="icon" type="image/x-icon" href="/favicon.ico">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png">
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">

<meta property="og:type" content="website">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="https://ratemykbeauty.com/og-image.png">
<meta property="og:site_name" content="ratemykbeauty.com">
<meta property="og:locale" content="en_US">

<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:url" content="${esc(canonical)}">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="https://ratemykbeauty.com/og-image.png">

<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=DM+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/styles.css">
${jsonLd ? `<script type="application/ld+json">\n${JSON.stringify(jsonLd, null, 2)}\n</script>` : ''}
<script async src="https://www.googletagmanager.com/gtag/js?id=G-PCC20Y550X"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  gtag('config', 'G-PCC20Y550X');
</script>
<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
</head>`;
}

function renderNav(active = '') {
  return `<header class="site-nav">
  <div class="nav-inner">
    <a href="/" class="logo">rate<em>my</em>kbeauty<em>.</em>com</a>
    <nav aria-label="Primary navigation">
      <ul class="nav-links">
        <li><a href="/products" class="${active === 'catalog' ? 'active' : ''}">Catalog</a></li>
        <li><a href="/best/oily-skin" class="${active === 'skin' ? 'active' : ''}">By Skin Type</a></li>
        <li><a href="/#reviews">Reviews</a></li>
        <li><a href="/#how">How it works</a></li>
      </ul>
    </nav>
    <div class="nav-actions">
      <button type="button" class="btn btn-primary" data-open-review>Write a review ↗</button>
    </div>
  </div>
</header>`;
}

function renderFooter() {
  return `<footer class="site-footer">
  <div class="container">
    <div class="footer-logo">rate<em>my</em>kbeauty<em>.</em>com</div>
    <p>Independent, purchase-verified K-beauty reviews — no brand deals, ever.</p>
    <div class="footer-links">
      <a href="/">Home</a>
      <a href="/products">Product Catalog</a>
      <a href="/best/oily-skin">Best for Oily Skin</a>
      <a href="/best/dry-skin">Best for Dry Skin</a>
      <a href="/best/combination-skin">Best for Combination Skin</a>
      <a href="/best/sensitive-skin">Best for Sensitive Skin</a>
      <a href="/privacy.html">Privacy Policy</a>
      <a href="/terms.html">Terms of Service</a>
    </div>
    <p style="margin-top:16px;font-size:12px;opacity:0.55;">© 2026 ratemykbeauty.com — Receipts are privately verified and never published.</p>
  </div>
</footer>`;
}

function buildCatalogIndex() {
  const canonical = 'https://ratemykbeauty.com/products';
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'K-Beauty Product Catalog — ratemykbeauty.com',
    url: canonical,
    description: `Browse ${products.length} curated Korean skincare products with receipt-verified buyer reviews, ingredients, and authentic retailer links.`
  };

  const html = `${renderHead({
    title: 'K-Beauty Product Catalog — Receipt-Verified Reviews | ratemykbeauty.com',
    description: `Browse ${products.length} top Korean skincare products across COSRX, Beauty of Joseon, Torriden, Aestura, Illiyoon, Anua, Round Lab, and Skin1004 with purchase-verified reviews.`,
    canonical,
    jsonLd
  })}
<body data-page="catalog">
${renderNav('catalog')}
<main>
  <section class="product-hero">
    <div class="container">
      <div class="breadcrumb"><a href="/">Home</a> <span>/</span> <span>Product Catalog</span></div>
      <div class="section-label">Curated K-Beauty Directory</div>
      <h1 style="font-family:var(--font-serif);font-size:clamp(32px,5vw,48px);color:var(--pink-deep);line-height:1.1;margin-bottom:12px;">Explore Verified K-Beauty Products</h1>
      <p style="color:var(--text-muted);max-width:600px;margin-bottom:24px;">Compare viral TikTok favorites and Olive Young #1 bestsellers with key ingredients, skin-type suitability, authentic purchase links, and receipt-verified reviews.</p>

      <div class="filters-bar" style="grid-template-columns:1.5fr 1fr 1fr;margin-bottom:18px;">
        <input type="search" id="catalogSearch" class="form-input" placeholder="Search by product, brand, or ingredient (e.g. ceramide, rice, snail)...">
        <select id="catalogBrand" class="form-select" aria-label="Filter by brand">
          <option value="">All brands</option>
        </select>
        <select id="catalogSort" class="form-select" aria-label="Sort products">
          <option value="reviewed">Sort: Most Reviewed</option>
          <option value="rating">Sort: Highest Rated</option>
          <option value="az">Sort: A–Z</option>
        </select>
      </div>

      <div class="filter-tabs" id="catalogCategoryTabs" role="tablist">
        <button type="button" class="tab-btn active" data-category="All">All</button>
        <button type="button" class="tab-btn" data-category="Sunscreen">Sunscreen</button>
        <button type="button" class="tab-btn" data-category="Serum & Essence">Serum &amp; Essence</button>
        <button type="button" class="tab-btn" data-category="Moisturizer">Moisturizer</button>
        <button type="button" class="tab-btn" data-category="Cleanser">Cleanser</button>
        <button type="button" class="tab-btn" data-category="Toner & Pad">Toner &amp; Pad</button>
        <button type="button" class="tab-btn" data-category="Mask & Lip">Mask &amp; Lip</button>
      </div>
      <div id="catalogCountLabel" style="font-size:13px;color:var(--text-muted);">Showing ${products.length} curated K-Beauty products</div>
    </div>
  </section>

  <section class="section">
    <div class="container">
      <div class="products-grid" id="catalogDirectoryGrid">
        ${products.map(p => `
          <a class="product-card" href="/products/${encodeURIComponent(p.slug)}">
            <div class="product-card-top">
              <span class="product-brand">${esc(p.brand)}</span>
              ${p.viralTag ? `<span class="viral-tag">${esc(p.viralTag)}</span>` : ''}
            </div>
            <div class="product-name">${esc(p.name)}</div>
            <div class="product-meta-line"><span>${esc(p.category)}</span><span>·</span><span>${esc(p.priceRange)}</span></div>
            <div class="product-ingredients-preview">Key: ${esc(p.keyIngredients.slice(0, 3).join(', '))}</div>
          </a>`).join('')}
      </div>
    </div>
  </section>
</main>
${renderFooter()}
<script src="/assets/app.js"></script>
</body>
</html>
`;

  fs.mkdirSync(path.join(ROOT, 'products'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'products', 'index.html'), html);
}

function buildProductPage(p) {
  const canonical = `https://ratemykbeauty.com/products/${p.slug}`;
  const fullName = `${p.brand} ${p.name}`;
  const related = products
    .filter(other => other.slug !== p.slug && (other.category === p.category || other.brand === p.brand))
    .slice(0, 4);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: fullName,
    brand: { '@type': 'Brand', name: p.brand },
    category: p.category,
    description: p.summary,
    url: canonical
  };

  const html = `${renderHead({
    title: `${fullName} Reviews — Verified Buyers | ratemykbeauty.com`,
    description: `Is ${fullName} worth the hype? Read purchase-verified reviews by skin type, key ingredients (${p.keyIngredients.slice(0, 3).join(', ')}), and authentic places to buy.`,
    canonical,
    jsonLd
  })}
<body data-page="product" data-product-slug="${esc(p.slug)}">
${renderNav('catalog')}
<main>
  <section class="product-hero">
    <div class="container">
      <div class="breadcrumb">
        <a href="/">Home</a> <span>/</span>
        <a href="/products">Catalog</a> <span>/</span>
        <span>${esc(p.brand)}</span> <span>/</span>
        <span>${esc(p.name)}</span>
      </div>

      <div class="product-detail-grid">
        <div class="product-detail-main">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <span class="product-brand" style="font-size:12.5px;">${esc(p.brand)}</span>
            <span class="viral-tag">${esc(p.category)}</span>
            ${p.viralTag ? `<span class="viral-tag tiktok">${esc(p.viralTag)}</span>` : ''}
          </div>
          <h1>${esc(p.name)}</h1>
          <p class="product-summary-text">${esc(p.summary)}</p>

          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <button type="button" class="btn btn-primary" data-open-review data-product-name="${esc(p.name)}" data-product-brand="${esc(p.brand)}">Verify purchase &amp; review this product</button>
            <a href="#product-reviews" class="btn btn-outline">Jump to verified reviews ↓</a>
          </div>

          <div class="detail-spec-grid">
            <div class="spec-box">
              <div class="spec-label">Best For Skin Types</div>
              <div class="chip-list">
                ${p.bestFor.map(s => `<a class="spec-chip" href="/best/${skinToSlug(s)}">${esc(s)}</a>`).join('')}
              </div>
            </div>
            <div class="spec-box">
              <div class="spec-label">Target Concerns</div>
              <div class="chip-list">
                ${p.concerns.map(c => `<span class="spec-chip">${esc(c)}</span>`).join('')}
              </div>
            </div>
            <div class="spec-box">
              <div class="spec-label">Key Ingredients</div>
              <div class="chip-list">
                ${p.keyIngredients.map(i => `<span class="spec-chip">${esc(i)}</span>`).join('')}
              </div>
            </div>
            <div class="spec-box">
              <div class="spec-label">Typical US Price &amp; Size</div>
              <div style="font-size:14.5px;font-weight:600;color:var(--text);">${esc(p.priceRange)} <span style="font-weight:400;color:var(--text-muted);">(${esc(p.size)})</span></div>
            </div>
          </div>
        </div>

        <aside class="product-sidebar-card">
          <div class="rating-summary-big">
            <div class="score-giant" id="pdScore">—</div>
            <div>
              <div class="stars" id="pdStars" style="font-size:18px;">☆☆☆☆☆</div>
              <div id="pdCount" style="font-size:13px;font-weight:600;color:var(--text);margin-top:2px;">Loading verified reviews...</div>
              <div id="pdRepurchase" style="font-size:12px;color:var(--green-dark);margin-top:2px;">100% receipt-verified</div>
            </div>
          </div>

          <div class="spec-label" style="margin-bottom:4px;">Where to Buy Authentic</div>
          <div class="retailer-list">
            ${(p.retailers || []).map(r => `
              <a class="retailer-link" href="${esc(r.url)}" target="_blank" rel="noopener noreferrer nofollow">
                <span>${esc(r.name)}</span>
                <span style="color:var(--pink-dark);font-size:12px;">Check price ↗</span>
              </a>`).join('')}
          </div>
          <p class="counterfeit-note">Tip: To avoid counterfeit K-beauty, check that Amazon listings are sold by the official brand storefront or order from Olive Young Global, YesStyle, Sephora, or Ulta. Retailer links never influence ratings.</p>
        </aside>
      </div>
    </div>
  </section>

  <section class="section section-soft" id="product-reviews">
    <div class="container">
      <div class="section-header-row">
        <div>
          <div class="section-label">Verified buyer verdicts</div>
          <h2 class="section-title">Honest Reviews for ${esc(p.name)}</h2>
          <p class="section-desc">All receipts are privately verified and never displayed publicly.</p>
        </div>
        <button type="button" class="btn btn-primary" data-open-review data-product-name="${esc(p.name)}" data-product-brand="${esc(p.brand)}">+ Add your review</button>
      </div>
      <div class="reviews-grid" id="pdReviewsGrid">
        <div class="skeleton-card"><div class="skeleton" style="height:18px;width:55%;margin-bottom:14px;"></div><div class="skeleton" style="height:14px;width:100%;margin-bottom:8px;"></div><div class="skeleton" style="height:14px;width:82%;"></div></div>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="container">
      <div class="section-header-row">
        <div>
          <div class="section-label">Compare similar picks</div>
          <h2 class="section-title">Related K-Beauty Products</h2>
        </div>
        <a href="/products" class="btn btn-outline">Full catalog →</a>
      </div>
      <div class="products-grid">
        ${related.map(r => `
          <a class="product-card" href="/products/${encodeURIComponent(r.slug)}">
            <div class="product-card-top">
              <span class="product-brand">${esc(r.brand)}</span>
              ${r.viralTag ? `<span class="viral-tag">${esc(r.viralTag)}</span>` : ''}
            </div>
            <div class="product-name">${esc(r.name)}</div>
            <div class="product-meta-line"><span>${esc(r.category)}</span><span>·</span><span>${esc(r.priceRange)}</span></div>
            <div class="product-ingredients-preview">Key: ${esc(r.keyIngredients.slice(0, 3).join(', '))}</div>
          </a>`).join('')}
      </div>
    </div>
  </section>
</main>
${renderFooter()}
<script src="/assets/app.js"></script>
</body>
</html>
`;

  fs.writeFileSync(path.join(ROOT, 'products', `${p.slug}.html`), html);
}

function buildSkinGuidePage(g) {
  const canonical = `https://ratemykbeauty.com/best/${g.slug}`;
  const matching = products.filter(p => p.bestFor.includes(g.skinType));

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: g.title,
    url: canonical,
    description: g.description
  };

  const html = `${renderHead({
    title: `${g.title} | ratemykbeauty.com`,
    description: g.description,
    canonical,
    jsonLd
  })}
<body data-page="skin" data-skin-type="${esc(g.skinType)}">
${renderNav('skin')}
<main>
  <section class="product-hero">
    <div class="container">
      <div class="breadcrumb"><a href="/">Home</a> <span>/</span> <span>Skin Type Guides</span> <span>/</span> <span>${esc(g.skinType)} Skin</span></div>
      <div class="section-label">Skin Twin Guide</div>
      <h1 style="font-family:var(--font-serif);font-size:clamp(32px,5vw,48px);color:var(--pink-deep);line-height:1.1;margin-bottom:12px;">${esc(g.headline)}</h1>
      <p style="color:var(--text-muted);max-width:640px;margin-bottom:24px;">${esc(g.intro)}</p>

      <div class="skin-strip" style="justify-content:flex-start;">
        ${SKIN_GUIDES.map(other => `
          <a class="skin-pill-link ${other.slug === g.slug ? 'active' : ''}" href="/best/${other.slug}">${esc(other.skinType)} Skin</a>`).join('')}
      </div>
    </div>
  </section>

  <section class="section">
    <div class="container">
      <div class="section-header-row">
        <div>
          <div class="section-label">${matching.length} curated picks</div>
          <h2 class="section-title">Top K-Beauty Matches for ${esc(g.skinType)} Skin</h2>
        </div>
        <button type="button" class="btn btn-primary" data-open-review>Add your ${esc(g.skinType.toLowerCase())} skin review</button>
      </div>
      <div class="products-grid" id="skinGuideProducts">
        ${matching.map(p => `
          <a class="product-card" href="/products/${encodeURIComponent(p.slug)}">
            <div class="product-card-top">
              <span class="product-brand">${esc(p.brand)}</span>
              ${p.viralTag ? `<span class="viral-tag">${esc(p.viralTag)}</span>` : ''}
            </div>
            <div class="product-name">${esc(p.name)}</div>
            <div class="product-meta-line"><span>${esc(p.category)}</span><span>·</span><span>${esc(p.priceRange)}</span></div>
            <div class="product-ingredients-preview">Key: ${esc(p.keyIngredients.slice(0, 3).join(', '))}</div>
          </a>`).join('')}
      </div>
    </div>
  </section>

  <section class="section section-soft">
    <div class="container">
      <div class="section-header-row">
        <div>
          <div class="section-label">Real buyer feedback</div>
          <h2 class="section-title">Verified Reviews from ${esc(g.skinType)} Skin Shoppers</h2>
        </div>
      </div>
      <div class="reviews-grid" id="skinGuideReviews">
        <div class="skeleton-card"><div class="skeleton" style="height:18px;width:55%;margin-bottom:14px;"></div><div class="skeleton" style="height:14px;width:100%;margin-bottom:8px;"></div></div>
      </div>
    </div>
  </section>
</main>
${renderFooter()}
<script src="/assets/app.js"></script>
</body>
</html>
`;

  fs.mkdirSync(path.join(ROOT, 'best'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'best', `${g.slug}.html`), html);
}

function buildSitemap() {
  const urls = [
    { loc: 'https://ratemykbeauty.com/', changefreq: 'daily', priority: '1.0' },
    { loc: 'https://ratemykbeauty.com/products', changefreq: 'daily', priority: '0.9' },
    ...SKIN_GUIDES.map(g => ({
      loc: `https://ratemykbeauty.com/best/${g.slug}`,
      changefreq: 'weekly',
      priority: '0.85'
    })),
    ...products.map(p => ({
      loc: `https://ratemykbeauty.com/products/${p.slug}`,
      changefreq: 'weekly',
      priority: '0.8'
    })),
    { loc: 'https://ratemykbeauty.com/privacy.html', changefreq: 'yearly', priority: '0.3' },
    { loc: 'https://ratemykbeauty.com/terms.html', changefreq: 'yearly', priority: '0.3' }
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url>
    <loc>${u.loc}</loc>
    <lastmod>${TODAY}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`).join('\n')}
</urlset>
`;
  fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), xml);
  return urls.length;
}

buildCatalogIndex();
products.forEach(buildProductPage);
SKIN_GUIDES.forEach(buildSkinGuidePage);
const totalUrls = buildSitemap();

console.log(`Generated catalog index, ${products.length} product pages, ${SKIN_GUIDES.length} skin guides, and sitemap.xml (${totalUrls} URLs).`);

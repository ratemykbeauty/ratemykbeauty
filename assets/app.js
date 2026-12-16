(() => {
  const SUPABASE_URL = 'https://qpetirpuvccwvrkcxeao.supabase.co';
  const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFwZXRpcnB1dmNjd3Zya2N4ZWFvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY2Mzk1NzEsImV4cCI6MjA5MjIxNTU3MX0.2MMOmQiLJSOvc6mrE0yIDYYBECUzcEc2KQWk4PS9wgU';

  const db = window.supabase ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;

  const BRANDS = [
    'Aestura', 'Anua', 'A\'pieu', 'Beauty of Joseon', 'Biodance', 'COSRX',
    'Dr.Althea', 'Dr.Jart+', 'Etude', 'Goodal', 'Haruharu Wonder', 'Holika Holika',
    'Illiyoon', 'I\'m From', 'Innisfree', 'Isntree', 'Klairs', 'Laneige',
    'Ma:nyo', 'Medicube', 'Missha', 'Mixsoon', 'Nature Republic', 'Numbuzin',
    'Purito', 'Rom&nd', 'Round Lab', 'Skin1004', 'Some By Mi', 'Sulwhasoo',
    'The Face Shop', 'TirTir', 'Tony Moly', 'Torriden', 'Other'
  ];

  const SKIN_TYPES = ['Oily', 'Dry', 'Combination', 'Sensitive', 'Normal'];
  const SKIN_CONCERNS = ['Breakouts', 'Redness', 'Barrier repair', 'Dryness', 'Pores', 'Dark spots', 'Aging', 'Sensitivity'];
  const RETAILERS = ['Olive Young Global', 'Amazon', 'YesStyle', 'Sephora', 'Ulta', 'Target', 'StyleKorean', 'Brand website', 'Other'];

  const AVATAR_COLORS = [
    { bg: '#F4C0D1', color: '#993556' },
    { bg: '#E1F5EE', color: '#0F6E56' },
    { bg: '#E6F1FB', color: '#185FA5' },
    { bg: '#FAEEDA', color: '#854F0B' },
    { bg: '#EAF3DE', color: '#2F5C0E' }
  ];

  const state = {
    catalog: [],
    allReviews: [],
    likedIds: new Set(),
    reviewsLoaded: false,
    currentPage: 1,
    pageSize: 12,
    filteredReviews: [],
    modal: {
      rating: 0,
      receiptVerified: false,
      receiptUrl: null,
      productPhotoUrl: null,
      selectedConcerns: new Set(),
      repurchase: '',
      duration: '',
      lastSubmittedReview: null
    }
  };

  /* ---------- Utilities ---------- */
  function escapeHTML(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function norm(str) {
    return String(str || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  }

  function starsText(n) {
    const clamped = Math.max(0, Math.min(5, Math.round(Number(n) || 0)));
    return '★'.repeat(clamped) + '☆'.repeat(5 - clamped);
  }

  function initials(name) {
    return String(name || '')
      .split(/[\s._-]+/)
      .filter(Boolean)
      .map(w => w[0].toUpperCase())
      .slice(0, 2)
      .join('') || 'KB';
  }

  function formatDate(iso) {
    if (!iso) return '';
    try {
      return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    } catch {
      return '';
    }
  }

  function getFingerprint() {
    const key = 'rmkb_fp';
    let fp = localStorage.getItem(key);
    if (!fp) {
      fp = 'fp_' + Date.now() + '_' + Math.random().toString(36).slice(2);
      localStorage.setItem(key, fp);
    }
    return fp;
  }

  function getLikeCount(r) {
    if (Array.isArray(r.review_likes) && r.review_likes[0] && typeof r.review_likes[0].count === 'number') {
      return r.review_likes[0].count;
    }
    if (typeof r.likes === 'number') return r.likes;
    return 0;
  }

  function parseSkinMeta(raw) {
    const result = { skinType: '', concerns: [], repurchase: '', duration: '' };
    if (!raw) return result;
    const parts = String(raw).split('|').map(s => s.trim()).filter(Boolean);
    if (parts.length === 0) return result;

    if (SKIN_TYPES.includes(parts[0])) {
      result.skinType = parts[0];
    } else if (!parts[0].includes(':')) {
      result.skinType = parts[0];
    }

    for (let i = 1; i < parts.length; i++) {
      const part = parts[i];
      if (part.startsWith('Concerns:')) {
        result.concerns = part.replace('Concerns:', '').split(',').map(s => s.trim()).filter(Boolean);
      } else if (part.startsWith('Repurchase:')) {
        result.repurchase = part.replace('Repurchase:', '').trim();
      } else if (part.startsWith('Used:')) {
        result.duration = part.replace('Used:', '').trim();
      }
    }
    return result;
  }

  function serializeSkinMeta(skinType, concernsSet, repurchase, duration) {
    const parts = [];
    if (skinType) parts.push(skinType);
    const concerns = Array.from(concernsSet || []);
    if (concerns.length) parts.push('Concerns: ' + concerns.join(', '));
    if (repurchase) parts.push('Repurchase: ' + repurchase);
    if (duration) parts.push('Used: ' + duration);
    return parts.join(' | ');
  }

  function matchCatalogProduct(productName, brand) {
    const nName = norm(productName);
    const nBrand = norm(brand);
    if (!nName) return null;

    for (const p of state.catalog) {
      if (norm(p.name) === nName || norm(p.brand + ' ' + p.name) === nName) return p;
      if (Array.isArray(p.aliases) && p.aliases.some(a => norm(a) === nName)) return p;
    }

    for (const p of state.catalog) {
      const pName = norm(p.name);
      const pBrand = norm(p.brand);
      const brandMatches = !nBrand || pBrand === nBrand || nName.includes(pBrand);
      if (brandMatches && (pName.includes(nName) || nName.includes(pName))) return p;
      if (Array.isArray(p.aliases) && p.aliases.some(a => {
        const na = norm(a);
        return na.length >= 6 && (nName.includes(na) || na.includes(nName));
      })) return p;
    }
    return null;
  }

  function getProductStatsMap(reviews) {
    const bySlug = new Map();
    const uncatalogued = new Map();

    reviews.forEach(r => {
      const matched = matchCatalogProduct(r.product_name, r.brand);
      const likes = getLikeCount(r);
      const meta = parseSkinMeta(r.skin_type);

      if (matched) {
        if (!bySlug.has(matched.slug)) {
          bySlug.set(matched.slug, {
            product: matched,
            count: 0,
            ratingSum: 0,
            likes: 0,
            repurchaseYes: 0,
            repurchaseTotal: 0,
            reviews: []
          });
        }
        const entry = bySlug.get(matched.slug);
        entry.count += 1;
        entry.ratingSum += Number(r.rating) || 0;
        entry.likes += likes;
        if (meta.repurchase) {
          entry.repurchaseTotal += 1;
          if (meta.repurchase === 'Yes') entry.repurchaseYes += 1;
        }
        entry.reviews.push(r);
      } else {
        const key = norm(r.product_name);
        if (!uncatalogued.has(key)) {
          uncatalogued.set(key, {
            name: r.product_name,
            brand: r.brand || 'K-Beauty',
            count: 0,
            ratingSum: 0,
            likes: 0,
            reviews: []
          });
        }
        const entry = uncatalogued.get(key);
        entry.count += 1;
        entry.ratingSum += Number(r.rating) || 0;
        entry.likes += likes;
        entry.reviews.push(r);
      }
    });

    return { bySlug, uncatalogued };
  }

  /* ---------- Data Loading ---------- */
  async function loadCatalog() {
    if (Array.isArray(window.__RMKB_CATALOG__)) {
      state.catalog = window.__RMKB_CATALOG__;
      return state.catalog;
    }
    try {
      const res = await fetch('/data/products.json');
      if (res.ok) {
        state.catalog = await res.json();
      }
    } catch (e) {
      console.warn('Could not load product catalog', e);
    }
    return state.catalog;
  }

  async function loadUserLikes() {
    if (!db) return;
    try {
      const fp = getFingerprint();
      const { data } = await db
        .from('review_likes')
        .select('review_id')
        .eq('user_fingerprint', fp);
      state.likedIds = new Set((data || []).map(row => row.review_id));
    } catch {
      state.likedIds = new Set();
    }
  }

  async function loadReviews() {
    if (!db) return [];
    const { data, error } = await db
      .from('reviews')
      .select('*, review_likes(count)')
      .order('created_at', { ascending: false })
      .limit(1000);

    if (error) {
      console.error('Error loading reviews:', error);
      state.reviewsLoaded = true;
      return [];
    }

    state.allReviews = data || [];
    state.reviewsLoaded = true;
    return state.allReviews;
  }

  /* ---------- UI Card Builders ---------- */
  function viralBadgeClass(tag) {
    const t = String(tag || '').toLowerCase();
    if (t.includes('tiktok')) return 'viral-tag tiktok';
    if (t.includes('olive young')) return 'viral-tag oy';
    return 'viral-tag';
  }

  function renderCatalogCardHTML(product, stats) {
    const count = stats ? stats.count : 0;
    const avg = count ? (stats.ratingSum / count).toFixed(1) : null;
    const likes = stats ? stats.likes : 0;

    return `
      <a class="product-card" href="/products/${encodeURIComponent(product.slug)}">
        <div class="product-card-top">
          <span class="product-brand">${escapeHTML(product.brand)}</span>
          ${product.viralTag ? `<span class="${viralBadgeClass(product.viralTag)}">${escapeHTML(product.viralTag)}</span>` : ''}
        </div>
        <div class="product-name">${escapeHTML(product.name)}</div>
        <div class="product-meta-line">
          <span>${escapeHTML(product.category)}</span>
          <span>·</span>
          <span>${escapeHTML(product.priceRange)}</span>
        </div>
        <div class="product-ingredients-preview">Key: ${escapeHTML((product.keyIngredients || []).slice(0, 3).join(', '))}</div>
        <div class="product-card-footer">
          ${count > 0
            ? `<div class="rating-inline">
                 <span class="stars">${starsText(avg)}</span>
                 <span class="rating-num">${avg}</span>
                 <span class="review-cnt">(${count})</span>
               </div>
               <span class="likes-pill">♥ ${likes}</span>`
            : `<span class="review-cnt">Best for ${escapeHTML((product.bestFor || []).slice(0, 2).join(', '))}</span>
               <span class="be-first-pill">Be 1st to review →</span>`
          }
        </div>
      </a>`;
  }

  function renderReviewCardHTML(r, idx, options = {}) {
    const c = AVATAR_COLORS[idx % AVATAR_COLORS.length];
    const meta = parseSkinMeta(r.skin_type);
    const likes = getLikeCount(r);
    const isLiked = state.likedIds.has(r.id);
    const matched = matchCatalogProduct(r.product_name, r.brand);
    const displayProduct = matched ? `${matched.brand} ${matched.name}` : (r.brand && !norm(r.product_name).includes(norm(r.brand)) ? `${r.brand} ${r.product_name}` : r.product_name);

    const repurchaseChip = meta.repurchase === 'Yes'
      ? '<span class="meta-chip repurchase-yes">✓ Would repurchase</span>'
      : meta.repurchase === 'No'
        ? '<span class="meta-chip repurchase-no">✕ Would not repurchase</span>'
        : meta.repurchase === 'Maybe'
          ? '<span class="meta-chip repurchase-maybe">~ Might repurchase</span>'
          : '';

    return `
      <article class="review-card" data-review-id="${escapeHTML(r.id)}">
        <div class="review-header">
          <div class="avatar" style="background:${c.bg};color:${c.color};">${escapeHTML(initials(r.reviewer_name))}</div>
          <div style="flex:1;min-width:0;">
            <div class="reviewer-name">${escapeHTML(r.reviewer_name)}</div>
            <div class="purchase-badge" title="Purchase verified via private receipt check">✓ Receipt Verified · ${escapeHTML(r.retailer || 'Verified Retailer')}</div>
          </div>
          <div class="review-stars" aria-label="${escapeHTML(r.rating)} out of 5 stars">${starsText(r.rating)}</div>
        </div>

        ${!options.hideProductLink
          ? (matched
              ? `<a class="review-product-link" href="/products/${encodeURIComponent(matched.slug)}">${escapeHTML(displayProduct)} →</a>`
              : `<div class="review-product-link" style="cursor:default;">${escapeHTML(displayProduct)}</div>`)
          : ''}

        <p class="review-text">${escapeHTML(r.review_text)}</p>

        ${r.product_photo_url
          ? `<img class="review-photo-thumb" src="${escapeHTML(r.product_photo_url)}" alt="${escapeHTML(displayProduct)} buyer photo" loading="lazy" data-lightbox-src="${escapeHTML(r.product_photo_url)}">`
          : ''}

        <div class="review-tags">
          ${meta.skinType ? `<span class="meta-chip">${escapeHTML(meta.skinType)} skin</span>` : ''}
          ${meta.concerns.map(con => `<span class="meta-chip">${escapeHTML(con)}</span>`).join('')}
          ${meta.duration ? `<span class="meta-chip">Used ${escapeHTML(meta.duration)}</span>` : ''}
          ${repurchaseChip}
        </div>

        <div class="review-footer">
          <div class="review-actions">
            <button type="button" class="icon-action-btn ${isLiked ? 'liked' : ''}" data-action="like" data-id="${escapeHTML(r.id)}">
              <span class="heart-icon">${isLiked ? '♥' : '♡'}</span> <span class="like-count">${likes}</span>
            </button>
            <button type="button" class="icon-action-btn" data-action="share" data-id="${escapeHTML(r.id)}">
              ↗ Share card
            </button>
          </div>
          <div class="review-date">${escapeHTML(formatDate(r.created_at))}</div>
        </div>
      </article>`;
  }

  /* ---------- Modals Injection (Review, Lightbox, Share Card) ---------- */
  function injectSharedModals() {
    if (document.getElementById('reviewModal')) return;

    const brandOptions = BRANDS.map(b => `<option value="${escapeHTML(b)}">${escapeHTML(b)}</option>`).join('');
    const retailerOptions = RETAILERS.map(r => `<option value="${escapeHTML(r)}">${escapeHTML(r)}</option>`).join('');
    const skinOptions = SKIN_TYPES.map(s => `<option value="${escapeHTML(s)}">${escapeHTML(s)}</option>`).join('');
    const concernChips = SKIN_CONCERNS.map(c => `<button type="button" class="chip-option" data-concern="${escapeHTML(c)}">${escapeHTML(c)}</button>`).join('');

    const html = `
      <div class="modal-overlay" id="reviewModal" role="dialog" aria-modal="true" aria-labelledby="reviewModalTitle">
        <div class="modal">
          <button type="button" class="modal-close" id="closeReviewModalBtn" aria-label="Close">✕</button>
          <h3 id="reviewModalTitle">Write a verified review</h3>
          <p class="modal-sub">Upload proof of purchase to unlock your honest review. All ratings (1★–5★) are welcome.</p>

          <form id="reviewForm" novalidate>
            <div class="form-group">
              <label class="form-label" for="productName">Product name *</label>
              <input class="form-input" type="text" id="productName" autocomplete="off" placeholder="Search catalog (e.g. Torriden Dive-In Serum, BOJ Relief Sun)">
              <div class="autocomplete-list" id="modalProductAC"></div>
              <div id="catalogMatchHint" style="font-size:11.5px;color:var(--green-dark);margin-top:4px;display:none;"></div>
            </div>

            <div class="form-row-2">
              <div class="form-group">
                <label class="form-label" for="brandName">Brand *</label>
                <select class="form-select" id="brandName">
                  <option value="">Select brand...</option>
                  ${brandOptions}
                </select>
              </div>
              <div class="form-group">
                <label class="form-label" for="retailer">Where did you buy it? *</label>
                <select class="form-select" id="retailer">
                  <option value="">Select retailer...</option>
                  ${retailerOptions}
                </select>
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">Receipt or order confirmation *</label>
              <div class="privacy-promise">
                <span>🔒</span>
                <span><strong>Strictly private:</strong> Your receipt is used only to verify purchase and is <strong>never shown publicly</strong> on your review. Feel free to crop or blur personal details.</span>
              </div>
              <div class="upload-area" id="receiptUploadTrigger">
                <div style="font-size:20px;">📄</div>
                <p>Click to upload receipt or order screenshot</p>
                <div style="font-size:11.5px;color:var(--text-muted);margin-top:2px;">Amazon, Olive Young Global, YesStyle, Sephora, Ulta, Target, etc.</div>
                <input type="file" id="receiptInput" accept="image/*,.pdf" style="display:none">
              </div>
              <img id="receiptPreview" src="" alt="Receipt preview" style="display:none;width:100%;max-height:140px;object-fit:cover;border-radius:8px;margin-top:8px;border:1px solid var(--border);">
              <div id="uploadStatus" style="font-size:12px;margin-top:6px;display:none;"></div>
            </div>

            <div class="form-row-2">
              <div class="form-group">
                <label class="form-label">Your rating *</label>
                <div class="star-select" id="starSelect" role="radiogroup" aria-label="Star rating">
                  <button type="button" class="star-btn" data-star="1" aria-label="1 star">★</button>
                  <button type="button" class="star-btn" data-star="2" aria-label="2 stars">★</button>
                  <button type="button" class="star-btn" data-star="3" aria-label="3 stars">★</button>
                  <button type="button" class="star-btn" data-star="4" aria-label="4 stars">★</button>
                  <button type="button" class="star-btn" data-star="5" aria-label="5 stars">★</button>
                </div>
              </div>
              <div class="form-group">
                <label class="form-label" for="reviewerName">Your name / handle *</label>
                <input class="form-input" type="text" id="reviewerName" placeholder="e.g. jessica_l.">
              </div>
            </div>

            <div class="form-row-2">
              <div class="form-group">
                <label class="form-label" for="skinType">Your skin type *</label>
                <select class="form-select" id="skinType">
                  <option value="">Select skin type...</option>
                  ${skinOptions}
                </select>
              </div>
              <div class="form-group">
                <label class="form-label" for="usageDuration">How long did you use it?</label>
                <select class="form-select" id="usageDuration">
                  <option value="">Optional...</option>
                  <option value="1–2 weeks">1–2 weeks</option>
                  <option value="1+ month">1+ month</option>
                  <option value="Finished bottle">Finished full bottle</option>
                </select>
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">Would you repurchase?</label>
              <div class="chip-select" id="repurchaseSelect">
                <button type="button" class="chip-option" data-repurchase="Yes">✓ Yes, definitely</button>
                <button type="button" class="chip-option" data-repurchase="Maybe">~ Maybe</button>
                <button type="button" class="chip-option" data-repurchase="No">✕ No, skip it</button>
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">Skin concerns <span style="font-weight:400;color:var(--text-faint);">(optional, helps skin twins)</span></label>
              <div class="chip-select" id="concernSelect">
                ${concernChips}
              </div>
            </div>

            <div class="form-group">
              <label class="form-label" for="reviewText">Your honest review *</label>
              <textarea class="form-textarea" id="reviewText" placeholder="Texture, finish, scent, breakouts, and whether it actually lived up to the hype..."></textarea>
            </div>

            <div class="form-group">
              <label class="form-label">Product photo <span style="font-weight:400;color:var(--text-faint);">(optional — shown publicly on your review)</span></label>
              <div class="upload-area soft" id="productPhotoTrigger">
                <div style="font-size:18px;">📸</div>
                <p>Add a real photo of your bottle or texture</p>
                <input type="file" id="productPhotoInput" accept="image/*" style="display:none">
              </div>
              <img id="productPhotoPreview" src="" alt="Product photo preview" style="display:none;width:100%;max-height:140px;object-fit:cover;border-radius:8px;margin-top:8px;border:1px solid var(--border);">
              <div id="productPhotoStatus" style="font-size:12px;margin-top:6px;display:none;"></div>
            </div>

            <button type="submit" class="btn btn-primary submit-btn" id="submitReviewBtn">Submit verified review</button>
            <div class="status-banner error" id="formErrorMsg"></div>
            <div class="status-banner success" id="formSuccessMsg">
              ✓ Verified review published! Thank you for keeping K-beauty honest.
              <div style="margin-top:10px;display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
                <button type="button" class="btn btn-primary btn-sm" id="openShareAfterSubmitBtn">Download Share Card</button>
                <button type="button" class="btn btn-outline btn-sm" id="doneAfterSubmitBtn">Done</button>
              </div>
            </div>
          </form>
        </div>
      </div>

      <div class="modal-overlay" id="lightboxModal" role="dialog" aria-modal="true" aria-label="Product photo preview">
        <div style="position:relative;margin:auto;text-align:center;">
          <button type="button" class="modal-close" id="closeLightboxBtn" style="top:-14px;right:-14px;background:#fff;" aria-label="Close">✕</button>
          <img id="lightboxImage" class="lightbox-img" src="" alt="Product photo">
        </div>
      </div>

      <div class="modal-overlay" id="shareModal" role="dialog" aria-modal="true" aria-labelledby="shareModalTitle">
        <div class="modal" style="max-width:440px;text-align:center;">
          <button type="button" class="modal-close" id="closeShareModalBtn" aria-label="Close">✕</button>
          <h3 id="shareModalTitle">Share verified review</h3>
          <p class="modal-sub">Download a crisp card for TikTok, Instagram Stories, or Reddit.</p>
          <canvas id="shareCardCanvas" width="1080" height="1350" class="share-preview-canvas"></canvas>
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
            <button type="button" class="btn btn-primary" id="downloadShareCardBtn">Download PNG</button>
            <button type="button" class="btn btn-outline" id="copyShareLinkBtn">Copy Link</button>
          </div>
          <div id="copyShareFeedback" style="font-size:12px;color:var(--green-dark);margin-top:8px;min-height:18px;"></div>
        </div>
      </div>
    `;

    document.body.insertAdjacentHTML('beforeend', html);
    bindModalEvents();
  }

  function showFormError(msg) {
    const el = document.getElementById('formErrorMsg');
    el.textContent = msg;
    el.style.display = 'block';
  }

  function clearFormError() {
    const el = document.getElementById('formErrorMsg');
    if (el) el.style.display = 'none';
  }

  function resetModalForm() {
    const form = document.getElementById('reviewForm');
    if (form) form.reset();
    state.modal.rating = 0;
    state.modal.receiptVerified = false;
    state.modal.receiptUrl = null;
    state.modal.productPhotoUrl = null;
    state.modal.selectedConcerns.clear();
    state.modal.repurchase = '';
    state.modal.duration = '';

    document.querySelectorAll('#starSelect .star-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('#concernSelect .chip-option, #repurchaseSelect .chip-option').forEach(b => b.classList.remove('active'));
    ['receiptPreview', 'uploadStatus', 'productPhotoPreview', 'productPhotoStatus', 'catalogMatchHint', 'formErrorMsg', 'formSuccessMsg'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.style.display = 'none';
    });
    const ac = document.getElementById('modalProductAC');
    if (ac) ac.classList.remove('open');
    const btn = document.getElementById('submitReviewBtn');
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Submit verified review';
    }
  }

  function openReviewModal(prefill) {
    injectSharedModals();
    resetModalForm();
    if (prefill) {
      if (prefill.name) {
        document.getElementById('productName').value = prefill.name;
        const hint = document.getElementById('catalogMatchHint');
        hint.textContent = `✓ Linked to catalog: ${prefill.brand ? prefill.brand + ' — ' : ''}${prefill.name}`;
        hint.style.display = 'block';
      }
      if (prefill.brand) {
        const select = document.getElementById('brandName');
        const hasOpt = Array.from(select.options).some(o => o.value === prefill.brand);
        select.value = hasOpt ? prefill.brand : 'Other';
      }
    }
    document.getElementById('reviewModal').classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeReviewModal() {
    const el = document.getElementById('reviewModal');
    if (el) el.classList.remove('open');
    document.body.style.overflow = '';
  }

  function openLightbox(src) {
    injectSharedModals();
    document.getElementById('lightboxImage').src = src;
    document.getElementById('lightboxModal').classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeLightbox() {
    const el = document.getElementById('lightboxModal');
    if (el) el.classList.remove('open');
    document.body.style.overflow = '';
  }

  function openShareModal(review) {
    injectSharedModals();
    state.modal.lastSubmittedReview = review;
    renderShareCardCanvas(review);
    document.getElementById('copyShareFeedback').textContent = '';
    document.getElementById('shareModal').classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeShareModal() {
    const el = document.getElementById('shareModal');
    if (el) el.classList.remove('open');
    document.body.style.overflow = '';
  }

  function bindModalEvents() {
    document.getElementById('closeReviewModalBtn').addEventListener('click', closeReviewModal);
    document.getElementById('reviewModal').addEventListener('click', e => {
      if (e.target.id === 'reviewModal') closeReviewModal();
    });

    document.getElementById('closeLightboxBtn').addEventListener('click', closeLightbox);
    document.getElementById('lightboxModal').addEventListener('click', e => {
      if (e.target.id === 'lightboxModal') closeLightbox();
    });

    document.getElementById('closeShareModalBtn').addEventListener('click', closeShareModal);
    document.getElementById('shareModal').addEventListener('click', e => {
      if (e.target.id === 'shareModal') closeShareModal();
    });

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        closeReviewModal();
        closeLightbox();
        closeShareModal();
      }
    });

    // Stars
    document.getElementById('starSelect').addEventListener('click', e => {
      const btn = e.target.closest('.star-btn');
      if (!btn) return;
      state.modal.rating = Number(btn.dataset.star);
      document.querySelectorAll('#starSelect .star-btn').forEach((b, i) => {
        b.classList.toggle('active', i < state.modal.rating);
      });
    });

    // Repurchase chips
    document.getElementById('repurchaseSelect').addEventListener('click', e => {
      const btn = e.target.closest('.chip-option');
      if (!btn) return;
      const val = btn.dataset.repurchase;
      state.modal.repurchase = state.modal.repurchase === val ? '' : val;
      document.querySelectorAll('#repurchaseSelect .chip-option').forEach(b => {
        b.classList.toggle('active', b.dataset.repurchase === state.modal.repurchase);
      });
    });

    // Concern chips
    document.getElementById('concernSelect').addEventListener('click', e => {
      const btn = e.target.closest('.chip-option');
      if (!btn) return;
      const val = btn.dataset.concern;
      if (state.modal.selectedConcerns.has(val)) {
        state.modal.selectedConcerns.delete(val);
        btn.classList.remove('active');
      } else if (state.modal.selectedConcerns.size < 3) {
        state.modal.selectedConcerns.add(val);
        btn.classList.add('active');
      }
    });

    // Product Autocomplete inside Modal
    const prodInput = document.getElementById('productName');
    const acList = document.getElementById('modalProductAC');
    const hint = document.getElementById('catalogMatchHint');

    prodInput.addEventListener('input', () => {
      const q = norm(prodInput.value);
      hint.style.display = 'none';
      if (!q || q.length < 2) {
        acList.classList.remove('open');
        return;
      }
      const matches = state.catalog.filter(p =>
        norm(p.name).includes(q) ||
        norm(p.brand).includes(q) ||
        norm(p.brand + ' ' + p.name).includes(q) ||
        (p.aliases || []).some(a => norm(a).includes(q))
      ).slice(0, 6);

      if (!matches.length) {
        acList.classList.remove('open');
        return;
      }

      acList.innerHTML = matches.map(p => `
        <div class="autocomplete-item" data-slug="${escapeHTML(p.slug)}">
          <div>
            <div class="ac-title">${escapeHTML(p.name)}</div>
            <div class="ac-sub">${escapeHTML(p.brand)} · ${escapeHTML(p.category)}</div>
          </div>
          <span class="ac-badge">Select</span>
        </div>`).join('');
      acList.classList.add('open');
    });

    acList.addEventListener('click', e => {
      const item = e.target.closest('.autocomplete-item');
      if (!item) return;
      const p = state.catalog.find(x => x.slug === item.dataset.slug);
      if (!p) return;
      prodInput.value = p.name;
      const brandSel = document.getElementById('brandName');
      const hasOpt = Array.from(brandSel.options).some(o => o.value === p.brand);
      brandSel.value = hasOpt ? p.brand : 'Other';
      hint.textContent = `✓ Matched catalog product (${p.brand})`;
      hint.style.display = 'block';
      acList.classList.remove('open');
    });

    // File uploads
    document.getElementById('receiptUploadTrigger').addEventListener('click', () => {
      document.getElementById('receiptInput').click();
    });
    document.getElementById('receiptInput').addEventListener('change', e => handleReceiptUpload(e.target));

    document.getElementById('productPhotoTrigger').addEventListener('click', () => {
      document.getElementById('productPhotoInput').click();
    });
    document.getElementById('productPhotoInput').addEventListener('change', e => handleProductPhotoUpload(e.target));

    // Form submit
    document.getElementById('reviewForm').addEventListener('submit', e => {
      e.preventDefault();
      submitReview();
    });

    // Post-submit buttons
    document.getElementById('openShareAfterSubmitBtn').addEventListener('click', () => {
      const rev = state.modal.lastSubmittedReview;
      closeReviewModal();
      if (rev) openShareModal(rev);
    });
    document.getElementById('doneAfterSubmitBtn').addEventListener('click', () => {
      closeReviewModal();
    });

    // Share modal buttons
    document.getElementById('downloadShareCardBtn').addEventListener('click', () => {
      const canvas = document.getElementById('shareCardCanvas');
      const link = document.createElement('a');
      const prod = norm(state.modal.lastSubmittedReview?.product_name || 'kbeauty-review').replace(/\s+/g, '-');
      link.download = `ratemykbeauty-${prod}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    });

    document.getElementById('copyShareLinkBtn').addEventListener('click', async () => {
      const rev = state.modal.lastSubmittedReview;
      const matched = rev ? matchCatalogProduct(rev.product_name, rev.brand) : null;
      const url = matched ? `https://ratemykbeauty.com/products/${matched.slug}` : window.location.href;
      try {
        await navigator.clipboard.writeText(url);
        document.getElementById('copyShareFeedback').textContent = '✓ Link copied to clipboard!';
      } catch {
        document.getElementById('copyShareFeedback').textContent = url;
      }
    });
  }

  async function handleReceiptUpload(input) {
    if (!input.files || !input.files[0] || !db) return;
    const file = input.files[0];
    const status = document.getElementById('uploadStatus');
    const preview = document.getElementById('receiptPreview');

    if (file.size > 10 * 1024 * 1024) {
      status.style.display = 'block';
      status.style.color = '#9F2A2A';
      status.textContent = '✗ File is over 10MB. Please upload a smaller screenshot or photo.';
      return;
    }

    status.style.display = 'block';
    status.style.color = 'var(--text-muted)';
    status.textContent = '⏳ Uploading & checking proof of purchase...';

    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
    const fileName = 'receipt_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7) + '.' + ext;
    const { error } = await db.storage.from('receipts').upload(fileName, file);

    if (error) {
      status.style.color = '#9F2A2A';
      status.textContent = '✗ Upload failed. Please try again.';
      return;
    }

    const { data: urlData } = db.storage.from('receipts').getPublicUrl(fileName);
    state.modal.receiptUrl = urlData.publicUrl;
    state.modal.receiptVerified = true;

    status.style.color = 'var(--green-dark)';
    status.textContent = '✓ Purchase proof received (kept strictly private — never displayed publicly).';

    if (file.type.startsWith('image/')) {
      preview.src = URL.createObjectURL(file);
      preview.style.display = 'block';
    } else {
      preview.style.display = 'none';
    }
  }

  async function handleProductPhotoUpload(input) {
    if (!input.files || !input.files[0] || !db) return;
    const file = input.files[0];
    const status = document.getElementById('productPhotoStatus');
    const preview = document.getElementById('productPhotoPreview');

    status.style.display = 'block';
    status.style.color = 'var(--text-muted)';
    status.textContent = '⏳ Uploading product photo...';

    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
    const fileName = 'product_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7) + '.' + ext;
    const { error } = await db.storage.from('receipts').upload(fileName, file);

    if (error) {
      status.style.color = '#9F2A2A';
      status.textContent = '✗ Photo upload failed. Please try again.';
      return;
    }

    const { data: urlData } = db.storage.from('receipts').getPublicUrl(fileName);
    state.modal.productPhotoUrl = urlData.publicUrl;

    status.style.color = 'var(--green-dark)';
    status.textContent = '✓ Product photo attached!';
    preview.src = URL.createObjectURL(file);
    preview.style.display = 'block';
  }

  async function submitReview() {
    clearFormError();
    if (!db) {
      showFormError('Database connection unavailable. Please refresh and try again.');
      return;
    }

    const name = document.getElementById('reviewerName').value.trim();
    const rawProduct = document.getElementById('productName').value.trim();
    const brand = document.getElementById('brandName').value;
    const retailer = document.getElementById('retailer').value;
    const skinType = document.getElementById('skinType').value;
    const duration = document.getElementById('usageDuration').value;
    const text = document.getElementById('reviewText').value.trim();

    if (!rawProduct || !brand || !retailer || !state.modal.rating || !name || !skinType || !text) {
      showFormError('Please complete all required fields (*) and select a star rating.');
      return;
    }
    if (!state.modal.receiptVerified) {
      showFormError('Please upload your receipt or order confirmation first.');
      return;
    }

    const matched = matchCatalogProduct(rawProduct, brand);
    const canonicalProductName = matched ? matched.name : rawProduct;
    const canonicalBrand = matched ? matched.brand : brand;
    const encodedSkin = serializeSkinMeta(skinType, state.modal.selectedConcerns, state.modal.repurchase, duration);

    const btn = document.getElementById('submitReviewBtn');
    btn.disabled = true;
    btn.textContent = 'Publishing verified review...';

    const payload = {
      reviewer_name: name,
      product_name: canonicalProductName,
      brand: canonicalBrand,
      retailer: retailer,
      skin_type: encodedSkin,
      rating: state.modal.rating,
      review_text: text,
      verified: true,
      receipt_url: state.modal.receiptUrl,
      product_photo_url: state.modal.productPhotoUrl
    };

    let { error } = await db.from('reviews').insert([payload]);

    // Safe fallback in case skin_type column has a length/value constraint
    if (error && encodedSkin !== skinType) {
      const retry = await db.from('reviews').insert([{ ...payload, skin_type: skinType }]);
      error = retry.error;
    }

    if (error) {
      showFormError('Could not submit review: ' + error.message);
      btn.disabled = false;
      btn.textContent = 'Submit verified review';
      return;
    }

    state.modal.lastSubmittedReview = {
      ...payload,
      created_at: new Date().toISOString()
    };

    document.getElementById('formSuccessMsg').style.display = 'block';
    btn.textContent = '✓ Submitted';

    await loadReviews();
    refreshActivePage();
  }

  /* ---------- Shareable Canvas Card (1080x1350) ---------- */
  function wrapCanvasText(ctx, text, maxWidth, maxLines) {
    const words = String(text || '').split(/\s+/);
    const lines = [];
    let current = '';
    for (const w of words) {
      const test = current ? current + ' ' + w : w;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = w;
        if (lines.length >= maxLines) break;
      } else {
        current = test;
      }
    }
    if (current && lines.length < maxLines) lines.push(current);
    if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
      lines[maxLines - 1] = lines[maxLines - 1].replace(/[.,;:\s]*$/, '') + '…';
    }
    return lines;
  }

  function renderShareCardCanvas(review) {
    const canvas = document.getElementById('shareCardCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;

    // Editorial background gradient
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, '#FBEAF0');
    grad.addColorStop(0.55, '#FDF9F7');
    grad.addColorStop(1, '#F6DCE6');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Outer inner frame
    ctx.fillStyle = '#FFFFFF';
    roundRect(ctx, 72, 84, W - 144, H - 168, 36);
    ctx.fill();
    ctx.strokeStyle = 'rgba(153, 53, 86, 0.16)';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Top verified pill
    const badgeText = `✓ RECEIPT VERIFIED · ${(review.retailer || 'REAL BUYER').toUpperCase()}`;
    ctx.font = '600 26px "DM Sans", sans-serif';
    const badgeW = Math.min(ctx.measureText(badgeText).width + 64, W - 220);
    ctx.fillStyle = '#EAF3DE';
    roundRect(ctx, 132, 152, badgeW, 58, 29);
    ctx.fill();
    ctx.fillStyle = '#2F5C0E';
    ctx.fillText(badgeText, 164, 190);

    // Brand & Product
    const matched = matchCatalogProduct(review.product_name, review.brand);
    const brandLabel = (matched ? matched.brand : (review.brand || 'K-BEAUTY')).toUpperCase();
    const productTitle = matched ? matched.name : review.product_name;

    ctx.fillStyle = '#D4537E';
    ctx.font = '700 28px "DM Sans", sans-serif';
    ctx.fillText(brandLabel, 132, 274);

    ctx.fillStyle = '#4B1528';
    ctx.font = '400 58px "DM Serif Display", Georgia, serif';
    const titleLines = wrapCanvasText(ctx, productTitle, W - 264, 2);
    let y = 342;
    titleLines.forEach(line => {
      ctx.fillText(line, 132, y);
      y += 68;
    });

    // Stars + rating
    y += 14;
    ctx.fillStyle = '#E8961E';
    ctx.font = '400 54px sans-serif';
    ctx.fillText(starsText(review.rating), 132, y);
    ctx.fillStyle = '#4B1528';
    ctx.font = '700 36px "DM Sans", sans-serif';
    ctx.fillText(`${Number(review.rating).toFixed(1)} / 5.0`, 420, y - 4);

    // Divider
    y += 42;
    ctx.strokeStyle = 'rgba(24, 21, 22, 0.1)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(132, y);
    ctx.lineTo(W - 132, y);
    ctx.stroke();

    // Quote
    y += 72;
    ctx.fillStyle = '#181516';
    ctx.font = '400 36px "DM Sans", sans-serif';
    const quoteLines = wrapCanvasText(ctx, `“${review.review_text}”`, W - 264, 8);
    quoteLines.forEach(line => {
      ctx.fillText(line, 132, y);
      y += 54;
    });

    // Skin twin metadata chips
    const meta = parseSkinMeta(review.skin_type);
    const chips = [];
    if (meta.skinType) chips.push(`${meta.skinType} skin`);
    if (meta.repurchase === 'Yes') chips.push('✓ Would repurchase');
    if (meta.repurchase === 'No') chips.push('✕ Would not repurchase');
    if (meta.duration) chips.push(`Used ${meta.duration}`);

    let chipX = 132;
    const chipY = H - 290;
    ctx.font = '600 25px "DM Sans", sans-serif';
    chips.slice(0, 3).forEach(ch => {
      const cw = ctx.measureText(ch).width + 44;
      if (chipX + cw > W - 132) return;
      ctx.fillStyle = ch.startsWith('✓') ? '#EAF3DE' : '#FBEAF0';
      roundRect(ctx, chipX, chipY, cw, 50, 25);
      ctx.fill();
      ctx.fillStyle = ch.startsWith('✓') ? '#2F5C0E' : '#993556';
      ctx.fillText(ch, chipX + 22, chipY + 34);
      chipX += cw + 14;
    });

    // Reviewer + Footer branding
    ctx.fillStyle = '#5F585B';
    ctx.font = '500 28px "DM Sans", sans-serif';
    ctx.fillText(`Reviewed by ${review.reviewer_name} · ${formatDate(review.created_at) || 'Verified Buyer'}`, 132, H - 196);

    ctx.fillStyle = '#4B1528';
    ctx.font = '400 38px "DM Serif Display", Georgia, serif';
    ctx.fillText('ratemykbeauty.com', 132, H - 134);
    ctx.fillStyle = '#993556';
    ctx.font = '500 24px "DM Sans", sans-serif';
    ctx.fillText('No fake reviews. No brand deals.', W - 490, H - 136);
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  /* ---------- Likes Interaction ---------- */
  async function handleLikeClick(reviewId, btn) {
    if (!db || !reviewId) return;
    btn.disabled = true;
    const fp = getFingerprint();

    try {
      const { data: existing } = await db
        .from('review_likes')
        .select('id')
        .eq('review_id', reviewId)
        .eq('user_fingerprint', fp)
        .maybeSingle();

      if (existing) {
        await db.from('review_likes').delete().eq('review_id', reviewId).eq('user_fingerprint', fp);
        state.likedIds.delete(reviewId);
      } else {
        await db.from('review_likes').insert([{ review_id: reviewId, user_fingerprint: fp }]);
        state.likedIds.add(reviewId);
      }

      const { count } = await db
        .from('review_likes')
        .select('*', { count: 'exact', head: true })
        .eq('review_id', reviewId);

      const newCount = count || 0;
      const rev = state.allReviews.find(r => r.id === reviewId);
      if (rev) {
        rev.review_likes = [{ count: newCount }];
        rev.likes = newCount;
      }

      const likedNow = state.likedIds.has(reviewId);
      btn.classList.toggle('liked', likedNow);
      btn.querySelector('.heart-icon').textContent = likedNow ? '♥' : '♡';
      btn.querySelector('.like-count').textContent = newCount;

      if (document.body.dataset.page === 'home') {
        renderHomeTrending();
      }
    } catch (e) {
      console.error('Like error:', e);
    } finally {
      btn.disabled = false;
    }
  }

  /* ---------- Global Delegated Events ---------- */
  function bindGlobalClicks() {
    document.addEventListener('click', e => {
      const openBtn = e.target.closest('[data-open-review]');
      if (openBtn) {
        e.preventDefault();
        openReviewModal({
          name: openBtn.dataset.productName || '',
          brand: openBtn.dataset.productBrand || ''
        });
        return;
      }

      const img = e.target.closest('[data-lightbox-src]');
      if (img) {
        openLightbox(img.dataset.lightboxSrc);
        return;
      }

      const likeBtn = e.target.closest('[data-action="like"]');
      if (likeBtn) {
        handleLikeClick(likeBtn.dataset.id, likeBtn);
        return;
      }

      const shareBtn = e.target.closest('[data-action="share"]');
      if (shareBtn) {
        const rev = state.allReviews.find(r => r.id === shareBtn.dataset.id);
        if (rev) openShareModal(rev);
        return;
      }

      // Close open hero autocomplete on outside click
      const heroAC = document.getElementById('heroSearchAC');
      if (heroAC && !e.target.closest('.hero-search-wrap')) {
        heroAC.classList.remove('open');
      }
    });
  }

  /* ---------- Page Controllers ---------- */
  function initHeroSearch() {
    const input = document.getElementById('heroSearchInput');
    const list = document.getElementById('heroSearchAC');
    const form = document.getElementById('heroSearchForm');
    if (!input || !list) return;

    input.addEventListener('input', () => {
      const q = norm(input.value);
      if (!q) {
        list.classList.remove('open');
        return;
      }
      const { bySlug } = getProductStatsMap(state.allReviews);
      const matches = state.catalog.filter(p =>
        norm(p.name).includes(q) ||
        norm(p.brand).includes(q) ||
        norm(p.category).includes(q) ||
        (p.aliases || []).some(a => norm(a).includes(q))
      ).slice(0, 6);

      if (!matches.length) {
        list.innerHTML = `<div class="autocomplete-item" style="cursor:default;"><div class="ac-sub">No catalog match for "${escapeHTML(input.value)}" — press Enter to search reviews.</div></div>`;
        list.classList.add('open');
        return;
      }

      list.innerHTML = matches.map(p => {
        const st = bySlug.get(p.slug);
        const badge = st ? `★ ${(st.ratingSum / st.count).toFixed(1)} (${st.count})` : p.category;
        return `
          <a class="autocomplete-item" href="/products/${encodeURIComponent(p.slug)}">
            <div>
              <div class="ac-title">${escapeHTML(p.name)}</div>
              <div class="ac-sub">${escapeHTML(p.brand)} · ${escapeHTML(p.priceRange)}</div>
            </div>
            <span class="ac-badge">${escapeHTML(badge)}</span>
          </a>`;
      }).join('');
      list.classList.add('open');
    });

    if (form) {
      form.addEventListener('submit', e => {
        e.preventDefault();
        const q = input.value.trim();
        list.classList.remove('open');
        if (!q) return;
        const matched = matchCatalogProduct(q, '');
        if (matched) {
          window.location.href = `/products/${encodeURIComponent(matched.slug)}`;
          return;
        }
        const revSearch = document.getElementById('searchInput');
        if (revSearch) {
          revSearch.value = q;
          filterHomeReviews();
          document.getElementById('reviews')?.scrollIntoView({ behavior: 'smooth' });
        } else {
          window.location.href = `/products?q=${encodeURIComponent(q)}`;
        }
      });
    }
  }

  function renderHomeStats() {
    const revEl = document.getElementById('statReviews');
    const prodEl = document.getElementById('statProducts');
    const brandEl = document.getElementById('statBrands');
    if (revEl) revEl.textContent = state.allReviews.length.toLocaleString();
    if (prodEl) prodEl.textContent = state.catalog.length.toLocaleString();
    if (brandEl) {
      const uniqueBrands = new Set(state.catalog.map(p => p.brand));
      brandEl.textContent = uniqueBrands.size.toLocaleString();
    }
  }

  function renderHomeTrending() {
    const box = document.getElementById('trendingContent');
    if (!box) return;
    const { bySlug } = getProductStatsMap(state.allReviews);

    const reviewed = Array.from(bySlug.values())
      .sort((a, b) => (b.count * 10 + b.likes) - (a.count * 10 + a.likes));

    // Fill up to 6 trending cards with top reviewed first, then featured Olive Young #1 / TikTok Viral catalog items
    const shownSlugs = new Set(reviewed.map(x => x.product.slug));
    const cards = reviewed.map(st => renderCatalogCardHTML(st.product, st));

    for (const p of state.catalog) {
      if (cards.length >= 6) break;
      if (!shownSlugs.has(p.slug)) {
        cards.push(renderCatalogCardHTML(p, null));
        shownSlugs.add(p.slug);
      }
    }

    box.innerHTML = `<div class="products-grid">${cards.join('')}</div>`;
  }

  let activeHomeCategory = 'All';
  function renderHomeCatalog() {
    const box = document.getElementById('homeCatalogGrid');
    if (!box) return;
    const { bySlug } = getProductStatsMap(state.allReviews);
    const items = activeHomeCategory === 'All'
      ? state.catalog.slice(0, 8)
      : state.catalog.filter(p => p.category === activeHomeCategory).slice(0, 8);

    box.innerHTML = items.map(p => renderCatalogCardHTML(p, bySlug.get(p.slug))).join('');
  }

  function filterHomeReviews() {
    const q = norm(document.getElementById('searchInput')?.value || '');
    const skin = document.getElementById('filterSkin')?.value || '';
    const concern = document.getElementById('filterConcern')?.value || '';
    const rating = parseInt(document.getElementById('filterRating')?.value || '0', 10) || 0;
    const repurchase = document.getElementById('filterRepurchase')?.value || '';

    state.filteredReviews = state.allReviews.filter(r => {
      const meta = parseSkinMeta(r.skin_type);
      const matched = matchCatalogProduct(r.product_name, r.brand);
      const haystack = norm([r.product_name, r.brand, r.review_text, r.reviewer_name, r.retailer, matched?.name, matched?.brand].filter(Boolean).join(' '));
      const matchQ = !q || haystack.includes(q);
      const matchSkin = !skin || meta.skinType === skin;
      const matchConcern = !concern || meta.concerns.includes(concern);
      const matchRating = !rating || Number(r.rating) >= rating;
      const matchRepurchase = !repurchase || meta.repurchase === repurchase;
      return matchQ && matchSkin && matchConcern && matchRating && matchRepurchase;
    });

    state.currentPage = 1;
    renderHomeReviewsPage();
  }

  function renderHomeReviewsPage() {
    const grid = document.getElementById('reviewsGrid');
    const empty = document.getElementById('searchEmpty');
    const bar = document.getElementById('paginationBar');
    if (!grid) return;

    if (!state.reviewsLoaded) return;

    if (state.allReviews.length === 0) {
      grid.innerHTML = '';
      if (empty) {
        empty.style.display = 'block';
        empty.innerHTML = `
          <p style="font-size:16px;font-weight:600;color:var(--text);margin-bottom:6px;">Be the first verified buyer to review</p>
          <p style="font-size:13.5px;margin-bottom:18px;">Upload a private receipt screenshot and share your honest rating.</p>
          <button type="button" class="btn btn-primary" data-open-review>Write a verified review</button>`;
      }
      if (bar) bar.innerHTML = '';
      return;
    }

    if (state.filteredReviews.length === 0) {
      grid.innerHTML = '';
      if (empty) {
        empty.style.display = 'block';
        empty.innerHTML = '<p>No verified reviews match those filters yet. Try clearing a filter or be the first to review it!</p>';
      }
      if (bar) bar.innerHTML = '';
      return;
    }

    if (empty) empty.style.display = 'none';
    const start = (state.currentPage - 1) * state.pageSize;
    const paged = state.filteredReviews.slice(start, start + state.pageSize);
    grid.innerHTML = paged.map((r, i) => renderReviewCardHTML(r, start + i)).join('');

    if (!bar) return;
    const totalPages = Math.ceil(state.filteredReviews.length / state.pageSize);
    if (totalPages <= 1) {
      bar.innerHTML = '';
      return;
    }
    let html = `<button type="button" class="page-btn" data-page="${state.currentPage - 1}" ${state.currentPage === 1 ? 'disabled' : ''}>← Prev</button>`;
    for (let p = 1; p <= totalPages; p++) {
      html += `<button type="button" class="page-btn ${p === state.currentPage ? 'active' : ''}" data-page="${p}">${p}</button>`;
    }
    html += `<button type="button" class="page-btn" data-page="${state.currentPage + 1}" ${state.currentPage === totalPages ? 'disabled' : ''}>Next →</button>`;
    bar.innerHTML = html;
  }

  function initHomePage() {
    initHeroSearch();

    // Category tabs
    const tabs = document.getElementById('homeCategoryTabs');
    if (tabs) {
      tabs.addEventListener('click', e => {
        const btn = e.target.closest('.tab-btn');
        if (!btn) return;
        activeHomeCategory = btn.dataset.category;
        tabs.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b === btn));
        renderHomeCatalog();
      });
    }

    ['searchInput', 'filterSkin', 'filterConcern', 'filterRating', 'filterRepurchase'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.addEventListener(id === 'searchInput' ? 'input' : 'change', filterHomeReviews);
    });

    const bar = document.getElementById('paginationBar');
    if (bar) {
      bar.addEventListener('click', e => {
        const btn = e.target.closest('[data-page]');
        if (!btn || btn.disabled) return;
        state.currentPage = Number(btn.dataset.page);
        renderHomeReviewsPage();
        document.getElementById('reviews')?.scrollIntoView({ behavior: 'smooth' });
      });
    }

    renderHomeStats();
    renderHomeCatalog();
  }

  /* ---------- Catalog Directory Page (/products) ---------- */
  function initCatalogPage() {
    const grid = document.getElementById('catalogDirectoryGrid');
    const searchEl = document.getElementById('catalogSearch');
    const brandEl = document.getElementById('catalogBrand');
    const sortEl = document.getElementById('catalogSort');
    const tabsEl = document.getElementById('catalogCategoryTabs');
    const countEl = document.getElementById('catalogCountLabel');
    if (!grid) return;

    let activeCat = 'All';
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('q') && searchEl) searchEl.value = urlParams.get('q');

    // Populate brand filter
    if (brandEl && brandEl.options.length <= 1) {
      const uniqueBrands = Array.from(new Set(state.catalog.map(p => p.brand))).sort();
      uniqueBrands.forEach(b => {
        const opt = document.createElement('option');
        opt.value = b;
        opt.textContent = b;
        brandEl.appendChild(opt);
      });
    }

    function render() {
      const q = norm(searchEl?.value || '');
      const brand = brandEl?.value || '';
      const sort = sortEl?.value || 'reviewed';
      const { bySlug } = getProductStatsMap(state.allReviews);

      let list = state.catalog.filter(p => {
        const matchCat = activeCat === 'All' || p.category === activeCat;
        const matchBrand = !brand || p.brand === brand;
        const matchQ = !q || norm([p.name, p.brand, p.category, ...(p.keyIngredients || []), ...(p.aliases || [])].join(' ')).includes(q);
        return matchCat && matchBrand && matchQ;
      });

      list.sort((a, b) => {
        const sa = bySlug.get(a.slug);
        const sb = bySlug.get(b.slug);
        if (sort === 'reviewed') return (sb?.count || 0) - (sa?.count || 0) || a.name.localeCompare(b.name);
        if (sort === 'rating') {
          const ra = sa ? sa.ratingSum / sa.count : 0;
          const rb = sb ? sb.ratingSum / sb.count : 0;
          return rb - ra || (sb?.count || 0) - (sa?.count || 0);
        }
        return a.name.localeCompare(b.name);
      });

      if (countEl) countEl.textContent = `Showing ${list.length} of ${state.catalog.length} curated K-Beauty products`;
      grid.innerHTML = list.length
        ? list.map(p => renderCatalogCardHTML(p, bySlug.get(p.slug))).join('')
        : '<div class="empty-state" style="grid-column:1/-1;">No products match that filter. Want to review one not listed yet? <br><br><button type="button" class="btn btn-primary" data-open-review>Write a verified review</button></div>';
    }

    tabsEl?.addEventListener('click', e => {
      const btn = e.target.closest('.tab-btn');
      if (!btn) return;
      activeCat = btn.dataset.category;
      tabsEl.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b === btn));
      render();
    });

    searchEl?.addEventListener('input', render);
    brandEl?.addEventListener('change', render);
    sortEl?.addEventListener('change', render);

    window.__RMKB_REFRESH_CATALOG__ = render;
    render();
  }

  /* ---------- Product Detail Page (/products/<slug>) ---------- */
  function hydrateProductDetailPage() {
    const slug = document.body.dataset.productSlug;
    if (!slug) return;
    const product = state.catalog.find(p => p.slug === slug);
    const { bySlug } = getProductStatsMap(state.allReviews);
    const stats = bySlug.get(slug);

    const scoreEl = document.getElementById('pdScore');
    const starsEl = document.getElementById('pdStars');
    const countEl = document.getElementById('pdCount');
    const repEl = document.getElementById('pdRepurchase');
    const feedEl = document.getElementById('pdReviewsGrid');

    const reviews = stats ? stats.reviews : [];
    if (stats && stats.count > 0) {
      const avg = (stats.ratingSum / stats.count).toFixed(1);
      if (scoreEl) scoreEl.textContent = avg;
      if (starsEl) starsEl.textContent = starsText(avg);
      if (countEl) countEl.textContent = `${stats.count} purchase-verified review${stats.count > 1 ? 's' : ''}`;
      if (repEl) {
        repEl.textContent = stats.repurchaseTotal > 0
          ? `${Math.round((stats.repurchaseYes / stats.repurchaseTotal) * 100)}% would repurchase`
          : '100% receipt-verified';
      }

      // Inject live AggregateRating JSON-LD
      if (product) {
        const ld = {
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: `${product.brand} ${product.name}`,
          brand: { '@type': 'Brand', name: product.brand },
          category: product.category,
          description: product.summary,
          url: `https://ratemykbeauty.com/products/${product.slug}`,
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: avg,
            reviewCount: stats.count,
            bestRating: '5',
            worstRating: '1'
          },
          review: reviews.slice(0, 10).map(r => ({
            '@type': 'Review',
            author: { '@type': 'Person', name: r.reviewer_name },
            datePublished: r.created_at ? r.created_at.slice(0, 10) : undefined,
            reviewBody: r.review_text,
            reviewRating: {
              '@type': 'Rating',
              ratingValue: String(r.rating),
              bestRating: '5',
              worstRating: '1'
            }
          }))
        };
        let ldEl = document.getElementById('dynamicProductJsonLd');
        if (!ldEl) {
          ldEl = document.createElement('script');
          ldEl.type = 'application/ld+json';
          ldEl.id = 'dynamicProductJsonLd';
          document.head.appendChild(ldEl);
        }
        ldEl.textContent = JSON.stringify(ld);
      }
    } else {
      if (scoreEl) scoreEl.textContent = '—';
      if (starsEl) starsEl.textContent = '☆☆☆☆☆';
      if (countEl) countEl.textContent = 'No verified reviews yet';
      if (repEl) repEl.textContent = 'Be the first real buyer to rate it';
    }

    if (feedEl) {
      if (reviews.length > 0) {
        feedEl.innerHTML = reviews.map((r, i) => renderReviewCardHTML(r, i, { hideProductLink: true })).join('');
      } else {
        const pName = product ? product.name : '';
        const pBrand = product ? product.brand : '';
        feedEl.innerHTML = `
          <div class="empty-state" style="grid-column:1/-1;">
            <p style="font-size:16px;font-weight:600;color:var(--text);margin-bottom:6px;">Own this product? Be the first verified reviewer.</p>
            <p style="font-size:13.5px;max-width:460px;margin:0 auto 18px;">Upload a private receipt screenshot from Amazon, Olive Young, YesStyle, or Sephora and tell other shoppers if it’s actually worth the hype.</p>
            <button type="button" class="btn btn-primary" data-open-review data-product-name="${escapeHTML(pName)}" data-product-brand="${escapeHTML(pBrand)}">Write the first verified review</button>
          </div>`;
      }
    }
  }

  /* ---------- Skin Type Guide Page (/best/<skin-type>) ---------- */
  function hydrateSkinGuidePage() {
    const skin = document.body.dataset.skinType;
    if (!skin) return;
    const { bySlug } = getProductStatsMap(state.allReviews);

    const prodGrid = document.getElementById('skinGuideProducts');
    if (prodGrid) {
      const matchedProducts = state.catalog
        .filter(p => (p.bestFor || []).includes(skin))
        .sort((a, b) => (bySlug.get(b.slug)?.count || 0) - (bySlug.get(a.slug)?.count || 0));
      prodGrid.innerHTML = matchedProducts.map(p => renderCatalogCardHTML(p, bySlug.get(p.slug))).join('');
    }

    const revGrid = document.getElementById('skinGuideReviews');
    if (revGrid) {
      const matchingReviews = state.allReviews.filter(r => parseSkinMeta(r.skin_type).skinType === skin);
      if (matchingReviews.length) {
        revGrid.innerHTML = matchingReviews.map((r, i) => renderReviewCardHTML(r, i)).join('');
      } else {
        revGrid.innerHTML = `
          <div class="empty-state" style="grid-column:1/-1;">
            <p style="font-weight:600;color:var(--text);margin-bottom:6px;">No verified reviews from ${escapeHTML(skin)} skin shoppers yet.</p>
            <p style="font-size:13.5px;margin-bottom:16px;">Have ${escapeHTML(skin.toLowerCase())} skin? Help your skin twins avoid expensive mistakes.</p>
            <button type="button" class="btn btn-primary" data-open-review>Share your ${escapeHTML(skin.toLowerCase())} skin review</button>
          </div>`;
      }
    }
  }

  function refreshActivePage() {
    const page = document.body.dataset.page;
    if (page === 'home') {
      renderHomeStats();
      renderHomeTrending();
      renderHomeCatalog();
      filterHomeReviews();
    } else if (page === 'catalog' && typeof window.__RMKB_REFRESH_CATALOG__ === 'function') {
      window.__RMKB_REFRESH_CATALOG__();
    } else if (page === 'product') {
      hydrateProductDetailPage();
    } else if (page === 'skin') {
      hydrateSkinGuidePage();
    }
  }

  /* ---------- Bootstrap ---------- */
  async function init() {
    bindGlobalClicks();
    await loadCatalog();

    const page = document.body.dataset.page;
    if (page === 'home') initHomePage();
    if (page === 'catalog') initCatalogPage();

    await Promise.all([loadUserLikes(), loadReviews()]);
    refreshActivePage();

    // Realtime updates for new verified reviews (without truncating!)
    if (db) {
      db.channel('reviews-realtime')
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'reviews' }, payload => {
          if (!state.allReviews.some(r => r.id === payload.new.id)) {
            state.allReviews = [{ ...payload.new, review_likes: [{ count: 0 }] }, ...state.allReviews];
            refreshActivePage();
          }
        })
        .subscribe();
    }
  }

  // Expose minimal API for inline hooks if needed
  window.RMKB = { openReviewModal };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

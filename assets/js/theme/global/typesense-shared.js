// Shared Typesense helpers (POC)
//
// Used by quick search, the search results page and category pages (PLP),
// so all three talk to Typesense the same way and show the same product card.
// No jQuery or stencil-utils in here, so it can be tested with plain node.

import { getRegion } from './typesense-region';

// Where Typesense lives: the Typesense Cloud cluster (London, v30.2) that typesense-poc loads.
// Searches use one of these region keys, never a plain search key. Each is a "scoped" key with a
// filter locked inside it (regions:=[ALL,<region>]), so a visitor's searches cannot return items
// that are limited to other regions, whatever the browser sends. They are made offline by
// typesense-poc/generate-region-keys.js; the key they come from is not in this repo or the theme.
// Never put the cluster's admin key, or a plain search key, here.
export const TYPESENSE = {
    url: 'https://tbe02d51jy4wpgsxp-1.a1.typesense.net',
    regionKeys: {
        US: 'cE1ydlh3MDBLV3dxR0o5UXM0cjhLK0VxOHdKYXczNVBrVTBvU2VvZVZaMD1waXNzeyJmaWx0ZXJfYnkiOiJyZWdpb25zOj1bQUxMLFVTXSJ9',
        EU: 'MExYRmhESHc4bWlZdWQrM3E5QzJMYldabUZlSmkxQ0owVWZ4WkRlZVpmST1waXNzeyJmaWx0ZXJfYnkiOiJyZWdpb25zOj1bQUxMLEVVXSJ9',
        ASIA: 'K0xrZWE3NU5wNXUzbyt1WEhlN1Vqa3JheWJsYjlqWXNXbWQ0aDJsUWZWTT1waXNzeyJmaWx0ZXJfYnkiOiJyZWdpb25zOj1bQUxMLEFTSUFdIn0=',
        ROW: 'MTB0TmFSSS9JYkhUcUN4K2c1alFnK2UxZkphdU10SHlNczdvY0hYbVRKdz1waXNzeyJmaWx0ZXJfYnkiOiJyZWdpb25zOj1bQUxMLFJPV10ifQ==',
        UNKNOWN: 'V3Jwc2hXL0N1eXJFV2NHaGdTdXU4djdRN1ZTQTNzYkZjSzRLNU5Kd3Njcz1waXNzeyJmaWx0ZXJfYnkiOiJyZWdpb25zOj1bQUxMXSJ9',
    },
};

// Which product fields a search looks in, and how much each counts, are stored on the cluster
// as the "product_search" preset (query_by + query_by_weights). Editing the preset in the
// Typesense Cloud dashboard changes quick search and the search page with no theme deploy.
// Don't send query_by or query_by_weights with product searches: they would override the preset.
export const PRODUCT_PRESET = 'product_search';

export const escapeHtml = value => String(value == null ? '' : value).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[c]));

// Run several searches in one request. Resolves to the results array
// (one entry per search, in the same order) or rejects if anything failed.
export function multiSearch(searches) {
    // Wait for the visitor's region, then search with that region's key. UNKNOWN (region not
    // detected) uses the key that only sees items with no region limit.
    return getRegion()
        .then(region => fetch(`${TYPESENSE.url}/multi_search`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-TYPESENSE-API-KEY': TYPESENSE.regionKeys[region] || TYPESENSE.regionKeys.UNKNOWN,
            },
            body: JSON.stringify({ searches }),
        }))
        .then(response => {
            if (!response.ok) throw new Error(`Typesense responded with ${response.status}`);
            return response.json();
        })
        .then(({ results }) => {
            const failed = results.find(result => result.error);
            if (failed) throw new Error(failed.error);
            return results;
        });
}

// Price rules, worked out once from the page context.
// Same rule the theme's product cards use: {{#or customer (unless settings.hide_price_from_guests)}}
// Note: Typesense only holds the catalogue base price, not customer-group or price-list prices.
export function priceSettings(context = {}) {
    const settings = context.settings || {};
    const currency = (context.currency_selector && context.currency_selector.default_currency_code) || 'USD';
    const formatter = new Intl.NumberFormat('en-US', { style: 'currency', currency });
    return {
        showPrices: Boolean(context.customer) || !settings.hide_price_from_guests,
        currency,
        formatPrice: value => formatter.format(value),
    };
}

// ---------------------------------------------------------------------------
// Discontinued products
// ---------------------------------------------------------------------------
// BigCommerce marks these with a "discontinued" custom field (the product page
// already shows a message for it). import.js copies it into Typesense.
//   'last' = still findable (people look up old products), but always after current ones
//   'hide' = never shown in quick search, search or category pages
export const DISCONTINUED_PRODUCTS = 'last';

// Split "a:desc,_eval([(x):2,(y):1]):desc" into rules, ignoring commas inside brackets
function splitSortRules(sortBy) {
    const rules = [];
    let depth = 0;
    let current = '';
    for (const ch of sortBy) {
        if (ch === '(' || ch === '[') depth++;
        if (ch === ')' || ch === ']') depth--;
        if (ch === ',' && depth === 0) {
            rules.push(current);
            current = '';
        } else {
            current += ch;
        }
    }
    if (current) rules.push(current);
    return rules;
}

// Typesense allows at most 3 sort rules. Rather than add a 4th, "discontinued last"
// is merged into the first rule when that's already a yes/no rule like
// _eval(is_featured:true), and otherwise goes in front.
export function discontinuedLast(sortBy = '_text_match:desc') {
    const rules = splitSortRules(sortBy);
    const yesNo = rules[0].match(/^_eval\(([^[].*)\):desc$/);
    if (yesNo) {
        rules[0] = `_eval([(discontinued:false && ${yesNo[1]}):2,(discontinued:false):1]):desc`;
        return rules.slice(0, 3).join(',');
    }
    return ['_eval(discontinued:false):desc', ...rules].slice(0, 3).join(',');
}

// Extra filter when discontinued products are hidden (undefined when they aren't)
export const discontinuedFilter = () => (DISCONTINUED_PRODUCTS === 'hide' ? 'discontinued:false' : undefined);

// Apply the rule to one product search's sort
export const discontinuedSort = sortBy => (DISCONTINUED_PRODUCTS === 'last' ? discontinuedLast(sortBy) : sortBy);

// import.js stores BigCommerce's small thumbnail. The larger "standard" size also exists.
export const productImage = (product, size = '386.513') => (product.image || '').replace('.220.290.', `.${size}.`);

function priceHtml(product, prices) {
    if (!prices.showPrices) return '<p translate>Log in for pricing</p>';
    if (!(product.price > 0)) return '';

    const onSale = product.sale_price > 0 && product.sale_price < product.price;
    const now = onSale ? product.sale_price : product.price;
    return `
        <div class="price-section price-section--withoutTax">
            ${onSale ? `<span class="price price--non-sale">${prices.formatPrice(product.price)}</span>` : ''}
            <span class="price price--withoutTax">${prices.formatPrice(now)}</span>
        </div>`;
}

// The theme's badge (components/products/card.html): only "Best Seller" and "New" are shown
function badgeHtml(product) {
    if (product.badge !== 'Best Seller' && product.badge !== 'New') return '';
    return `
        <div class="product_badge">
            <svg width="8" height="11" viewBox="0 0 8 11" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M8 7.79263V3.20757L4 0.915039L0 3.20757V7.79263L4 10.0852L8 7.79263Z" fill="#C60C46"></path>
            </svg>
            ${escapeHtml(product.badge)}
        </div>`;
}

// A product card that copies the theme's components/products/card.html markup,
// so the theme's existing card styles apply. Includes the badge and short description
// (BigCommerce custom fields). Left out for the POC: quick view, compare, add to cart, ratings.
export function productCardHtml(product, prices) {
    const url = escapeHtml(product.url || '/');
    const name = escapeHtml(product.name);
    const image = productImage(product);

    return `
        <article class="card" data-product-id="${escapeHtml(product.id)}" data-name="${name}" data-product-brand="${escapeHtml(product.brand)}">
            <figure class="card-figure">
                <a href="${url}" class="card-figure__link" aria-label="${name}" data-event-type="product-click">
                    ${badgeHtml(product)}
                    <div class="card-img-container">
                        ${image ? `<img class="card-image" src="${escapeHtml(image)}" alt="${name}" loading="lazy">` : ''}
                    </div>
                </a>
            </figure>
            <div class="card-body">
                ${product.discontinued ? '<p class="card-text card-text--discontinued">Discontinued</p>' : ''}
                ${product.brand ? `<p class="card-text" data-test-info-type="brandName">${escapeHtml(product.brand)}</p>` : ''}
                <h3 class="card-title">
                    <a href="${url}" aria-label="${name}" data-event-type="product-click">${name}</a>
                </h3>
                ${product.short_description ? `
                <div class="card-description">
                    <a href="${url}" class="card-figure__link" aria-label="${name}" data-event-type="product-click">
                        <p class="product-description">${escapeHtml(product.short_description)}</p>
                    </a>
                </div>` : ''}
                <div class="card-price-wrapper">
                    <a href="${url}" class="card-figure__link" aria-label="${name}" data-event-type="product-click">
                        <div class="card-price-container">
                            <div class="card-text" data-test-info-type="price">${priceHtml(product, prices)}</div>
                        </div>
                    </a>
                </div>
            </div>
        </article>`;
}

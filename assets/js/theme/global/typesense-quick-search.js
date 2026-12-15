// Typesense quick search (POC)
//
// This file does two jobs:
//   1. searchTypesense()      asks Typesense for suggested searches, products and content
//   2. renderQuickResults()   turns the answer into HTML for the search overlay
//
// quick-search.js decides WHEN to search and WHERE the HTML goes.
// No jQuery or stencil-utils in here, so it can be tested on its own.
import { escapeHtml, multiSearch, productImage, discontinuedFilter, discontinuedSort, PRODUCT_PRESET } from './typesense-shared';

// One request to Typesense that runs three searches at once
export function searchTypesense(query) {
    return multiSearch([
                {
                    // Left column: suggested searches (built by typesense-poc/suggestions.js)
                    collection: 'search_suggestions',
                    q: query,
                    query_by: 'q',
                    sort_by: '_text_match:desc,count:desc,word_count:asc',
                    prioritize_token_position: true, // "cement" beats "dental cements" for "cem"
                    highlight_start_tag: '<strong>',
                    highlight_end_tag: '</strong>',
                    per_page: 6,
                },
                {
                    // Right column: products
                    collection: 'products',
                    q: query,
                    preset: PRODUCT_PRESET, // fields and weights, editable in Typesense Cloud
                    sort_by: discontinuedSort('_text_match:desc'), // discontinued products last
                    filter_by: discontinuedFilter(),               // or hidden, see typesense-shared.js
                    per_page: 4,
                },
                {
                    // Below the products: articles, pages, PDFs and FAQs (synced by typesense-poc/sync-content.js)
                    collection: 'content',
                    q: query,
                    query_by: 'title,tags,brand,subtype,summary,body',
                    query_by_weights: '6,3,3,3,2,1', // a match in the title counts most
                    filter_by: 'archived:false',
                    highlight_fields: 'title',
                    highlight_start_tag: '<strong>',
                    highlight_end_tag: '</strong>',
                    per_page: 4,
                },
    ]).then(([suggestions, products, content]) => ({ suggestions, products, content }));
}

// Typesense sends text back with the matched part already wrapped,
// e.g. "<strong>por</strong>celain etchant". We escape everything for safety,
// then put the <strong> tags back.
function highlighted(hit, field) {
    const highlight = hit.highlight && hit.highlight[field] && hit.highlight[field].snippet;
    return escapeHtml(highlight || hit.document[field]).replace(/&lt;(\/?)strong&gt;/g, '<$1strong>');
}

// What to call each kind of content in the list
const CONTENT_LABELS = {
    article: 'Article',
    video: 'Video',
    podcast: 'Podcast',
    page: 'Page',
    faq: 'FAQ',
    instructions: 'Instructions (PDF)',
    sds: 'Safety Data Sheet (PDF)',
    brochure: 'Brochure (PDF)',
};

function contentItem(hit) {
    const item = hit.document;
    const label = CONTENT_LABELS[item.subtype] || CONTENT_LABELS[item.type] || 'Resource';
    const meta = [label, item.brand, item.language].filter(Boolean).map(escapeHtml).join(' · ');
    // PDFs open in a new tab so shoppers don't lose their place
    const newTab = item.type === 'document' ? ' target="_blank" rel="noopener"' : '';

    return `
        <li>
            <a class="quickSearch-content__link" href="${escapeHtml(item.url || '#')}"${newTab}>
                <span class="quickSearch-content__meta">${meta}</span>
                <span class="quickSearch-content__title">${highlighted(hit, 'title')}</span>
            </a>
        </li>`;
}

function productCard(product, { showPrices, formatPrice }) {
    const image = productImage(product);
    const price = showPrices && product.price > 0
        ? `<span class="quickSearch-card__price">${formatPrice(product.price)}</span>`
        : '';

    return `
        <li>
            <a class="quickSearch-card" href="${escapeHtml(product.url || '/')}">
                <span class="quickSearch-card__image">
                    ${image ? `<img src="${escapeHtml(image)}" alt="" loading="lazy">` : ''}
                </span>
                ${product.sku ? `<span class="quickSearch-card__sku">${escapeHtml(product.sku)}</span>` : ''}
                ${product.discontinued ? '<span class="quickSearch-card__sku quickSearch-card__discontinued">Discontinued</span>' : ''}
                <span class="quickSearch-card__name">${escapeHtml(product.name)}</span>
                ${price}
            </a>
        </li>`;
}

// options.searchUrl   the store's search page, e.g. /search.php
// options.showPrices  false for guests when the store hides prices from guests
// options.currency    currency code for the price, e.g. USD
export function renderQuickResults(query, { suggestions, products, content }, options) {
    const resultsUrl = text => `${options.searchUrl}?search_query=${encodeURIComponent(text)}`;
    const formatter = new Intl.NumberFormat('en-US', { style: 'currency', currency: options.currency || 'USD' });
    const cardOptions = { showPrices: options.showPrices, formatPrice: value => formatter.format(value) };
    const searches = suggestions.hits || [];
    const items = products.hits || [];
    const resources = (content && content.hits) || [];

    // Same wording as the theme's existing "no results" message
    if (!searches.length && !items.length && !resources.length) {
        return `<h4 class="quickSearchMessage">0 product results for '${escapeHtml(query)}'</h4>`;
    }

    const searchesColumn = searches.length
        ? `
            <h4>Searches</h4>
            <ul class="list-links" data-list-name="Quick Search Suggestions">
                ${searches.map(hit => `<li><a href="${escapeHtml(resultsUrl(hit.document.q))}">${highlighted(hit, 'q')}</a></li>`).join('')}
            </ul>`
        : '';

    // Only show the products block when something matched (e.g. "activator" only matches FAQs)
    const productsBlock = items.length
        ? `
            <div class="quickSearch-products__head">
                <h4>Suggested Products</h4>
                <a class="button button-primary icon--right" href="${escapeHtml(resultsUrl(query))}">
                    View all ${products.found} results
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
                </a>
            </div>
            <ul class="quickSearch-cards" data-list-name="Quick Search Results">${items.map(hit => productCard(hit.document, cardOptions)).join('')}</ul>`
        : '';

    const resourcesBlock = resources.length
        ? `
            <div class="quickSearch-content">
                <h4>Articles &amp; Resources</h4>
                <ul class="quickSearch-content__list" data-list-name="Quick Search Content">
                    ${resources.map(contentItem).join('')}
                </ul>
            </div>`
        : '';

    return `
        <div class="quickSearch-typesense">
            <div class="quickSearch-searches">${searchesColumn}</div>
            <div class="quickSearch-products">
                ${productsBlock}
                ${resourcesBlock}
            </div>
        </div>`;
}

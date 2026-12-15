// Typesense listing engine (POC)
//
// One engine for the search results page AND category pages (PLP).
// No jQuery in here, so it can be tested with plain node. It does four jobs:
//   1. Page settings     searchConfig() / categoryConfig() say what each page needs
//   2. State <-> URL     readState() / toQueryString() keep page, sort and filters in the address bar
//   3. Asking Typesense  fetchListing() gets products, filter counts (and content, on search) in ONE request
//   4. HTML              render...() copy the theme's own markup and classes, so its styles apply
//
// typesense-listing-controller.js decides WHEN to search and WHERE the HTML goes.

import { escapeHtml, multiSearch, productCardHtml, discontinuedFilter, discontinuedSort, PRODUCT_PRESET } from './typesense-shared';

// ---------------------------------------------------------------------------
// Wording, copied from lang/en.json so the pages read the same as before
// ---------------------------------------------------------------------------
export const TEXT = {
    resultsCount: (count, query) => `${count} ${count === 1 ? 'result' : 'results'} for '${query}'`,
    productCount: count => `Products (${count})`,
    contentCount: count => `News & Information (${count})`,
    noProducts: query => `0 product results for '${query}'`,
    noCategoryProducts: 'There are no products listed under this category.',
    showing: (shown, total) => `Showing ${shown} of ${total}`,
    sortBy: 'Sort By:',
    show: 'Show:',
    facetRegion: 'The following text field filters the results that follow as you type',
    appliedFilters: 'Applied filters',
    filters: 'FILTERS',
    noFilters: 'No filters applied',
    clearAll: 'Clear all',
    clear: 'Clear',
    filter: 'Filter',
    toggleSection: title => `Toggle ${title} filter section`,
    showMore: 'Show More',
    showLess: 'Show Less',
    min: 'Min.',
    max: 'Max.',
    minDescription: 'Enter the minimum price to filter products by',
    maxDescription: 'Enter the maximum price to filter products by',
    previous: 'Previous',
    next: 'Next',
    pageOf: (current, total) => `Page ${current} of ${total}`,
    yourSearchFor: 'Your search for',
    noMatch: 'did not match any products or information.',
    suggestionsTitle: 'Suggestions:',
    suggestions: [
        'Make sure all words are spelled correctly.',
        'Try different keywords.',
        'Try more general keywords.',
    ],
};

// ---------------------------------------------------------------------------
// 1. Page settings
// ---------------------------------------------------------------------------

// The theme's sort box values (components/category/sort-box.html) and how Typesense sorts for each.
// "featured" depends on the page, so each page config says what it means.
const SORTS = {
    featured: { label: 'Featured Items' },
    newest: { label: 'Newest Items', sortBy: 'date_created:desc' },
    // Dynamic "top products": units sold recently (import.js, last 90 days), then all-time sales
    bestselling: { label: 'Best Selling', sortBy: 'recent_sold:desc,total_sold:desc' },
    alphaasc: { label: 'A to Z', sortBy: 'name:asc' },
    alphadesc: { label: 'Z to A', sortBy: 'name:desc' },
    avgcustomerreview: { label: 'By Review', sortBy: 'rating:desc,reviews_count:desc,total_sold:desc' },
    // Products with no base price ($0, priced by option) go last instead of first
    priceasc: { label: 'Price: Ascending', sortBy: '_eval(price:>0):desc,price:asc', needsPrices: true },
    pricedesc: { label: 'Price: Descending', sortBy: 'price:desc', needsPrices: true },
    relevance: { label: 'Relevance', sortBy: '_text_match:desc,total_sold:desc' },
};
const SORT_ORDER = ['featured', 'newest', 'bestselling', 'alphaasc', 'alphadesc', 'avgcustomerreview', 'priceasc', 'pricedesc'];

// The filters each page can show, and the product field behind each one
const FACETS = {
    brand: { field: 'brand', title: 'Brand' },
    category: { field: 'categories', title: 'Category' },
    availability: {
        field: 'availability',
        title: 'Availability',
        labels: { available: 'Available', preorder: 'Pre-order', disabled: 'Not available online' },
        onlyIfChoice: true, // hide it when every product has the same value
    },
    price: { field: 'price', title: 'Price' },
};
const LIST_FACETS = ['brand', 'category', 'availability'];

// Same preset as quick search, so "View all N results" there matches the count here
const PRODUCT_QUERY = { collection: 'products', preset: PRODUCT_PRESET };
const CONTENT_QUERY = { collection: 'content', query_by: 'title,tags,brand,subtype,summary,body', query_by_weights: '6,3,3,3,2,1' };

export function searchConfig({ prices, perPage = 24, pathname = '/search.php' }) {
    return {
        kind: 'search',
        pathname,
        prices,
        perPage,
        listName: 'Search Results',
        facets: ['brand', 'category', 'price'],
        sorts: [...SORT_ORDER, 'relevance'],
        defaultSort: 'relevance',
        featuredSort: '_eval(is_featured:true):desc,_text_match:desc,total_sold:desc',
        baseFilter: '',
        content: true,
    };
}

// categoryIds comes from resolveCategoryIds() below
export function categoryConfig({ prices, perPage = 24, pathname, categoryId, categoryIds, categoryName }) {
    return {
        kind: 'category',
        pathname,
        prices,
        perPage,
        listName: `Category: ${categoryName || ''}`,
        facets: ['brand', 'price', 'availability'],
        sorts: SORT_ORDER,
        // "Top products in this category" is worked out from sales data, so nobody has to
        // pin anything: what's selling now comes first (discontinued products always last).
        defaultSort: 'bestselling',
        // "Featured Items" stays in the sort box as the manual option: BigCommerce's Featured
        // checkbox, then the Sort Order number merchandisers can set on each product.
        featuredSort: '_eval(is_featured:true):desc,sort_order:asc,total_sold:desc',
        baseFilter: `category_ids:[${categoryIds.join(',')}]`,
        // Pins made with typesense-poc/merchandising.js are tagged with the category id
        pinTag: `category-${categoryId}`,
        content: false,
    };
}

// Every category below this one in the menu tree (children, grandchildren...)
export function descendantIds(tree, categoryId) {
    const collect = (nodes, out) => {
        (nodes || []).forEach(node => {
            out.push(Number(node.id));
            collect(node.children, out);
        });
        return out;
    };
    const find = nodes => {
        for (const node of nodes || []) {
            if (Number(node.id) === Number(categoryId)) return node;
            const found = find(node.children);
            if (found) return found;
        }
        return null;
    };
    const node = find(tree);
    return node ? collect(node.children, []) : [];
}

// Which categories a category page covers. BigCommerce decides this with a store setting
// (Settings > Display > Category Product List). The three choices:
//   'current'               only products in this category
//   'children-if-empty'     this category, or its children if it has no products of its own
//   'current-and-children'  this category and everything below it
export function resolveCategoryIds({ categoryId, tree, subcategories, mode }) {
    const id = Number(categoryId);
    const fromTree = descendantIds(tree, id);
    const children = fromTree.length ? fromTree : (subcategories || []).map(sub => Number(sub.id)).filter(Boolean);

    if (mode === 'current' || !children.length) return Promise.resolve([id]);
    if (mode === 'current-and-children') return Promise.resolve([id, ...children]);

    // 'children-if-empty': one tiny search to count this category's own products
    return multiSearch([{ collection: 'products', q: '*', filter_by: `category_ids:=[${id}]`, per_page: 0 }])
        .then(([own]) => (own.found > 0 ? [id] : [id, ...children]));
}

// ---------------------------------------------------------------------------
// 2. State: everything about the page lives in the URL, so Back and sharing work
// ---------------------------------------------------------------------------
const toNumber = value => (value === null || value === '' || !Number.isFinite(Number(value)) ? null : Number(value));
const toPage = value => Math.max(1, Math.floor(toNumber(value) || 1));
const firstNumber = (...values) => {
    const found = values.map(toNumber).find(value => value !== null);
    return found === undefined ? null : found;
};

// The "Show:" choices on the News & Information tab
export const CONTENT_TYPES = [
    { value: '', label: 'All' },
    { value: 'article', label: 'Articles', filter: 'type:=article && subtype:!=[video,podcast]' },
    { value: 'video', label: 'Videos', filter: 'type:=article && subtype:=video' },
    { value: 'podcast', label: 'Podcasts', filter: 'type:=article && subtype:=podcast' },
    { value: 'page', label: 'Pages', filter: 'type:=page' },
    { value: 'instructions', label: 'Instructions (PDF)', filter: 'type:=document && subtype:=instructions' },
    { value: 'sds', label: 'Safety Data Sheets (PDF)', filter: 'type:=document && subtype:=sds' },
    { value: 'brochure', label: 'Brochures (PDF)', filter: 'type:=document && subtype:=brochure' },
    { value: 'faq', label: 'FAQs', filter: 'type:=faq' },
];
const CONTENT_SORTS = [
    { value: 'relevance', label: 'Relevance', sortBy: '_text_match:desc' },
    // Only articles have a date, so everything without one goes last
    { value: 'newest', label: 'Newest', sortBy: 'date(missing_values: last):desc,_text_match:desc' },
];
const CONTENT_PER_PAGE = 10;

export function readState(search, config) {
    const params = new URLSearchParams(search);
    const sort = params.get('sort');
    const contentType = params.get('content_type') || '';

    return {
        query: config.kind === 'search' ? (params.get('search_query') || '').trim() : '',
        page: toPage(params.get('page')),
        sort: config.sorts.includes(sort) ? sort : config.defaultSort,
        brand: params.getAll('brand'),
        category: params.getAll('category'),
        availability: params.getAll('availability'),
        // BigCommerce uses min_price on filtered pages and price_min for "shop by price"
        minPrice: firstNumber(params.get('min_price'), params.get('price_min')),
        maxPrice: firstNumber(params.get('max_price'), params.get('price_max')),
        // News & Information tab (search page only)
        section: params.get('section') === 'content' ? 'content' : 'product',
        contentType: CONTENT_TYPES.some(option => option.value === contentType) ? contentType : '',
        contentSort: params.get('content_sort') === 'newest' ? 'newest' : 'relevance',
        contentPage: toPage(params.get('content_page')),
    };
}

const OUR_PARAMS = ['search_query', 'section', 'page', 'sort', 'brand', 'category', 'availability',
    'min_price', 'max_price', 'price_min', 'price_max', 'content_type', 'content_sort', 'content_page', 'mode'];

// Builds "?search_query=...&brand=...&page=2". Only values that differ from the defaults
// are written, and any other params (e.g. utm_*) from `keep` are carried over.
export function toQueryString(state, config, keep = '') {
    const params = new URLSearchParams();
    if (config.kind === 'search') params.set('search_query', state.query);
    new URLSearchParams(keep).forEach((value, key) => {
        if (!OUR_PARAMS.includes(key)) params.append(key, value);
    });
    if (state.section === 'content') params.set('section', 'content');
    if (state.sort !== config.defaultSort) params.set('sort', state.sort);
    LIST_FACETS.forEach(key => state[key].forEach(value => params.append(key, value)));
    if (state.minPrice !== null) params.set('min_price', state.minPrice);
    if (state.maxPrice !== null) params.set('max_price', state.maxPrice);
    if (state.page > 1) params.set('page', state.page);
    if (state.contentType) params.set('content_type', state.contentType);
    if (state.contentSort !== 'relevance') params.set('content_sort', state.contentSort);
    if (state.contentPage > 1) params.set('content_page', state.contentPage);
    const query = params.toString();
    return query ? `?${query}` : '';
}

// A new state with some values changed. Changing a filter or sort sends you back to page 1.
export function withChange(state, change) {
    const next = { ...state, ...change };
    const productKeys = ['sort', 'brand', 'category', 'availability', 'minPrice', 'maxPrice'];
    const contentKeys = ['contentType', 'contentSort'];
    if (!('page' in change) && productKeys.some(key => key in change)) next.page = 1;
    if (!('contentPage' in change) && contentKeys.some(key => key in change)) next.contentPage = 1;
    return next;
}

export const toggled = (list, value) => (list.includes(value) ? list.filter(item => item !== value) : list.concat(value));

const noFilters = { brand: [], category: [], availability: [], minPrice: null, maxPrice: null };
const priceActive = state => state.minPrice !== null || state.maxPrice !== null;
const anyFilter = state => LIST_FACETS.some(key => state[key].length) || priceActive(state);

// ---------------------------------------------------------------------------
// 3. Asking Typesense
// ---------------------------------------------------------------------------

// Typesense filter values go in backticks so commas and symbols like ® are safe
const quote = value => `\`${String(value).replace(/`/g, '')}\``;

// The product filter. `skip` leaves one filter group out: that's how the filter counts
// work ("disjunctive"). Ticking one brand still lists the other brands with their counts.
function productFilter(state, config, skip) {
    const parts = [config.baseFilter, discontinuedFilter()].filter(Boolean);
    LIST_FACETS.forEach(key => {
        if (key !== skip && config.facets.includes(key) && state[key].length) {
            parts.push(`${FACETS[key].field}:=[${state[key].map(quote).join(',')}]`);
        }
    });
    // No price filter for shoppers who can't see prices
    if (skip !== 'price' && config.prices.showPrices) {
        if (state.minPrice !== null) parts.push(`price:>=${state.minPrice}`);
        if (state.maxPrice !== null) parts.push(`price:<=${state.maxPrice}`);
    }
    return parts.length ? parts.join(' && ') : undefined;
}

// Whatever the shopper picks, discontinued products go last (see typesense-shared.js)
const sortBy = (state, config) => discontinuedSort(state.sort === 'featured' ? config.featuredSort : SORTS[state.sort].sortBy);

function contentFilter(contentType) {
    const option = CONTENT_TYPES.find(item => item.value === contentType);
    return option && option.filter ? `archived:false && ${option.filter}` : 'archived:false';
}

// Every search the page needs, sent together. `roles` says what each one is for.
export function buildSearches(state, config) {
    const q = state.query || '*';
    const base = { ...PRODUCT_QUERY, q };
    const searches = [];
    const roles = [];
    const add = (role, search) => {
        roles.push(role);
        searches.push(search);
    };

    const main = {
        ...base,
        filter_by: productFilter(state, config),
        sort_by: sortBy(state, config),
        facet_by: config.facets.map(key => FACETS[key].field).join(','),
        max_facet_values: 100,
        page: state.page,
        per_page: config.perPage,
    };
    // Merchandising pins (typesense-poc/merchandising.js) only apply on the default order.
    // If a shopper picks "price low to high", a pinned product jumping to the top would look broken.
    // filter_curated_hits makes pinned products obey the shopper's filters too.
    // curation_tags is Typesense 30's name for it; the old override_tags is silently ignored.
    if (config.pinTag && state.sort === config.defaultSort) {
        main.curation_tags = config.pinTag;
        main.filter_curated_hits = true;
    }
    add('products', main);

    // Extra searches for filter counts, only for filter groups that are in use (per_page 0 = counts only)
    LIST_FACETS.forEach(key => {
        if (config.facets.includes(key) && state[key].length) {
            add(`facet:${key}`, { ...base, filter_by: productFilter(state, config, key), facet_by: FACETS[key].field, max_facet_values: 100, per_page: 0 });
        }
    });
    if (config.facets.includes('price') && priceActive(state)) {
        add('facet:price', { ...base, filter_by: productFilter(state, config, 'price'), facet_by: 'price', per_page: 0 });
    }

    if (config.content) {
        add('content', {
            ...CONTENT_QUERY,
            q,
            filter_by: contentFilter(state.contentType),
            sort_by: CONTENT_SORTS.find(option => option.value === state.contentSort).sortBy,
            facet_by: 'type,subtype',
            highlight_fields: 'title,summary,body',
            highlight_affix_num_tokens: 12, // about 25 words of context around the match
            highlight_start_tag: '<mark>',
            highlight_end_tag: '</mark>',
            page: state.contentPage,
            per_page: CONTENT_PER_PAGE,
        });
        // Counts for every "Show:" choice, even when one is picked
        if (state.contentType) {
            add('contentTypes', { ...CONTENT_QUERY, q, filter_by: contentFilter(''), facet_by: 'type,subtype', per_page: 0 });
        }
    }

    return { searches, roles };
}

const facetOf = (result, field) => ((result && result.facet_counts) || []).find(item => item.field_name === field)
    || { counts: [], stats: {} };

// Turn Typesense's type + subtype counts into a count for each "Show:" choice
function contentTypeCounts(result) {
    const count = (field, value) => {
        const match = facetOf(result, field).counts.find(item => item.value === value);
        return match ? match.count : 0;
    };
    const counts = {
        video: count('subtype', 'video'),
        podcast: count('subtype', 'podcast'),
        page: count('type', 'page'),
        instructions: count('subtype', 'instructions'),
        sds: count('subtype', 'sds'),
        brochure: count('subtype', 'brochure'),
        faq: count('type', 'faq'),
    };
    counts.article = count('type', 'article') - counts.video - counts.podcast;
    counts[''] = (result && result.found) || 0;
    return counts;
}

// Resolves to { products: { found, page, hits }, facets: {...}, content, contentTypes }.
// Rejects if Typesense errors or takes longer than timeoutMs, so the page can fall back.
export function fetchListing(state, config, { timeoutMs = 6000 } = {}) {
    const { searches, roles } = buildSearches(state, config);
    let timer;
    const timeout = new Promise((resolve, reject) => {
        timer = setTimeout(() => reject(new Error(`Typesense took longer than ${timeoutMs}ms`)), timeoutMs);
    });

    return Promise.race([multiSearch(searches), timeout])
        .then(results => {
            clearTimeout(timer);
            const by = {};
            roles.forEach((role, index) => { by[role] = results[index]; });
            const counts = key => facetOf(by[`facet:${key}`] || by.products, FACETS[key].field).counts
                .map(item => ({ value: item.value, count: item.count }));
            const priceStats = facetOf(by['facet:price'] || by.products, 'price').stats || {};

            return {
                products: { found: by.products.found, page: by.products.page, hits: by.products.hits || [] },
                facets: {
                    brand: counts('brand'),
                    category: counts('category'),
                    availability: counts('availability'),
                    price: { min: Math.floor(priceStats.min || 0), max: Math.ceil(priceStats.max || 0) },
                },
                content: by.content ? { found: by.content.found, hits: by.content.hits || [] } : null,
                contentTypes: by.content ? contentTypeCounts(by.contentTypes || by.content) : null,
            };
        }, error => {
            clearTimeout(timer);
            throw error;
        });
}

export const totalResults = data => data.products.found + (data.content ? data.content.found : 0);
export const headingText = (state, data) => TEXT.resultsCount(totalResults(data), state.query);

// Which search tab to show: the one in the URL, or News & Information when only content matched
export const sectionToShow = (state, data, tabChosen) => (
    state.section === 'content' || (!tabChosen && !data.products.found && data.content && data.content.found)
        ? 'content'
        : 'product'
);

// ---------------------------------------------------------------------------
// 4. HTML. Each piece copies a theme template, named above each function.
//    Links carry data-ts-link: the controller catches the click, puts the link's
//    URL in the address bar and searches again, without reloading the page.
//    Real hrefs mean "open in new tab" still works.
// ---------------------------------------------------------------------------
const hrefFor = (state, config) => escapeHtml(`${config.pathname}${toQueryString(state, config, config.keep)}`);

// Typesense marks matched words with <mark>. Escape everything, then put the marks back.
const marked = text => escapeHtml(text).replace(/&lt;(\/?)mark&gt;/g, '<$1mark>');

// How many values a filter list shows before "Show More"
const SHOW_FIRST = 8;

// components/faceted-search/faceted-search-navigation.html
// Sections start collapsed like BigCommerce's did, unless the shopper opened them or a value is picked.
function facetHeading(key, title, open, clearHref) {
    return `
        <h2 class="accordion-heading accordion-nav-clear-holder">
            <button type="button"
                class="accordion-navigation toggleLink${open ? ' is-open' : ''}"
                data-collapsible="#facetedSearch-content--${key}"
                aria-label="${escapeHtml(TEXT.toggleSection(title))}">
                <span class="accordion-title">${escapeHtml(title)}</span>
                <span>
                    <svg class="icon accordion-indicator toggleLink-text toggleLink-text--off"><use href="#icon-add" /></svg>
                    <svg class="icon accordion-indicator toggleLink-text toggleLink-text--on"><use href="#icon-remove" /></svg>
                </span>
            </button>
            ${clearHref ? `<a href="${clearHref}" class="facetedSearch-clearLink" data-faceted-search-facet data-ts-link>${TEXT.clear}</a>` : ''}
        </h2>`;
}

// components/faceted-search/facets/multi.html, with the "Show More" link for long lists
function listFacet(key, counts, state, config, ui) {
    const meta = FACETS[key];
    const selected = state[key];
    // Keep picked values in the list even when the other filters leave them with no products
    const items = counts.slice();
    selected.forEach(value => {
        if (!items.some(item => item.value === value)) items.push({ value, count: 0 });
    });
    if (!items.length) return '';
    if (meta.onlyIfChoice && items.length < 2 && !selected.length) return '';

    const open = ui.open.has(key) || selected.length > 0;
    const expanded = ui.expanded.has(key);
    const labels = meta.labels || {};
    const rows = items.map((item, index) => `
        <li class="navList-item${index >= SHOW_FIRST && !expanded ? ' ts-facetHidden' : ''}">
            <a href="${hrefFor(withChange(state, { [key]: toggled(selected, item.value) }), config)}"
                class="navList-action navList-action--checkbox${selected.includes(item.value) ? ' is-selected' : ''}"
                rel="nofollow"
                data-faceted-search-facet
                data-ts-link>
                ${escapeHtml(labels[item.value] || item.value)}
                <span>(${item.count})</span>
                <span class="navList-action-close" aria-hidden="true"><svg class="icon"><use href="#icon-close"/></svg></span>
            </a>
        </li>`).join('');
    const showMore = items.length > SHOW_FIRST
        ? `<a href="#facetedSearch-navList--${key}" role="button" class="toggleLink" data-ts-show-more="${key}" aria-expanded="${expanded}">
                <span class="toggleLink-text toggleLink-text--off">${expanded ? TEXT.showLess : TEXT.showMore}</span>
           </a>`
        : '';

    return `
        <div class="accordion-block">
            ${facetHeading(key, meta.title, open, selected.length ? hrefFor(withChange(state, { [key]: [] }), config) : '')}
            <div id="facetedSearch-content--${key}" class="accordion-content${open ? ' is-open' : ''}">
                <ul id="facetedSearch-navList--${key}" data-facet="${key}" class="navList" data-has-more-results="false">${rows}</ul>
                ${showMore}
            </div>
        </div>`;
}

// components/faceted-search/facets/range.html + range-form.html.
// Keeps id="facet-range-form", the input ids/names and data-range-slider, so the theme's own
// slider code (global.js priceFilterHandler) drives it and submits the form; the controller
// catches the submit. data-true-max tells the slider the real highest price.
function priceFacet(state, data, config, ui) {
    if (!config.prices.showPrices) return '';
    const top = Math.max(Math.ceil(data.facets.price.max || 0), state.maxPrice || 0);
    if (!(top > 0)) return '';

    const active = priceActive(state);
    const open = ui.open.has('price') || active;
    const min = state.minPrice !== null ? state.minPrice : 0;
    const max = state.maxPrice !== null ? state.maxPrice : top;

    return `
        <div class="accordion-block">
            ${facetHeading('price', FACETS.price.title, open, active ? hrefFor(withChange(state, { minPrice: null, maxPrice: null }), config) : '')}
            <div id="facetedSearch-content--price" class="accordion-content${open ? ' is-open' : ''}">
                <form id="facet-range-form" class="form" method="get" novalidate data-ts-range>
                    <fieldset class="form-fieldset">
                        <div class="form-minMaxRow">
                            <div class="form-field">
                                <label class="form-label form-label--min" for="price_min_input">${TEXT.min}</label>
                                <input id="price_min_input" name="min_price" placeholder="${TEXT.min}" min="0"
                                    class="form-input form-input--small" required type="number" value="${min}"
                                    aria-label="${TEXT.min}" aria-describedby="min_price_description" />
                                <span id="min_price_description" class="aria-description--hidden">${TEXT.minDescription}</span>
                            </div>
                            <div class="form-field">
                                <label class="form-label form-label--max" for="price_max_input">${TEXT.max}</label>
                                <input id="price_max_input" name="max_price" placeholder="${TEXT.max}" min="0"
                                    class="form-input form-input--small" required type="number" value="${max}"
                                    aria-label="${TEXT.max}" aria-describedby="max_price_description" />
                                <span id="max_price_description" class="aria-description--hidden">${TEXT.maxDescription}</span>
                            </div>
                        </div>
                        <div class="form-rangeSlider" data-range-slider data-min="0" data-max="${top}" data-true-max="${top}">
                            <div class="form-rangeSlider-track"></div>
                            <div class="form-rangeSlider-progress"></div>
                            <input type="range" class="form-rangeSlider-input form-rangeSlider-input--min" min="0" max="${top}" step="1" value="${min}" aria-label="${TEXT.min}">
                            <input type="range" class="form-rangeSlider-input form-rangeSlider-input--max" min="0" max="${top}" step="1" value="${max}" aria-label="${TEXT.max}">
                        </div>
                        <div class="form-inlineMessage" aria-live="polite" role="alert"></div>
                    </fieldset>
                </form>
            </div>
        </div>`;
}

// components/faceted-search/selected-facets.html
function selectedFacets(state, config) {
    const chips = [];
    LIST_FACETS.forEach(key => state[key].forEach(value => chips.push({
        title: (FACETS[key].labels || {})[value] || value,
        href: hrefFor(withChange(state, { [key]: toggled(state[key], value) }), config),
    })));
    if (priceActive(state) && config.prices.showPrices) {
        const money = value => (value === null ? '...' : config.prices.formatPrice(value));
        chips.push({
            title: `${money(state.minPrice || 0)} - ${money(state.maxPrice)}`,
            href: hrefFor(withChange(state, { minPrice: null, maxPrice: null }), config),
        });
    }

    return `
        <div class="facetedSearch-refineFilters sidebarBlock" role="region" aria-label="${TEXT.appliedFilters}">
            <h2 class="sidebarBlock-heading">
                <svg aria-hidden="true" focusable="false"><use href="#icon-filter"></use></svg>
                ${TEXT.filters}
            </h2>
            ${chips.length
                ? `<ul class="inlineList inlineList--labels">${chips.map(chip => `
                    <li>
                        <a href="${chip.href}" class="facetLabel" rel="nofollow" data-faceted-search-facet data-ts-link>
                            ${escapeHtml(chip.title)}
                            <svg class="icon"><use href="#icon-close" /></svg>
                        </a>
                    </li>`).join('')}</ul>`
                : `<p>${TEXT.noFilters}</p>`}
            ${chips.length ? `<a href="${hrefFor(withChange(state, noFilters), config)}" class="clear-all" data-faceted-search-facet data-ts-link>${TEXT.clearAll}</a>` : ''}
        </div>`;
}

// components/faceted-search/index.html
// ui = { open: Set of open sections, expanded: Set of lists showing all values, mobileOpen }
export function renderSidebar(state, data, config, ui = { open: new Set(), expanded: new Set(), mobileOpen: false }) {
    // Keep the sidebar while any filter is on, so there's always a way to clear it
    if (!data.products.found && !anyFilter(state)) return '';

    const blocks = config.facets
        .map(key => (key === 'price' ? priceFacet(state, data, config, ui) : listFacet(key, data.facets[key], state, config, ui)))
        .join('');
    const refine = selectedFacets(state, config);
    const mobileOpen = ui.mobileOpen ? ' is-open' : '';

    return `
        <div id="facetedSearch" class="facetedSearch sidebarBlock" role="region" aria-label="${TEXT.facetRegion}">
            ${refine}
            <a href="#facetedSearch-navList" role="button" class="facetedSearch-toggle toggleLink${mobileOpen}" data-collapsible aria-label="${TEXT.facetRegion}">
                <i class="icon" aria-hidden="true"><svg><use href="#icon-filter-mobile"></use></svg></i>
                <span>${TEXT.filter}</span>
            </a>
            <div id="facetedSearch-navList" class="facetedSearch-navList${mobileOpen}">
                ${refine}
                <div class="accordion accordion--navList">${blocks}</div>
                <div class="facetedSearch-actions">
                    <button type="button" class="facetedSearch-actions-cancel" data-faceted-search-cancel>Cancel</button>
                    <button type="button" class="facetedSearch-actions-apply" data-faceted-search-apply>Apply</button>
                </div>
                <div class="blocker" style="display: none;"></div>
            </div>
        </div>`;
}

// components/common/paginator.html. Shows up to 5 page numbers around the current page.
function pagination(current, totalPages, hrefForPage) {
    if (totalPages <= 1) return '';
    let start = Math.max(1, current - 2);
    const end = Math.min(totalPages, start + 4);
    start = Math.max(1, end - 4);
    const numbers = [];
    for (let n = start; n <= end; n++) numbers.push(n);
    const icon = name => `<i class="icon" aria-hidden="true"><svg><use href="#icon-chevron-${name}"></use></svg></i>`;

    return `
        <nav class="pagination" aria-label="pagination">
            <ul class="pagination-list">
                ${current > 1 ? `
                    <li class="pagination-item pagination-item--previous">
                        <a class="pagination-link" href="${hrefForPage(current - 1)}" aria-label="${TEXT.previous}" data-ts-link>${icon('left')}</a>
                    </li>` : ''}
                ${numbers.map(n => `
                    <li class="pagination-item${n === current ? ' pagination-item--current' : ''}">
                        <a class="pagination-link" href="${hrefForPage(n)}" data-ts-link
                            ${n === current ? 'aria-current="page"' : ''}
                            aria-label="${TEXT.pageOf(n, totalPages)}">${n}</a>
                    </li>`).join('')}
                ${current < totalPages ? `
                    <li class="pagination-item pagination-item--next">
                        <a class="pagination-link" href="${hrefForPage(current + 1)}" aria-label="${TEXT.next}" data-ts-link>${icon('right')}</a>
                    </li>` : ''}
            </ul>
        </nav>`;
}

// components/category/sort-box.html. No data-sort-by, so stencil-utils leaves it alone.
function sortBox(state, data, config) {
    const options = config.sorts
        .filter(value => config.prices.showPrices || !SORTS[value].needsPrices)
        .map(value => `<option value="${value}"${value === state.sort ? ' selected' : ''}>${SORTS[value].label}</option>`)
        .join('');
    return `
        <form class="actionBar" method="get" data-ts-sort-form>
            <fieldset class="form-fieldset actionBar-section">
                <div class="form-field">
                    <label class="form-label" for="sort">${TEXT.sortBy}</label>
                    <select class="form-select form-select--small " name="sort" id="sort" role="listbox" data-ts-sort>${options}</select>
                </div>
                <span class="search-total-results">${TEXT.showing(data.products.hits.length, data.products.found)}</span>
            </fieldset>
        </form>`;
}

// The no-results panel from templates/pages/search.html. Without "panel--large":
// the theme hides that class on the search page, which left an empty page.
function noResults(state) {
    return `
        <div class="panel ts-noResults">
            <div class="panel-body">
                <div class="search-suggestion">
                    <p>${TEXT.yourSearchFor} "<strong>${escapeHtml(state.query)}</strong>" ${TEXT.noMatch}</p>
                </div>
                <div class="search-suggestion">
                    <h5 class="suggestion-title">${TEXT.suggestionsTitle}</h5>
                    <ul>${TEXT.suggestions.map(line => `<li>${line}</li>`).join('')}</ul>
                </div>
            </div>
        </div>`;
}

// components/category/product-listing.html and components/search/product-listing.html
export function renderProductListing(state, data, config) {
    const { hits, found } = data.products;
    if (config.kind === 'search' && !totalResults(data)) return noResults(state);
    if (!hits.length) {
        return config.kind === 'category'
            ? `<p data-no-products-notification role="alert" aria-live="assertive" tabindex="-1">${TEXT.noCategoryProducts}</p>`
            : `<p class="ts-empty">${escapeHtml(TEXT.noProducts(state.query))}</p>`;
    }

    const totalPages = Math.ceil(found / config.perPage);
    return `
        ${sortBox(state, data, config)}
        <div data-list-name="${escapeHtml(config.listName)}" role="region" aria-label="Filtered products">
            <ul class="productGrid">
                ${hits.map(hit => `<li class="product"${hit.curated ? ' data-ts-pinned' : ''}>${productCardHtml(hit.document, config.prices)}</li>`).join('')}
            </ul>
        </div>
        ${pagination(state.page, totalPages, page => hrefFor(withChange(state, { page }), config))}`;
}

// What to call one item of each kind (same labels as quick search)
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

const formatDate = seconds => new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    .format(new Date(seconds * 1000));

// One result on the News & Information tab
function contentItem(hit) {
    const item = hit.document;
    const highlight = hit.highlight || {};
    const title = highlight.title && highlight.title.snippet ? marked(highlight.title.snippet) : escapeHtml(item.title);

    // A short passage that shows why it matched: the summary if it matched, else the body
    let snippet = '';
    if (highlight.summary && highlight.summary.snippet) snippet = marked(highlight.summary.snippet);
    else if (highlight.body && highlight.body.snippet) snippet = `...${marked(highlight.body.snippet)}...`;
    else if (item.summary) snippet = escapeHtml(item.summary);
    else if (item.body) snippet = `${escapeHtml(item.body.slice(0, 200))}...`;

    const label = CONTENT_LABELS[item.subtype] || CONTENT_LABELS[item.type] || 'Resource';
    const meta = [label, item.brand, item.language, item.date ? formatDate(item.date) : '']
        .filter(Boolean).map(escapeHtml).join(' · ');
    // PDFs open in a new tab so shoppers don't lose their search
    const newTab = item.type === 'document' ? ' target="_blank" rel="noopener"' : '';

    return `
        <li class="ts-contentItem">
            <span class="ts-contentItem-meta">${meta}</span>
            <h3 class="ts-contentItem-title"><a href="${escapeHtml(item.url || '#')}"${newTab}>${title}</a></h3>
            ${snippet ? `<p class="ts-contentItem-snippet">${snippet}</p>` : ''}
        </li>`;
}

// components/search/content-listing.html (its sort box + list + paginator)
export function renderContentListing(state, data, config) {
    const { content, contentTypes } = data;
    if (!content || !contentTypes['']) return '';

    // Only offer types that have results (and whatever is picked now)
    const types = CONTENT_TYPES.filter(option => option.value === '' || contentTypes[option.value] > 0 || option.value === state.contentType);
    const totalPages = Math.ceil(content.found / CONTENT_PER_PAGE);

    return `
        <form class="actionBar" method="get" data-ts-content-form>
            <fieldset class="form-fieldset actionBar-section">
                <div class="form-field">
                    <label class="form-label" for="ts-content-type">${TEXT.show}</label>
                    <select class="form-select form-select--small" name="content_type" id="ts-content-type" data-ts-content-type>
                        ${types.map(option => `<option value="${option.value}"${option.value === state.contentType ? ' selected' : ''}>${option.label} (${contentTypes[option.value] || 0})</option>`).join('')}
                    </select>
                </div>
                <div class="form-field">
                    <label class="form-label" for="ts-content-sort">${TEXT.sortBy}</label>
                    <select class="form-select form-select--small" name="content_sort" id="ts-content-sort" data-ts-content-sort>
                        ${CONTENT_SORTS.map(option => `<option value="${option.value}"${option.value === state.contentSort ? ' selected' : ''}>${option.label}</option>`).join('')}
                    </select>
                </div>
            </fieldset>
        </form>
        <ul class="ts-contentList" data-list-name="Search Content Results">
            ${content.hits.map(contentItem).join('')}
        </ul>
        ${pagination(state.contentPage, totalPages, contentPage => hrefFor(withChange(state, { contentPage }), config))}`;
}

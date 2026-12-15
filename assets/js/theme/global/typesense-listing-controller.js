// Typesense listing pages: the part that touches the page (POC)
//
// Shared by the search results page (search.js) and category pages (category.js).
//
// How a page load works:
//   1. A tiny script in the page <head> (components/typesense/head-script.html) marks the page
//      as ours before it draws. CSS then shows our layout with placeholder cards and hides
//      BigCommerce's listing, so shoppers never see BigCommerce's results flash first.
//   2. startTypesenseListing() takes BigCommerce's listing out of the page (kept in memory),
//      asks Typesense, and draws the real results into our layout.
//   3. From then on our code handles every filter, sort, page and tab click. BigCommerce's
//      own listing code is never started.
//   4. If Typesense fails or is too slow, we put BigCommerce's listing back and start
//      BigCommerce's normal page code instead. That's the only time BigCommerce runs here.
import collapsibleFactory from '../common/collapsible';
import {
    TEXT,
    readState,
    toQueryString,
    withChange,
    fetchListing,
    headingText,
    sectionToShow,
    renderSidebar,
    renderProductListing,
    renderContentListing,
} from './typesense-listing';

const html = document.documentElement;

// A normal left click. Cmd/Ctrl/Shift/middle clicks keep the browser's "open in new tab".
const isPlainClick = event => event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

// The query string part of a link ("" if it has none)
const searchOf = href => (href.includes('?') ? href.slice(href.indexOf('?')) : '');

class ListingPage {
    constructor(config, $shell) {
        this.$shell = $shell;
        // `keep` carries params that aren't ours (e.g. utm_*) into every link we build
        this.config = { ...config, keep: window.location.search };
        // Which filter sections are open, which long lists are expanded, and whether the
        // mobile filter panel is open. Kept across redraws so clicks don't reset them.
        this.ui = { open: new Set(), expanded: new Set(), mobileOpen: false };
        this.latest = 0;
        this.ready = false;
        this.tabChosen = false; // true once the shopper picks a search tab themselves

        this.$sidebar = $shell.find('[data-ts-facets]');
        this.$products = $shell.find('#product-listing-container');
        this.$content = $shell.find('#search-results-content');
        this.$status = $shell.find('[data-ts-status]');
    }

    start() {
        return this.load(readState(window.location.search, this.config), { push: false, scroll: false });
    }

    url(state) {
        return `${window.location.pathname}${toQueryString(state, this.config, this.config.keep)}`;
    }

    // Ask Typesense for a state (page, sort, filters, tab) and draw it
    load(state, { push = true, scroll = true } = {}) {
        const thisLoad = ++this.latest; // newer requests win, so results never jump backwards
        const url = this.url(state);
        if (this.ready) this.$shell.addClass('ts-loading');

        return fetchListing(state, this.config).then(data => {
            if (thisLoad !== this.latest) return;
            if (!this.ready) this.bindEvents();

            // Address bar first: the theme's price slider reads min/max from it when it redraws
            if (push && url !== `${window.location.pathname}${window.location.search}`) {
                window.history.pushState({ typesense: true }, '', url);
            }
            this.state = state;
            this.render(data);
            this.$shell.removeClass('ts-loading');

            if (!this.ready) {
                this.ready = true;
                html.classList.add('ts-search--ready');
            }
            if (scroll) this.scrollToListing();
        }, error => {
            if (thisLoad !== this.latest) return;
            // First load: the caller falls back to BigCommerce
            if (!this.ready) throw error;
            // Later on (Typesense went down mid-visit): load that address as a fresh page.
            // A fresh page tries Typesense, and shows BigCommerce's listing if it's still down.
            // eslint-disable-next-line no-console
            console.warn('Typesense request failed, reloading the page.', error);
            window.location.assign(url);
        });
    }

    navigate(state) {
        this.load(state);
    }

    // Remember what the shopper opened before we redraw the filters
    rememberUi() {
        if (!this.$sidebar.find('#facetedSearch').length) return;
        this.ui.open = new Set(this.$sidebar.find('.accordion-navigation.is-open')
            .map((index, el) => String(el.getAttribute('data-collapsible')).replace('#facetedSearch-content--', ''))
            .get());
        this.ui.mobileOpen = this.$sidebar.find('#facetedSearch-navList').hasClass('is-open');
    }

    render(data) {
        const { state, config } = this;

        this.rememberUi();
        this.$sidebar.html(renderSidebar(state, data, config, this.ui));
        this.$products.html(renderProductListing(state, data, config));

        let status = TEXT.showing(data.products.hits.length, data.products.found);
        if (config.content) {
            this.$content.html(renderContentListing(state, data, config));
            this.$shell.find('[data-ts-heading]').text(headingText(state, data));
            this.$shell.find('[data-ts-count="product"]').text(TEXT.productCount(data.products.found));
            this.$shell.find('[data-ts-count="content"]').text(TEXT.contentCount(data.content.found));
            this.showSection(sectionToShow(state, data, this.tabChosen));
            status = headingText(state, data);
        }
        this.$status.text(status); // read out by screen readers

        // Let the theme's accordions, mobile filter panel and price slider work on the new HTML
        collapsibleFactory('[data-collapsible]', { $context: this.$sidebar });
        $(document).trigger('facetedSearch-viewUpdated');
    }

    // Search page tabs: Products / News & Information
    showSection(section) {
        const isContent = section === 'content';
        this.$products.toggleClass('u-hidden', isContent);
        this.$content.toggleClass('u-hidden', !isContent);
        this.$shell.find('#faceted-search-container').toggleClass('u-hidden', isContent);
        this.$shell.find('[data-ts-tab]').each((index, tab) => {
            const active = tab.getAttribute('data-ts-tab') === section;
            $(tab)
                .toggleClass('navBar-action-color--active', active)
                .toggleClass('navBar-action', !active)
                .attr('aria-selected', active)
                .attr('tabindex', active ? null : '-1');
        });
    }

    scrollToListing() {
        const top = this.$shell.offset().top - 120;
        if (window.scrollY > top) $('html, body').animate({ scrollTop: Math.max(top, 0) }, 100);
    }

    bindEvents() {
        const $doc = $(document);
        const inShell = selector => `[data-ts-shell] ${selector}`;

        // Filter values, filter chips, Clear links and page numbers all carry data-ts-link.
        // Their href already holds the next state.
        $doc.on('click.ts', inShell('[data-ts-link]'), event => {
            if (!isPlainClick(event)) return;
            event.preventDefault();
            this.navigate(readState(searchOf(event.currentTarget.getAttribute('href')), this.config));
        });

        // Sort boxes and the "Show:" box on the News & Information tab
        $doc.on('change.ts', inShell('[data-ts-sort]'), event => {
            this.navigate(withChange(this.state, { sort: event.currentTarget.value }));
        });
        $doc.on('change.ts', inShell('[data-ts-content-type]'), event => {
            this.navigate(withChange(this.state, { contentType: event.currentTarget.value }));
        });
        $doc.on('change.ts', inShell('[data-ts-content-sort]'), event => {
            this.navigate(withChange(this.state, { contentSort: event.currentTarget.value }));
        });
        $doc.on('submit.ts', inShell('[data-ts-sort-form], [data-ts-content-form]'), event => event.preventDefault());

        // Price: the theme's slider code (global.js) submits this form after you stop dragging
        $doc.on('submit.ts', inShell('[data-ts-range]'), event => {
            event.preventDefault();
            const form = event.currentTarget;
            let min = Number(form.elements.min_price.value);
            let max = Number(form.elements.max_price.value);
            if (!Number.isFinite(min) || !Number.isFinite(max)) return;
            if (min > max) [min, max] = [max, min];
            // Dragged back to the full range? Then it isn't really a filter
            const top = Number(form.querySelector('[data-range-slider]').getAttribute('data-true-max'));
            const cleared = min <= 0 && max >= top;
            this.navigate(withChange(this.state, { minPrice: cleared ? null : min, maxPrice: cleared ? null : max }));
        });

        // "Show More" / "Show Less" on long filter lists (no new search needed)
        $doc.on('click.ts', inShell('[data-ts-show-more]'), event => {
            event.preventDefault();
            const link = event.currentTarget;
            const key = link.getAttribute('data-ts-show-more');
            const expanded = !this.ui.expanded.has(key);
            if (expanded) this.ui.expanded.add(key);
            else this.ui.expanded.delete(key);
            $(`#facetedSearch-navList--${key} .navList-item`).slice(8).toggleClass('ts-facetHidden', !expanded);
            link.setAttribute('aria-expanded', expanded);
            $(link).find('.toggleLink-text').text(expanded ? TEXT.showLess : TEXT.showMore);
        });

        // Search tabs switch straight away; the URL remembers the tab
        $doc.on('click.ts', inShell('[data-ts-tab]'), event => {
            event.preventDefault();
            this.tabChosen = true;
            const section = event.currentTarget.getAttribute('data-ts-tab');
            this.state = withChange(this.state, { section });
            window.history.pushState({ typesense: true }, '', this.url(this.state));
            this.showSection(section);
        });

        // Back and Forward buttons
        $(window).on('popstate.ts', () => {
            const next = readState(window.location.search, this.config);
            if (toQueryString(next, this.config) === toQueryString(this.state, this.config)) return; // only the #hash changed
            if (next.section !== this.state.section) this.tabChosen = true;
            this.load(next, { push: false });
        });
    }
}

// Call from the page's onReady.
//   makeConfig()        returns the page config (or a promise of it); see typesense-listing.js
//   startBigCommerce()  the page's original BigCommerce code, used only as the fallback
export default function startTypesenseListing({ makeConfig, startBigCommerce }) {
    const $shell = $('[data-ts-shell]');

    // Not ours: no search term, the head script didn't run, or its 8 second safety net
    // already showed BigCommerce's listing. Remove our layout so ids aren't doubled.
    if (!html.classList.contains('ts-search') || !$shell.length) {
        $shell.remove();
        startBigCommerce();
        return;
    }
    html.classList.add('ts-search--started');

    // Take BigCommerce's listing out of the page while ours runs, so ids like
    // #facetedSearch exist only once. It's kept in memory in case we fall back.
    const $bigCommerce = $('[data-bc-listing]');
    const marker = document.createComment('BigCommerce listing');
    if ($bigCommerce.length) {
        $bigCommerce.first().before(marker);
        $bigCommerce.detach();
    }

    const fallBack = error => {
        // eslint-disable-next-line no-console
        console.warn('Typesense listing failed, showing BigCommerce results instead.', error);
        $(document).off('.ts');
        $(window).off('.ts');
        $shell.remove();
        if ($bigCommerce.length) $(marker).replaceWith($bigCommerce);
        html.classList.remove('ts-search', 'ts-search--started', 'ts-search--ready');
        startBigCommerce();
    };

    Promise.resolve()
        .then(makeConfig)
        .then(config => new ListingPage(config, $shell).start())
        .catch(fallBack);
}

import _ from 'lodash';
import utils from '@bigcommerce/stencil-utils';
import StencilDropDown from './stencil-dropdown';
import { searchTypesense, renderQuickResults } from './typesense-quick-search';

export default function (context = {}) {
    const settings = context.settings || {};
    const renderOptions = {
        searchUrl: (context.urls && context.urls.search) || '/search.php',
        // Same rule the product cards use: {{#or customer (unless settings.hide_price_from_guests)}}
        showPrices: Boolean(context.customer) || !settings.hide_price_from_guests,
        currency: (context.currency_selector && context.currency_selector.default_currency_code) || 'USD',
    };
    const TOP_STYLING = 'top: 49px;';
    const $quickSearchResults = $('.quickSearchResults');
    const $quickSearchForms = $('[data-quick-search-form]');
    const $quickSearchExpand = $('#quick-search-expand');
    const $searchQuery = $quickSearchForms.find('[data-search-quick]');
    const $quickSearchLoadingOverlay = $(".search__field ~ div");
    const stencilDropDownExtendables = {
        hide: () => {
            $quickSearchExpand.attr('aria-expanded', false);
            $searchQuery.trigger('blur');
        },
        show: (event) => {
            $quickSearchExpand.attr('aria-expanded', true);
            $searchQuery.trigger('focus');
            event.stopPropagation();
        },
    };
    const stencilDropDown = new StencilDropDown(stencilDropDownExtendables);
    stencilDropDown.bind($('[data-search="quickSearch"]'), $('#quickSearch'), TOP_STYLING);

    $searchQuery.on('mousedown click', (event) => {
        event.stopPropagation();
    });

    $searchQuery.on('keydown', function(event) {
        if (event.key === 'Enter') {
            event.preventDefault();

            const searchQuery = $(this).val().trim();
            const searchUrl = $(this).closest('form').data('url');

            if (!searchQuery) {
                return;
            }

            window.location.href = `${searchUrl}?search_query=${encodeURIComponent(searchQuery)}`;
        }
    });

    stencilDropDownExtendables.onBodyClick = (e, $container) => {
        // If the target element has this data tag or one of it's parents, do not close the search results
        // We have to specify `.modal-background` because of limitations around Foundation Reveal not allowing
        // any modification to the background element.
        if ($(e.target).closest('[data-prevent-quick-search-close], .modal-background').length === 0) {
            stencilDropDown.hide($container);
        }
    };

    // Put results HTML into the overlay and update the screen reader message
    const showResults = (html, searchQuery, itemsFoundCount) => {
        $quickSearchResults.html(html);
        const $quickSearchResultsCurrent = $quickSearchResults.filter(':visible');

        const $noResultsMessage = $quickSearchResultsCurrent.find('.quickSearchMessage');
        if ($noResultsMessage.length) {
            $noResultsMessage.attr({
                role: 'status',
                'aria-live': 'polite',
            });
        } else {
            const $quickSearchAriaMessage = $quickSearchResultsCurrent.next();
            $quickSearchAriaMessage.addClass('u-hidden');

            const predefinedText = $quickSearchAriaMessage.data('search-aria-message-predefined-text');
            const count = itemsFoundCount != null ? itemsFoundCount : $quickSearchResultsCurrent.find('.product').length;

            $quickSearchAriaMessage.text(`${count} ${predefinedText} ${searchQuery}`);

            setTimeout(() => {
                $quickSearchAriaMessage.removeClass('u-hidden');
            }, 100);
        }
        $quickSearchLoadingOverlay.hide();
    };

    // Every search gets a number. If an older answer arrives after a newer
    // search has started, we ignore it so results never jump backwards.
    let latestSearch = 0;

    // The original BigCommerce quick search. Only used if Typesense can't be reached.
    const searchBigCommerce = (searchQuery, thisSearch) => {
        utils.api.search.search(searchQuery, { template: 'search/quick-results' }, (err, response) => {
            if (thisSearch !== latestSearch) return;
            if (err) {
                $quickSearchLoadingOverlay.hide();
                return;
            }
            showResults(response, searchQuery);
        });
    };

    // Wait 200ms after the last keystroke. The BigCommerce search waited 1200ms
    // because the server builds the HTML; Typesense answers in a few milliseconds.
    const debounceWaitTime = 200;
    const doSearch = _.debounce((searchQuery) => {
        const thisSearch = ++latestSearch;

        searchTypesense(searchQuery).then(
            results => {
                if (thisSearch !== latestSearch) return;
                showResults(renderQuickResults(searchQuery, results, renderOptions), searchQuery, results.products.found);
            },
            error => {
                if (thisSearch !== latestSearch) return;
                // eslint-disable-next-line no-console
                console.warn('Typesense quick search failed, falling back to BigCommerce search.', error);
                searchBigCommerce(searchQuery, thisSearch);
            },
        );
    }, debounceWaitTime);

    utils.hooks.on('search-quick', (event, currentTarget) => {
        const searchQuery = $(currentTarget).val().trim();
        // Need at least 2 characters before searching
        if (searchQuery.length < 2) {
            // Clear old results so they don't sit under a shorter query
            doSearch.cancel();
            latestSearch++;
            $quickSearchResults.empty();
            $quickSearchLoadingOverlay.hide();
            return;
        }
        $quickSearchLoadingOverlay.show();
        doSearch(searchQuery);
    });

    // Catch the submission of the quick-search forms
    $quickSearchForms.on('submit', event => {
        event.preventDefault();

        const $target = $(event.currentTarget);
        const searchQuery = $target.find('input').val();
        const searchUrl = $target.data('url');

        if (searchQuery.length === 0) {
            return;
        }

        window.location.href = `${searchUrl}?search_query=${encodeURIComponent(searchQuery)}`;
    });
}

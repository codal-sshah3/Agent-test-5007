import 'focus-within-polyfill';
import './global/jquery-migrate';
import './common/select-option-plugin';
import PageManager from './page-manager';
import quickSearch from './global/quick-search';
import currencySelector from './global/currency-selector';
import mobileMenuToggle from './global/mobile-menu-toggle';
import menu from './global/menu';
import foundation from './global/foundation';
import quickView from './global/quick-view';
import cartPreview from './global/cart-preview';
import carousel from './common/carousel';
import svgInjector from './global/svg-injector';
import globalEvents from './custom/global-events';
import salesWidget from './global/sales-widget';
import initSlick from './custom/slick';

export default class Global extends PageManager {
	onReady() {
		const { cartId, secureBaseUrl, productMainImage, placeholderImage, tag } = this.context;
		cartPreview(secureBaseUrl, cartId);
		quickSearch(this.context);
		currencySelector(cartId);
		foundation($(document));
		quickView(this.context);
		carousel(this.context);
		menu();
		mobileMenuToggle();
		svgInjector();
		globalEvents(this.context);
		this.bloglistingcta();
		salesWidget();
		this.accordionWidget();
		this.nostoLoader();
		this.fileDownload();
		this.lastVisitedCollectionLocalStorage();
		this.priceFilterHandler();
		this.facetedSearchActionsHandler();
		this.stickyATC();
		this.productOptionsCountHandler(this.context);
		if(document.querySelector(".reorder-btn") != undefined){
			this.reorderBtnHandler();
		}
		if(document.querySelector(".nav-utilities__custom-link") != undefined){
			this.b2bHeaderlinksHandler();
		}
	}

	stickyATC(){
		const addToCartWrapper = document.querySelector('.add-to-cart-wrapper');
		const addToCartButtons = document.querySelector('.add-to-cart-buttons');

		if (addToCartWrapper && addToCartButtons) {
			let hasScrolled = false;

			// Don't make sticky on initial page load
			window.addEventListener(
				'scroll',
				() => {
					hasScrolled = true;
				},
				{ once: true }
			);

			const observer = new IntersectionObserver(
				([entry]) => {
					// Do nothing until user has started scrolling
					if (!hasScrolled) {
						return;
					}

					if (entry.isIntersecting) {
						// Original ATC is visible
						addToCartButtons.classList.remove('sticky-atc');
					} else {
						// Original ATC is outside viewport
						addToCartButtons.classList.add('sticky-atc');
					}
				},
				{
					threshold: 0,
				}
			);

			observer.observe(addToCartWrapper);
		}
	}

	facetedSearchActionsHandler() {
		let snapshot = null;

		function takeSnapshot(nav) {
			const checkboxes = nav.querySelectorAll('input[type="checkbox"]');
			const minInput = nav.querySelector('#price_min_input');
			const maxInput = nav.querySelector('#price_max_input');

			snapshot = {
				checkboxStates: Array.from(checkboxes).map((cb) => ({
					el: cb,
					checked: cb.checked,
				})),
				minPrice: minInput ? minInput.value : null,
				maxPrice: maxInput ? maxInput.value : null,
			};
		}

		function restoreSnapshot(nav) {
			if (!snapshot) return;

			snapshot.checkboxStates.forEach(({ el, checked }) => {
				if (nav.contains(el)) {
					el.checked = checked;
				}
			});

			const minInput = nav.querySelector('#price_min_input');
			const maxInput = nav.querySelector('#price_max_input');
			if (minInput && snapshot.minPrice !== null) minInput.value = snapshot.minPrice;
			if (maxInput && snapshot.maxPrice !== null) maxInput.value = snapshot.maxPrice;
		}

		function closePanel(nav) {
			const toggleLink = document.querySelector('.facetedSearch-toggle');
			nav.classList.remove('is-open');
			nav.setAttribute('aria-hidden', 'true');
			if (toggleLink) {
				toggleLink.classList.remove('is-open');
				toggleLink.setAttribute('aria-expanded', 'false');
			}
			document.body.classList.remove('facetedSearch-noScroll');
		}

		document.addEventListener('click', (e) => {
			const toggleLink = e.target.closest('.facetedSearch-toggle');
			if (toggleLink) {
				const nav = document.querySelector('#facetedSearch-navList');
				if (nav) {
					setTimeout(() => takeSnapshot(nav), 0);
					document.body.classList.add('facetedSearch-noScroll');
				}
				return;
			}

			const cancelBtn = e.target.closest('[data-faceted-search-cancel]');
			if (cancelBtn) {
				e.preventDefault();
				// this is for mobile cancel 
				window.isitmobile = true;
				const nav = document.querySelector('#facetedSearch-navList');
				const clearAllBtn = document.querySelector('.clear-all');
				if (clearAllBtn) {
					clearAllBtn.click();
					closePanel(nav);
				}else{
					closePanel(nav);
					window.isitmobile = false;
				}
				return;
			}

			const applyBtn = e.target.closest('[data-faceted-search-apply]');
			if (applyBtn) {
				e.preventDefault();
				const nav = document.querySelector('#facetedSearch-navList');
				if (!nav) return;
				closePanel(nav);
			}
		});
	}

	productOptionsCountHandler(context){
        const cards = document.querySelectorAll('.card[data-product-id]');
        if (!cards.length) return;

        const storefrontToken = context.storefrontToken;

        const getOptionCount = (productId) => {
            const query = `
                query getProduct($entityId: Int!) {
                    site {
                        product(entityId: $entityId) {
                            options(first: 50) {
                                edges {
                                    node {
                                        values(first: 50) {
                                            edges {
                                                node {
                                                    entityId
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            `;

            return fetch('/graphql', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${storefrontToken}`
                },
                body: JSON.stringify({
                    query,
                    variables: { entityId: Number(productId) }
                })
            })
            .then((response) => response.json())
            .then((result) => {
                const optionEdges = result?.data?.site?.product?.options?.edges || [];
                let totalOptions = 0;
                optionEdges.forEach((option) => {
                    totalOptions += option.node.values.edges.length;
                });
                return totalOptions;
            })
            .catch((error) => {
                console.error(`Error fetching options for product ${productId}:`, error);
                return 0;
            });
        };

        cards.forEach((card) => {
            const productId = card.dataset.productId;
            const wrapperEl = card.querySelector('.card-option-count');
            const countEl = card.querySelector('.card-option-count-text');
            const separatorEl = card.querySelector('.card-option-count-separator');

            if (!wrapperEl || !countEl) return;

            getOptionCount(productId).then((count) => {
                if (count > 0) {
                    countEl.textContent = `${count} option${count === 1 ? '' : 's'}`;
                    if (separatorEl) {
                        separatorEl.textContent = '/';
                    }
                    wrapperEl.classList.add('has-options');
                } else {
                    wrapperEl.classList.remove('has-options');
                }
            });
        });
	}

	priceFilterHandler() {
		const SUBMIT_DEBOUNCE_MS = 400;
		let submitTimer = null;
		let lastKnownMax = null;
		let initialCatalogMax = null;
		let cachedContextKey = null;
		
		function getContextKey() {
			const params = new URLSearchParams(window.location.search);
			params.delete('min_price');
			params.delete('max_price');
			params.delete('price_min');
			params.delete('price_max');
			params.delete('page');
			return window.location.pathname + '?' + params.toString();
		}

		function computeMaxPriceFromDOM() {
			const prices = [];

			document
				.querySelectorAll('#product-listing-container [data-test-info-type="price"]')
				.forEach((node) => {
					const matches = node.textContent.match(/[\d,]+\.?\d*/g);
					if (matches) {
						matches.forEach((m) => {
							const val = parseFloat(m.replace(/,/g, ''));
							if (!isNaN(val) && val > 0) prices.push(val);
						});
					}
				});

			return prices.length > 0 ? Math.ceil(Math.max(...prices)) : null;
		}

		function getAppliedValuesFromUrl() {
			const params = new URLSearchParams(window.location.search);
			const min = params.get('min_price') ?? params.get('price_min');
			const max = params.get('max_price') ?? params.get('price_max');
			const parsedMin = min !== null && min !== '' ? Number(min) : null;
			const parsedMax = max !== null && max !== '' ? Number(max) : null;
			return {
				min: parsedMin !== null && !isNaN(parsedMin) ? parsedMin : null,
				max: parsedMax !== null && !isNaN(parsedMax) ? parsedMax : null,
			};
		}

		function getCatalogMax() {
			const contextKey = getContextKey();
			const applied = getAppliedValuesFromUrl();
			const priceIsFiltered = applied.min !== null || applied.max !== null;

			if (contextKey !== cachedContextKey) {
				cachedContextKey = contextKey;
				lastKnownMax = null;
			}

			if (initialCatalogMax === null) {
				const computedInitial = computeMaxPriceFromDOM();
				if (computedInitial !== null) {
					initialCatalogMax = computedInitial;
				}
			}

			if (!priceIsFiltered) {
				const computed = computeMaxPriceFromDOM();
				if (computed !== null) {
					lastKnownMax = lastKnownMax !== null ? Math.max(lastKnownMax, computed) : computed;
				}
			} else {
				if (lastKnownMax === null) {
					lastKnownMax = initialCatalogMax !== null ? initialCatalogMax : computeMaxPriceFromDOM();
				}
			}

			return lastKnownMax !== null ? lastKnownMax : 1000;
		}

		function updateProgress(minInput, maxInput, progress) {
			const sliderMin = Number(minInput.min);
			const sliderMax = Number(minInput.max);
			const minVal = Number(minInput.value);
			const maxVal = Number(maxInput.value);
			const range = sliderMax - sliderMin || 1;
			const left = ((minVal - sliderMin) / range) * 100;
			const right = ((maxVal - sliderMin) / range) * 100;
			progress.style.left = `${left}%`;
			progress.style.width = `${Math.max(right - left, 0)}%`;
		}

		function initSlider(slider) {
			const form = slider.closest('form');
			if (!form) return;

			const minInput = slider.querySelector('.form-rangeSlider-input--min');
			const maxInput = slider.querySelector('.form-rangeSlider-input--max');
			const progress = slider.querySelector('.form-rangeSlider-progress');
			const minNumberInput = form.querySelector('#price_min_input');
			const maxNumberInput = form.querySelector('#price_max_input');
			if (!minInput || !maxInput || !progress) return;

			// Typesense pages know the real highest price and put it in data-true-max.
			// Use it instead of guessing from the prices showing on the page.
			const trueMax = Number(slider.dataset.trueMax);
			const catalogMax = trueMax > 0 ? trueMax : getCatalogMax();
			const applied = getAppliedValuesFromUrl();
			const effectiveMax = Math.max(catalogMax, applied.max ?? 0);

			slider.dataset.max = effectiveMax;
			minInput.max = effectiveMax;
			maxInput.max = effectiveMax;
			if (minNumberInput) minNumberInput.max = effectiveMax;
			if (maxNumberInput) maxNumberInput.max = effectiveMax;

			const sliderMin = Number(minInput.min) || 0;

			let initialMin = applied.min !== null ? applied.min : sliderMin;
			let initialMax = applied.max !== null ? applied.max : effectiveMax;

			initialMin = Math.min(Math.max(initialMin, sliderMin), effectiveMax);
			initialMax = Math.min(Math.max(initialMax, sliderMin), effectiveMax);

			minInput.value = initialMin;
			maxInput.value = initialMax;

			if (minNumberInput) minNumberInput.value = initialMin;
			if (maxNumberInput) {
				maxNumberInput.value = initialMax;
				maxNumberInput.placeholder = effectiveMax;
			}

			updateProgress(minInput, maxInput, progress);
		}

		function initAllSliders() {
			if (initialCatalogMax === null) {
				const initial = computeMaxPriceFromDOM();
				if (initial !== null) initialCatalogMax = initial;
			}

			document.querySelectorAll('[data-range-slider]').forEach(initSlider);
		}

		initAllSliders();
		setTimeout(initAllSliders, 500);

		const listingContainer = document.querySelector('#product-listing-container');
		if (listingContainer) {
			let mutationDebounce = null;
			const observer = new MutationObserver(() => {
				clearTimeout(mutationDebounce);
				mutationDebounce = setTimeout(initAllSliders, 100);
			});
			observer.observe(listingContainer, { childList: true, subtree: true });
		}

		$(document).on('facetedSearch-viewUpdated', () => {
			setTimeout(initAllSliders, 300);
		});

		function submitForm(form) {
			clearTimeout(submitTimer);
			submitTimer = setTimeout(() => {
				if (typeof form.requestSubmit === 'function') {
					form.requestSubmit();
				} else {
					form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
				}
			}, SUBMIT_DEBOUNCE_MS);
		}

		document.addEventListener('input', (e) => {
			const form = e.target.closest('#facet-range-form');
			if (!form) return;

			const slider = form.querySelector('[data-range-slider]');
			if (!slider) return;

			const minInput = slider.querySelector('.form-rangeSlider-input--min');
			const maxInput = slider.querySelector('.form-rangeSlider-input--max');
			const progress = slider.querySelector('.form-rangeSlider-progress');
			const minNumberInput = form.querySelector('#price_min_input');
			const maxNumberInput = form.querySelector('#price_max_input');
			if (!minInput || !maxInput || !progress) return;

			const target = e.target;
			if (![minInput, maxInput, minNumberInput, maxNumberInput].includes(target)) return;

			const minGap = 1;

			if (target === minInput) {
				if (Number(minInput.value) > Number(maxInput.value) - minGap) {
					minInput.value = Number(maxInput.value) - minGap;
				}
				if (minNumberInput) minNumberInput.value = minInput.value;
				updateProgress(minInput, maxInput, progress);
				submitForm(form);
			} else if (target === maxInput) {
				if (Number(maxInput.value) < Number(minInput.value) + minGap) {
					maxInput.value = Number(minInput.value) + minGap;
				}
				if (maxNumberInput) maxNumberInput.value = maxInput.value;
				updateProgress(minInput, maxInput, progress);
				submitForm(form);
			} else if (target === minNumberInput && minNumberInput.value !== '') {
				minInput.value = minNumberInput.value;
				updateProgress(minInput, maxInput, progress);
				submitForm(form);
			} else if (target === maxNumberInput && maxNumberInput.value !== '') {
				maxInput.value = maxNumberInput.value;
				updateProgress(minInput, maxInput, progress);
				submitForm(form);
			}
		});

		document.addEventListener('keydown', (e) => {
			if (e.key !== 'Enter') return;

			const numberInput = e.target.closest('#price_min_input, #price_max_input');
			if (!numberInput) return;

			e.preventDefault();

			const form = numberInput.closest('#facet-range-form');
			if (!form) return;

			numberInput.dispatchEvent(new Event('input', { bubbles: true }));
			clearTimeout(submitTimer);

			if (typeof form.requestSubmit === 'function') {
				form.requestSubmit();
			} else {
				form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
			}
		});

		document.addEventListener('change', (e) => {
			const numberInput = e.target.closest('#price_min_input, #price_max_input');
			if (!numberInput) return;

			const form = numberInput.closest('#facet-range-form');
			if (!form) return;

			clearTimeout(submitTimer);
			if (typeof form.requestSubmit === 'function') {
				form.requestSubmit();
			} else {
				form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
			}
		});
	}

	b2bHeaderlinksHandler() {
		const accountLink = document.querySelectorAll('.nav-utilities__custom-link');

		if (accountLink) {
			accountLink.forEach((link) => {
				link.addEventListener('click', () => {
					setTimeout(() => window.b2b.utils.openPage(), 1000);
				});
			});
		}
	}

	reorderBtnHandler() {
		const reorderBtns = document.querySelectorAll('.reorder-btn');
		
		if (reorderBtns.length) {
			reorderBtns.forEach((btn) => {
				btn.addEventListener('click', function () {
					setTimeout(() => window.b2b.utils.openPage(), 1000);
				});
			});
		}
	}
	
	fileDownload() {
		document.addEventListener('click', async (event) => {
			const card = event.target.closest('.productView .productView-description .accordion__section .card');

			// No card clicked
			if (!card) return;

			// Skip clicks on direct <a> inside actions
			if (event.target.closest('.card__actions a')) return;

			const pdfLink = card.querySelector('.card__actions a[href$=".pdf"]');
			if (!pdfLink || !pdfLink.href) return;

			event.preventDefault();

			try {
				const response = await fetch(pdfLink.href, { mode: 'cors' });
				if (!response.ok) throw new Error(`HTTP ${response.status}`);

				const blob = await response.blob();
				const url = URL.createObjectURL(blob);

				const tempLink = document.createElement('a');
				tempLink.href = url;
				tempLink.download = pdfLink.href.split('/').pop();
				document.body.appendChild(tempLink);
				tempLink.click();
				document.body.removeChild(tempLink);

				URL.revokeObjectURL(url);
			} catch (err) {
				console.error('PDF download failed:', err);
			}
		});
	}

	lastVisitedCollectionLocalStorage() {
		const mainContent = document.querySelector('#main-content');

		if (mainContent && mainContent.dataset.page === "pages-category") {
			const categoryUrl = window.location.pathname;

			localStorage.setItem("lastCollectionUrl", categoryUrl);
		}
	}

	nostoLoader() {
		window.addEventListener('nostoLoaded', e => {
			initSlick($('.section-products-slider'), {
                infinite: true,
                mobileFirst: true,
                slidesToShow: 1,
                slidesToScroll: 1,
                responsive: [
                    {
                        breakpoint: 1024,
                        settings: {
                            slidesToShow: 4,
                            slidesToScroll: 4,
                            infinite: true,
                            dots: true,
                        },
                    },
                    {
                        breakpoint: 801,
                        settings: {
                            slidesToShow: 3,
                            slidesToScroll: 3,
                            infinite: true,
                            dots: true,
                        },
                    },
                    {
                        breakpoint: 551,
                        settings: {
                            slidesToShow: 2,
                            slidesToScroll: 2,
                        },
                    },
                ],
            });
			initSlick($('.section-products-slider2'), {
                infinite: true,
                mobileFirst: true,
                slidesToShow: 1,
                slidesToScroll: 1,
                responsive: [
                    {
                        breakpoint: 1024,
                        settings: {
                            slidesToShow: 4,
                            slidesToScroll: 4,
							infinite: true,
                            dots: true,
                        },
                    },
                    {
                        breakpoint: 801,
                        settings: {
                            slidesToShow: 3,
                            slidesToScroll: 3,
							infinite: true,
                            dots: true,
                        },
                    },
                    {
                        breakpoint: 551,
                        settings: {
                            slidesToShow: 2,
                            slidesToScroll: 2,
                        },
                    },
                ],
            });
			initSlick($('.section-products-slider3'), {
				infinite: false,
				mobileFirst: true,
				slidesToShow: 1.2,
				slidesToScroll: 1,
				arrows: false,

				responsive: [
					{
						breakpoint: 1024,
						settings: {
							slidesToShow: 4.2,
							slidesToScroll: 1,
							dots: true,
							arrows: true,
						},
					},
					{
						breakpoint: 801,
						settings: {
							slidesToShow: 3.2,
							slidesToScroll: 1,
							dots: true,
							arrows: true,
						},
					},
					{
						breakpoint: 551,
						settings: {
							slidesToShow: 2.2,
							slidesToScroll: 1,
							arrows: false,
						},
					},
				],
			});
		});
	}

	accordionWidget() {
		const buttons = document.querySelectorAll('button.accordionWidgetToggle');
		if (buttons.length) {
			buttons.forEach((button, index) => {
				button.addEventListener('click', e => {
					if (e.target.parentElement?.classList?.contains('is-open')) {
						e.target.parentElement.classList.remove('is-open');
					} else {
						e.target.parentElement.classList.add('is-open');
					}
				});
			});
		}
	}

	bloglistingcta() {
		const arr = document.querySelectorAll('div.blogListingCta');
		if (arr.length) {
			arr.forEach(el => {
				const graphQLQuery = `query blogContent {
                    site {
                        content {
                            blog {
                                posts(filters: {tags: "${el.getAttribute('data-tag')}"}, first: 50) {
                                    edges {
                                        node {
                                            id
                                        }
                                    }
                                }
                            }
                        }
                    }
                }`;
				fetch('/graphql', {
					method: 'POST',
					credentials: 'include',
					mode: 'cors',
					headers: {
						'Content-Type': 'application/json',
						Authorization: `Bearer ${this.context.storefrontToken}`,
					},
					body: JSON.stringify({
						query: graphQLQuery,
					}),
				})
					.then(res => {
						return res.json();
					})
					.then(data => {
						el.querySelector('a.action').innerHTML = `${data.data.site.content.blog.posts.edges.length} questions and answers`;
					});
			});
		}
	}
}

import sliders from './sliders';
import getBctoken from './pdp/get-bctoken';

export default function (context) {
sliders(context);
const $header = $('.header');
const $body = $('body');

$('.dropdown-trigger').on('click', function (event) {
	event.preventDefault();

	const $headerSliders = $('.header').find('.slick-slider');
	$headerSliders.each(function () {
		$(this).slick('refresh');
	});
	$(this).find('.has-dropdown').toggleClass('dropdown-active')
	$(this).parent('.has-dropdown').siblings().removeClass('dropdown-active');
});

const handleOutsideClick = (event) => {
	if ($(event.target).closest('li.has-dropdown').length === 0) {
		$('.nav li.has-dropdown').removeClass('dropdown-active');
	}
};

const handleNavTriggerClick = (event) => {
	event.preventDefault();

	$body.toggleClass('is-fixed');
	$header.toggleClass('menu-visible');
};

function hideMenuOnDesktop() {
	if ($(this).innerWidth() < 1023) {
		return;
	}

	$header.removeClass('menu-visible');
	$body.removeClass('is-fixed');
	$('.nav li.has-dropdown').removeClass('dropdown-active');
}

$(window).on('load resize', hideMenuOnDesktop);

$(document).on('click', handleOutsideClick);

$('.nav-trigger').on('click', handleNavTriggerClick);

$('.nav-exit').on('click', function (event) {
	event.preventDefault();

	$header.removeClass('menu-visible');
	$body.removeClass('is-fixed');
	$('.nav li.has-dropdown').removeClass('dropdown-active');
});

$('.dropdown-open').on('click', function (e) {
	e.preventDefault();

	const $this = $(this);
	$this.parent().add('.header').toggleClass('dropdown-is-visible');
});

$('.dropdown-back').on('click', function (e) {
	e.preventDefault();

	const $this = $(this);
	$this.closest('.dropdown-is-visible').add('.header').removeClass('dropdown-is-visible');
});

$('.dropdown-back-alt').on('click', function (e) {
	e.preventDefault();

	const $this = $(this);
	$this.closest('.dropdown__body.is-current').removeClass('is-current');

	$('.nav-back-btn').removeClass('is-hidden');
});

$('.dropdown-back-secondary').on('click', function (e) {
	e.preventDefault();

	const $this = $(this);
	$this.closest('.tabs__body.is-active').removeClass('is-active');
	$this.closest('.tab-dropdown.is-current').removeClass('is-current');

	$('.dropdown-back-alt').removeClass('is-hidden');
});





/**
 * Dropdown
 */

$('.dropdown').on('click', function () {
	$(this).toggleClass('is-active');
});

$('.dropdown a').each(function () {
	$(this).on('click', function (e) {

		if ( $(e.target).parents('.has-dropdown').index == 2 && $(e.target).parents('#tab-category').length == 0 && $(e.target).parents('.tabs__body').length == 0){
			e.preventDefault();
			$(this).addClass('is-active').siblings().removeClass('is-active');
		}
	});
});


/**
 * tabs event
 */
$('.tabs').on('click', '.tabs__nav a', function (event) {
	event.preventDefault();

	const $this = $(this);
	const $activeTab = $($this.attr('href'));

	$this.parent().addClass('is-current').siblings().removeClass('is-current');

	$activeTab.addClass('is-current').siblings().removeClass('is-current');
	
});

$('.dropdown-tabs').on('click', '.dropdown__nav a', function (event) {
	event.preventDefault();
	const $this = $(this);
	const $activeTab = $($this.attr('href'));

	$this.parent().addClass('is-current').siblings().removeClass('is-current');

	$activeTab.addClass('is-current').siblings().removeClass('is-current');

	$(".slider.slider-a .slick-track").css({"width": "100%"});

	$('.nav-back-btn').toggleClass('is-hidden');
	
});

$(window).on('load resize', function () {
	if ($(window).width() < 1024) {
		$('.dropdown-tabs .dropdown__body').removeClass('is-current');

		$('.dropdown-tabs-inner .tab-dropdown').removeClass('is-current');
	}
});

$('.dropdown-tabs-inner').on('click', '.tabs__nav a', function (event) {
	event.preventDefault();
	const $this = $(this);
	const $activeTab = $($this.attr('href'));

	$this.parent().addClass('is-current').siblings().removeClass('is-current');

	$activeTab.addClass('is-current').siblings().removeClass('is-current');

	$('.tabs__body').toggleClass('is-active');

	$('.dropdown-back-alt').addClass('is-hidden');

	$('.nav-back-btn').addClass('is-hidden');

	$(".tabs__body .slider-a").hide();
	$(window).on('load resize', function () {
		if ($(window).width() < 1024) {
			$activeTab.removeClass('is-current');
		}
	});
});


$(document).on("click", ".close-reveal-modal", (e) => {
	$('.popup-alt, .modal').removeClass("open").removeAttr("style");
	$('.modal-background').removeAttr("style");
	$("body").removeClass("has-activeModal");
});

if(context.customer){
	const bcjwt = getBctoken();
}

// Nosto Autocomplete
// autocomplete({
//     inputSelector: '.search__field',
//     dropdownSelector: '.nosto-autocomplete-container',
//     render: (container, state) => {
//         try {
//             const hits = state.response?.products?.hits;
//             if (Array.isArray(hits) && hits.length > 0) {
//                 container.innerHTML = `
//                 <div>
//                     <h4>Suggestions</h4>
//                     <ul>
//                         ${hits
//                         .map((product) => {
//                             const escapedQuery = state.query.query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
//                             const regex = new RegExp(`(${escapedQuery})`, 'gi');
//                             const highlightedName = product.name.replace(regex, '<strong>$1</strong>');
//                             return `
//                             <a href="${product.url}">
//                                 <li>${highlightedName}</li>
//                             </a>
//                             `;
//                         })
//                         .join('')}
//                     </ul>
//                 </div>
//                 `;
//             } else {
//                 container.innerHTML = '';
//             }
//         } catch (error) {
//             console.error('Error rendering results:', error);
//             container.innerHTML = '';
//         }
//     },
//     fetch: {
//         products: {
//             fields: ['name', 'url', 'imageUrl', 'price', 'listPrice', 'brand'],
//             size: 5,
//         },
//         keywords: {
//             size: 5,
//             fields: ['keyword', '_highlight.keyword'],
//             highlight: {
//                 preTag: `<strong>`,
//                 postTag: '</strong>',
//             },
//         },
//     },
// });
}
import initSlick from './slick';
import Swal from 'sweetalert2';

export default function(context) {

    const $p = $('.overlay-modal');
    const $header = $('.header');
    const $articles = $('.slider-simple .slider__slide');
    const $body = $('body');

    const $primarySearch = $('#search__field');
    const $expandedSearch = $('#search__field-expanded');
    const $searchOverlay = $('.search-overlay');
    const $searchModalOverlay = $('.search_modal_overlay');


    initSlick($('.slider-simple'), {
        autoplay: true,
        autoplaySpeed: 4000,
        slidesToShow: 1,
        speed: 800,
        fade: true,
        infinite: true,
    });

    if ($(".slider-hero").length > 0) {
        initSlick($('.slider-hero'), {
            infinite: true,
            slidesToShow: 1,
            speed: 800,
            dots: true,
            autoplay: false,
            autoplaySpeed: 4000
        });
    }

    if ($(".slider-a").length > 0) {
        
		$($(".slider-a").last().detach()).appendTo(`[data-region-name="featured_slider_landing"]`);
        
		$(".slider-a .slider__clip .slider__actions").prepend(`<h6>Featured products</h6>`);
        
		$(".slider-a").css({
            'position': 'relative',
            'right': '0px',
            'opacity': '1',
            'visibility': 'visible'
        });

        initSlick($('.slider-a'), {
            responsive: [{
                breakpoint: 768,
                settings: {
                    slidesToShow: 1,
                },
            }, ],
        });

    }

    if ($(".articles.education").length > 0) {
        $($(".articles.education").last().detach()).appendTo(`[data-region-name="featured_education"]`);
        $(".articles.education").removeClass("hidden");
        //.prepend(`<h6>Featured</h6>`);
    }


    if ($(window).width() > 1024) {
        $('.dropdown-tabs').on('click', '.dropdown__nav a', function(event) {
            event.preventDefault();
            let vcategorySlider = $("#tab-category .slider-a .slick-track").width();
            let vcategorySlide = $("#tab-category .slider-a .slick-slide").width();
            $("#tab-procedures .slick-track").css({
                'width': vcategorySlider + 'px'
            });
            $("#tab-procedures .slider__slide").css({
                'width': vcategorySlide + 'px'
            });

        });
    }

    $('.modal-trigger').on('click', (e) => {
        console.log("clicked");
        e.preventDefault();
        $(".overlay-modal__grid").html("");
        $p.addClass('is-active');
        $body.addClass('is-fixed');

        $(document).on("keyup", function(e) {
            if (e.key === "Escape") { // escape key maps to keycode `27`
                $p.removeClass('is-active');
                $body.removeClass('is-fixed');
            }
        });

        $articles.each((index, article) => {
            const $article = $(article);
            const $header = $($article).children('a')[0].innerText;
            const $body = $($article).children('[data-body]').text();
            const $buttons = $($article).children('[data-button]');
            let $btns = "";
            if ($buttons.length > 0) {
                $buttons.each((index, $btn) => {
                    $btns += `<a href="${$($btn).attr("href")}" class="btn-arrow btn-arrow--white btn-arrow--underline-alt"><span>${$($btn).text()}</span><i><svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 15 15" fill="none"><path d="M12.127 8.25H0V6.75H12.127L6.43075 1.05375L7.5 0L15 7.5L7.5 15L6.43075 13.9462L12.127 8.25Z" fill="currentColor"/></svg></i></a>`;
                })
            }

            $('.overlay-modal__grid').append(`<div class="overlay-modal__content">
		   <h4>${$header}</h4>
		   <p>${$body}</p>
		   <div class="overlay-modal__actions">${$btns}</div>`);
        });
    });

    $('.overlay-modal__close-btn').on('click', (e) => {
        e.preventDefault();
        $p.removeClass('is-active');
        $body.removeClass('is-fixed');
    });
    $('.nav-close').on('click', (e) => {
        e.preventDefault();
        $header.removeClass('menu-visible');
        $body.removeClass('is-fixed');
        $('.nav li.has-dropdown').removeClass('dropdown-active');
    });

    //   $(document).on("click", ".close-reveal-modal", () => {
    //	$('.modal').foundation('reveal', 'close');

    // })

    $('.search-trigger, #search__field, .search-large').on('click', (e) => {
        e.preventDefault();
        const $target = $(e.target);

        // Primary search being whats visible in the header initially, the expandeded being expanded view
        const $primarySearch = $('#search__field');
        const $expandedSearch = $('#search__field-expanded');

        if (($(window).width() < 1024) && $target.closest('.search-trigger').length) {
            $header.addClass('search-active');
            $('.search__field').focus();
            return;
        }

        $primarySearch.on('input', function() {
            const value = $primarySearch.val().trim();

            //Syncing both search inputs
            $expandedSearch.val(value);

            if (value !== "") {
                $header.addClass('search-active');
                $expandedSearch.focus();
                $searchModalOverlay.show();
            } else {
                $header.removeClass('search-active');
                $searchModalOverlay.hide();
            }
        });

        // Syncing the expanded search back up again with the primary search
        $expandedSearch.on('input', function() {
            const value = $expandedSearch.val().trim();
            $primarySearch.val(value);
        });

        // Closing the search using Esc
        $(document).on("keyup", function(e) {
            if (e.key === "Escape") {
                $header.removeClass('search-active');
                $searchModalOverlay.hide();

                // Ensure primarySearch reflects the final value of expandedSearch
                $primarySearch.val($expandedSearch.val().trim());
                $primarySearch.off('input');
                $expandedSearch.off('input');
            }
        });
    });

    // Closing the search using the 'Close' button
    $('.search__close').on('click', (e) => {
        e.preventDefault();
        $header.removeClass('search-active');
        $searchModalOverlay.hide();
    });

    // Closing the search by clicking outside of the header
    $(document).on('click', function(e) {
        if (($(window).width() >= 1024)) {
            const $searchOverlay = $('.search-overlay');

            if (!$searchOverlay.is(e.target) && $searchOverlay.has(e.target).length === 0) {
                $header.removeClass('search-active');
                $searchModalOverlay.hide();
            }
        }
    });

    $(window).on('load', () => {
        $('.search-overlay').css('display', 'block');
    })

    $('.dropdown-trigger').on('click', (e) => {
        e.preventDefault();
        $(e.target).parents('.has-dropdown').toggleClass('dropdown-active');
    });
    $('.nav-back-btn').on('click', () => {
        $('.has-dropdown.dropdown-active').removeClass("dropdown-active");

    })

    initSlick($('.slider-articles'), {
        slidesToShow: 4,
        speed: 400,
        dots: true,
        responsive: [{
                breakpoint: 1199,
                settings: {
                    slidesToShow: 3,
                },
            },
            {
                breakpoint: 1024,
                settings: {
                    slidesToShow: 2,
                },
            },
            {
                breakpoint: 565,
                settings: {
                    slidesToShow: 1.2,
                },
            },
        ]
    });
    initSlick($('.section-quotes.slider'), {
        slidesToShow: 1,
        dots: true,
    });


    $(".section-tabs").each(function(...ind) {
        let a = ind[1];
        $(a).css({
            '--tabWidth': `${ $(a).find('.tabs .tabs__nav > ul li').first().width()}px`,
            '--dnum': `${ (-1* $(a).find(`.tabs__nav ul`).width()) + $(a).find(`.tabs .tabs__nav > ul li`).last().width() }px`,
            '--tabsCount': `${$(a).find(".tabs__nav").data('count')}`,
        });

        $(a).find(`.tabs`).on('click', 'a', function(event) {
            event.preventDefault();
            const $this = $(this);
            const $activeTab = $($this.attr('href'));
            $this.parent().addClass('is-current').siblings().removeClass('is-current');
            $activeTab.addClass('is-current').siblings().removeClass('is-current');

            let tabsw = [];
            $(a).find(`.tabs__nav li`).each(function(index, j) {
                tabsw[index] = $(j).width();
            })

            let wc = $(a).find(`.tabs .tabs__nav > ul li`).eq($(event.target).parent("li").index()).width();
            let p = (-1 * $(a).find(`.tabs__nav ul`).width()) + $(a).find(`.tabs .tabs__nav > ul li`).last().width();
            let pc = $(a).find(`.tabs .tabs__nav > ul li`).eq($(event.target).parent("li").index()).position().left;

            let targetA = p + pc;
            $(a).css({
                '--dnum': `${targetA}px`,
                '--tabWidth': `${wc}px`,

            });
        });


    })

    $('.accordion').on('click', '.accordion__head', function() {
        $(this).closest('.accordion__section').toggleClass('is-open').siblings().removeClass('is-open');
    });
	
    $(document).on('open.fndtn.reveal', '[data-reveal]', function() {
        var modal = $(this);

        console.log(modal);
        if (modal.hasClass("modal-leadership")) {
            $("body").addClass("leadership");
        }
    });

    if ($(".slider-leadership").length > 0) {
        $("body").css({
            '--leaderFromTop': `${$(".slider-leadership .slider__slides").offset().top + "px"}`,
        });
    }
    
	if ($(".section-media").length > 0) {
        $(".section-media .section__actions a[data-video]").on("click", (e) => {
            e.preventDefault()
            Swal.fire({
                html: `<div class="media media-modal" data-autoplay="true" data-mute="false"><iframe
    src="https://www.youtube.com/embed/${$("a[data-video]").data("video")}?autoplay=1&amp;origin=https://plyr.io&amp;iv_load_policy=3&amp;modestbranding=1&amp;playsinline=1&amp;showinfo=0&amp;rel=0&amp;enablejsapi=1"
    allowfullscreen
    allowtransparency
    allow="autoplay"
  ></iframe></div>`,
                showCloseButton: true,
                showCancelButton: false,
                showConfirmButton: false,
                customClass: 'video-wall-modal'
            });


        })
    }

    const target = document.getElementById('main-content');
    if (target && target.getAttribute('data-page') === 'pages-product') {
        const runSlick = () => {
            if (!$("body").hasClass("locationUS")) return;

            if ($(".slider-products-def").length > 0) {

                initSlick($('.slider-products-def'), {
                    slidesToShow: 4,
                    speed: 400,
                    dots: true,
                    responsive: [{
                            breakpoint: 1199,
                            settings: {
                                slidesToShow: 3,
                            },
                        },

                        {
                            breakpoint: 1024,
                            settings: {
                                slidesToShow: 2,
                            },
                        },

                        {
                            breakpoint: 565,
                            settings: {
                                slidesToShow: 1.2,
                            },
                        },
                    ],
                });
            }

            bodyObserver.disconnect();
        };

        // Watch body for locationUS
        const bodyObserver = new MutationObserver(runSlick);
        bodyObserver.observe(document.body, {
            attributes: true,
            attributeFilter: ['class']
        });

    }

    if ($(".slider-products-defa").length > 0) {

        initSlick($('.slider-products-defa'), {
            slidesToShow: 4,
            speed: 400,
            dots: true,
            responsive: [{
                    breakpoint: 1199,
                    settings: {
                        slidesToShow: 3,
                    },
                },

                {
                    breakpoint: 1024,
                    settings: {
                        slidesToShow: 2,
                    },
                },

                {
                    breakpoint: 565,
                    settings: {
                        slidesToShow: 1.2,
                    },
                },
            ],
        });

    }

}

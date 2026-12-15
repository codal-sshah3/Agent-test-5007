export default function($sliders, additionalOptions) {
    $sliders.each((index, slider) => {
        const $slider = $(slider);
        const $sliderContainer = $slider.find('.slider__slides'),
        $dots = $slider.find('.slider__paging');
        const $sliderProgress = $slider.find('.slider__progress-inner');
        const $sliderPagingHex = $slider.find('.slider__paging-Hex');

        console.log('Sliders => ', $sliderContainer);

        $sliderContainer.on('init', function() {
            setTimeout(() => {
                if ($sliderProgress.length) {
                    const sliderSlidesCount = $slider.find('.slider__slide').length,
                        activeSlides = $slider.find('.slick-active').length;
                    const singleslidePercent = 100 / sliderSlidesCount,
                        initialValue = activeSlides * singleslidePercent;
                    const transformXValue = initialValue - 100;

                    $sliderProgress.css({
                        '--slider-progress': `${transformXValue}%`,
                    });
                }
            }, 300);
        });

        $sliderContainer
            .slick({
                infinite: false,
                speed: 300,
                slidesToShow: 2,
                slidesToScroll: 1,
                appendDots: $dots,
                appendArrows: $slider.find('.slider__actions'),
                prevArrow: $slider.find('.slider__prev'),
                nextArrow: $slider.find('.slider__next'),
                ...additionalOptions

            }).on('beforeChange', function(event, slick, currentSlide, nextSlide) {
                if (!$sliderPagingHex.length) {
                    return;
                }

                const transformX = nextSlide * 47;

                $sliderPagingHex.css({
                    '--transform-x': `${transformX}px`
                });
            }).on('beforeChange', function(e, slick, current, nextSlide) {
                if (!$sliderProgress.length) {
                    return;
                }
                const sliderSlidesCount = $slider.find('.slider__slide').length;
                const activeSlides = $slider.find('.slick-active').length;

                const singleslidePercent = 100 / sliderSlidesCount,
                    initialValue = activeSlides * singleslidePercent;
                const transformXValue = initialValue + nextSlide * singleslidePercent - 100;


                $sliderProgress.css({
                    '--slider-progress': `${transformXValue}%`,
                });
            });

    });
};

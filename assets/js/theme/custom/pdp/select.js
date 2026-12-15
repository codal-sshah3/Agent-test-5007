/**
 * External dependencies.
 */
import 'selectric';

/**
 * Init selectric.
 *
 * @returns {Void}
 */
function initSelectric() {
	const $selects = $('.js-select');

	$selects.each(function () {
		const $select = $(this);

		$(this)
			.find('select')
			.selectric({forceRenderBelow: true,});

		$(this)
			.find('select')
			.prop('selectedIndex', 0)
			.selectric('refresh');
		
		$(this).find("option").first().click();

			

	});
}

initSelectric();

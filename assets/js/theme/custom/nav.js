export function supportsTouch(){  
	return 'ontouchstart' in window || navigator.maxTouchPoints > 0 || navigator.msMaxTouchPoints > 0;
};
export function handleNavTrigger(e) {
    e.preventDefault();
	const $header = $('.header');
	const $body = $('body');
	$body.toggleClass('is-fixed');
	$header.toggleClass('menu-visible');
	
};
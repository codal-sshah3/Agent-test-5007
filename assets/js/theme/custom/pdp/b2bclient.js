import $ from 'jquery';

export default class AdamB2BClient {
	constructor() {
		/* bind submit events */
		this.bindShoppingEvents();
	}
	bindShoppingEvents() {
		//trigger new list modal
		$(document).on('click', 'a[popup-create-wishlist]', function (e) {
			e.preventDefault();
			$('#popup-wishlist').foundation('reveal', 'close');
			$('#popup-create-wishlist').foundation('reveal', 'open');
		});
		//add item to shopping list
		$(document).on('click', '#popup-wishlist [type="submit"]', function (e) {
			e.preventDefault();
			console.log('add item to "' + $('.radios-list input:checked').next('label').text().trim() + '"');
		});
		$(document).on('click', '#popup-wishlist [type="submit"]', function (e) {
			e.preventDefault();
			console.log('add item to "' + $('.radios-list input:checked').next('label').text().trim() + '"');
		});
		//create new shopping list
		$(document).on('click', '#popup-create-wishlist [type="submit"]', function () {
			//e.preventDefault();
			console.log('New list: ' + $('#shopping-list-field').val());
			//$( "#popup-create-wishlist" ).trigger( "submit" );
		});
	}
	async b2bStorefrontAuth(context) {
		if (context.customer !== null) {
			const settings = {
				async: true,
				crossDomain: true,
				url: 'https://api-b2b.bigcommerce.com/api/v2/login',
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					Accept: 'application/json',
				},
				processData: false,
				data: '{\n  "bcToken": ' + context.storefrontToken + ',\n  "customerId": ' + context.storefrontToken + ',\n  "storeHash": "prgttqb2zi"\n}',
			};

			$.ajax(settings).done(function (response) {
				console.log(response);
			});
		} else {
			console.log('catch guest');
		}

		console.log('b2bStorefrontAuth', context);
	}
	async getShoppingList() {
		console.log('getShoppingList');
	}
}

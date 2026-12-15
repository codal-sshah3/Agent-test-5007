import Swal from 'sweetalert2';
import './select';
import B2BRequest_async from './get-shopping';
import {api} from '@bigcommerce/stencil-utils';
import urlUtils from '../../common/utils/url-utils';

export default function(a, scope) {

    const buttonPosition = () => {
        $(".productView").css({
            '--slideHeight': `${ $(".slider-product [data-slick-index=0]")[0].offsetHeight}px`,
        });
        $(".slider__actions").removeClass("hidden");
        clearInterval(pdpInit);
    }

    const findText = () => {
        let o =  document.querySelectorAll(".slick-initialized");
        o[0] && buttonPosition();
    }

    var pdpInit = setInterval(findText, 500);

    $(".slider-product").on("beforeChange", function(e, slick, currentSlide, nextSlide) {
        let aheight = $(`.slider-product [data-slick-index=${nextSlide}]`)[0].offsetHeight;
        $(".productView").css({
            '--slideHeight': `${aheight}px`,
        });
        $(".slider__actions").removeClass("hidden");
       
        
    });

    $(".slider-product .button-play, .plyr-video").on("click", (e) => {

        let videoSlide = $(e.target).parents(".slider__slide");
        let videoElem = videoSlide.find("[data-video]").data("video");
        console.log(videoSlide, videoElem);

        Swal.fire({
            html: `<div class="pdp-modal"><div class="js-player">
				<iframe
    src="https://www.youtube.com/embed/${videoElem}?autoplay=1&amp;modestbranding=1&amp;playsinline=1&amp;showinfo=0&amp;rel=0&amp;enablejsapi=1"
    allowfullscreen
    allowtransparency
    allow="autoplay"
  ></iframe></div></div>`,
            showCloseButton: true,
            showCancelButton: false,
            showConfirmButton: false,
            customClass: "pdp-modal"
        });

    })

    $('.productView .accordion__section').each(function () {
        const $accordion = $(this);
        const $accordionBody = $accordion.find('.accordion__body');
        const $accordionHead = $accordion.find('.accordion__head');

        // hide if not active
        if (!$accordion.hasClass('is-active')) {
            $accordionBody.hide();
        }

        $accordionHead.on('click', function () {
            const $this = $(this);
            const $next = $this.next();

            $next.slideToggle(200);
            $this.parent().toggleClass('is-active');
        });
    });

    $("body").on("variant-acton", function(){
        let selectedVariantId = ($("[data-product-option-change] option:selected").val() == undefined)
            ? $("[data-product-option-change] option:first-of-type").val()
            : $("[data-product-option-change] option:selected").val();

        let livePrice = parseFloat($("[data-product-price-without-tax]").text().replace('$', ''));

        // Hide all special price spans initially
        $(".special__price span").addClass("hidden");

        // Show only the span that matches the selected variant ID if it has a valid discount
        const matchingSpan = $(`.special__price span[data-id="${selectedVariantId}"]`);
        if (matchingSpan.length) {
            const specialPrice = parseFloat(matchingSpan.text());

            if (livePrice < specialPrice) {
                matchingSpan.removeClass("hidden");
            }
        }
        if ($(".special__price span:not(.hidden)").length === 0) {
            $(".product__discount").first().css("display", "none");
        } else {
            $(".product__discount").first().css("display", "block");
        }
        // Always hide others
        $(".product__discount").not(":first").css("display", "none");
        
    });
    $(document).on("onProductOptionsChanged", function(e){
        const sku = e.detail.content.sku;
        
        api.getPage(urlUtils.getUrl() + "?sku=" + e.detail.content.sku, {}, (err, content) => {
            const newBox = $(content).find(".productView-inTheBox");
            const currentBox = $(".productView-inTheBox");

            if (newBox.length) {
                currentBox.html(newBox.html());
            } else {
                currentBox.html("");
            }
        });

        // Update PPA badge for selected variant
        const badge = document.querySelector('[data-ppa-badge]');
        if (!badge) return;

        const matchingSpan = badge.querySelector(`[data-ppa-text][data-variant-sku="${sku}"]`)
        || badge.querySelector('[data-ppa-text][data-variant-sku="default"]');

        badge.querySelectorAll('[data-ppa-text]').forEach(el => {
            el.style.display = 'none';
            el.textContent = '';
        });

        if (!matchingSpan || !matchingSpan.dataset.applicationRange) {
            badge.style.display = 'none';
            return;
        }

        const priceText = document
            .querySelector('[data-product-price-without-tax]')
            ?.textContent
            ?.replace(/[^0-9.]/g, '');
        const price = parseFloat(priceText || 0);

        if (!price) {
            badge.style.display = 'none';
            return;
        }

        const applicationRange = matchingSpan.dataset.applicationRange;
        let badgeText = '';

        if (applicationRange.includes('-')) {
            const [minUses, maxUses] = applicationRange
                .split('-')
                .map(item => parseInt(item.trim(), 10));

            if (!minUses || !maxUses) {
                badge.style.display = 'none';
                return;
            }

            const highPrice = (price / minUses).toFixed(2);
            const lowPrice  = (price / maxUses).toFixed(2);
            badgeText = `$${lowPrice} - $${highPrice} per application`;
        } else {
            const uses = parseInt(applicationRange, 10);
            if (!uses) {
                badge.style.display = 'none';
                return;
            }
            badgeText = `$${(price / uses).toFixed(2)} per application`;
        }

        matchingSpan.textContent = badgeText;
        matchingSpan.style.display = '';
        badge.style.display = 'flex';
    });


    if( $("[data-product-option-change]").length > 0 &&  $("[data-product-option-change] option").length > 0 ){

    let theval = ($("[data-product-option-change] option:selected").val() == undefined) ? $("[data-product-option-change] option:first-of-type").val():  $("[data-product-option-change] option:selected").val();
    let livePrice = parseFloat($("[data-product-price-without-tax]").text().replace('$', ''));

        // hide all special price spans initially
        $(".special__price span").addClass("hidden");

    const matchingSpan = $(`.special__price span[data-id="${theval}"]`);
    if (matchingSpan.length) {
        const specialPrice = parseFloat(matchingSpan.text());

        if (specialPrice > livePrice) {
            matchingSpan.removeClass("hidden");
            $(".product__discount").first().show();
        } else {
            $(".product__discount").first().hide();
        }
    }else{
        $(".product__discount").first().hide();
    }

    // hide duplicate messages
    // $(".product__discount").not(":first").hide();

}else{
    let livePrice = parseFloat($("[data-product-price-without-tax]").text().replace('$', ''));
    let specialPrice = parseFloat($(".special__price>span").text());

    if (!isNaN(specialPrice) && specialPrice > livePrice) {
        $(".special__price span").removeClass("hidden");
        $(".product__discount").first().show();
    }else {
        $(".special__price span").addClass("hidden");
        $(".product__discount").first().hide();
    }
    $(".product__discount").not(":first").hide();
}

    if (a.customer) {
        const b2btoken = localStorage.getItem("bigcommerceB2BAuthToken");
         let z = new B2BRequest_async;
         z.getB2BShoppingLists(b2btoken).done(function(response) {
             const hasShoppingLists = response.data.list.length;
             if (hasShoppingLists > 0) {
                let attr_a = "";
                 $.each(response.data.list, function(index, val) {
                    attr_a = 0 == index ? "checked":"";
                     $("#popup-wishlist .radios-list ul").append(`
						<li>
							<div class="radio-list">
								<input type="radio" name="shopping-wihslist" id="id-${val.id}" ${attr_a}>
								<label for="id-${val.id}">
									${val.name}
								</label>
							</div>
						</li>
					`)
                 })
             } else {
                 $(".product__foot.desktop-view .product__link")
                .attr("data-reveal-id", "popup-create-wishlist")
                .html(`
                    <svg>
                        <use href="#icon-popup-wishlist"></use>
                    </svg>
                `);

                // MOBILE: icon + text
                $(".product__foot.mobile-view .product__link")
                    .attr("data-reveal-id", "popup-create-wishlist")
                    .html(`
                        <svg width="17" height="15" viewBox="0 0 17 15" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path d="M8.49992 14.939L7.58013 14.1121C6.19874 12.8589 5.05638 11.782 4.15304 10.8815C3.24971 9.98076 2.53388 9.17917 2.00554 8.47667C1.47721 7.77431 1.10811 7.13354 0.898252 6.55437C0.688252 5.97535 0.583252 5.38778 0.583252 4.79167C0.583252 3.60903 0.982002 2.61889 1.7795 1.82125C2.57714 1.02375 3.56728 0.625 4.74992 0.625C5.47742 0.625 6.16492 0.795139 6.81242 1.13542C7.45992 1.47569 8.02242 1.96368 8.49992 2.59938C8.97742 1.96368 9.53992 1.47569 10.1874 1.13542C10.8349 0.795139 11.5224 0.625 12.2499 0.625C13.4326 0.625 14.4227 1.02375 15.2203 1.82125C16.0178 2.61889 16.4166 3.60903 16.4166 4.79167C16.4166 5.38778 16.3116 5.97535 16.1016 6.55437C15.8917 7.13354 15.5226 7.77431 14.9943 8.47667C14.466 9.17917 13.7514 9.98076 12.8508 10.8815C11.9502 11.782 10.8065 12.8589 9.41971 14.1121L8.49992 14.939Z" stroke="#231F20" stroke-width="1.5" fill="none"/>
                        </svg>
                        Create Shopping List
                    `);

             }
         });
         //trigger new list modal
         $(document).on("click", "a[popup-create-wishlist]", function(e) {
             e.preventDefault();
             $('#popup-wishlist').foundation('reveal', 'close');
             $('#popup-create-wishlist').foundation('reveal', 'open');
         })
         //add item to shopping list
         $(document).on("click", "#popup-wishlist [type=\"submit\"]", function(e) {
             e.preventDefault();

             let listname = $(".radios-list input:checked").next("label").text().trim();
             let listid = $(".radios-list input:checked")[0].id;
             const $form = $('form[data-cart-item-add]', scope);
             let vid = "";
             if( $('[data-product-option-change]', $form).find(":selected").length > 0 ){
             vid = $('[data-product-option-change]', $form).find(":selected").attr("variantid");
             }else{
                vid = $(".product__info[single-variant-id]").attr("single-variant-id");
             }
             
             const pid = $('[data-entity-id]').data("entity-id");
             z.addB2BShoppingListItem(localStorage.getItem("bigcommerceB2BAuthToken"), listid, pid, vid);
             $("#popup-success .popup__title").html(`Saved to Wishlist '${listname}' <svg><use xlink:href="#icon-check" /></svg>`);
             $('#popup-success').foundation('reveal', 'open');
             $("body").addClass("has-activeModal");
             

         })
         //create new shopping list
         $(document).on("click", "#popup-create-wishlist [type=\"submit\"]", function(e) {
             e.preventDefault();
             z.createB2BShoppingLists(localStorage.getItem("bigcommerceB2BAuthToken"), $("#shopping-list-field").val()).done(function(response) {
                 console.log(response, response.data.shopplistId);
                 $('#popup-create-wishlist').foundation('reveal', 'close');
                 $('#popup-wishlist').foundation('reveal', 'open');

                 z.getB2BShoppingLists(b2btoken).done(function(response) {
                     $("#popup-wishlist .radios-list ul").html("");
                     let attr_a = '';
                     $.each(response.data.list, function(index, val) {
                        console.log(index, val);
                        attr_a = 0 == index ? "checked":"";
                        $("#popup-wishlist .radios-list ul").append(`
						<li>
							<div class="radio-list">
								<input type="radio" name="shopping-wishlist" id="id-${val.id}" ${attr_a}>
								<label for="id-${val.id}">
									${val.name}
								</label>
							</div>
						</li>
					`)
                     })
                 });
             })
         })
         
    }

    //Nosto Perfect Pairs ATC logic 
    const manageCart = (products) => {
        if (!products.length) return;

        const options = {
            method: 'GET',
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json'
            }
        };

        fetch(`/api/storefront/carts`, options)
            .then(response => response.json())
            .then(carts => {
                if (carts.length > 0) {
                    const cartId = carts[0].id;
                    addProductsToCart(cartId, products);
                } else {
                    createCartWithProducts(products);
                }
            })
            .catch(err => {
                console.error('Error:', err);
            });
    };

    const createCartWithProducts = (products) => {
        const options = {
            method: 'POST',
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                locale: 'en',
                lineItems: products
            })
        };

        fetch(`/api/storefront/carts`, options)
            .then(response => {
                if (!response.ok) {
                    throw new Error('Network response was not ok');
                }
                return response.json(); 
            })
            .then(data => {
                console.log('Cart created:', data); 
                window.location.href = '/cart.php'; 
            })
            .catch(err => {
                console.error('Error creating cart:', err);
            });
    };

    const addProductsToCart = (cartId, products) => {
        const options = {
            method: 'POST',
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                lineItems: products,
            })
        };

        fetch(`/api/storefront/carts/${cartId}/items`, options)
            .then(response => {
                if (!response.ok) {
                    throw new Error('Network response was not ok');
                }
                return response.json(); 
            })
            .then(data => {
                console.log('Cart updated:', data); 
                window.location.href = '/cart.php'; 
            })
            .catch(err => {
                console.error('Error updating cart:', err);
            });
    };

   $("button#pairsATC").on("click", function (event) {
        event.preventDefault();

        const products = [];
        let subtotal = 0;
        $("#perfect-pairs-section .card-container").each(function () {
            const productId = parseInt($(this).data("product-id"), 10);
            const variantId = parseInt($(this).data("variant-id"), 10);
            const quantity = 1;
            const imageUrl = $(this).find("img").attr("src") || "";
            const title = $(this).find(".title").text();
            const priceText = $(this).find(".price").text().replace(/[^0-9.]/g, "");
            const price = parseFloat(priceText) || 0;

            subtotal += price * quantity;

            products.push({
                productId,
                variantId,
                quantity,
                imageUrl,
                title,
                price,
            });
        });

        const $list = $("#popup-pairs-cart .product-list");
        $list.find(".product-alt:not(#pairs-product-template)").remove();

        products.forEach((p) => {
            const $item = $("#pairs-product-template").clone().removeAttr("id").show();
            $item.find("img").attr("src", p.imageUrl).attr("alt", p.title);
            $item.find(".product__title").text(p.title);
            $item.find(".product__price").text(`$${p.price.toFixed(2)}`);
            $list.append($item);
        });

        $("#pairs-count").text(products.length);
        $("#pairs-subtotal").text(`$${subtotal.toFixed(2)}`);

        $("#popup-pairs-cart").foundation("reveal", "open");
-
        $.get("/api/storefront/cart", function (carts) {
            if (carts.length > 0) {
                const cartId = carts[0].id;

                $.ajax({
                    type: "POST",
                    url: `/api/storefront/cart/${cartId}/items`,
                    contentType: "application/json",
                    data: JSON.stringify({
                        lineItems: products.map((p) => ({
                            productId: p.productId,
                            variantId: p.variantId,
                            quantity: p.quantity,
                        })),
                    }),
                    success: function (updatedCart) {
                        const totalQty = updatedCart.lineItems.physicalItems.reduce(
                            (sum, item) => sum + item.quantity,
                            0
                        );
                        $("#pairs-count-btn").text(totalQty);
                        $(".cart-quantity").text(totalQty);
                        $(".cart-count-btn").text(totalQty);
                    },
                    error: function (err) {
                        console.error("Cart update failed:", err);
                    },
                });
            } else {
                $.ajax({
                    type: "POST",
                    url: "/api/storefront/cart",
                    contentType: "application/json",
                    data: JSON.stringify({
                        lineItems: products.map((p) => ({
                            productId: p.productId,
                            variantId: p.variantId,
                            quantity: p.quantity,
                        })),
                    }),
                    success: function (newCart) {
                        const totalQty = newCart.lineItems.physicalItems.reduce(
                            (sum, item) => sum + item.quantity,
                            0
                        );
                        $("#pairs-count-btn").text(totalQty);
                    },
                    error: function (err) {
                        console.error("Cart create failed:", err);
                    },
                });
            }
        });
    });
    //End of Nosto ATC logic
}
import PageManager from './page-manager';
import { bind, debounce } from 'lodash';
import checkIsGiftCertValid from './common/gift-certificate-validator';
import { createTranslationDictionary } from './common/utils/translations-utils';
import utils from '@bigcommerce/stencil-utils';
import ShippingEstimator from './cart/shipping-estimator';
import { defaultModal, showAlertModal, ModalEvents } from './global/modal';
import CartItemDetails from './common/cart-item-details';

export default class Cart extends PageManager {
    onReady() {
        this.$modal = null;
        this.$cartPageContent = $('[data-cart]');
        this.$cartContent = $('[data-cart-content]');
        this.$cartMessages = $('[data-cart-status]');
        this.$cartTotals = $('[data-cart-totals]');
        this.$cartAdditionalCheckoutBtns = $('[data-cart-additional-checkout-buttons]');
        this.$overlay = $('[data-cart] .loadingOverlay')
            .hide(); // TODO: temporary until roper pulls in his cart components
        this.$activeCartItemId = null;
        this.$activeCartItemBtnAction = null;
        this.updateFreeShippingProgress();
        this.setApplePaySupport();
        this.bindEvents();
        this.cartSpecialPrice();
        this.cartLastVisitedCollection();
        
    }

    updateProgressBar(cartTotal) {
        const FREE_SHIPPING_THRESHOLD = Number(window.freeShippingThreshold);
        const remainingElement = document.querySelector('.free-shipping-remaining');
        const fillElement = document.querySelector('.free-shipping-progress-fill');
        const textElement = document.querySelector('.free-shipping-text');
        const shippingLabel = document.querySelector('.shipping-estimate-show__btn-name');
        if (!remainingElement || !fillElement || !textElement) {
            return;
        }

        // Handle 0 cart value
        if (!cartTotal || cartTotal <= 0) {
            remainingElement.textContent = `$${FREE_SHIPPING_THRESHOLD.toFixed(2)}`;

            fillElement.style.width = '0%';

            textElement.innerHTML = `
                You're <span class="free-shipping-remaining">
                    $${FREE_SHIPPING_THRESHOLD.toFixed(2)}
                </span> away from free shipping.
            `;

            return;
        }

        const remainingAmount = Math.max(
            FREE_SHIPPING_THRESHOLD - cartTotal,
            0
        );

        const progressPercentage = Math.min(
            (cartTotal / FREE_SHIPPING_THRESHOLD) * 100,
            100
        );

        fillElement.style.width = `${progressPercentage}%`;

        // Free shipping unlocked
        if (cartTotal >= FREE_SHIPPING_THRESHOLD) {
            textElement.textContent = "You've unlocked free shipping!";
            shippingLabel.textContent = "FREE";
        } else {
            textElement.innerHTML = `
                You're <span class="free-shipping-remaining">
                    $${remainingAmount.toFixed(2)}
                </span> away from free shipping.
            `;
        }
    }

    updateFreeShippingProgress() {
        const progressWrapper = document.querySelector('.free-shipping-progress');

        if (!progressWrapper) {
            return;
        }

        fetch('/api/storefront/carts', {
            credentials: 'same-origin',
        })
            .then((response) => response.json())
            .then((carts) => {
                if (!carts || !carts.length) {
                    this.updateProgressBar(0);
                    return;
                }

                const cart = carts[0];
                
                // Cart subtotal / total
                const cartTotal = cart.cartAmount || 0;
                
                this.updateProgressBar(cartTotal);
                progressWrapper.style.opacity = '1';
            })
            .catch((error) => {
                progressWrapper.style.opacity = '1';
                console.error('Error updating free shipping progress:', error);
            });
    }

    setApplePaySupport() {
        if (window.ApplePaySession) {
            this.$cartPageContent.addClass('apple-pay-supported');
        }
    }

    cartSpecialPrice() {
        const specialPriceElements = document.querySelectorAll('.cart_special__price');

        specialPriceElements.forEach(priceElement => {
            const productId = priceElement.dataset.productid;
            const variantId = priceElement.dataset.variantid;

            if (!productId || !variantId) return;

            const GET_VARIANT_METAFIELD_QUERY = `
                query GetVariantMetafield($productId: Int!, $variantId: Int!) {
                    site {
                        product(entityId: $productId) {
                            variants(entityIds: [$variantId]) {
                                edges {
                                    node {
                                        entityId
                                        metafields(namespace: "variant_data") {
                                            edges {
                                                node {
                                                    key
                                                    value
                                                }
                                            }
                                        }
                                        prices {
                                            basePrice {
                                                value
                                                formattedV2
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            `;

            const requestBody = {
                query: GET_VARIANT_METAFIELD_QUERY,
                variables: {
                    productId: parseInt(productId),
                    variantId: parseInt(variantId)
                }
            };

            fetch('/graphql', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${this.context.storefrontToken}`
                },
                body: JSON.stringify(requestBody)
            })
            .then(res => res.json())
            .then(data => {
                const variantEdges = data.data.site.product.variants.edges;
                if (!variantEdges.length) {
                    priceElement.classList.add('hidden');
                    return;
                }

                const variantNode = variantEdges[0].node;

                if (variantNode.entityId != parseInt(variantId)) {
                    priceElement.classList.add('hidden');
                    return;
                }

                const metafieldEdges = variantNode.metafields.edges;
                const listPriceMetafield = metafieldEdges.find(edge => edge.node.key === 'list_price');

                if (!listPriceMetafield || !variantNode.prices?.basePrice?.value) {
                    priceElement.classList.add('hidden');
                    return;
                }

                const listPrice = parseFloat(listPriceMetafield.node.value);
                const basePrice = parseFloat(variantNode.prices.basePrice.value);

                // Show special text if base price < list price
                if (basePrice < listPrice) {
                    priceElement.textContent = "Special Account Savings Applied";
                    priceElement.classList.remove('hidden');
                } else {
                    priceElement.classList.add('hidden');
                }
            })
            .catch(() => {
                priceElement.classList.add('hidden'); // fail-safe
            });
        });
    }

    cartLastVisitedCollection(){
        const savedCollectionUrl = localStorage.getItem("lastCollectionUrl");
        const continueShoppingBtn = document.querySelector(".cart__continue-button");

        if (continueShoppingBtn && savedCollectionUrl) {
            continueShoppingBtn.setAttribute("href", savedCollectionUrl);
        }
    }

    cartUpdate($target) {
        const itemId = $target.data('cartItemid');
        this.$activeCartItemId = itemId;
        this.$activeCartItemBtnAction = $target.data('action');
        const $el = $(`#qty-${itemId}`);
        const oldQty = parseInt($el.val(), 10);
        const maxQty = parseInt($el.data('quantityMax'), 10);
        const minQty = parseInt($el.data('quantityMin'), 10);
        const minError = $el.data('quantityMinError');
        const maxError = $el.data('quantityMaxError');
        const newQty = $target.data('action') === 'inc' ? oldQty + 1 : oldQty - 1;
        // Does not quality for min/max quantity
        if (newQty < minQty) {
            return showAlertModal(minError);
        } else if (maxQty > 0 && newQty > maxQty) {
            return showAlertModal(maxError);
        }

        this.$overlay.show();

        utils.api.cart.itemUpdate(itemId, newQty, (err, response) => {
            this.$overlay.hide();

            if (response.data.status === 'succeed') {
                // if the quantity is changed "1" from "0", we have to remove the row.
                const remove = (newQty === 0);
                this.refreshContent(remove);
            } else {
                $el.val(oldQty);
                showAlertModal(response.data.errors.join('\n'));
            }
        });
    }

    cartUpdateQtyTextChange($target, preVal = null) {
        const itemId = $target.data('cartItemid');
        const $el = $(`#qty-${itemId}`);
        const maxQty = parseInt($el.data('quantityMax'), 10);
        const minQty = parseInt($el.data('quantityMin'), 10);
        const oldQty = preVal !== null ? preVal : minQty;
        const minError = $el.data('quantityMinError');
        const maxError = $el.data('quantityMaxError');
        const newQty = parseInt(Number($el.val()), 10);
        let invalidEntry;

        // Does not quality for min/max quantity
        if (!Number.isInteger(newQty)) {
            invalidEntry = $el.val();
            $el.val(oldQty);
            return showAlertModal(this.context.invalidEntryMessage.replace('[ENTRY]', invalidEntry));
        } else if (newQty < minQty) {
            $el.val(oldQty);
            return showAlertModal(minError);
        } else if (maxQty > 0 && newQty > maxQty) {
            $el.val(oldQty);
            return showAlertModal(maxError);
        }

        this.$overlay.show();
        utils.api.cart.itemUpdate(itemId, newQty, (err, response) => {
            this.$overlay.hide();

            if (response.data.status === 'succeed') {
                // if the quantity is changed "1" from "0", we have to remove the row.
                const remove = (newQty === 0);

                this.refreshContent(remove);
            } else {
                $el.val(oldQty);

                return showAlertModal(response.data.errors.join('\n'));
            }
        });
    }
    biscoRemoveCartItem(itemId){
        this.$overlay.show();
        utils.api.cart.itemRemove(itemId, (err, response) => {
            if (response.data.status === 'succeed') {
                this.refreshContent(true);
            } else {
                this.$overlay.hide();
                showAlertModal(response.data.errors.join('\n'));
            }
        });
    }
    cartRemoveItem(itemId) {
        this.$overlay.show();
        utils.api.cart.itemRemove(itemId, (err, response) => {
            if (response.data.status === 'succeed') {
                this.refreshContent(true);
            } else {
                this.$overlay.hide();
                showAlertModal(response.data.errors.join('\n'));
            }
        });
    }

    cartEditOptions(itemId, productId) {
        const context = { productForChangeId: productId, ...this.context };
        const modal = defaultModal();

        if (this.$modal === null) {
            this.$modal = $('#modal');
        }

        const options = {
            template: 'cart/modals/configure-product',
        };

        modal.open();
        this.$modal.find('.modal-content').addClass('hide-content');

        utils.api.productAttributes.configureInCart(itemId, options, (err, response) => {
            modal.updateContent(response.content);
            const optionChangeHandler = () => {
                const $productOptionsContainer = $('[data-product-attributes-wrapper]', this.$modal);
                const modalBodyReservedHeight = $productOptionsContainer.outerHeight();

                if ($productOptionsContainer.length && modalBodyReservedHeight) {
                    $productOptionsContainer.css('height', modalBodyReservedHeight);
                }
            };

            if (this.$modal.hasClass('open')) {
                optionChangeHandler();
            } else {
                this.$modal.one(ModalEvents.opened, optionChangeHandler);
            }

            this.productDetails = new CartItemDetails(this.$modal, context);

            this.bindGiftWrappingForm();
        });

        utils.hooks.on('product-option-change', (event, currentTarget) => {
            const $form = $(currentTarget).find('form');
            const $submit = $('input.button', $form);
            const $messageBox = $('.alertMessageBox');

            utils.api.productAttributes.optionChange(productId, $form.serialize(), (err, result) => {
                const data = result.data || {};

                if (err) {
                    showAlertModal(err);
                    return false;
                }

                if (data.purchasing_message) {
                    $('p.alertBox-message', $messageBox).text(data.purchasing_message);
                    $submit.prop('disabled', true);
                    $messageBox.show();
                } else {
                    $submit.prop('disabled', false);
                    $messageBox.hide();
                }

                if (!data.purchasable || !data.instock) {
                    $submit.prop('disabled', true);
                } else {
                    $submit.prop('disabled', false);
                }
            });
        });
    }

    refreshContent(remove) {
        const $cartItemsRows = $('[data-item-row]', this.$cartContent);
        const $cartPageTitle = $('[data-cart-page-title]');
        const options = {
            template: {
                content: 'cart/content',
                totals: 'cart/totals',
                pageTitle: 'cart/page-title',
                statusMessages: 'cart/status-messages',
                additionalCheckoutButtons: 'cart/additional-checkout-buttons',
            },
        };

        this.$overlay.show();

        // Remove last item from cart? Reload
        if (remove && $cartItemsRows.length === 1) {
            return window.location.reload();
        }

        utils.api.cart.getContent(options, (err, response) => {
            this.$cartContent.html(response.content);
            this.$cartTotals.html(response.totals);
            this.$cartMessages.html(response.statusMessages);
            this.$cartAdditionalCheckoutBtns.html(response.additionalCheckoutButtons);

            $cartPageTitle.replaceWith(response.pageTitle);

            const quantity = $('[data-cart-quantity]', this.$cartContent).data('cartQuantity') || 0;

            if (!quantity) {
                return window.location.reload();
            }
            this.bindEvents();
            this.$overlay.hide();
            this.cartSpecialPrice();

            $('body').trigger('cart-quantity-update', quantity);

            $(`[data-cart-itemid='${this.$activeCartItemId}']`, this.$cartContent)
                .filter(`[data-action='${this.$activeCartItemBtnAction}']`)
                .trigger('focus');
        });
        
    }

    bindCartEvents() {
        const debounceTimeout = 400;
        const cartUpdate = bind(debounce(this.cartUpdate, debounceTimeout), this);
        const cartUpdateQtyTextChange = bind(debounce(this.cartUpdateQtyTextChange, debounceTimeout), this);
        const cartRemoveItem = bind(debounce(this.cartRemoveItem, debounceTimeout), this);
        let preVal;
        
        // cart update
        $('[data-cart-update]', this.$cartContent).on('click', event => {
            const $target = $(event.currentTarget);

            event.preventDefault();

            // update cart quantity
            cartUpdate($target);
        });

        // cart qty manually updates
        $('.cart-item-qty-input', this.$cartContent).on({
            focus: function onQtyFocus() {
                preVal = this.value;
            },
            change: event => {
                const $target = $(event.currentTarget);
                event.preventDefault();

                // update cart quantity
                cartUpdateQtyTextChange($target, preVal);
            },
        });

        $('.cart-remove', this.$cartContent).on('click', event => {
            const itemId = $(event.currentTarget).data('cartItemid');
            const string = $(event.currentTarget).data('confirmDelete');
         //   showAlertModal(string, {
           //     icon: 'warning',
             //   showCancelButton: true,
               // onConfirm: () => {
                    // remove item from cart
                 //   cartRemoveItem(itemId);
               // },
            //});
            cartRemoveItem(itemId);
            event.preventDefault();
        });

        $('[data-item-edit]', this.$cartContent).on('click', event => {
            const itemId = $(event.currentTarget).data('itemEdit');
            const productId = $(event.currentTarget).data('productId');
            event.preventDefault();
            // edit item in cart
            this.cartEditOptions(itemId, productId);
        });
        this.updateFreeShippingProgress();
    }

    bindPromoCodeEvents() {
        const $couponContainer = $('.coupon-code__container');
        const $couponForm = $('.coupon-code__form');
        const $codeInput = $('[name="couponcode"]', $couponForm);

        $('.coupon-code__button--add').on('click', event => {
            event.preventDefault();

            $(event.currentTarget).hide();
            $couponContainer.show();
            $couponContainer.attr('aria-hidden', false);
            $('.coupon-code__button--cancel').show();
            $codeInput.trigger('focus');
        });

        $('.coupon-code__button--cancel').on('click', event => {
            event.preventDefault();

            $couponContainer.hide();
            $couponContainer.attr('aria-hidden', true);
            $('.coupon-code__button--cancel').hide();
            $('.coupon-code__button--add').show();
        });

        $couponForm.on('submit', event => {
            const code = $codeInput.val();

            event.preventDefault();

            // Empty code
            if (!code) {
                return showAlertModal($codeInput.data('error'));
            }

            utils.api.cart.applyCode(code, (err, response) => {
                if (response.data.status === 'success') {
                    this.refreshContent();
                } else {
                    showAlertModal(response.data.errors.join('\n'));
                }
            });
        });
    }

    bindGiftCertificateEvents() {
        const $certContainer = $('.gift-certificate-code');
        const $certForm = $('.cart-gift-certificate-form');
        const $certInput = $('[name="certcode"]', $certForm);

        $('.gift-certificate-add').on('click', event => {
            event.preventDefault();
            $(event.currentTarget).toggle();
            $certContainer.toggle();
            $certContainer.attr('aria-hidden', false);
            $('.gift-certificate-cancel').toggle();
        });

        $('.gift-certificate-cancel').on('click', event => {
            event.preventDefault();
            $certContainer.toggle();
            $certContainer.attr('aria-hidden', true);
            $('.gift-certificate-add').toggle();
            $('.gift-certificate-cancel').toggle();
        });

        $certForm.on('submit', event => {
            const code = $certInput.val();

            event.preventDefault();

            if (!checkIsGiftCertValid(code)) {
                const validationDictionary = createTranslationDictionary(this.context);
                return showAlertModal(validationDictionary.invalid_gift_certificate);
            }

            utils.api.cart.applyGiftCertificate(code, (err, resp) => {
                if (resp.data.status === 'success') {
                    this.refreshContent();
                } else {
                    showAlertModal(resp.data.errors.join('\n'));
                }
            });
        });
    }

    bindGiftWrappingEvents() {
        const modal = defaultModal();

        $('[data-item-giftwrap]').on('click', event => {
            const itemId = $(event.currentTarget).data('itemGiftwrap');
            const options = {
                template: 'cart/modals/gift-wrapping-form',
            };

            event.preventDefault();

            modal.open();

            utils.api.cart.getItemGiftWrappingOptions(itemId, options, (err, response) => {
                modal.updateContent(response.content);

                this.bindGiftWrappingForm();
            });
        });
    }

    bindGiftWrappingForm() {
        $('.giftWrapping-select').on('change', event => {
            const $select = $(event.currentTarget);
            const id = $select.val();
            const index = $select.data('index');

            if (!id) {
                return;
            }

            const allowMessage = $select.find(`option[value=${id}]`).data('allowMessage');

            $(`.giftWrapping-image-${index}`).hide();
            $(`#giftWrapping-image-${index}-${id}`).show();

            if (allowMessage) {
                $(`#giftWrapping-message-${index}`).show();
            } else {
                $(`#giftWrapping-message-${index}`).hide();
            }
        });

        $('.giftWrapping-select').trigger('change');

        function toggleViews() {
            const value = $('input:radio[name ="giftwraptype"]:checked').val();
            const $singleForm = $('.giftWrapping-single');
            const $multiForm = $('.giftWrapping-multiple');

            if (value === 'same') {
                $singleForm.show();
                $multiForm.hide();
            } else {
                $singleForm.hide();
                $multiForm.show();
            }
        }

        $('[name="giftwraptype"]').on('click', toggleViews);

        toggleViews();
    }

    bindEvents() {
        this.bindCartEvents();
        this.bindPromoCodeEvents();
        this.bindGiftWrappingEvents();
        this.bindGiftCertificateEvents();
        
        // initiate shipping estimator module
        const shippingErrorMessages = {
            country: this.context.shippingCountryErrorMessage,
            province: this.context.shippingProvinceErrorMessage,
        };
        this.shippingEstimator = new ShippingEstimator($('[data-shipping-estimator]'), shippingErrorMessages);
    }
}

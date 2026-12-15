import { defaultModal, ModalEvents } from './modal';

export default function (context) {
	const modal = defaultModal();
	if (!$('.sales-finder .sales-finder-wrapper').length > 0) return;
	$('body').on('click', '.sales-finder .item-content-right .button-js', function (event) {
		event.preventDefault();
		const $itemWrapper = $(this).closest('.sales-finder-item'); // Find the closest item wrapper
		const $imgElement = $itemWrapper.find('img'); // Select the image element
		const $subtitleElement = $itemWrapper.find('.subtitle'); // Select the subtitle
		const $titleElement = $itemWrapper.find('.title'); // Select the title
		const imgHtml = $imgElement.length ? $imgElement.prop('outerHTML') : ''; // Get image HTML if it exists
		const titleText = $titleElement.text(); // Get title text
		const subtitleText = $subtitleElement.text(); // Get subtitle text
		const descriptionText = $itemWrapper.find('.link-view')[1].dataset.bio;

		const response = `
          <div class="sales-finder-item-popup">
              ${imgHtml}
              <div class="popup-text">
                  <h3 class="title">${titleText}</h3>
                  <p class="subtitle">${subtitleText}</p>
                  <p class="description">${descriptionText.length ? descriptionText : ''}</p>
              </div>
          </div>
      `;

		// Handle dropdown expand event
		const handleDropdownExpand = event => {
			const $dropdownMenu = $(event.currentTarget);

			modal.$modal.one(ModalEvents.close, () => {
				$dropdownMenu.off('opened.fndtn.dropdown', handleDropdownExpand);
			});

			return modal.$modal.one(ModalEvents.close, () => $dropdownMenu.off('opened.fndtn.dropdown', handleDropdownExpand));
		};

		modal.open({ size: 'medium' }); // Open modal
		modal.updateContent(response); // Update modal content
	});
	// Update pagination display text
	$('.sales-finder .sales-finder-wrapper').each(function () {
		const $wrapper = $(this); // Current wrapper

		if (!$wrapper.length > 0) return;

		const $items = $wrapper.find('.sales-finder-item'); // Select all items in this section
		const itemsPerPage = 10; // Number of items per page
		let currentPage = 1; // Current page

		const totalPages = Math.ceil($items.length / itemsPerPage); // Total number of pages
		const $paginationContainer = $wrapper.siblings('.pagination'); // Find the pagination container in this section

		// Function to show the current page
		function showPage(page) {
			const start = (page - 1) * itemsPerPage;
			const end = Math.min(start + itemsPerPage, $items.length);

			// Show or hide items based on the current page
			$items.each(function (index) {
				$(this).css('display', index >= start && index < end ? 'flex' : 'none');
			});

			updatePaginationText(end, $items.length);
			updatePagination(page);
		}

		function updatePaginationText(visibleResults, totalResults) {
			const $paginationText = $wrapper.siblings('.pagination-show-text');
			$paginationText.text(`Showing ${visibleResults} of ${totalResults}`);
		}
		
		// Scroll to the top of the .sales-finder div
		function scrollToWidgetTop() {
			$('html, body').animate({
				scrollTop: $('.sales-finder').offset().top
			}, 400); // Adjust duration as needed
		}

		// Function to update the pagination controls
		function updatePagination(page) {
			$paginationContainer.empty(); // Clear pagination

			// Create the previous page button
			const $prevButton = $('<li class="arrow prev"></li>');
			$prevButton.on('click', function () {
				if (page > 1) {
					showPage(page - 1);
					scrollToWidgetTop();
				}
			});
			if (page > 1) {
				$prevButton.addClass('active'); // Add active class if there is a page to go back to
			} else {
				$prevButton.removeClass('active'); // Remove active class if on the first page
			}
			$paginationContainer.append($prevButton); // Append previous button to pagination

			// Create page number buttons
			for (let i = 1; i <= totalPages; i++) {
				const $pageItem = $(`<li>${i}</li>`);
				if (i === page) $pageItem.addClass('is-active'); // Mark current page as active
				$pageItem.on('click', function () {
					showPage(i); // Show the selected page
					scrollToWidgetTop();
				});
				$paginationContainer.append($pageItem); // Append page number to pagination
			}

			// Create the next page button
			const $nextButton = $('<li class="arrow next"></li>');
			$nextButton.on('click', function () {
				if (page < totalPages) {
					showPage(page + 1);
					scrollToWidgetTop();
				}
			});
			if (page < totalPages) {
				$nextButton.addClass('active'); // Add active class if there is a page to go forward to
			} else {
				$nextButton.removeClass('active'); // Remove active class if on the last page
			}
			$paginationContainer.append($nextButton); // Append next button to pagination
		}

		// Show the first page on initial load
		showPage(currentPage);
	});
}

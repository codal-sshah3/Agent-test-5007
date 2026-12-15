async function fetchItemsPage(context, page) {
	const FETCH_TOTAL_ITEMS_QUERY = `
		 query fetchTotalItems($filters: BlogPostsFiltersInput, $startCursor: String) {
			 site {
				 content {
					 blog {
						 posts(filters: $filters, first: 10, after: $startCursor) {
							 collectionInfo {
								 totalItems
							 }
							 pageInfo {
									hasNextPage
								 endCursor
								 startCursor
								 hasPreviousPage
							   }
							 edges {
								 node {
									   tags
									   id
								 }
							   }
						 }
					 }
				 }
			 }
		 }
	 `;
	const requestBody = {
	   query: FETCH_TOTAL_ITEMS_QUERY,
	   variables: {
		  startCursor: page,
		  filters: {}
	   }
	};
	const activeTag = $('#filters .active').first().text();
 
	if (activeTag && activeTag !== "All") {
	   requestBody.variables.filters.tags = activeTag;
	}
	try {
	   const response = await fetch('/graphql', {
		  method: 'POST',
		  headers: {
			 'Content-Type': 'application/json',
			 'Authorization': `Bearer ${context.storefrontToken}`
		  },
		  body: JSON.stringify(requestBody)
	   });
	   const blog_data = await response.json();
	   let endCursor = blog_data.data.site.content.blog.posts.pageInfo.endCursor;
	   return {
		  "posts": blog_data.data.site.content.blog.posts,
		  "next": endCursor
	   };
	} catch (error) {
	   console.error("Error fetching total posts:", error);
	   return null;
	}
 }
 
 export default async function(context, video) {
	let contentType = video == 1 ? "videos" : "articles";
	let posts = []; let cursor = "";
	let postsHandle;
	do {
	   postsHandle = await fetchItemsPage(context, cursor);
	   posts = [...posts, ...postsHandle.posts.edges];
	   cursor = postsHandle.next;
	} while (postsHandle.next !== null);
 
	const totalItems = posts.length;
	const videoCount = $(posts).filter(function() {
	   return $(this)[0].node.tags.indexOf("Watch") > -1;
	});
 
	video == 1 ? $("#posts-count").html(` ${videoCount.length} ${contentType} `) :
	   $("#posts-count").html(` ${totalItems} ${contentType} `);
 
 }
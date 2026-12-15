import PageManager from "./page-manager";
import Url from 'url';

export default class BlogPage extends PageManager {
    onReady() {

        if($(window).width() < 767){
        $("#filters .active")[0].scrollIntoView({  
            behavior: 'auto',
            block: 'center',
            inline: 'center'});}

        const tag = this.context.tag;

        const FETCH_TOTAL_ITEMS_QUERY = `
                    query fetchTotalItems($filters: BlogPostsFiltersInput) {
                        site {
                            content {
                                blog {
                                    posts(filters: $filters) {
                                        collectionInfo {
                                            totalItems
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
                        filters: {}
                    }
                };
            
                if ( tag !== undefined) {
                    requestBody.variables.filters.tags = tag;
                }
            
                
                    const response = fetch('/graphql', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'Authorization': `Bearer ${this.context.storefrontToken}`
                        },
                        body: JSON.stringify(requestBody)
                    }).then(res => res.json()).then(data => {
                        const totalItems = data.data.site.content.blog.posts.collectionInfo.totalItems;
                        $( "#blog-posts" ).before( `${totalItems} articles` );


    })
            
                      
    }
}
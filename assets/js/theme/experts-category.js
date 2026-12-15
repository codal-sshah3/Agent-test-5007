import PageManager from "./page-manager";

export default class ExpertsCategory extends PageManager {
    onReady() {
        this.pageLoad();
    }
    
    pageLoad() {
        if (document.getElementById('main-content').getAttribute('data-page') === 'ask-the-experts' && document.querySelector('h2.title')?.hasAttribute('data-tag')) {
            const graphQLQuery = `query blogContent {
                site {
                    content {
                        blog {
                            posts(filters: {tags: "${document.querySelector('h2.title').getAttribute('data-tag')}"}, first: 50) {
                                edges {
                                    node {
                                        id
                                        name 
                                        path
                                    }
                                }
                            }
                        }
                    }
                }
            }`;
            fetch('/graphql', {
                method: 'POST',
                credentials: 'include',
                mode: 'cors',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${this.context.storefrontToken}`,
                },
                body: JSON.stringify({
                    query: graphQLQuery,
                }),
            }).then(res => {
                return res.json();
            }).then((data) => {                
                document.querySelector('div.description') ? document.querySelector('div.description').innerHTML += `<p class="blogCount">${data.data.site.content.blog.posts.edges.length} questions and answers</p>` : '';

                if (data.data.site.content.blog.posts.edges.length) {
                    for (let i = 0; i < data.data.site.content.blog.posts.edges.length; i++) {
                        const node = data.data.site.content.blog.posts.edges[i];
                        document.querySelector('ul.gql-list').innerHTML += `
                            <li class="gql-item">
                                <a class="gql-link" href="${node.node.path}">
                                    <span>${node.node.name}</span>
                                    <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28" fill="none">
                                        <mask id="mask0_3994_14059" style="mask-type:alpha" maskUnits="userSpaceOnUse" x="0" y="0" width="28" height="28">
                                        <rect id="Bounding box" width="28" height="28" fill="#D9D9D9"/>
                                        </mask>
                                        <path id="Icon" d="M15.104 13.9999L9.7373 8.63318L10.9667 7.40381L17.5627 13.9999L10.9667 20.5959L9.7373 19.3665L15.104 13.9999Z" fill="#231F20"/>                
                                    </svg>
                                </a>
                            </li>
                        `;
    
                        if (i == (data.data.site.content.blog.posts.edges.length - 1)) {
                            document.querySelector('ul.gql-list').classList.remove('is-loading');
                        }
                    }
                } else {
                    document.querySelector('ul.gql-list').innerHTML += `<span>No posts found.</span>`;
                    document.querySelector('ul.gql-list').classList.remove('is-loading');
                }
            });
        }
    
    }
}

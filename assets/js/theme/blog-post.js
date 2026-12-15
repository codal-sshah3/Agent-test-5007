import PageManager from "./page-manager";
export default class BlogPostPage extends PageManager {
    onReady() {
        $(document).on("click", "li.cl", () => {
            this.copyUrl()
        })
                      
    }
    copyUrl() {
            var cpLink = window.location.href;
            navigator.clipboard.writeText(cpLink);
    }
}
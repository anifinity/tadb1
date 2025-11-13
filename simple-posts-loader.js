/**
 * Simple Posts Loader - Works with JSON files
 * No Firebase complexity, just loads from JSON
 */

class SimplePostsLoader {
    constructor() {
        this.posts = [];
        this.loaded = false;
    }

    async loadPosts() {
        try {
            // Try loading from JSON file
            const response = await fetch('data/posts.json?v=' + Date.now());
            if (response.ok) {
                this.posts = await response.json();
                this.loaded = true;
                console.log(`✅ Loaded ${this.posts.length} posts from JSON`);
                return this.posts;
            }
        } catch (error) {
            console.error('Error loading posts:', error);
        }

        // Fallback to localStorage
        try {
            const localData = localStorage.getItem('tadb_posts');
            if (localData) {
                this.posts = JSON.parse(localData);
                this.loaded = true;
                console.log(`✅ Loaded ${this.posts.length} posts from localStorage`);
                return this.posts;
            }
        } catch (error) {
            console.error('Error loading from localStorage:', error);
        }

        return [];
    }

    async getAllPosts() {
        if (!this.loaded) {
            await this.loadPosts();
        }
        return this.posts;
    }

    getAllPostsImmediate() {
        return this.posts;
    }

    async getPostById(id) {
        const posts = await this.getAllPosts();
        return posts.find(p => p.id === parseInt(id));
    }

    async savePost(post) {
        const posts = await this.getAllPosts();
        const index = posts.findIndex(p => p.id === post.id);
        
        if (index >= 0) {
            posts[index] = post;
        } else {
            post.id = this.generateId(posts);
            posts.push(post);
        }

        this.posts = posts;
        localStorage.setItem('tadb_posts', JSON.stringify(posts));
        return post;
    }

    async deletePost(id) {
        const posts = await this.getAllPosts();
        this.posts = posts.filter(p => p.id !== parseInt(id));
        localStorage.setItem('tadb_posts', JSON.stringify(this.posts));
        return true;
    }

    generateId(posts) {
        if (posts.length === 0) return 1;
        return Math.max(...posts.map(p => p.id || 0)) + 1;
    }
}

// Initialize
window.simplePostsLoader = new SimplePostsLoader();
window.postsManager = window.simplePostsLoader;

console.log('📦 Simple Posts Loader ready');

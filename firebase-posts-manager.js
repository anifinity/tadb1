/**
 * Firebase Posts Manager - Hybrid System
 * Priority: Firebase → JSON → localStorage
 */

class FirebasePostsManager {
    constructor() {
        this.storageKey = 'tadb_posts';
        this.jsonFile = 'data/posts.json';
        this.firebasePath = 'posts';
        this.postsCache = null;
        this.dataSource = null; // 'firebase', 'json', or 'localStorage'
        this.initPromise = this.init();
    }

    async init() {
        console.log('🔥 Initializing Firebase Posts Manager...');
        
        // Try Firebase first
        const firebasePosts = await this.loadFromFirebase();
        if (firebasePosts && firebasePosts.length > 0) {
            this.postsCache = firebasePosts;
            this.dataSource = 'firebase';
            console.log(`✅ Loaded ${firebasePosts.length} posts from Firebase`);
            return true;
        }
        
        // Try JSON file second
        const jsonPosts = await this.loadFromJSON();
        if (jsonPosts && jsonPosts.length > 0) {
            this.postsCache = jsonPosts;
            this.dataSource = 'json';
            console.log(`✅ Loaded ${jsonPosts.length} posts from JSON file`);
            
            // Sync to Firebase in background
            this.syncToFirebase(jsonPosts);
            return true;
        }
        
        // Fall back to localStorage
        const localPosts = this.loadFromLocalStorage();
        if (localPosts.length > 0) {
            this.postsCache = localPosts;
            this.dataSource = 'localStorage';
            console.log(`✅ Loaded ${localPosts.length} posts from localStorage`);
            
            // Sync to Firebase in background
            this.syncToFirebase(localPosts);
            return true;
        }
        
        console.log('⚠️ No posts found in any source');
        return false;
    }

    // Load from Firebase
    async loadFromFirebase() {
        try {
            if (typeof firebase === 'undefined' || !firebase.database) {
                console.log('⚠️ Firebase not available');
                return null;
            }

            const db = firebase.database();
            const snapshot = await db.ref(this.firebasePath).once('value');
            
            if (snapshot.exists()) {
                const data = snapshot.val();
                // Convert object to array
                const posts = Array.isArray(data) ? data : Object.values(data);
                return posts.filter(p => p && p.id); // Filter out null/invalid entries
            }
            
            return null;
        } catch (error) {
            console.error('Error loading from Firebase:', error);
            return null;
        }
    }

    // Load from JSON file
    async loadFromJSON() {
        try {
            const response = await fetch(this.jsonFile + '?t=' + Date.now());
            if (response.ok) {
                const posts = await response.json();
                return posts && posts.length > 0 ? posts : null;
            }
        } catch (error) {
            console.log('⚠️ No JSON file found');
        }
        return null;
    }

    // Load from localStorage
    loadFromLocalStorage() {
        try {
            const data = localStorage.getItem(this.storageKey);
            return data ? JSON.parse(data) : [];
        } catch (error) {
            console.error('Error loading from localStorage:', error);
            return [];
        }
    }

    // Sync to Firebase
    async syncToFirebase(posts) {
        try {
            if (typeof firebase === 'undefined' || !firebase.database) {
                return false;
            }

            const db = firebase.database();
            await db.ref(this.firebasePath).set(posts);
            console.log('✅ Synced to Firebase');
            return true;
        } catch (error) {
            console.error('Error syncing to Firebase:', error);
            return false;
        }
    }

    // Get all posts (async)
    async getAllPosts() {
        await this.initPromise;
        return this.postsCache || [];
    }

    // Get all posts (sync - for backward compatibility)
    getAllPostsImmediate() {
        return this.postsCache || [];
    }

    // Get single post by ID
    async getPostById(id) {
        const posts = await this.getAllPosts();
        return posts.find(post => post.id === parseInt(id));
    }

    // Save post (to all sources)
    async savePost(postData) {
        const posts = await this.getAllPosts();
        const existingIndex = posts.findIndex(p => p.id === postData.id);

        if (existingIndex >= 0) {
            // Update existing
            posts[existingIndex] = postData;
        } else {
            // Add new
            postData.id = this.generateId(posts);
            posts.push(postData);
        }

        // Save to all sources
        this.postsCache = posts;
        this.saveToLocalStorage(posts);
        await this.syncToFirebase(posts);

        return postData;
    }

    // Delete post
    async deletePost(id) {
        const posts = await this.getAllPosts();
        const filteredPosts = posts.filter(p => p.id !== parseInt(id));
        
        this.postsCache = filteredPosts;
        this.saveToLocalStorage(filteredPosts);
        await this.syncToFirebase(filteredPosts);
        
        return true;
    }

    // Save to localStorage
    saveToLocalStorage(posts) {
        try {
            localStorage.setItem(this.storageKey, JSON.stringify(posts));
            return true;
        } catch (error) {
            console.error('Error saving to localStorage:', error);
            return false;
        }
    }

    // Generate unique ID
    generateId(posts) {
        if (posts.length === 0) return 1;
        const maxId = Math.max(...posts.map(p => p.id || 0));
        return maxId + 1;
    }

    // Get data source info
    getDataSource() {
        return this.dataSource;
    }

    // Force refresh from Firebase
    async refreshFromFirebase() {
        const posts = await this.loadFromFirebase();
        if (posts) {
            this.postsCache = posts;
            this.dataSource = 'firebase';
            return posts;
        }
        return null;
    }
}

// Initialize and make globally available
window.firebasePostsManager = new FirebasePostsManager();

// For backward compatibility
window.postsManager = {
    getAllPosts: async () => await window.firebasePostsManager.getAllPosts(),
    getAllPostsImmediate: () => window.firebasePostsManager.getAllPostsImmediate(),
    getPostById: async (id) => await window.firebasePostsManager.getPostById(id),
    savePost: async (post) => await window.firebasePostsManager.savePost(post),
    deletePost: async (id) => await window.firebasePostsManager.deletePost(id)
};

console.log('🔥 Firebase Posts Manager loaded');

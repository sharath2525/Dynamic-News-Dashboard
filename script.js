// Configuration Constants
const API_KEY = '6db989d4a2fabdd80b6c4a6a725ecc32'; // GNews API key
const BASE_URL = 'https://gnews.io/api/v4/top-headlines';

// DOM Elements
const newsContainer = document.getElementById('news-container');
const navLinks = document.querySelectorAll('.nav-links a');
const paginationContainer = document.getElementById('pagination-container');
const pageNumbers = document.getElementById('page-numbers');
const prevBtn = document.getElementById('prev-btn');
const nextBtn = document.getElementById('next-btn');
const refreshTimer = document.getElementById('refresh-timer');
const lastUpdated = document.getElementById('last-updated');
const refreshIcon = document.getElementById('refresh-icon');
const updateNotification = document.getElementById('update-notification');
const notificationText = document.getElementById('notification-text');
const themeToggle = document.getElementById('theme-toggle');
const themeLabel = document.getElementById('theme-label');

// Pagination and Auto-refresh variables
let currentPage = 1;
const articlesPerPage = 15;
const totalPages = 5;
let allArticles = [];
let previousArticles = [];
let currentCategory = 'general';
let refreshInterval;
let countdownInterval;
let timeUntilRefresh = 5 * 60; // 5 minutes for more frequent updates

// Theme variables
let currentTheme = 'light';

// Update tracking
let lastUpdateTime = new Date();

// AI News Configuration (you can set your API keys here)
let AI_ENABLED = false; // Disabled by default due to corporate firewall restrictions
let CURRENT_AI_PROVIDER = 'openrouter'; // 'openrouter', 'gemini', or 'openai'

// AI API Keys - Set these to enable AI news generation
const AI_KEYS = {
    openrouter: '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', // OpenRouter API key
    gemini: '',     // Set your Gemini API key here  
    openai: ''      // Set your OpenAI API key here
};

// Category Analysis and Filtering
const categoryKeywords = {
    general: {
        primary: ['breaking', 'news', 'update', 'alert', 'report', 'announcement'],
        secondary: ['india', 'national', 'government', 'official', 'public']
    },
    sports: {
        primary: ['cricket', 'match', 'team', 'player', 'score', 'tournament', 'ipl', 'bcci', 'stadium'],
        secondary: ['sport', 'game', 'win', 'lose', 'champion', 'league', 'coach', 'bowling', 'batting']
    },
    politics: {
        primary: ['government', 'minister', 'election', 'parliament', 'political', 'policy', 'pm', 'cm'],
        secondary: ['vote', 'party', 'leader', 'democracy', 'constitution', 'legislation', 'cabinet']
    },
    business: {
        primary: ['stock', 'market', 'economy', 'financial', 'investment', 'company', 'business', 'trade'],
        secondary: ['profit', 'loss', 'revenue', 'growth', 'banking', 'corporate', 'startup', 'industry']
    },
    entertainment: {
        primary: ['movie', 'film', 'bollywood', 'actor', 'actress', 'cinema', 'director', 'entertainment'],
        secondary: ['celebrity', 'show', 'release', 'box office', 'award', 'music', 'song', 'album']
    },
    technology: {
        primary: ['technology', 'tech', 'software', 'app', 'digital', 'ai', 'internet', 'computer'],
        secondary: ['innovation', 'startup', 'gadget', 'mobile', 'data', 'cybersecurity', 'blockchain']
    },
    weather: {
        primary: ['weather', 'rain', 'temperature', 'climate', 'storm', 'cyclone', 'monsoon'],
        secondary: ['forecast', 'humidity', 'heat', 'cold', 'wind', 'cloudy', 'sunny', 'meteorology']
    }
};

/**
 * Analyzes article relevance to category
 * @param {Object} article - The news article
 * @param {string} category - The target category
 * @returns {number} Relevance score (0-100)
 */
function analyzeArticleRelevance(article, category) {
    if (!article.title && !article.description) return 0;
    
    const text = `${article.title || ''} ${article.description || ''}`.toLowerCase();
    const keywords = categoryKeywords[category];
    
    if (!keywords) return 50; // Default score for unknown categories
    
    let score = 0;
    let primaryMatches = 0;
    let secondaryMatches = 0;
    
    // Check primary keywords (higher weight)
    keywords.primary.forEach(keyword => {
        if (text.includes(keyword.toLowerCase())) {
            primaryMatches++;
            score += 15; // Primary keywords worth 15 points each
        }
    });
    
    // Check secondary keywords (lower weight)
    keywords.secondary.forEach(keyword => {
        if (text.includes(keyword.toLowerCase())) {
            secondaryMatches++;
            score += 8; // Secondary keywords worth 8 points each
        }
    });
    
    // Bonus for multiple matches
    if (primaryMatches > 1) score += 10;
    if (secondaryMatches > 2) score += 5;
    
    // Cap at 100
    return Math.min(score, 100);
}

/**
 * Filters and sorts articles by relevance
 * @param {Array} articles - Array of articles
 * @param {string} category - Target category
 * @returns {Array} Filtered and sorted articles
 */
function filterAndSortArticles(articles, category) {
    if (!articles || articles.length === 0) return [];
    
    // Analyze each article and add relevance score
    const analyzedArticles = articles.map(article => ({
        ...article,
        relevanceScore: analyzeArticleRelevance(article, category),
        category: category
    }));
    
    // Filter out very low relevance articles (less strict filtering)
    const filtered = category === 'general' 
        ? analyzedArticles 
        : analyzedArticles.filter(article => article.relevanceScore >= 10); // Reduced threshold
    
    // Sort by relevance score (highest first)
    return filtered.sort((a, b) => b.relevanceScore - a.relevanceScore);
}

/**
 * Optimized fetch with smart retry and caching
 * @param {string} url - API URL
 * @returns {Promise<Object>} API response
 */
async function optimizedFetch(url) {
    const maxRetries = 3;
    let retryCount = 0;
    
    while (retryCount < maxRetries) {
        try {
            console.log(`🔄 Attempt ${retryCount + 1}/${maxRetries} for: ${url}`);
            
            const response = await fetch(url, {
                headers: {
                    'Accept': 'application/json',
                    'Cache-Control': 'no-cache'
                },
                mode: 'cors'
            });
            
            console.log(`📡 Response status: ${response.status} ${response.statusText}`);
            
            if (!response.ok) {
                const errorText = await response.text();
                console.error(`❌ HTTP Error Details:`, errorText);
                throw new Error(`HTTP error! status: ${response.status} - ${errorText}`);
            }
            
            const data = await response.json();
            console.log('✅ Successfully fetched data');
            return data;
            
        } catch (error) {
            retryCount++;
            console.error(`❌ Fetch attempt ${retryCount} failed:`, error.message);
            
            if (retryCount === maxRetries) {
                console.error('🚨 All fetch attempts failed');
                throw new Error(`Failed after ${maxRetries} attempts: ${error.message}`);
            }
            
            // Wait before retry (exponential backoff)
            const delay = Math.pow(2, retryCount) * 1000;
            console.log(`⏳ Waiting ${delay}ms before retry...`);
            await new Promise(resolve => setTimeout(resolve, delay));
        }
    }
}

/**
 * Generate news using AI APIs
 * @param {string} category - The news category
 * @param {string} provider - AI provider ('openrouter', 'gemini', 'openai')
 * @returns {Promise<Array>} Array of AI-generated news articles
 */
async function generateAINews(category, provider = CURRENT_AI_PROVIDER) {
    if (!AI_KEYS[provider]) {
        throw new Error(`No API key configured for ${provider}`);
    }
    
    console.log(`🤖 Generating AI news for category: ${category} using ${provider}`);
    
    try {
        const prompt = NEWS_PROMPTS[category] || NEWS_PROMPTS.general;
        let articles = [];
        
        switch (provider) {
            case 'openrouter':
                articles = await generateOpenRouterNews(prompt, category);
                break;
            case 'gemini':
                articles = await generateGeminiNews(prompt, category);
                break;
            case 'openai':
                articles = await generateOpenAINews(prompt, category);
                break;
            default:
                throw new Error(`Unsupported AI provider: ${provider}`);
        }
        
        // Add AI-specific metadata
        return articles.map(article => ({
            ...article,
            isAIGenerated: true,
            aiProvider: provider,
            category: category,
            relevanceScore: 90, // AI-generated content is highly relevant
            publishedAt: article.publishedAt || new Date().toISOString(),
            url: article.url || '#',
            image: article.image || `https://via.placeholder.com/400x220/8b5cf6/ffffff?text=AI+${category.toUpperCase()}+News`
        }));
        
    } catch (error) {
        console.error(`🚨 AI news generation failed for ${provider}:`, error);
        throw error;
    }
}

/**
 * Generate news using OpenRouter API
 */
async function generateOpenRouterNews(prompt, category) {
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        mode: 'cors',
        headers: {
            'Authorization': `Bearer ${AI_KEYS.openrouter}`,
            'Content-Type': 'application/json',
            'HTTP-Referer': 'https://localhost:3000',
            'X-Title': 'VibeFeed News Aggregator'
        },
        body: JSON.stringify({
            model: 'openai/gpt-3.5-turbo', // You can also use 'anthropic/claude-3-haiku' or 'google/gemini-pro'
            messages: [
                { role: 'system', content: prompt.system + ' Always respond with valid JSON only. No markdown, no explanations, just the JSON array.' },
                { role: 'user', content: prompt.user + ' IMPORTANT: Return ONLY a valid JSON array of articles. No markdown code blocks, no explanations.' }
            ],
            temperature: 0.7,
            max_tokens: 3000
        })
    });
    
    if (!response.ok) {
        throw new Error(`OpenRouter API error: ${response.status}`);
    }
    
    const data = await response.json();
    const content = data.choices[0].message.content.trim();
    
    console.log('🤖 OpenRouter raw response:', content);
    
    try {
        // First try direct parsing
        const parsed = JSON.parse(content);
        const articles = parsed.articles || parsed;
        
        // Validate the structure
        if (Array.isArray(articles) && articles.length > 0) {
            return articles;
        } else {
            throw new Error('Invalid article structure');
        }
    } catch (e) {
        console.log('🔧 Direct JSON parse failed, trying extraction...');
        
        // Try to extract JSON array from response
        const jsonMatch = content.match(/\[[\s\S]*\]/);
        if (jsonMatch) {
            try {
                const extracted = JSON.parse(jsonMatch[0]);
                return Array.isArray(extracted) ? extracted : [extracted];
            } catch (extractError) {
                console.error('🚨 JSON extraction failed:', extractError);
            }
        }
        
        // Last resort: try to find any valid JSON structure
        const bracketMatch = content.match(/\{[\s\S]*\}/);
        if (bracketMatch) {
            try {
                const singleArticle = JSON.parse(bracketMatch[0]);
                return [singleArticle]; // Wrap single article in array
            } catch (singleError) {
                console.error('🚨 Single article extraction failed:', singleError);
            }
        }
        
        console.error('🚨 All JSON parsing attempts failed for content:', content);
        throw new Error('Could not parse AI response as valid JSON');
    }
}

/**
 * Generate news using Gemini API
 */
async function generateGeminiNews(prompt, category) {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=${AI_KEYS.gemini}`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            contents: [{
                parts: [{
                    text: `${prompt.system}\n\n${prompt.user}\n\nReturn only valid JSON without markdown formatting.`
                }]
            }],
            generationConfig: {
                temperature: 0.8,
                maxOutputTokens: 2000
            }
        })
    });
    
    if (!response.ok) {
        throw new Error(`Gemini API error: ${response.status}`);
    }
    
    const data = await response.json();
    const content = data.candidates[0].content.parts[0].text;
    
    try {
        const parsed = JSON.parse(content);
        return parsed.articles || parsed;
    } catch (e) {
        // Try to extract JSON from response
        const jsonMatch = content.match(/\[[\s\S]*\]/);
        if (jsonMatch) {
            return JSON.parse(jsonMatch[0]);
        }
        throw new Error('Invalid JSON response from Gemini');
    }
}

/**
 * Generate news using OpenAI API
 */
async function generateOpenAINews(prompt, category) {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${AI_KEYS.openai}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            model: 'gpt-3.5-turbo',
            messages: [
                { role: 'system', content: prompt.system },
                { role: 'user', content: prompt.user + ' Return only valid JSON without markdown formatting.' }
            ],
            temperature: 0.8,
            max_tokens: 2000
        })
    });
    
    if (!response.ok) {
        throw new Error(`OpenAI API error: ${response.status}`);
    }
    
    const data = await response.json();
    const content = data.choices[0].message.content;
    
    try {
        const parsed = JSON.parse(content);
        return parsed.articles || parsed;
    } catch (e) {
        // Try to extract JSON from response
        const jsonMatch = content.match(/\[[\s\S]*\]/);
        if (jsonMatch) {
            return JSON.parse(jsonMatch[0]);
        }
        throw new Error('Invalid JSON response from OpenAI');
    }
}

/**
 * Fetches news articles from NewsAPI based on category
 * @param {string} category - The news category to fetch
 * @returns {Promise<Array>} Array of news articles
 */
async function fetchNews(category = 'general') {
    // Show loading state
    showLoading();
    
    // If AI mode is enabled and configured, use AI instead of GNews
    if (AI_ENABLED && AI_KEYS[CURRENT_AI_PROVIDER]) {
        try {
            console.log(`🤖 AI Mode: Generating ${category} news using ${CURRENT_AI_PROVIDER}`);
            const aiArticles = await generateAINews(category, CURRENT_AI_PROVIDER);
            console.log(`✅ AI generated ${aiArticles.length} articles`);
            return aiArticles;
        } catch (aiError) {
            console.error('🚨 AI generation failed, falling back to GNews:', aiError);
            showUpdateNotification('⚠️ AI generation failed, trying GNews...', 'error');
            // Continue to GNews fallback below
        }
    }
    
    try {
        let url;
        let fallbackUrl;
        
        // GNews API uses different parameter structure
        if (category === 'general') {
            // For general/top headlines
            url = `${BASE_URL}?country=in&token=${API_KEY}&max=75`;
        } else if (category === 'sports') {
            // GNews uses 'category' parameter
            url = `${BASE_URL}?country=in&category=sports&token=${API_KEY}&max=75`;
            fallbackUrl = `${BASE_URL}?country=in&q=cricket&token=${API_KEY}&max=75`;
        } else if (category === 'politics') {
            // Search for politics news
            url = `${BASE_URL}?country=in&q=politics&token=${API_KEY}&max=75`;
        } else if (category === 'business') {
            // Business category
            url = `${BASE_URL}?country=in&category=business&token=${API_KEY}&max=75`;
        } else if (category === 'entertainment') {
            // Movies/Entertainment category
            url = `${BASE_URL}?country=in&category=entertainment&token=${API_KEY}&max=75`;
        } else if (category === 'technology') {
            // Tech Updates category
            url = `${BASE_URL}?country=in&category=technology&token=${API_KEY}&max=75`;
        } else if (category === 'weather') {
            // Weather news (search-based)
            url = `${BASE_URL}?country=in&q=weather&token=${API_KEY}&max=75`;
        } else {
            // For any other category
            url = `${BASE_URL}?country=in&category=${category}&token=${API_KEY}&max=75`;
        }
        
        console.log('🔄 Fetching from URL:', url);
        
        // Use optimized fetch with retry logic
        const data = await optimizedFetch(url);
        
        console.log('📡 API Response Status:', data.status || 'Success');
        console.log('📊 Raw Articles Count:', data.articles ? data.articles.length : 0);
        
        if (data.errors && data.errors.length > 0) {
            console.error('🚨 API Errors:', data.errors);
        }
        
        // Check if the API returned an error (GNews structure)
        if (data.errors && data.errors.length > 0) {
            throw new Error(data.errors[0] || 'API returned an error');
        }
        
        // Check if we have articles (GNews uses 'articles' array)
        if (!data.articles || data.articles.length === 0) {
            // Try fallback URL if available
            if (fallbackUrl) {
                console.log('Trying fallback URL:', fallbackUrl);
                try {
                    const fallbackData = await optimizedFetch(fallbackUrl);
                    if (fallbackData.articles && fallbackData.articles.length > 0) {
                        const fallbackFiltered = filterAndSortArticles(fallbackData.articles, category);
                        if (fallbackFiltered.length > 0) {
                            return fallbackFiltered;
                        }
                    }
                } catch (fallbackError) {
                    console.warn('Fallback URL also failed:', fallbackError);
                }
            }
            throw new Error('No articles found for this category. Try another category.');
        }
        
        // Filter and sort articles by relevance to category
        const rawArticles = data.articles || [];
        let filteredArticles = filterAndSortArticles(rawArticles, category);
        
        // If filtering resulted in no articles, return raw articles with scores
        if (filteredArticles.length === 0 && rawArticles.length > 0) {
            console.log('⚠️ Filtering too strict, showing all articles with relevance scores');
            filteredArticles = rawArticles.map(article => ({
                ...article,
                relevanceScore: analyzeArticleRelevance(article, category),
                category: category
            })).sort((a, b) => b.relevanceScore - a.relevanceScore);
        }
        
        console.log(`📂 Category: ${category.toUpperCase()}`);
        console.log(`📰 Raw articles: ${rawArticles.length}`);
        console.log(`🎯 Filtered articles: ${filteredArticles.length}`);
        
        // Return the filtered and sorted articles
        return filteredArticles;
        
    } catch (error) {
        console.error('🚨 Error fetching news from GNews:', error);
        
        // Try AI fallback if enabled and configured
        if (AI_ENABLED && AI_KEYS[CURRENT_AI_PROVIDER]) {
            console.log('🤖 GNews failed, trying AI fallback...');
            try {
                const aiArticles = await generateAINews(category, CURRENT_AI_PROVIDER);
                console.log(`✅ AI fallback successful: ${aiArticles.length} articles generated`);
                showUpdateNotification(`🤖 AI-generated news loaded (GNews unavailable)`, 'info');
                return aiArticles;
            } catch (aiError) {
                console.error('🚨 AI fallback also failed:', aiError);
            }
        }
        
                    // Show appropriate error message
            if (error.message.includes('403') || error.message.includes('401')) {
                showError('Unable to access news API. The service may be temporarily unavailable.');
            } else if (error.message.includes('429')) {
                showError('Too many requests. Please wait a moment and try again, or enable AI mode for unlimited news.');
            } else if (error.message.includes('CORS') || error.message.includes('fetch')) {
                showError('Connection issue. Please check your internet connection or try enabling AI mode.');
            } else {
                showError('Unable to load news at the moment. Try refreshing the page or enable AI mode for alternatives.');
            }
        
        return [];
    }
}

/**
 * Stores all articles and sets up pagination
 * @param {Array} articles - Array of news articles to display
 */
function displayNews(articles) {
    // Store all articles
    allArticles = articles.filter(article => article.title && article.title !== '[Removed]');
    
    // Check if there are articles to display
    if (!allArticles || allArticles.length === 0) {
        showError('No articles found for this category.');
        paginationContainer.style.display = 'none';
        return;
    }
    
    // Show pagination
    paginationContainer.style.display = 'block';
    
    // Reset to first page
    currentPage = 1;
    
    // Display category analytics
    showCategoryAnalytics(allArticles, currentCategory);
    
    // Display current page and setup pagination
    displayCurrentPage();
    setupPagination();
}

/**
 * Show category analytics
 */
function showCategoryAnalytics(articles, category) {
    const highRelevance = articles.filter(a => a.relevanceScore >= 70).length;
    const mediumRelevance = articles.filter(a => a.relevanceScore >= 40 && a.relevanceScore < 70).length;
    const lowRelevance = articles.filter(a => a.relevanceScore < 40).length;
    
    console.log(`📊 Category: ${category.toUpperCase()}`);
    console.log(`🎯 High relevance (70%+): ${highRelevance} articles`);
    console.log(`📍 Medium relevance (40-69%): ${mediumRelevance} articles`);
    console.log(`📌 Low relevance (<40%): ${lowRelevance} articles`);
    console.log(`📰 Total filtered articles: ${articles.length}`);
}

/**
 * Displays articles for the current page
 */
function displayCurrentPage() {
    // Clear the container
    newsContainer.innerHTML = '';
    
    // Calculate start and end index for current page
    const startIndex = (currentPage - 1) * articlesPerPage;
    const endIndex = startIndex + articlesPerPage;
    
    // Get articles for current page
    const currentPageArticles = allArticles.slice(startIndex, endIndex);
    
    // Create and append news cards
    currentPageArticles.forEach(article => {
        const newsCard = createNewsCard(article);
        newsContainer.appendChild(newsCard);
    });
    
    // Update pagination UI
    updatePaginationUI();
}

/**
 * Creates a news card element from an article object
 * @param {Object} article - The news article object
 * @returns {HTMLElement} The created news card element
 */
function createNewsCard(article) {
    const card = document.createElement('div');
    card.className = 'news-card';
    
    // Handle missing image (GNews uses 'image' field)
    const imageUrl = article.image || article.urlToImage || 'https://via.placeholder.com/400x200/2a2a2a/bb86fc?text=No+Image';
    
    // Handle missing description (GNews uses 'description' field)
    const description = article.description || article.content || 'No description available.';
    
    // Handle source (GNews has different source structure)
    const sourceName = article.source?.name || article.source?.url || 'Unknown Source';
    
    // Get relevance score and category
    const relevanceScore = article.relevanceScore || 0;
    const categoryBadge = article.category || 'general';
    
    // Create relevance indicator
    const relevanceClass = relevanceScore >= 70 ? 'high' : relevanceScore >= 40 ? 'medium' : 'low';
    const relevanceIcon = relevanceScore >= 70 ? '🎯' : relevanceScore >= 40 ? '📍' : '📌';
    
    // Check if article is AI-generated
    const isAI = article.isAIGenerated;
    const aiProvider = article.aiProvider || '';
    
    // Create the card HTML with new structure and lazy loading
    card.innerHTML = `
        <img src="${imageUrl}" 
             alt="${article.title}" 
             loading="lazy"
             onerror="this.src='https://via.placeholder.com/400x220/f1f5f9/3b82f6?text=Image+Not+Available'">
        <div class="news-card-content">
            ${isAI ? `<div class="ai-indicator" title="AI Generated using ${aiProvider}">🤖 AI Generated</div>` : ''}
            ${relevanceScore > 0 ? `<div class="relevance-indicator ${relevanceClass}" title="Relevance: ${relevanceScore}%">${relevanceIcon} ${relevanceScore}%</div>` : ''}
            <h3>${article.title}</h3>
            <p>${description}</p>
            <div class="source">
                <span class="source-name">${sourceName}${isAI ? ` (${aiProvider.toUpperCase()})` : ''}</span>
                <span class="read-more">${isAI ? 'AI Content →' : 'Click to read →'}</span>
            </div>
        </div>
    `;
    
    // Add click event to open article in new tab
    card.addEventListener('click', () => {
        if (article.url) {
            window.open(article.url, '_blank');
        }
    });
    
    return card;
}

/**
 * Shows loading state in the news container
 */
function showLoading() {
    newsContainer.innerHTML = '<div class="loading">Loading news articles...</div>';
}

/**
 * Shows error message in the news container
 * @param {string} message - The error message to display
 */
function showError(message) {
    newsContainer.innerHTML = `
        <div class="error">
            <h3>⚠️ Error Loading News</h3>
            <p>${message}</p>
            <p>Please check your API key and internet connection.</p>
        </div>
    `;
}

/**
 * Updates the active navigation link
 * @param {HTMLElement} activeLink - The clicked navigation link
 */
function updateActiveNav(activeLink) {
    // Remove active class from all links
    navLinks.forEach(link => link.classList.remove('active'));
    
    // Add active class to the clicked link
    activeLink.classList.add('active');
}

/**
 * Sets up pagination controls
 */
function setupPagination() {
    // Clear existing page numbers
    pageNumbers.innerHTML = '';
    
    // Calculate total pages needed
    const totalPagesNeeded = Math.min(totalPages, Math.ceil(allArticles.length / articlesPerPage));
    
    // Create page number buttons
    for (let i = 1; i <= totalPagesNeeded; i++) {
        const pageBtn = document.createElement('button');
        pageBtn.className = 'page-number';
        pageBtn.textContent = i;
        pageBtn.addEventListener('click', () => goToPage(i));
        pageNumbers.appendChild(pageBtn);
    }
    
    // Add event listeners for prev/next buttons (remove existing first)
    prevBtn.removeEventListener('click', goToPreviousPage);
    nextBtn.removeEventListener('click', goToNextPage);
    prevBtn.addEventListener('click', goToPreviousPage);
    nextBtn.addEventListener('click', goToNextPage);
    
    // Update UI
    updatePaginationUI();
}

/**
 * Updates pagination UI state
 */
function updatePaginationUI() {
    const totalPagesNeeded = Math.min(totalPages, Math.ceil(allArticles.length / articlesPerPage));
    
    // Update prev/next button states
    prevBtn.disabled = currentPage === 1;
    nextBtn.disabled = currentPage === totalPagesNeeded;
    
    // Update page number active states
    const pageButtons = pageNumbers.querySelectorAll('.page-number');
    pageButtons.forEach((btn, index) => {
        btn.classList.toggle('active', index + 1 === currentPage);
    });
}

/**
 * Go to specific page
 */
function goToPage(page) {
    currentPage = page;
    displayCurrentPage();
}

/**
 * Go to previous page
 */
function goToPreviousPage() {
    if (currentPage > 1) {
        currentPage--;
        displayCurrentPage();
    }
}

/**
 * Go to next page
 */
function goToNextPage() {
    const totalPagesNeeded = Math.min(totalPages, Math.ceil(allArticles.length / articlesPerPage));
    if (currentPage < totalPagesNeeded) {
        currentPage++;
        displayCurrentPage();
    }
}

/**
 * Handles navigation link clicks
 * @param {Event} event - The click event
 */
async function handleNavClick(event) {
    event.preventDefault();
    
    const clickedLink = event.target;
    const category = clickedLink.getAttribute('data-category');
    
    // Update current category
    currentCategory = category;
    
    // Update active navigation state
    updateActiveNav(clickedLink);
    
    // Reset auto-refresh timer
    resetAutoRefresh();
    
    // Update last updated time
    updateLastUpdatedTime();
    
    // Fetch and display news for the selected category
    const articles = await fetchNews(category);
    displayNews(articles);
}

/**
 * Auto-refresh functionality with smart update detection
 */
function startAutoRefresh() {
    // Clear existing intervals
    if (refreshInterval) clearInterval(refreshInterval);
    if (countdownInterval) clearInterval(countdownInterval);
    
    // Set auto-refresh every 5 minutes for frequent updates
    refreshInterval = setInterval(async () => {
        await performSmartRefresh();
    }, 5 * 60 * 1000); // 5 minutes
    
    // Start countdown timer
    timeUntilRefresh = 5 * 60; // Reset to 5 minutes
    startCountdown();
}

/**
 * Perform smart refresh with user feedback
 */
async function performSmartRefresh() {
    console.log('Auto-refreshing news...');
    
    // Show refresh animation
    showRefreshFeedback('Checking for updates...');
    
    try {
        // Store previous articles for comparison
        previousArticles = [...allArticles];
        
        // Fetch new articles
        const articles = await fetchNews(currentCategory);
        
        // Check if articles actually changed
        const hasNewContent = detectNewContent(previousArticles, articles);
        
        if (hasNewContent) {
            displayNews(articles);
            updateLastUpdatedTime();
            const relevantCount = articles.filter(a => a.relevanceScore >= 40).length;
            showUpdateNotification(`✨ ${articles.length} articles loaded (${relevantCount} highly relevant)`, 'success');
        } else {
            updateLastUpdatedTime();
            showUpdateNotification('📰 No new articles at this time', 'info');
        }
        
    } catch (error) {
        console.error('Auto-refresh failed:', error);
        showUpdateNotification('⚠️ Update failed - will retry soon', 'error');
    }
    
    hideRefreshFeedback();
    resetAutoRefresh();
}

/**
 * Detect if there's actually new content
 */
function detectNewContent(oldArticles, newArticles) {
    if (!oldArticles || oldArticles.length === 0) return true;
    if (!newArticles || newArticles.length === 0) return false;
    
    // Check if first few articles are different (most likely to change)
    const oldTop5 = oldArticles.slice(0, 5).map(a => a.title);
    const newTop5 = newArticles.slice(0, 5).map(a => a.title);
    
    return JSON.stringify(oldTop5) !== JSON.stringify(newTop5);
}

/**
 * Show refresh feedback
 */
function showRefreshFeedback(message) {
    if (refreshIcon) {
        refreshIcon.classList.add('spinning');
    }
    if (notificationText) {
        notificationText.textContent = message;
    }
    if (updateNotification) {
        updateNotification.classList.add('show');
    }
}

/**
 * Hide refresh feedback
 */
function hideRefreshFeedback() {
    if (refreshIcon) {
        refreshIcon.classList.remove('spinning');
    }
    if (updateNotification) {
        setTimeout(() => {
            updateNotification.classList.remove('show');
        }, 3000); // Hide after 3 seconds
    }
}

/**
 * Show update notification
 */
function showUpdateNotification(message, type = 'info') {
    if (notificationText) {
        notificationText.textContent = message;
    }
    
    if (updateNotification) {
        updateNotification.classList.add('show');
        
        // Add type-specific styling
        updateNotification.className = `update-notification show ${type}`;
        
        // Auto-hide after 4 seconds
        setTimeout(() => {
            updateNotification.classList.remove('show');
        }, 4000);
    }
}

/**
 * Update last updated time
 */
function updateLastUpdatedTime() {
    lastUpdateTime = new Date();
    if (lastUpdated) {
        const timeString = lastUpdateTime.toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit'
        });
        lastUpdated.textContent = `Last updated: ${timeString}`;
    }
}

/**
 * Reset auto-refresh timer
 */
function resetAutoRefresh() {
    startAutoRefresh();
}

/**
 * Start countdown display
 */
function startCountdown() {
    if (countdownInterval) clearInterval(countdownInterval);
    
    countdownInterval = setInterval(() => {
        timeUntilRefresh--;
        
        if (timeUntilRefresh <= 0) {
            timeUntilRefresh = 5 * 60; // Reset
        }
        
        // Format time display
        const minutes = Math.floor(timeUntilRefresh / 60);
        const seconds = timeUntilRefresh % 60;
        const timeString = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
        
        if (refreshTimer) {
            refreshTimer.textContent = `Next update in: ${timeString}`;
        }
    }, 1000);
}

/**
 * Theme Management Functions
 */
function initTheme() {
    // Load saved theme from localStorage
    const savedTheme = localStorage.getItem('vibefeed-theme') || 'light';
    currentTheme = savedTheme;
    
    // Apply the theme
    document.documentElement.setAttribute('data-theme', currentTheme);
    updateThemeLabel();
}

function toggleTheme() {
    currentTheme = currentTheme === 'light' ? 'dark' : 'light';
    
    // Apply the new theme
    document.documentElement.setAttribute('data-theme', currentTheme);
    
    // Save to localStorage
    localStorage.setItem('vibefeed-theme', currentTheme);
    
    // Update the label
    updateThemeLabel();
    
    // Add a subtle animation effect
    document.body.style.transition = 'all 0.3s ease';
    setTimeout(() => {
        document.body.style.transition = '';
    }, 300);
}

function updateThemeLabel() {
    if (themeLabel) {
        themeLabel.textContent = currentTheme === 'light' ? 'Light Mode' : 'Dark Mode';
    }
}

/**
 * Detect if running on corporate network
 */
function detectCorporateNetwork() {
    const hostname = window.location.hostname;
    
    // Check for localhost and show network notice
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
        const networkNotice = document.getElementById('network-notice');
        if (networkNotice) {
            setTimeout(() => {
                networkNotice.style.display = 'block';
                setTimeout(() => {
                    networkNotice.style.display = 'none';
                }, 8000); // Hide after 8 seconds
            }, 3000); // Show after 3 seconds
        }
        
        // Try a quick AI test to see if network allows it
        if (AI_KEYS.openrouter) {
            testNetworkAIAccess();
        }
    }
}

/**
 * Test if AI services are accessible
 */
async function testNetworkAIAccess() {
    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 3000); // 3 second timeout
        
        const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
            method: 'POST',
            signal: controller.signal,
            headers: {
                'Authorization': `Bearer ${AI_KEYS.openrouter}`,
                'Content-Type': 'application/json',
                'HTTP-Referer': 'https://localhost:3000'
            },
            body: JSON.stringify({
                model: 'openai/gpt-3.5-turbo',
                messages: [{ role: 'user', content: 'test' }],
                max_tokens: 1
            })
        });
        
        clearTimeout(timeoutId);
        
        if (response.ok) {
            console.log('✅ AI access available');
            showUpdateNotification('🤖 AI access detected - Enable AI mode for unlimited news!', 'success');
        }
    } catch (error) {
        console.log('⚠️ AI access blocked (likely corporate firewall)');
        if (error.name === 'AbortError') {
            console.log('🏢 Corporate network detected - AI services blocked');
        }
    }
}

/**
 * Initializes the application
 */
function initApp() {
    // Initialize theme system
    initTheme();
    
    // Add event listeners to navigation links
    navLinks.forEach(link => {
        link.addEventListener('click', handleNavClick);
    });
    
    // Add theme toggle event listener
    if (themeToggle) {
        themeToggle.addEventListener('click', toggleTheme);
    }
    
    // Add manual refresh functionality
    const refreshIndicator = document.getElementById('refresh-indicator');
    if (refreshIndicator) {
        refreshIndicator.addEventListener('click', () => {
            performSmartRefresh();
        });
        
        // Add tooltip on hover
        refreshIndicator.title = 'Click to refresh news now';
    }
    

    
    // Add AI mode functionality
    const aiToggleButton = document.getElementById('toggle-ai-mode');
    const aiProviderSelect = document.getElementById('ai-provider-select');
    
    if (aiToggleButton && aiProviderSelect) {
        // Initialize AI mode state
        aiProviderSelect.style.display = AI_ENABLED ? 'inline' : 'none';
        updateAIModeUI();
        
        aiToggleButton.addEventListener('click', () => {
            if (!AI_ENABLED) {
                // Check if OpenRouter key is configured
                if (!AI_KEYS.openrouter) {
                    showUpdateNotification('⚠️ OpenRouter API key not configured', 'error');
                    return;
                }
                
                AI_ENABLED = true;
                aiProviderSelect.style.display = 'inline';
                showUpdateNotification('🤖 OpenRouter AI Mode enabled - unlimited news!', 'success');
            } else {
                AI_ENABLED = false;
                aiProviderSelect.style.display = 'none';
                showUpdateNotification('📰 Switched back to GNews API', 'info');
            }
            updateAIModeUI();
        });
        
        aiProviderSelect.addEventListener('change', (e) => {
            CURRENT_AI_PROVIDER = e.target.value;
            showUpdateNotification(`🔄 Switched to ${e.target.value.toUpperCase()} provider`, 'info');
        });
    }
    
    function updateAIModeUI() {
        if (aiToggleButton) {
            if (AI_ENABLED) {
                aiToggleButton.textContent = '📰 Switch to GNews';
                aiToggleButton.style.background = 'var(--success-color)';
                aiToggleButton.title = 'Currently using AI for unlimited news generation';
            } else {
                aiToggleButton.textContent = '🤖 Enable AI Mode';
                aiToggleButton.style.background = 'var(--accent-secondary)';
                aiToggleButton.title = 'Switch to AI for unlimited news generation';
            }
        }
    }
    
    // Set the first nav link as active by default
    if (navLinks.length > 0) {
        navLinks[0].classList.add('active');
    }
    
    // Check if API key is configured
    if (API_KEY === 'YOUR_API_KEY_HERE') {
        showError('Please configure your NewsAPI key in script.js');
        return;
    }
    
    // Start auto-refresh functionality
    startAutoRefresh();
    
    // Initialize last updated time
    updateLastUpdatedTime();
    
    // Detect corporate network and show notice
    detectCorporateNetwork();
    
    // Load initial news (general category)
    fetchNews('general').then(articles => {
        displayNews(articles);
    });
}

// Initialize the application when the page loads
window.addEventListener('load', initApp);

// Optional: Add keyboard navigation support
document.addEventListener('keydown', (event) => {
    // Navigate categories with arrow keys
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        const activeIndex = Array.from(navLinks).findIndex(link => link.classList.contains('active'));
        let newIndex;
        
        if (event.key === 'ArrowRight') {
            newIndex = (activeIndex + 1) % navLinks.length;
        } else {
            newIndex = (activeIndex - 1 + navLinks.length) % navLinks.length;
        }
        
        navLinks[newIndex].click();
    }
}); 
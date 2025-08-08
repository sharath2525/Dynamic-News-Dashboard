// AI News Configuration
const AI_CONFIG = {
    // OpenRouter (supports multiple models including OpenAI, Anthropic, etc.)
    openrouter: {
        baseUrl: 'https://openrouter.ai/api/v1/chat/completions',
        apiKey: 'YOUR_OPENROUTER_API_KEY', // Replace with your OpenRouter key
        model: 'openai/gpt-3.5-turbo', // or 'anthropic/claude-3-haiku', 'google/gemini-pro'
        headers: {
            'Authorization': 'Bearer YOUR_OPENROUTER_API_KEY',
            'Content-Type': 'application/json',
            'HTTP-Referer': 'http://localhost:3000', // Replace with your domain
            'X-Title': 'VibeFeed News Aggregator'
        }
    },
    
    // Gemini API
    gemini: {
        baseUrl: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent',
        apiKey: 'YOUR_GEMINI_API_KEY', // Replace with your Gemini key
        model: 'gemini-pro'
    },
    
    // OpenAI Direct
    openai: {
        baseUrl: 'https://api.openai.com/v1/chat/completions',
        apiKey: 'YOUR_OPENAI_API_KEY', // Replace with your OpenAI key
        model: 'gpt-3.5-turbo',
        headers: {
            'Authorization': 'Bearer YOUR_OPENAI_API_KEY',
            'Content-Type': 'application/json'
        }
    }
};

// News generation prompts for different categories
const NEWS_PROMPTS = {
    general: {
        system: "You are a professional news writer. Generate realistic news headlines and summaries for Indian general news. Include politics, social issues, economic updates, and current affairs. Make them engaging but factual-sounding.",
        user: "Generate 10 recent Indian general news articles with titles, descriptions, and source names. Format as JSON array with title, description, source, category, and publishedAt fields."
    },
    
    sports: {
        system: "You are a sports journalist specializing in Indian cricket and sports. Generate realistic sports news focusing on cricket, IPL, international matches, player updates, and other sports popular in India.",
        user: "Generate 10 recent Indian sports news articles, focusing on cricket, IPL, and other popular sports. Format as JSON array with title, description, source, category, and publishedAt fields."
    },
    
    politics: {
        system: "You are a political correspondent covering Indian politics. Generate realistic political news including government policies, election updates, political developments, and governance issues.",
        user: "Generate 10 recent Indian political news articles covering government policies, political developments, and governance. Format as JSON array with title, description, source, category, and publishedAt fields."
    },
    
    business: {
        system: "You are a business journalist covering Indian markets, economy, startups, and corporate news. Generate realistic business and financial news relevant to India.",
        user: "Generate 10 recent Indian business and economic news articles covering markets, startups, corporate developments, and economic policies. Format as JSON array with title, description, source, category, and publishedAt fields."
    },
    
    technology: {
        system: "You are a technology journalist covering Indian tech industry, startups, digital innovations, and global tech trends relevant to India.",
        user: "Generate 10 recent technology news articles relevant to India, covering startups, digital innovations, tech industry developments. Format as JSON array with title, description, source, category, and publishedAt fields."
    },
    
    entertainment: {
        system: "You are an entertainment journalist covering Bollywood, Indian cinema, celebrities, movies, music, and entertainment industry news.",
        user: "Generate 10 recent Indian entertainment news articles covering Bollywood, movies, celebrities, music, and entertainment industry. Format as JSON array with title, description, source, category, and publishedAt fields."
    },
    
    weather: {
        system: "You are a meteorology expert providing weather updates, climate news, and environmental developments relevant to India.",
        user: "Generate 10 recent weather and climate news articles for India, covering forecasts, environmental issues, climate change impacts. Format as JSON array with title, description, source, category, and publishedAt fields."
    }
};

// Sample response format for AI to follow
const SAMPLE_RESPONSE_FORMAT = {
    "articles": [
        {
            "title": "Example News Title Here",
            "description": "Detailed description of the news article that provides context and key information about the event or development.",
            "source": "AI Generated - Based on Current Trends",
            "category": "general",
            "publishedAt": "2024-01-15T10:30:00Z",
            "url": "#",
            "image": "https://via.placeholder.com/400x220/3b82f6/ffffff?text=AI+Generated+News",
            "relevanceScore": 85,
            "isAIGenerated": true
        }
    ]
};

// Export configuration
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { AI_CONFIG, NEWS_PROMPTS, SAMPLE_RESPONSE_FORMAT };
} 
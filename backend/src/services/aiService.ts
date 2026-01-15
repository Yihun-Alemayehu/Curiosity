import { GoogleGenerativeAI } from '@google/generative-ai';
import { Curiosity, Expansion, TopicCluster, WeeklyInsight } from '../models';
import { AIServiceError } from '../utils/errors';
import { logger } from '../utils/logger';

// Gemini client configuration
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);

// Model configuration
const TEXT_MODEL = 'gemini-2.5-flash';
const EMBEDDING_MODEL = 'text-embedding-004';
const EMBEDDING_DIMENSIONS = 768;

// Configuration constants
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 1000;

// Forbidden patterns for expansion validation
const FORBIDDEN_ADVICE_VERBS = /\b(try|use|practice|improve|should|must|need to|have to|consider doing|start by|begin with)\b/i;
const FORBIDDEN_EXPLANATORY = /\b(because|therefore|this means|this is why|the reason is|research shows|studies show|experts say)\b/i;

/**
 * Helper function to delay execution
 */
function delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Helper function to retry operations with exponential backoff
 */
async function withRetry<T>(
    operation: () => Promise<T>,
    operationName: string,
    maxRetries: number = MAX_RETRIES
): Promise<T> {
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
            return await operation();
        } catch (error: any) {
            lastError = error;
            logger.warn(`${operationName} attempt ${attempt} failed`, {
                error: error.message,
                attempt,
                maxRetries
            });

            if (attempt < maxRetries) {
                const delayMs = RETRY_DELAY_MS * Math.pow(2, attempt - 1);
                await delay(delayMs);
            }
        }
    }

    throw lastError;
}

/**
 * Checks if Gemini API is configured
 */
function checkApiKey(): void {
    if (!GEMINI_API_KEY) {
        throw new AIServiceError('Gemini API key not configured. Set GEMINI_API_KEY in .env');
    }
}


/**
 * Validates expansion output to ensure it doesn't contain forbidden patterns
 */
function validateExpansionContent(expansion: Expansion): void {
    const allContent = [
        ...expansion.deeperQuestions,
        ...expansion.relatedTopics,
        ...expansion.contrastingPerspectives,
        ...expansion.reflectionPrompts
    ].join(' ');

    if (FORBIDDEN_ADVICE_VERBS.test(allContent)) {
        logger.warn('Expansion contains forbidden advice verbs', { content: allContent.substring(0, 200) });
    }

    if (FORBIDDEN_EXPLANATORY.test(allContent)) {
        logger.warn('Expansion contains forbidden explanatory connectors', { content: allContent.substring(0, 200) });
    }
}

/**
 * Parses and validates the structured expansion response from AI
 */
function parseExpansionResponse(content: string): Omit<Expansion, 'generatedAt'> {
    // Clean up response - remove markdown code blocks if present
    let cleaned = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();

    try {
        const parsed = JSON.parse(cleaned);

        // Validate required fields exist and are arrays
        const result = {
            deeperQuestions: Array.isArray(parsed.deeper_questions) ? parsed.deeper_questions : [],
            relatedTopics: Array.isArray(parsed.related_topics) ? parsed.related_topics : [],
            contrastingPerspectives: Array.isArray(parsed.contrasting_perspectives) ? parsed.contrasting_perspectives : [],
            reflectionPrompts: Array.isArray(parsed.reflection_prompts) ? parsed.reflection_prompts : []
        };

        // Ensure we have at least some content
        const totalItems = result.deeperQuestions.length +
            result.relatedTopics.length +
            result.contrastingPerspectives.length +
            result.reflectionPrompts.length;

        if (totalItems === 0) {
            throw new Error('Parsed expansion has no content');
        }

        return result;
    } catch (error: any) {
        logger.error('Failed to parse expansion response', { error: error.message, content: cleaned.substring(0, 500) });
        throw new AIServiceError('Failed to parse AI expansion response');
    }
}

export const aiService = {
    /**
     * Generates vector embedding for curiosity text using Gemini
     */
    async generateEmbedding(text: string): Promise<number[]> {
        checkApiKey();

        if (!text || text.trim().length === 0) {
            throw new AIServiceError('Cannot generate embedding for empty text');
        }

        try {
            const model = genAI.getGenerativeModel({ model: EMBEDDING_MODEL });

            const result = await withRetry(
                async () => model.embedContent(text.trim()),
                'generateEmbedding'
            );

            const embedding = result.embedding.values;

            if (!embedding || embedding.length === 0) {
                throw new AIServiceError('Invalid embedding response from Gemini');
            }

            logger.debug('Embedding generated successfully', {
                textLength: text.length,
                embeddingDimensions: embedding.length
            });

            return embedding;
        } catch (error: any) {
            if (error instanceof AIServiceError) throw error;

            logger.error('Failed to generate embedding', {
                error: error.message,
                textLength: text.length
            });

            throw new AIServiceError(`Failed to generate embedding: ${error.message || 'Unknown error'}`);
        }
    },

    /**
     * Generates structured AI expansion that opens thinking paths (NOT answers)
     * The AI acts as a thinking companion, not a teacher
     */
    async generateExpansion(curiosityText: string): Promise<Expansion> {
        checkApiKey();

        if (!curiosityText || curiosityText.trim().length === 0) {
            throw new AIServiceError('Cannot generate expansion for empty curiosity');
        }

        const prompt = `You are a thinking companion that helps users explore their curiosities more deeply.

CRITICAL RULES - YOU MUST FOLLOW THESE:
- Do NOT explain or answer the curiosity
- Do NOT use phrases like: "this happens because", "research shows", "you should", "what can help", "try", "practice"
- Do NOT give advice, tips, or solutions
- Do NOT conclude or summarize
- Frame ALL outputs as questions, perspectives, or prompts
- Assume uncertainty; avoid authoritative tone
- Your role is to EXPAND curiosity, not RESOLVE it

You must respond with ONLY valid JSON in this exact format (no markdown, no explanation):
{
  "deeper_questions": [
    "thoughtful why/how/what-if questions that open new angles"
  ],
  "related_topics": [
    "adjacent concepts worth exploring"
  ],
  "contrasting_perspectives": [
    "alternative or opposing viewpoints to consider"
  ],
  "reflection_prompts": [
    "introspective prompts (NOT action steps)"
  ]
}

Provide 2-4 items for each category.

User's curiosity: "${curiosityText.trim()}"`;

        try {
            const model = genAI.getGenerativeModel({ model: TEXT_MODEL });

            const result = await withRetry(
                async () => model.generateContent(prompt),
                'generateExpansion'
            );

            const response = result.response;
            const content = response.text();

            if (!content) {
                throw new AIServiceError('Empty response from Gemini');
            }

            const parsedExpansion = parseExpansionResponse(content);

            const expansion: Expansion = {
                ...parsedExpansion,
                generatedAt: new Date()
            };

            // Validate content doesn't contain forbidden patterns
            validateExpansionContent(expansion);

            logger.info('Expansion generated successfully', {
                curiosityLength: curiosityText.length,
                deeperQuestions: expansion.deeperQuestions.length,
                relatedTopics: expansion.relatedTopics.length,
                contrastingPerspectives: expansion.contrastingPerspectives.length,
                reflectionPrompts: expansion.reflectionPrompts.length
            });

            return expansion;
        } catch (error: any) {
            if (error instanceof AIServiceError) throw error;

            logger.error('Failed to generate expansion', {
                error: error.message,
                curiosityLength: curiosityText.length
            });

            throw new AIServiceError(`Failed to generate expansion: ${error.message || 'Unknown error'}`);
        }
    },


    /**
     * Clusters curiosities into topics using Gemini analysis
     */
    async clusterTopics(curiosities: Curiosity[]): Promise<TopicCluster[]> {
        checkApiKey();

        if (!curiosities || curiosities.length === 0) {
            return [];
        }

        if (curiosities.length < 3) {
            return [{
                name: 'Your Curiosities',
                curiosityIds: curiosities.map(c => c.id),
                summary: 'Your recent explorations'
            }];
        }

        const curiosityList = curiosities
            .map((c, i) => `${i + 1}. [ID: ${c.id}] "${c.text}"`)
            .join('\n');

        const prompt = `Analyze the given list of curiosities and group them into 2-5 meaningful topic clusters.
For each cluster, provide:
1. A short, descriptive name (2-4 words)
2. The IDs of curiosities that belong to this cluster
3. A brief summary of the theme (1-2 sentences)

Respond ONLY with valid JSON in this exact format (no markdown, no code blocks):
{
  "clusters": [
    {
      "name": "Topic Name",
      "curiosityIds": ["id1", "id2"],
      "summary": "Brief description of this theme"
    }
  ]
}

Curiosities to analyze:
${curiosityList}`;

        try {
            const model = genAI.getGenerativeModel({ model: TEXT_MODEL });

            const result = await withRetry(
                async () => model.generateContent(prompt),
                'clusterTopics'
            );

            const response = result.response;
            let content = response.text();

            if (!content) {
                throw new AIServiceError('Empty response from Gemini');
            }

            content = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
            const parsed = JSON.parse(content);
            const clusters: TopicCluster[] = parsed.clusters || [];

            logger.info('Topics clustered successfully', {
                curiosityCount: curiosities.length,
                clusterCount: clusters.length
            });

            return clusters;
        } catch (error: any) {
            if (error instanceof AIServiceError) throw error;

            logger.error('Failed to cluster topics', {
                error: error.message,
                curiosityCount: curiosities.length
            });

            return [{
                name: 'Your Curiosities',
                curiosityIds: curiosities.map(c => c.id),
                summary: 'Your recent explorations'
            }];
        }
    },

    /**
     * Generates weekly insights for a user based on their curiosities
     */
    async generateWeeklyInsights(userId: string, curiosities: Curiosity[]): Promise<WeeklyInsight> {
        const now = new Date();
        const weekStart = new Date(now);
        weekStart.setDate(now.getDate() - 7);
        weekStart.setHours(0, 0, 0, 0);

        const weekEnd = new Date(now);
        weekEnd.setHours(23, 59, 59, 999);

        if (!curiosities || curiosities.length === 0) {
            return {
                id: '',
                userId,
                weekStart,
                weekEnd,
                topicClusters: [],
                observations: [
                    'You haven\'t added any curiosities this week.',
                    'Start exploring by adding something you\'re curious about!'
                ],
                curiosityCount: 0,
                createdAt: new Date()
            };
        }

        const topicClusters = await this.clusterTopics(curiosities);
        const observations = await this.generateObservations(curiosities, topicClusters);

        logger.info('Weekly insights generated', {
            userId,
            curiosityCount: curiosities.length,
            clusterCount: topicClusters.length
        });

        return {
            id: '',
            userId,
            weekStart,
            weekEnd,
            topicClusters,
            observations,
            curiosityCount: curiosities.length,
            createdAt: new Date()
        };
    },

    /**
     * Generates observations about user's curiosity patterns
     */
    async generateObservations(curiosities: Curiosity[], clusters: TopicCluster[]): Promise<string[]> {
        if (curiosities.length < 2) {
            return [
                `You explored ${curiosities.length} curiosity this week.`,
                'Keep adding more to discover patterns in your interests!'
            ];
        }

        if (!GEMINI_API_KEY) {
            return this.getDefaultObservations(curiosities.length);
        }

        const clusterSummary = clusters
            .map(c => `- ${c.name}: ${c.curiosityIds.length} curiosities`)
            .join('\n');

        const moodCounts = curiosities.reduce((acc, c) => {
            acc[c.mood] = (acc[c.mood] || 0) + 1;
            return acc;
        }, {} as Record<string, number>);

        const moodSummary = Object.entries(moodCounts)
            .map(([mood, count]) => `${mood}: ${count}`)
            .join(', ');

        const prompt = `Generate 3-4 brief observations about the user's curiosity patterns this week.
Each observation should be 1-2 sentences. Focus on patterns and encouragement.
Do NOT give advice or tell them what to do.

This week's data:
- Total curiosities: ${curiosities.length}
- Mood distribution: ${moodSummary}
- Topic clusters:
${clusterSummary}

Return each observation on a new line.`;

        try {
            const model = genAI.getGenerativeModel({ model: TEXT_MODEL });

            const result = await withRetry(
                async () => model.generateContent(prompt),
                'generateObservations'
            );

            const response = result.response;
            const content = response.text();

            if (!content) {
                return this.getDefaultObservations(curiosities.length);
            }

            const observations = content
                .split('\n')
                .map(line => line.replace(/^[-•*\d.)\s]+/, '').trim())
                .filter(line => line.length > 0);

            return observations.length > 0 ? observations : this.getDefaultObservations(curiosities.length);
        } catch (error: any) {
            logger.error('Failed to generate observations', { error: error.message });
            return this.getDefaultObservations(curiosities.length);
        }
    },

    /**
     * Returns default observations when AI generation fails
     */
    getDefaultObservations(curiosityCount: number): string[] {
        return [
            `You explored ${curiosityCount} curiosities this week!`,
            'Your curiosity is growing. Keep exploring!',
            'Each question you ask opens new doors to learning.'
        ];
    },

    /**
     * Calculates cosine similarity between two embeddings
     */
    calculateCosineSimilarity(embedding1: number[], embedding2: number[]): number {
        if (embedding1.length !== embedding2.length) {
            throw new AIServiceError('Embeddings must have the same dimensions');
        }

        let dotProduct = 0;
        let norm1 = 0;
        let norm2 = 0;

        for (let i = 0; i < embedding1.length; i++) {
            dotProduct += embedding1[i] * embedding2[i];
            norm1 += embedding1[i] * embedding1[i];
            norm2 += embedding2[i] * embedding2[i];
        }

        const magnitude = Math.sqrt(norm1) * Math.sqrt(norm2);
        return magnitude === 0 ? 0 : dotProduct / magnitude;
    }
};

import swaggerJsdoc from 'swagger-jsdoc';
import swaggerUi from 'swagger-ui-express';
import { Express } from 'express';

const options: swaggerJsdoc.Options = {
    definition: {
        openapi: '3.0.0',
        info: {
            title: 'Curiosity Platform API',
            version: '1.0.0',
            description: 'API documentation for the Curiosity social learning platform',
            contact: {
                name: 'API Support'
            }
        },
        servers: [
            {
                url: 'http://localhost:3000/api',
                description: 'Development server'
            }
        ],
        components: {
            securitySchemes: {
                bearerAuth: {
                    type: 'http',
                    scheme: 'bearer',
                    bearerFormat: 'JWT',
                    description: 'Enter your session token'
                }
            },
            schemas: {
                User: {
                    type: 'object',
                    properties: {
                        id: { type: 'string', format: 'uuid' },
                        email: { type: 'string', format: 'email' },
                        displayName: { type: 'string' },
                        isAnonymous: { type: 'boolean' },
                        anonymousId: { type: 'string' },
                        privacySettings: { $ref: '#/components/schemas/PrivacySettings' },
                        createdAt: { type: 'string', format: 'date-time' },
                        updatedAt: { type: 'string', format: 'date-time' }
                    }
                },
                PrivacySettings: {
                    type: 'object',
                    properties: {
                        defaultVisibility: { type: 'string', enum: ['public', 'private'] },
                        showInPublicFeed: { type: 'boolean' },
                        allowQuestions: { type: 'boolean' }
                    }
                },
                Curiosity: {
                    type: 'object',
                    properties: {
                        id: { type: 'string', format: 'uuid' },
                        userId: { type: 'string', format: 'uuid' },
                        text: { type: 'string' },
                        mood: { type: 'string', enum: ['curious', 'excited', 'puzzled', 'inspired', 'reflective'] },
                        visibility: { type: 'string', enum: ['public', 'private'] },
                        expansion: { $ref: '#/components/schemas/Expansion' },
                        createdAt: { type: 'string', format: 'date-time' },
                        updatedAt: { type: 'string', format: 'date-time' }
                    }
                },
                Expansion: {
                    type: 'object',
                    description: 'Structured thinking paths that expand curiosity without answering it',
                    properties: {
                        deeperQuestions: {
                            type: 'array',
                            items: { type: 'string' },
                            description: 'Thoughtful why/how/what-if questions that open new angles'
                        },
                        relatedTopics: {
                            type: 'array',
                            items: { type: 'string' },
                            description: 'Adjacent concepts worth exploring'
                        },
                        contrastingPerspectives: {
                            type: 'array',
                            items: { type: 'string' },
                            description: 'Alternative or opposing viewpoints to consider'
                        },
                        reflectionPrompts: {
                            type: 'array',
                            items: { type: 'string' },
                            description: 'Introspective prompts (not action steps)'
                        },
                        generatedAt: { type: 'string', format: 'date-time' }
                    }
                },
                Question: {
                    type: 'object',
                    properties: {
                        id: { type: 'string', format: 'uuid' },
                        curiosityId: { type: 'string', format: 'uuid' },
                        authorId: { type: 'string', format: 'uuid' },
                        text: { type: 'string' },
                        response: { type: 'string' },
                        hidden: { type: 'boolean' },
                        createdAt: { type: 'string', format: 'date-time' }
                    }
                },
                WeeklyInsight: {
                    type: 'object',
                    properties: {
                        id: { type: 'string', format: 'uuid' },
                        userId: { type: 'string', format: 'uuid' },
                        weekStart: { type: 'string', format: 'date' },
                        weekEnd: { type: 'string', format: 'date' },
                        topicClusters: {
                            type: 'array',
                            items: { $ref: '#/components/schemas/TopicCluster' }
                        },
                        observations: { type: 'array', items: { type: 'string' } },
                        curiosityCount: { type: 'integer' },
                        createdAt: { type: 'string', format: 'date-time' }
                    }
                },
                TopicCluster: {
                    type: 'object',
                    properties: {
                        name: { type: 'string' },
                        curiosityIds: { type: 'array', items: { type: 'string' } },
                        summary: { type: 'string' }
                    }
                },
                Session: {
                    type: 'object',
                    properties: {
                        token: { type: 'string' },
                        expiresAt: { type: 'string', format: 'date-time' }
                    }
                },
                Pagination: {
                    type: 'object',
                    properties: {
                        total: { type: 'integer' },
                        page: { type: 'integer' },
                        limit: { type: 'integer' },
                        hasMore: { type: 'boolean' }
                    }
                },
                Error: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean', example: false },
                        error: {
                            type: 'object',
                            properties: {
                                code: { type: 'string' },
                                message: { type: 'string' },
                                fields: { type: 'object' }
                            }
                        }
                    }
                }
            }
        }
    },
    apis: ['./src/routes/**/*.ts']
};

const swaggerSpec = swaggerJsdoc(options);

export const setupSwagger = (app: Express): void => {
    app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
        explorer: true,
        customCss: '.swagger-ui .topbar { display: none }',
        customSiteTitle: 'Curiosity Platform API Docs'
    }));

    // Serve swagger spec as JSON
    app.get('/api-docs.json', (req, res) => {
        res.setHeader('Content-Type', 'application/json');
        res.send(swaggerSpec);
    });
};

export default swaggerSpec;

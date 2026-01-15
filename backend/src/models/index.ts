// Enums
export enum Mood {
    CURIOUS = 'curious',
    EXCITED = 'excited',
    PUZZLED = 'puzzled',
    INSPIRED = 'inspired',
    REFLECTIVE = 'reflective'
}

export enum Visibility {
    PUBLIC = 'public',
    PRIVATE = 'private'
}

// Core Models
export interface User {
    id: string;
    email?: string;
    isAnonymous: boolean;
    anonymousId?: string;
    displayName?: string;
    privacySettings: PrivacySettings;
    createdAt: Date;
    updatedAt: Date;
}

export interface PrivacySettings {
    defaultVisibility: Visibility;
    showInPublicFeed: boolean;
    allowQuestions: boolean;
}

export interface Curiosity {
    id: string;
    userId: string;
    text: string;
    mood: Mood;
    visibility: Visibility;
    embedding?: number[];
    expansion?: Expansion;
    createdAt: Date;
    updatedAt: Date;
}

export interface Expansion {
    deeperQuestions: string[];
    relatedTopics: string[];
    contrastingPerspectives: string[];
    reflectionPrompts: string[];
    generatedAt: Date;
}

export interface Question {
    id: string;
    curiosityId: string;
    authorId: string;
    text: string;
    response?: string;
    hidden: boolean;
    createdAt: Date;
}

export interface TopicCluster {
    name: string;
    curiosityIds: string[];
    summary: string;
}

export interface WeeklyInsight {
    id: string;
    userId: string;
    weekStart: Date;
    weekEnd: Date;
    topicClusters: TopicCluster[];
    observations: string[];
    curiosityCount: number;
    createdAt: Date;
}

export interface Session {
    id: string;
    userId: string;
    token: string;
    expiresAt: Date;
    createdAt: Date;
}

export interface AnonymousSession {
    id: string;
    token: string;
    createdAt: Date;
    expiresAt: Date;
}

// Pagination
export interface Pagination {
    page: number;
    limit: number;
}

export interface PaginatedResult<T> {
    items: T[];
    total: number;
    page: number;
    limit: number;
    hasMore: boolean;
}

// Input types
export interface CreateCuriosityInput {
    text: string;
    mood: Mood;
    visibility: Visibility;
    userId: string;
}

export interface UpdateCuriosityInput {
    text?: string;
    mood?: Mood;
    visibility?: Visibility;
}

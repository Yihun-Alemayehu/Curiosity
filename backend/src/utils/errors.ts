export class AppError extends Error {
    constructor(
        public statusCode: number,
        public message: string,
        public code: string,
        public isOperational: boolean = true
    ) {
        super(message);
        Object.setPrototypeOf(this, AppError.prototype);
    }
}

export class ValidationError extends AppError {
    constructor(message: string, public fields?: Record<string, string>) {
        super(400, message, 'VALIDATION_ERROR');
        Object.setPrototypeOf(this, ValidationError.prototype);
    }
}

export class AuthenticationError extends AppError {
    constructor(message: string = 'Authentication failed') {
        super(401, message, 'AUTH_ERROR');
        Object.setPrototypeOf(this, AuthenticationError.prototype);
    }
}

export class AuthorizationError extends AppError {
    constructor(message: string = 'Access denied') {
        super(403, message, 'FORBIDDEN');
        Object.setPrototypeOf(this, AuthorizationError.prototype);
    }
}

export class NotFoundError extends AppError {
    constructor(resource: string) {
        super(404, `${resource} not found`, 'NOT_FOUND');
        Object.setPrototypeOf(this, NotFoundError.prototype);
    }
}

export class RateLimitError extends AppError {
    constructor() {
        super(429, 'Too many requests', 'RATE_LIMIT');
        Object.setPrototypeOf(this, RateLimitError.prototype);
    }
}

export class DatabaseError extends AppError {
    constructor(message: string = 'Database operation failed') {
        super(500, message, 'DATABASE_ERROR');
        Object.setPrototypeOf(this, DatabaseError.prototype);
    }
}

export class AIServiceError extends AppError {
    constructor(message: string = 'AI service unavailable') {
        super(503, message, 'AI_SERVICE_ERROR');
        Object.setPrototypeOf(this, AIServiceError.prototype);
    }
}

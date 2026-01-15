import nodemailer from 'nodemailer';
import { logger } from '../utils/logger';

// Email configuration from environment
const SMTP_HOST = process.env.SMTP_HOST || 'smtp.gmail.com';
const SMTP_PORT = parseInt(process.env.SMTP_PORT || '587', 10);
const SMTP_SECURE = process.env.SMTP_SECURE === 'true';
const SMTP_USER = process.env.SMTP_USER;
const SMTP_PASS = process.env.SMTP_PASS;
const EMAIL_FROM = process.env.EMAIL_FROM || 'noreply@curiosity.app';
const APP_URL = process.env.APP_URL || 'http://localhost:3000';

// Create transporter
const createTransporter = () => {
    if (!SMTP_USER || !SMTP_PASS) {
        logger.warn('SMTP credentials not configured. Email sending disabled.');
        return null;
    }

    return nodemailer.createTransport({
        host: SMTP_HOST,
        port: SMTP_PORT,
        secure: SMTP_SECURE,
        auth: {
            user: SMTP_USER,
            pass: SMTP_PASS
        }
    });
};

let transporter = createTransporter();

export interface SendEmailOptions {
    to: string;
    subject: string;
    text: string;
    html?: string;
}

export const emailService = {
    /**
     * Checks if email service is configured
     */
    isConfigured(): boolean {
        return transporter !== null;
    },

    /**
     * Sends an email
     */
    async sendEmail(options: SendEmailOptions): Promise<boolean> {
        if (!transporter) {
            logger.warn('Email not sent - SMTP not configured', { to: options.to });
            return false;
        }

        try {
            const info = await transporter.sendMail({
                from: EMAIL_FROM,
                to: options.to,
                subject: options.subject,
                text: options.text,
                html: options.html
            });

            logger.info('Email sent successfully', {
                to: options.to,
                messageId: info.messageId
            });
            return true;
        } catch (error: any) {
            logger.error('Failed to send email', {
                to: options.to,
                error: error.message
            });
            return false;
        }
    },

    /**
     * Sends password reset email
     */
    async sendPasswordResetEmail(email: string, resetToken: string): Promise<boolean> {
        const resetUrl = `${APP_URL}/reset-password?token=${resetToken}`;

        const subject = 'Reset Your Curiosity Password';

        const text = `
Hello,

You requested to reset your password for your Curiosity account.

Click the link below to reset your password:
${resetUrl}

This link will expire in 1 hour.

If you didn't request this, please ignore this email.

Best,
The Curiosity Team
        `.trim();

        const html = `
<!DOCTYPE html>
<html>
<head>
    <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .button { 
            display: inline-block; 
            padding: 12px 24px; 
            background-color: #4F46E5; 
            color: white; 
            text-decoration: none; 
            border-radius: 6px;
            margin: 20px 0;
        }
        .footer { margin-top: 30px; font-size: 12px; color: #666; }
    </style>
</head>
<body>
    <div class="container">
        <h2>Reset Your Password</h2>
        <p>Hello,</p>
        <p>You requested to reset your password for your Curiosity account.</p>
        <p>Click the button below to reset your password:</p>
        <a href="${resetUrl}" class="button">Reset Password</a>
        <p>Or copy and paste this link into your browser:</p>
        <p><a href="${resetUrl}">${resetUrl}</a></p>
        <p><strong>This link will expire in 1 hour.</strong></p>
        <p>If you didn't request this, please ignore this email.</p>
        <div class="footer">
            <p>Best,<br>The Curiosity Team</p>
        </div>
    </div>
</body>
</html>
        `.trim();

        return this.sendEmail({ to: email, subject, text, html });
    },

    /**
     * Sends welcome email to new users
     */
    async sendWelcomeEmail(email: string, displayName?: string): Promise<boolean> {
        const name = displayName || 'there';
        const subject = 'Welcome to Curiosity!';

        const text = `
Hello ${name},

Welcome to Curiosity! We're excited to have you join our community of curious minds.

Start exploring by adding your first curiosity - what are you wondering about today?

Best,
The Curiosity Team
        `.trim();

        const html = `
<!DOCTYPE html>
<html>
<head>
    <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .button { 
            display: inline-block; 
            padding: 12px 24px; 
            background-color: #4F46E5; 
            color: white; 
            text-decoration: none; 
            border-radius: 6px;
            margin: 20px 0;
        }
    </style>
</head>
<body>
    <div class="container">
        <h2>Welcome to Curiosity! 🎉</h2>
        <p>Hello ${name},</p>
        <p>We're excited to have you join our community of curious minds.</p>
        <p>Start exploring by adding your first curiosity - what are you wondering about today?</p>
        <a href="${APP_URL}" class="button">Start Exploring</a>
        <p>Best,<br>The Curiosity Team</p>
    </div>
</body>
</html>
        `.trim();

        return this.sendEmail({ to: email, subject, text, html });
    }
};

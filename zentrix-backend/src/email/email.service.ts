
import {
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';

import * as nodemailer from 'nodemailer';

@Injectable()
export class EmailService {
  private readonly transporter: nodemailer.Transporter | null;

  constructor() {
    const host = process.env.SMTP_HOST;
    const port = Number(process.env.SMTP_PORT || 587);
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASSWORD;

    if (host && user && pass) {
      this.transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: {
          user,
          pass,
        },
      });
    } else {
      this.transporter = null;
    }
  }

  private escapeHtml(value: string): string {
    return value.replace(/[&<>"']/g, (character) => {
      const entities: Record<string, string> = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      };

      return entities[character];
    });
  }

  isConfigured(): boolean {
    return this.transporter !== null;
  }

  async sendVerificationEmail(
    email: string,
    firstName: string,
    verificationLink: string,
  ): Promise<void> {
    if (!this.transporter) {
      throw new InternalServerErrorException(
        'Email service is not configured.',
      );
    }

    try {
      const safeFirstName = this.escapeHtml(firstName);
      const safeLink = this.escapeHtml(verificationLink);

      await this.transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: email,
        subject: 'Verify your ZENTRIX account',
        text: `Hello ${firstName},

Welcome to ZENTRIX!

Verify your email using this link:

${verificationLink}

This link expires in 30 minutes.

ZENTRIX Team`,
        html: `
          <h2>Welcome to ZENTRIX!</h2>
          <p>Hello ${safeFirstName},</p>
          <p>Thank you for joining ZENTRIX.</p>
          <p>Verify your email address below:</p>
          <a href="${safeLink}">Verify My Email</a>
          <p>This link expires in 30 minutes.</p>
          <p>ZENTRIX Team</p>
        `,
      });
    } catch {
      throw new InternalServerErrorException(
        'Unable to send verification email.',
      );
    }
  }

  async sendPasswordResetEmail(
    email: string,
    firstName: string,
    resetLink: string,
  ): Promise<void> {
    if (!this.transporter) {
      throw new InternalServerErrorException(
        'Email service is not configured.',
      );
    }

    try {
      const safeFirstName = this.escapeHtml(firstName);
      const safeLink = this.escapeHtml(resetLink);

      await this.transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: email,
        subject: 'Reset your ZENTRIX password',
        text: `Hello ${firstName},

We received a request to reset your ZENTRIX password.

Use the link below to choose a new password:

${resetLink}

This link expires in 30 minutes and can only be used once.

If you did not request this change, you can safely ignore this email.

ZENTRIX Team`,
        html: `
          <h2>Password Reset Request</h2>
          <p>Hello ${safeFirstName},</p>
          <p>We received a request to reset your ZENTRIX password.</p>
          <p>
            <a href="${safeLink}">Reset My Password</a>
          </p>
          <p>This link expires in 30 minutes and can only be used once.</p>
          <p>If you did not request this change, you can safely ignore this email.</p>
          <p>ZENTRIX Team</p>
        `,
      });
    } catch {
      throw new InternalServerErrorException(
        'Unable to send password reset email.',
      );
    }
  }

  // =====================================================
  // EMAIL CHANGE VERIFICATION
  // Sends the confirmation link to the NEW email address.
  // =====================================================

  async sendEmailChangeVerificationEmail(
    newEmail: string,
    firstName: string,
    requestedEmail: string,
    confirmationLink: string,
  ): Promise<void> {
    if (!this.transporter) {
      throw new InternalServerErrorException(
        'Email service is not configured.',
      );
    }

    try {
      const safeFirstName = this.escapeHtml(firstName);
      const safeNewEmail = this.escapeHtml(requestedEmail);
      const safeLink = this.escapeHtml(confirmationLink);

      await this.transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: newEmail,
        subject: 'Confirm your new ZENTRIX email address',
        text: `Hello ${firstName},

We received a request to change your ZENTRIX account email address to:

${requestedEmail}

Confirm that you own this email address using the link below:

${confirmationLink}

This link expires in 30 minutes and can only be used once.

If you did not request this change, you can safely ignore this email.

Your account email will not change unless this link is confirmed.

ZENTRIX Team`,
        html: `
          <h2>Confirm Your New Email Address</h2>
          <p>Hello ${safeFirstName},</p>
          <p>
            We received a request to use this email address for a ZENTRIX account:
          </p>
          <p><strong>${safeNewEmail}</strong></p>
          <p>Confirm that you own this email address:</p>
          <p>
            <a href="${safeLink}">
              Confirm New Email Address
            </a>
          </p>
          <p>This link expires in 30 minutes and can only be used once.</p>
          <p>
            If you did not request this change, you can safely ignore this email.
            Your account email will not change unless this link is confirmed.
          </p>
          <p>ZENTRIX Team</p>
        `,
      });
    } catch {
      throw new InternalServerErrorException(
        'Unable to send email-change verification email.',
      );
    }
  }

  // =====================================================
  // EMAIL CHANGE SECURITY NOTIFICATION
  // Sends a security alert to the EXISTING email address.
  // =====================================================

  async sendEmailChangeNoticeEmail(
    currentEmail: string,
    firstName: string,
    newEmail: string,
  ): Promise<void> {
    if (!this.transporter) {
      throw new InternalServerErrorException(
        'Email service is not configured.',
      );
    }

    try {
      const safeFirstName = this.escapeHtml(firstName);
      const safeNewEmail = this.escapeHtml(newEmail);

      await this.transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: currentEmail,
        subject: 'Security alert: ZENTRIX email-change request',
        text: `Hello ${firstName},

A request was made to change the email address associated with your ZENTRIX account.

Requested new email address:

${newEmail}

The new address will only become active after its owner confirms the verification link.

If you made this request, no further action is required.

If you did not make this request, we recommend changing your ZENTRIX password and reviewing your active sessions.

Your current email address remains unchanged until verification is completed.

ZENTRIX Security Team`,
        html: `
          <h2>ZENTRIX Account Security Alert</h2>
          <p>Hello ${safeFirstName},</p>
          <p>
            A request was made to change the email address associated with
            your ZENTRIX account.
          </p>
          <p>Requested new email address:</p>
          <p><strong>${safeNewEmail}</strong></p>
          <p>
            The new address will only become active after its owner confirms
            the verification link.
          </p>
          <p>If you made this request, no further action is required.</p>
          <p>
            If you did not make this request, we recommend changing your
            ZENTRIX password and reviewing your active sessions.
          </p>
          <p>
            Your current email address remains unchanged until verification
            is completed.
          </p>
          <p>ZENTRIX Security Team</p>
        `,
      });
    } catch {
      throw new InternalServerErrorException(
        'Unable to send email-change security notification.',
      );
    }
  }

  // =====================================================
  // ORGANIZATION INVITATIONS
  // =====================================================

  async sendOrganizationInvitationEmail(
    email: string,
    organizationName: string,
    inviterName: string,
    role: string,
    invitationLink: string,
  ): Promise<void> {
    if (!this.transporter) {
      throw new InternalServerErrorException(
        'Email service is not configured.',
      );
    }

    try {
      const safeOrganizationName =
        this.escapeHtml(organizationName);
      const safeInviterName =
        this.escapeHtml(inviterName);
      const safeRole = this.escapeHtml(role);
      const safeLink = this.escapeHtml(invitationLink);

      await this.transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: email,
        subject: `Invitation to join ${organizationName} on ZENTRIX`,
        text: `Hello,

${inviterName} has invited you to join ${organizationName} on ZENTRIX.

Your proposed organization role is: ${role}.

Accept your invitation using this link:

${invitationLink}

This invitation expires in 7 days.

ZENTRIX Team`,
        html: `
          <h2>You're invited to join an organization!</h2>
          <p>Hello,</p>
          <p>
            <strong>${safeInviterName}</strong> has invited you to join
            <strong>${safeOrganizationName}</strong> on ZENTRIX.
          </p>
          <p>Your proposed organization role is: <strong>${safeRole}</strong>.</p>
          <p>
            <a href="${safeLink}">Accept Organization Invitation</a>
          </p>
          <p>This invitation expires in 7 days.</p>
          <p>ZENTRIX Team</p>
        `,
      });
    } catch {
      throw new InternalServerErrorException(
        'Unable to send organization invitation email.',
      );
    }
  }

  // =====================================================
  // GENERAL NOTIFICATIONS
  // =====================================================

  async sendNotificationEmail(
    email: string,
    firstName: string,
    subject: string,
    message: string,
  ): Promise<void> {
    if (!this.transporter) {
      throw new InternalServerErrorException(
        'Email service is not configured.',
      );
    }

    try {
      const safeFirstName = this.escapeHtml(firstName);
      const safeSubject = this.escapeHtml(subject);
      const safeMessage = this.escapeHtml(message);

      await this.transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: email,
        subject: `${subject} | ZENTRIX`,
        text: `Hello ${firstName},

${message}

ZENTRIX Team`,
        html: `
          <h2>${safeSubject}</h2>
          <p>Hello ${safeFirstName},</p>
          <p>${safeMessage.replace(/\n/g, '<br>')}</p>
          <p>ZENTRIX Team</p>
        `,
      });
        } catch (error) {
      const smtpError = error as {
        code?: string;
        response?: string;
        message?: string;
      };

      console.error('[EmailService] SMTP error:', {
        code: smtpError.code,
        response: smtpError.response,
        message: smtpError.message,
      });

      throw new InternalServerErrorException(
        'Unable to send verification email.',
      );
    }  }
}

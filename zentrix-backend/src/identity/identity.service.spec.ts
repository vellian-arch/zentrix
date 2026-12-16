import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import {
  UnauthorizedException,
  ConflictException,
} from '@nestjs/common';

import { IdentityService } from './identity.service.js';

describe('IdentityService', () => {
  let service: IdentityService;

  const user = {
    id: 'user-1',
    email: 'old@example.com',
    firstName: 'Test',
    passwordHash: 'hashed-password',
    status: 'ACTIVE',
    emailVerified: true,
    lastName: 'User',
    role: 'FREELANCER',
  };

  const prismaMock = {
    user: {
      findUnique: vi.fn(),
    },
    emailChangeToken: {
      findUnique: vi.fn(),
      deleteMany: vi.fn(),
    },
refreshToken: {
      findUnique: vi.fn(),
      updateMany: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
    },
    passwordResetToken: {
      findUnique: vi.fn(),
      updateMany: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
    },
    $transaction: vi.fn(),
  };

  const jwtMock = {
  signAsync: vi.fn(),
};

  const emailMock = {
    isConfigured: vi.fn(),
    sendEmailChangeVerificationEmail: vi.fn(),
    sendEmailChangeNoticeEmail: vi.fn(),
    sendPasswordResetEmail: vi.fn(),
  };

  const securityEventsMock = {
    logEvent: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
jwtMock.signAsync.mockResolvedValue('test-access-token');
    service = new IdentityService(
      prismaMock as any,
      jwtMock as any,
      emailMock as any,
      securityEventsMock as any,
    );

    vi.spyOn(service, 'verifyPassword').mockResolvedValue(true);

    emailMock.isConfigured.mockReturnValue(true);
    emailMock.sendEmailChangeVerificationEmail.mockResolvedValue(undefined);
    emailMock.sendEmailChangeNoticeEmail.mockResolvedValue(undefined);
    emailMock.sendPasswordResetEmail.mockResolvedValue(undefined);
  });

  // =====================================================
  // EMAIL CHANGE
  // =====================================================

  it('should reject email change for an inactive or unverified account', async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      ...user,
      emailVerified: false,
    });

    await expect(
      service.requestEmailChange('user-1', {
        newEmail: 'new@example.com',
        currentPassword: 'password',
      } as any),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('should reject an incorrect current password', async () => {
    prismaMock.user.findUnique.mockResolvedValue(user);

    vi.spyOn(service, 'verifyPassword').mockResolvedValue(false);

    await expect(
      service.requestEmailChange('user-1', {
        newEmail: 'new@example.com',
        currentPassword: 'wrong-password',
      } as any),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('should reject an email already associated with another account', async () => {
    prismaMock.user.findUnique
      .mockResolvedValueOnce(user)
      .mockResolvedValueOnce({ id: 'another-user' });

    await expect(
      service.requestEmailChange('user-1', {
        newEmail: 'new@example.com',
        currentPassword: 'password',
      } as any),
    ).rejects.toThrow(ConflictException);
  });

  it('should create a pending request and send verification to the new email', async () => {
    prismaMock.user.findUnique
      .mockResolvedValueOnce(user)
      .mockResolvedValueOnce(null);

    const tx = {
      emailChangeToken: {
        findUnique: vi.fn().mockResolvedValue(null),
        deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
        create: vi.fn().mockResolvedValue({ id: 'token-1' }),
      },
    };

    prismaMock.$transaction.mockImplementation(async (callback: any) =>
      callback(tx),
    );

    const result = await service.requestEmailChange('user-1', {
      newEmail: '  NEW@example.com  ',
      currentPassword: 'password',
    } as any);

    expect(tx.emailChangeToken.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: 'user-1',
          newEmail: 'new@example.com',
          tokenHash: expect.any(String),
          expiresAt: expect.any(Date),
        }),
      }),
    );

    expect(emailMock.sendEmailChangeVerificationEmail).toHaveBeenCalledWith(
      'new@example.com',
      'Test',
      'new@example.com',
      expect.stringContaining('/confirm-email-change?token='),
    );

    expect(emailMock.sendEmailChangeNoticeEmail).toHaveBeenCalledWith(
      'old@example.com',
      'Test',
      'new@example.com',
    );

    expect(result.message).toContain('has not changed yet');
  });

  it('should delete the pending token if verification email delivery fails', async () => {
    prismaMock.user.findUnique
      .mockResolvedValueOnce(user)
      .mockResolvedValueOnce(null);

    const tx = {
      emailChangeToken: {
        findUnique: vi.fn().mockResolvedValue(null),
        deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
        create: vi.fn().mockResolvedValue({ id: 'token-1' }),
      },
    };

    prismaMock.$transaction.mockImplementation(async (callback: any) =>
      callback(tx),
    );

    emailMock.sendEmailChangeVerificationEmail.mockRejectedValue(
      new Error('Email delivery failed'),
    );

    await expect(
      service.requestEmailChange('user-1', {
        newEmail: 'new@example.com',
        currentPassword: 'password',
      } as any),
    ).rejects.toThrow('Email delivery failed');

    expect(prismaMock.emailChangeToken.deleteMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          userId: 'user-1',
          tokenHash: expect.any(String),
        }),
      }),
    );
  });

  it('should reject an invalid confirmation token', async () => {
    await expect(
      service.confirmEmailChange('invalid-token'),
    ).rejects.toThrow(UnauthorizedException);

    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  it('should update the email and revoke existing sessions after confirmation', async () => {
    const rawToken = 'a'.repeat(64);
    const tokenHash = createHash('sha256')
      .update(rawToken)
      .digest('hex');

    prismaMock.emailChangeToken.findUnique.mockResolvedValue({
      id: 'token-1',
      userId: 'user-1',
      tokenHash,
      newEmail: 'new@example.com',
      usedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
    });

    const tx = {
      emailChangeToken: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        delete: vi.fn().mockResolvedValue({ id: 'token-1' }),
      },
      user: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      refreshToken: {
        updateMany: vi.fn().mockResolvedValue({ count: 2 }),
      },
      passwordResetToken: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
    };

    prismaMock.$transaction.mockImplementation(async (callback: any) =>
      callback(tx),
    );

    const result = await service.confirmEmailChange(rawToken);

    expect(tx.user.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'user-1',
          status: 'ACTIVE',
          emailVerified: true,
        }),
        data: expect.objectContaining({
          email: 'new@example.com',
          emailVerified: true,
        }),
      }),
    );

    expect(tx.refreshToken.updateMany).toHaveBeenCalled();
    expect(tx.passwordResetToken.updateMany).toHaveBeenCalled();
    expect(tx.emailChangeToken.delete).toHaveBeenCalled();

    expect(result.message).toContain('successfully');
    expect(result.message).toContain('sessions have been revoked');
  });

  it('should reject confirmation if the token has already been claimed', async () => {
    const rawToken = 'b'.repeat(64);
    const tokenHash = createHash('sha256')
      .update(rawToken)
      .digest('hex');

    prismaMock.emailChangeToken.findUnique.mockResolvedValue({
      id: 'token-2',
      userId: 'user-1',
      tokenHash,
      newEmail: 'new@example.com',
      usedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
    });

    const tx = {
      emailChangeToken: {
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
    };

    prismaMock.$transaction.mockImplementation(async (callback: any) =>
      callback(tx),
    );

    await expect(
      service.confirmEmailChange(rawToken),
    ).rejects.toThrow(UnauthorizedException);
  });

  // =====================================================
  // FORGOT PASSWORD
  // =====================================================

  it('should return a generic response when the email does not exist', async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);

    const result = await service.forgotPassword({
      email: 'unknown@example.com',
    });

    expect(result.message).toContain(
      'If an account with that email exists',
    );

    expect(prismaMock.passwordResetToken.create).not.toHaveBeenCalled();
  });

  it('should normalize email and create a hashed reset token', async () => {
    prismaMock.user.findUnique.mockResolvedValue(user);

    prismaMock.passwordResetToken.updateMany.mockResolvedValue({
      count: 1,
    });

    prismaMock.passwordResetToken.create.mockResolvedValue({
      id: 'reset-1',
    });

    const result = await service.forgotPassword({
      email: '  OLD@EXAMPLE.COM ',
    });

    expect(prismaMock.user.findUnique).toHaveBeenCalledWith({
      where: { email: 'old@example.com' },
    });

    expect(prismaMock.passwordResetToken.updateMany).toHaveBeenCalledWith({
      where: {
        userId: 'user-1',
        usedAt: null,
      },
      data: {
        usedAt: expect.any(Date),
      },
    });

    const created =
      prismaMock.passwordResetToken.create.mock.calls[0][0].data;

    expect(created.userId).toBe('user-1');
    expect(created.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(created.expiresAt.getTime()).toBeGreaterThan(Date.now());

    const resetEmailCall =
      emailMock.sendPasswordResetEmail.mock.calls[0];

    const resetLink = resetEmailCall[2] as string;
    const rawToken = new URL(resetLink).searchParams.get('token');

    expect(rawToken).toBeTruthy();

    const expectedHash = createHash('sha256')
      .update(rawToken!)
      .digest('hex');

    expect(created.tokenHash).toBe(expectedHash);
    expect(created.tokenHash).not.toBe(rawToken);

    expect(emailMock.sendPasswordResetEmail).toHaveBeenCalledWith(
      user.email,
      user.firstName,
      expect.stringContaining('/reset-password?token='),
    );

    expect(result.message).toContain(
      'If an account with that email exists',
    );
  });

  // =====================================================
  // RESET PASSWORD
  // =====================================================

  it('should reject a reset token that does not exist', async () => {
    prismaMock.passwordResetToken.findUnique.mockResolvedValue(null);

    await expect(
      service.resetPassword({
        token: 'a'.repeat(64),
        newPassword: 'A-secure-new-password-123',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('should reject an expired reset token', async () => {
    prismaMock.passwordResetToken.findUnique.mockResolvedValue({
      id: 'reset-1',
      userId: 'user-1',
      usedAt: null,
      expiresAt: new Date(Date.now() - 60_000),
    });

    await expect(
      service.resetPassword({
        token: 'b'.repeat(64),
        newPassword: 'A-secure-new-password-123',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('should reject an already-used reset token', async () => {
    prismaMock.passwordResetToken.findUnique.mockResolvedValue({
      id: 'reset-1',
      userId: 'user-1',
      usedAt: new Date(),
      expiresAt: new Date(Date.now() + 60_000),
    });

    await expect(
      service.resetPassword({
        token: 'c'.repeat(64),
        newPassword: 'A-secure-new-password-123',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('should reset the password and revoke existing sessions', async () => {
    const rawToken = 'd'.repeat(64);
    const tokenHash = createHash('sha256')
      .update(rawToken)
      .digest('hex');

    prismaMock.passwordResetToken.findUnique.mockResolvedValue({
      id: 'reset-1',
      userId: 'user-1',
      tokenHash,
      usedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
    });

    vi.spyOn(service, 'hashPassword').mockResolvedValue(
      'new-hashed-password',
    );

    const tx = {
      passwordResetToken: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      user: {
        update: vi.fn().mockResolvedValue({ id: 'user-1' }),
      },
      refreshToken: {
        updateMany: vi.fn().mockResolvedValue({ count: 2 }),
      },
    };

    prismaMock.$transaction.mockImplementation(async (callback: any) =>
      callback(tx),
    );

    const result = await service.resetPassword({
      token: rawToken,
      newPassword: 'A-secure-new-password-123',
    });

    expect(prismaMock.passwordResetToken.findUnique).toHaveBeenCalledWith({
      where: { tokenHash },
    });

    expect(tx.passwordResetToken.updateMany).toHaveBeenCalledTimes(2);

    expect(tx.user.update).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      data: {
        passwordHash: 'new-hashed-password',
        passwordChangedAt: expect.any(Date),
      },
    });

    expect(tx.refreshToken.updateMany).toHaveBeenCalledWith({
      where: {
        userId: 'user-1',
        revokedAt: null,
      },
      data: {
        revokedAt: expect.any(Date),
      },
    });

    expect(securityEventsMock.logEvent).toHaveBeenCalledWith(
      'user-1',
      'PASSWORD_RESET',
    );

    expect(result.message).toContain('successfully');
  });

  it('should reject a reset token that another request has already claimed', async () => {
    const rawToken = 'e'.repeat(64);
    const tokenHash = createHash('sha256')
      .update(rawToken)
      .digest('hex');

    prismaMock.passwordResetToken.findUnique.mockResolvedValue({
      id: 'reset-2',
      userId: 'user-1',
      tokenHash,
      usedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
    });

    const tx = {
      passwordResetToken: {
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
    };

    prismaMock.$transaction.mockImplementation(async (callback: any) =>
      callback(tx),
    );

    await expect(
      service.resetPassword({
        token: rawToken,
        newPassword: 'A-secure-new-password-123',
      }),
    ).rejects.toThrow(UnauthorizedException);

    expect(tx.passwordResetToken.updateMany).toHaveBeenCalledTimes(1);
  });
  // =====================================================
  // LOGIN
  // =====================================================

  it('should log in successfully and create access and refresh tokens', async () => {
    prismaMock.user.findUnique.mockResolvedValue(user);
    prismaMock.refreshToken.create.mockResolvedValue({
      id: 'refresh-1',
    });

    const result = await service.login({
      email: '  OLD@EXAMPLE.COM  ',
      password: 'correct-password',
    } as any);

    expect(prismaMock.user.findUnique).toHaveBeenCalledWith({
      where: { email: 'old@example.com' },
    });

    expect(jwtMock.signAsync).toHaveBeenCalledWith({
      sub: 'user-1',
      email: 'old@example.com',
      role: 'FREELANCER',
    });

    expect(prismaMock.refreshToken.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 'user-1',
        familyId: expect.any(String),
        tokenHash: expect.any(String),
        expiresAt: expect.any(Date),
      }),
    });

    expect(result).toMatchObject({
      message: 'Login successful.',
      accessToken: 'test-access-token',
      tokenType: 'Bearer',
      expiresIn: 900,
      refreshTokenExpiresIn: 2592000,
      user: {
        id: 'user-1',
        email: 'old@example.com',
        role: 'FREELANCER',
      },
    });

    expect(result.refreshToken).toEqual(expect.any(String));

    expect(securityEventsMock.logEvent).toHaveBeenCalledWith(
      'user-1',
      'LOGIN_SUCCESS',
    );
  });

  it('should reject login when the email does not exist', async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);

    await expect(
      service.login({
        email: 'unknown@example.com',
        password: 'password',
      } as any),
    ).rejects.toThrow(UnauthorizedException);

    expect(jwtMock.signAsync).not.toHaveBeenCalled();
    expect(prismaMock.refreshToken.create).not.toHaveBeenCalled();
    expect(securityEventsMock.logEvent).not.toHaveBeenCalled();
  });

  it('should reject an incorrect password and record a failed login', async () => {
    prismaMock.user.findUnique.mockResolvedValue(user);
    vi.spyOn(service, 'verifyPassword').mockResolvedValue(false);

    await expect(
      service.login({
        email: user.email,
        password: 'wrong-password',
      } as any),
    ).rejects.toThrow(UnauthorizedException);

    expect(securityEventsMock.logEvent).toHaveBeenCalledWith(
      'user-1',
      'LOGIN_FAILED',
    );

    expect(jwtMock.signAsync).not.toHaveBeenCalled();
    expect(prismaMock.refreshToken.create).not.toHaveBeenCalled();
  });

  it('should reject inactive or unverified accounts and record a failed login', async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      ...user,
      emailVerified: false,
    });

    await expect(
      service.login({
        email: user.email,
        password: 'correct-password',
      } as any),
    ).rejects.toThrow(UnauthorizedException);

    expect(securityEventsMock.logEvent).toHaveBeenCalledWith(
      'user-1',
      'LOGIN_FAILED',
    );

    expect(jwtMock.signAsync).not.toHaveBeenCalled();
    expect(prismaMock.refreshToken.create).not.toHaveBeenCalled();
  });

  // =====================================================
  // REFRESH TOKEN
  // =====================================================

  it('should rotate a valid refresh token and issue a new access token', async () => {
    const rawToken = 'a'.repeat(64);
    const tokenHash = createHash('sha256').update(rawToken).digest('hex');

    prismaMock.refreshToken.findUnique.mockResolvedValue({
      id: 'refresh-1',
      tokenHash,
      userId: 'user-1',
      familyId: 'family-1',
      revokedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
    });

    const tx = {
      refreshToken: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        create: vi.fn().mockResolvedValue({ id: 'refresh-2' }),
      },
      user: {
        findUnique: vi.fn().mockResolvedValue(user),
      },
    };

    prismaMock.$transaction.mockImplementation(async (callback: any) =>
      callback(tx),
    );

    const result = await service.refresh({
      refreshToken: rawToken,
    } as any);

    expect(tx.refreshToken.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'refresh-1',
        revokedAt: null,
        expiresAt: { gt: expect.any(Date) },
      },
      data: { revokedAt: expect.any(Date) },
    });

    expect(tx.refreshToken.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 'user-1',
        familyId: 'family-1',
        tokenHash: expect.any(String),
        expiresAt: expect.any(Date),
      }),
    });

    expect(result).toMatchObject({
      message: 'Access token refreshed successfully.',
      accessToken: 'test-access-token',
      tokenType: 'Bearer',
      expiresIn: 900,
      refreshTokenExpiresIn: 2592000,
    });

    expect(result.refreshToken).toEqual(expect.any(String));

    expect(tx.refreshToken.create.mock.calls[0][0].data.tokenHash).toBe(
      createHash('sha256').update(result.refreshToken).digest('hex'),
    );

    expect(jwtMock.signAsync).toHaveBeenCalledWith({
      sub: 'user-1',
      email: user.email,
      role: user.role,
    });
  });

  it('should reject an unknown refresh token', async () => {
    prismaMock.refreshToken.findUnique.mockResolvedValue(null);

    await expect(
      service.refresh({ refreshToken: 'unknown-token' } as any),
    ).rejects.toThrow(UnauthorizedException);

    expect(prismaMock.$transaction).not.toHaveBeenCalled();
    expect(jwtMock.signAsync).not.toHaveBeenCalled();
  });

  it('should reject an expired refresh token', async () => {
    prismaMock.refreshToken.findUnique.mockResolvedValue({
      id: 'refresh-expired',
      userId: 'user-1',
      familyId: 'family-1',
      revokedAt: null,
      expiresAt: new Date(Date.now() - 60_000),
    });

    await expect(
      service.refresh({ refreshToken: 'expired-token' } as any),
    ).rejects.toThrow('Refresh token has expired.');

    expect(prismaMock.$transaction).not.toHaveBeenCalled();
    expect(jwtMock.signAsync).not.toHaveBeenCalled();
  });

  it('should revoke the token family when a refresh token is reused', async () => {
    const rawToken = 'b'.repeat(64);

    prismaMock.refreshToken.findUnique.mockResolvedValue({
      id: 'refresh-reused',
      userId: 'user-1',
      familyId: 'family-1',
      revokedAt: new Date(Date.now() - 10_000),
      expiresAt: new Date(Date.now() + 60_000),
    });

    const tx = {
      refreshToken: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
    };

    prismaMock.$transaction.mockImplementation(async (callback: any) =>
      callback(tx),
    );

    await expect(
      service.refresh({ refreshToken: rawToken } as any),
    ).rejects.toThrow('Refresh token reuse detected.');

    expect(tx.refreshToken.updateMany).toHaveBeenCalledWith({
      where: {
        familyId: 'family-1',
        revokedAt: null,
      },
      data: { revokedAt: expect.any(Date) },
    });

    expect(jwtMock.signAsync).not.toHaveBeenCalled();
  });

  it('should revoke the token family when the account is inactive', async () => {
    prismaMock.refreshToken.findUnique.mockResolvedValue({
      id: 'refresh-1',
      userId: 'user-1',
      familyId: 'family-1',
      revokedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
    });

    const tx = {
      refreshToken: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      user: {
        findUnique: vi.fn().mockResolvedValue({
          ...user,
          status: 'SUSPENDED',
        }),
      },
    };

    prismaMock.$transaction.mockImplementation(async (callback: any) =>
      callback(tx),
    );

    await expect(
      service.refresh({ refreshToken: 'inactive-account-token' } as any),
    ).rejects.toThrow('Your account is inactive.');

    expect(tx.refreshToken.updateMany).toHaveBeenCalledTimes(2);
    expect(jwtMock.signAsync).not.toHaveBeenCalled();
  });

  it('should revoke the token family when another request consumes the token first', async () => {
    prismaMock.refreshToken.findUnique.mockResolvedValue({
      id: 'refresh-race',
      userId: 'user-1',
      familyId: 'family-1',
      revokedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
    });

    const tx = {
      refreshToken: {
        updateMany: vi
          .fn()
          .mockResolvedValueOnce({ count: 0 })
          .mockResolvedValueOnce({ count: 1 }),
      },
    };

    prismaMock.$transaction.mockImplementation(async (callback: any) =>
      callback(tx),
    );

    await expect(
      service.refresh({ refreshToken: 'concurrently-consumed-token' } as any),
    ).rejects.toThrow('Refresh token reuse detected.');

    expect(tx.refreshToken.updateMany).toHaveBeenCalledTimes(2);
    expect(jwtMock.signAsync).not.toHaveBeenCalled();
  });

  it('should log out successfully and revoke the refresh token', async () => {
    const rawToken = 'logout-token';

    prismaMock.refreshToken.findUnique.mockResolvedValue({
      id: 'refresh-logout',
      userId: 'user-1',
      revokedAt: null,
    });
    prismaMock.refreshToken.updateMany.mockResolvedValue({ count: 1 });

    const result = await service.logout({
      refreshToken: rawToken,
    } as any);

    const tokenHash = createHash('sha256').update(rawToken).digest('hex');

    expect(prismaMock.refreshToken.findUnique).toHaveBeenCalledWith({
      where: { tokenHash },
    });
    expect(prismaMock.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { id: 'refresh-logout', revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
    expect(result).toEqual({
      message: 'You have been logged out successfully.',
    });
  });

  it('should reject logout when the refresh token does not exist', async () => {
    prismaMock.refreshToken.findUnique.mockResolvedValue(null);

    await expect(
      service.logout({ refreshToken: 'unknown-token' } as any),
    ).rejects.toThrow('Invalid or already revoked refresh token.');

    expect(prismaMock.refreshToken.updateMany).not.toHaveBeenCalled();
  });

  it('should reject logout when the refresh token is already revoked', async () => {
    prismaMock.refreshToken.findUnique.mockResolvedValue({
      id: 'refresh-revoked',
      userId: 'user-1',
      revokedAt: new Date(),
    });

    await expect(
      service.logout({ refreshToken: 'revoked-token' } as any),
    ).rejects.toThrow('Invalid or already revoked refresh token.');

    expect(prismaMock.refreshToken.updateMany).not.toHaveBeenCalled();
  });

  it('should group refresh tokens into active sessions by token family', async () => {
    const now = Date.now();
    const createdAt1 = new Date(now - 300_000);
    const createdAt2 = new Date(now - 200_000);
    const createdAt3 = new Date(now - 100_000);
    const expiry1 = new Date(now + 60_000);
    const expiry2 = new Date(now + 300_000);

    prismaMock.refreshToken.findMany.mockResolvedValue([
      {
        familyId: 'family-1',
        createdAt: createdAt1,
        expiresAt: expiry1,
        revokedAt: new Date(now - 10_000),
      },
      {
        familyId: 'family-1',
        createdAt: createdAt2,
        expiresAt: expiry2,
        revokedAt: null,
      },
      {
        familyId: 'family-2',
        createdAt: createdAt3,
        expiresAt: expiry1,
        revokedAt: new Date(),
      },
      {
        familyId: 'family-3',
        createdAt: createdAt3,
        expiresAt: expiry2,
        revokedAt: null,
      },
    ]);

    const result = await service.getActiveSessions('user-1');

    expect(result.total).toBe(2);
    expect(result.sessions).toEqual([
      {
        sessionId: 'family-1',
        createdAt: createdAt1,
        expiresAt: expiry2,
        active: true,
      },
      {
        sessionId: 'family-3',
        createdAt: createdAt3,
        expiresAt: expiry2,
        active: true,
      },
    ]);
  });

  it('should return no active sessions when all tokens are revoked or expired', async () => {
    const now = Date.now();

    prismaMock.refreshToken.findMany.mockResolvedValue([
      {
        familyId: 'family-revoked',
        createdAt: new Date(now - 300_000),
        expiresAt: new Date(now + 60_000),
        revokedAt: new Date(),
      },
      {
        familyId: 'family-expired',
        createdAt: new Date(now - 200_000),
        expiresAt: new Date(now - 60_000),
        revokedAt: null,
      },
    ]);

    const result = await service.getActiveSessions('user-1');

    expect(result.total).toBe(0);
    expect(result.sessions).toEqual([]);
  });

  it('should revoke one active login session successfully', async () => {
    prismaMock.refreshToken.updateMany.mockResolvedValue({ count: 2 });

    const result = await service.revokeSession('user-1', 'family-1');

    expect(prismaMock.refreshToken.updateMany).toHaveBeenCalledWith({
      where: {
        userId: 'user-1',
        familyId: 'family-1',
        revokedAt: null,
      },
      data: { revokedAt: expect.any(Date) },
    });

    expect(securityEventsMock.logEvent).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      message: 'Login session revoked successfully.',
    });
  });

  it('should reject revoking a missing or already revoked session', async () => {
    prismaMock.refreshToken.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service.revokeSession('user-1', 'missing-family'),
    ).rejects.toThrow('Session not found or already revoked.');

    expect(securityEventsMock.logEvent).not.toHaveBeenCalled();
  });

  it('should revoke all active login sessions successfully', async () => {
    prismaMock.refreshToken.updateMany.mockResolvedValue({ count: 3 });

    const result = await service.revokeAllSessions('user-1');

    expect(prismaMock.refreshToken.updateMany).toHaveBeenCalledWith({
      where: {
        userId: 'user-1',
        revokedAt: null,
      },
      data: { revokedAt: expect.any(Date) },
    });

    expect(securityEventsMock.logEvent).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      message: 'All login sessions have been revoked.',
      sessionsRevoked: 3,
    });
  });

  it('should not record a security event when no sessions are revoked', async () => {
    prismaMock.refreshToken.updateMany.mockResolvedValue({ count: 0 });

    const result = await service.revokeAllSessions('user-1');

    expect(securityEventsMock.logEvent).not.toHaveBeenCalled();
    expect(result).toEqual({
      message: 'All login sessions have been revoked.',
      sessionsRevoked: 0,
    });
  });});

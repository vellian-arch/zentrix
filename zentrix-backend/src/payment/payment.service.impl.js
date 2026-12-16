var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function")
        r = Reflect.decorate(decorators, target, key, desc);
    else
        for (var i = decorators.length - 1; i >= 0; i--)
            if (d = decorators[i])
                r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function")
        return Reflect.metadata(k, v);
};
import { Injectable, ForbiddenException, NotFoundException, ConflictException, InternalServerErrorException, BadRequestException, } from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import Stripe from 'stripe';
import { PaymentAgreementStatus, PaymentInstallmentStatus, PaymentProvider, PaymentRefundStatus, PaymentStage, PaymentTransactionStatus, OrganizationMemberRole, OrganizationMemberStatus, UserRole, } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
class PaymentService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    
async confirmAgreement(userId, role, agreementId) {
    const agreement = await this.prisma.paymentAgreement.findUnique({
        where: { id: agreementId },
    });

    if (!agreement) {
        throw new NotFoundException('Payment agreement not found.');
    }

    if (agreement.status !== PaymentAgreementStatus.DRAFT) {
        throw new ConflictException('Only draft payment agreements can be confirmed.');
    }

    const now = new Date();
    let confirmationData;
    let clientConfirmation = false;

    if (role === UserRole.COMPANY) {
        if (!agreement.organizationId) {
            throw new ForbiddenException('This agreement does not belong to an organization.');
        }

        const membership = await this.prisma.organizationMember.findFirst({
            where: {
                userId,
                organizationId: agreement.organizationId,
                status: OrganizationMemberStatus.ACTIVE,
                role: {
                    in: [
                        OrganizationMemberRole.OWNER,
                        OrganizationMemberRole.ADMIN,
                    ],
                },
            },
        });

        if (!membership) {
            throw new ForbiddenException(
                'Only organization owners and administrators can confirm payment agreements.',
            );
        }

        clientConfirmation = true;
    } else if (role === UserRole.INDIVIDUAL_CLIENT) {
        if (agreement.individualClientId !== userId) {
            throw new ForbiddenException(
                'You are not the individual client assigned to this agreement.',
            );
        }

        clientConfirmation = true;
    } else if (role === UserRole.FREELANCER) {
        if (agreement.freelancerId !== userId) {
            throw new ForbiddenException(
                'You are not the freelancer assigned to this agreement.',
            );
        }
    } else {
        throw new ForbiddenException(
            'Only the owning client and assigned freelancer can confirm payment agreements.',
        );
    }

    if (clientConfirmation) {
        if (agreement.companyConfirmedAt) {
            throw new ConflictException('The client has already confirmed this agreement.');
        }
        confirmationData = { companyConfirmedAt: now };
    } else {
        if (agreement.freelancerConfirmedAt) {
            throw new ConflictException('You have already confirmed this agreement.');
        }
        confirmationData = { freelancerConfirmedAt: now };
    }

    const result = await this.prisma.$transaction(async (tx) => {
        const update = await tx.paymentAgreement.updateMany({
            where: {
                id: agreementId,
                status: PaymentAgreementStatus.DRAFT,
                ...(clientConfirmation
                    ? { companyConfirmedAt: null }
                    : { freelancerConfirmedAt: null }),
            },
            data: confirmationData,
        });

        if (update.count !== 1) {
            throw new ConflictException(
                'The agreement changed while you were confirming it. Refresh and try again.',
            );
        }

        const current = await tx.paymentAgreement.findUnique({
            where: { id: agreementId },
        });

        if (!current) {
            throw new NotFoundException('Payment agreement not found.');
        }

        const bothConfirmed =
            current.companyConfirmedAt !== null &&
            current.freelancerConfirmedAt !== null;

        if (bothConfirmed) {
            const delivery = await tx.projectDelivery.findUnique({
                where: { agreementId },
            });

            if (
                !delivery?.agreedDeadline ||
                !delivery.companyDeadlineConfirmedAt ||
                !delivery.freelancerDeadlineConfirmedAt
            ) {
                throw new ConflictException(
                    'Both parties must agree on the project deadline before the payment agreement can become active.',
                );
            }

            const deliveryUpdate = await tx.projectDelivery.updateMany({
                where: {
                    agreementId,
                    status: 'WAITING_FOR_CONFIRMATION',
                },
                data: {
                    status: 'WAITING_FOR_UPFRONT_PAYMENT',
                },
            });

            if (deliveryUpdate.count !== 1) {
                throw new ConflictException(
                    'The project delivery could not be activated. Refresh and try again.',
                );
            }

            return tx.paymentAgreement.update({
                where: { id: agreementId },
                data: {
                    status: PaymentAgreementStatus.ACTIVE,
                    agreedAt: now,
                },
                include: {
                    installments: true,
                    projectDelivery: true,
                },
            });
        }

        return tx.paymentAgreement.findUnique({
            where: { id: agreementId },
            include: { installments: true },
        });
    });

    if (!result) {
        throw new NotFoundException('Payment agreement could not be retrieved.');
    }

    return {
        message: result.status === PaymentAgreementStatus.ACTIVE
            ? 'Both parties have confirmed. The payment agreement is now active.'
            : 'Your confirmation has been recorded. The other party must confirm before the agreement becomes active.',
        agreement: result,
    };
}
    async getAgreement(userId, role, agreementId) {
        const agreement = await this.prisma.paymentAgreement.findUnique({
            where: { id: agreementId },
            include: {
                organization: {
                    select: {
                        id: true,
                        name: true,
                    },
                },
                freelancer: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                    },
                },
                installments: {
                    orderBy: { stage: 'asc' },
                },
            },
        });
        if (!agreement) {
            throw new NotFoundException('Payment agreement not found.');
        }
        if (role === UserRole.FREELANCER) {
            if (agreement.freelancerId !== userId) {
                throw new ForbiddenException('You cannot access this payment agreement.');
            }
        }
        else if (role === UserRole.COMPANY) {
            const membership = await this.prisma.organizationMember.findFirst({
                where: {
                    userId,
                    organizationId: agreement.organizationId,
                    status: OrganizationMemberStatus.ACTIVE,
                    role: {
                        in: [
                            OrganizationMemberRole.OWNER,
                            OrganizationMemberRole.ADMIN,
                            OrganizationMemberRole.MANAGER,
                        ],
                    },
                },
            });
            if (!membership) {
                throw new ForbiddenException('You cannot access this payment agreement.');
            }
                }
        else if (role === UserRole.INDIVIDUAL_CLIENT) {
            if (agreement.individualClientId !== userId) {
                throw new ForbiddenException('You cannot access this payment agreement.');
            }
        }
        else {
            throw new ForbiddenException('You cannot access this payment agreement.');
        }
        return agreement;
    }
    async assertPaymentClient(userId, role, agreement) {
        if (role === UserRole.INDIVIDUAL_CLIENT && agreement.individualClientId === userId) {
            return;
        }
        if (role === UserRole.COMPANY && agreement.organizationId) {
            const membership = await this.prisma.organizationMember.findFirst({
                where: {
                    userId,
                    organizationId: agreement.organizationId,
                    status: OrganizationMemberStatus.ACTIVE,
                    role: { in: [OrganizationMemberRole.OWNER, OrganizationMemberRole.ADMIN] },
                },
            });
            if (membership) return;
        }
        throw new ForbiddenException('Only the client who owns this agreement can make its payments.');
    }
    async initializeUpfrontPayment(userId, role, agreementId, dto) {
        if (role !== UserRole.COMPANY && role !== UserRole.INDIVIDUAL_CLIENT) {
            throw new ForbiddenException('Only the hiring client can initialize the upfront payment.');
        }
        const agreement = await this.prisma.paymentAgreement.findUnique({
            where: { id: agreementId },
            include: {
                installments: {
                    where: { stage: PaymentStage.UPFRONT_40 },
                },
            },
        });
        if (!agreement) {
            throw new NotFoundException('Payment agreement not found.');
        }
        await this.assertPaymentClient(userId, role, agreement);
        if (agreement.status !== PaymentAgreementStatus.ACTIVE) {
            throw new ConflictException('Both parties must confirm the payment agreement before payment initialization.');
        }
        const installment = agreement.installments[0];
        if (!installment) {
            throw new NotFoundException('The upfront payment installment was not found.');
        }
        if (dto.provider === PaymentProvider.MANUAL) {
            throw new ConflictException('Manual payment initialization is not supported by this endpoint.');
        }
        if (dto.provider !== PaymentProvider.STRIPE &&
            dto.provider !== PaymentProvider.PAYPAL) {
            throw new BadRequestException('Only Stripe and PayPal are currently supported.');
        }
        if (installment.status !== PaymentInstallmentStatus.PENDING) {
            throw new ConflictException('The upfront installment is not available for initialization.');
        }
        const amount = Number(installment.amount);
        if (!Number.isFinite(amount) || amount <= 0) {
            throw new BadRequestException('The installment amount is invalid.');
        }
        const currency = installment.currency.toLowerCase();
        let transaction = await this.prisma.paymentTransaction.findUnique({
            where: { idempotencyKey: dto.idempotencyKey },
        });
        if (transaction) {
            if (transaction.installmentId !== installment.id ||
                transaction.provider !== dto.provider) {
                throw new ConflictException('This idempotency key has already been used for a different payment.');
            }
            const savedResponse = transaction.responseData;
            if (savedResponse?.checkoutUrl) {
                return {
                    message: 'This payment initialization was already received.',
                    transaction,
                    checkoutUrl: savedResponse.checkoutUrl,
                    paymentRequestSent: true,
                };
            }
            if (transaction.status === PaymentTransactionStatus.SUCCEEDED ||
                transaction.status === PaymentTransactionStatus.CANCELLED ||
                transaction.status === PaymentTransactionStatus.REFUNDED) {
                throw new ConflictException('This payment transaction can no longer be initialized.');
            }
            if (transaction.status === PaymentTransactionStatus.PENDING &&
                !transaction.providerReference) {
                throw new ConflictException('This transaction is awaiting provider reconciliation. Please try again shortly.');
            }
        }
        else {
            const activeTransaction = await this.prisma.paymentTransaction.findFirst({
                where: {
                    installmentId: installment.id,
                    status: {
                        in: [
                            PaymentTransactionStatus.INITIATED,
                            PaymentTransactionStatus.PENDING,
                        ],
                    },
                },
            });
            if (activeTransaction) {
                throw new ConflictException('An active payment transaction already exists for this installment.');
            }
            try {
                transaction = await this.prisma.paymentTransaction.create({
                    data: {
                        installmentId: installment.id,
                        provider: dto.provider,
                        status: PaymentTransactionStatus.INITIATED,
                        amount: installment.amount,
                        currency: installment.currency,
                        idempotencyKey: dto.idempotencyKey,
                        requestData: {
                            agreementId,
                            installmentId: installment.id,
                            provider: dto.provider,
                        },
                    },
                });
            }
            catch (error) {
                const duplicate = await this.prisma.paymentTransaction.findUnique({
                    where: { idempotencyKey: dto.idempotencyKey },
                });
                if (!duplicate) {
                    throw error;
                }
                if (duplicate.installmentId !== installment.id ||
                    duplicate.provider !== dto.provider) {
                    throw new ConflictException('This idempotency key has already been used for a different payment.');
                }
                transaction = duplicate;
            }
        }
        const existingResponse = transaction.responseData;
        if (existingResponse?.checkoutUrl) {
            return {
                message: 'This payment initialization was already received.',
                transaction,
                checkoutUrl: existingResponse.checkoutUrl,
                paymentRequestSent: true,
            };
        }
        try {
            const checkout = dto.provider === PaymentProvider.STRIPE
                ? await this.createStripeCheckout(transaction.id, agreementId, installment.id, amount, currency, dto.idempotencyKey)
                : await this.createPayPalOrder(transaction.id, agreementId, installment.id, amount, currency, dto.idempotencyKey);
            const updatedTransaction = await this.prisma.paymentTransaction.update({
                where: { id: transaction.id },
                data: {
                    status: PaymentTransactionStatus.PENDING,
                    providerReference: checkout.providerReference,
                    failureCode: null,
                    failureMessage: null,
                    completedAt: null,
                    responseData: {
                        checkoutUrl: checkout.checkoutUrl,
                        providerStatus: checkout.providerStatus,
                    },
                },
            });
            return {
                message: 'Your upfront payment checkout has been created.',
                transaction: updatedTransaction,
                checkoutUrl: checkout.checkoutUrl,
                paymentRequestSent: true,
            };
        }
        catch (error) {
            await this.prisma.paymentTransaction.updateMany({
                where: {
                    id: transaction.id,
                    status: {
                        in: [
                            PaymentTransactionStatus.INITIATED,
                            PaymentTransactionStatus.PENDING,
                        ],
                    },
                },
                data: {
                    status: PaymentTransactionStatus.FAILED,
                    failureCode: 'CHECKOUT_INITIALIZATION_FAILED',
                    failureMessage: error instanceof Error
                        ? error.message.substring(0, 500)
                        : 'Payment provider initialization failed.',
                    completedAt: new Date(),
                },
            });
            if (error instanceof BadRequestException ||
                error instanceof ConflictException ||
                error instanceof ForbiddenException ||
                error instanceof NotFoundException) {
                throw error;
            }
            throw new InternalServerErrorException('Unable to initialize checkout. You may retry using the same idempotency key.');
        }
    }
    async initializeCompletionPayment(userId, role, agreementId, dto) {
        if (role !== UserRole.COMPANY && role !== UserRole.INDIVIDUAL_CLIENT) {
            throw new ForbiddenException('Only the hiring client can initialize the completion payment.');
        }
        const agreement = await this.prisma.paymentAgreement.findUnique({
            where: { id: agreementId },
            include: {
                installments: {
                    where: { stage: PaymentStage.COMPLETION_60 },
                },
                projectDelivery: true,
            },
        });
        if (!agreement) {
            throw new NotFoundException('Payment agreement not found.');
        }
        if (agreement.projectDelivery?.status !== 'APPROVED') {
            throw new ConflictException('The project delivery must be approved before completion payment can be initialized.');
        }
        await this.assertPaymentClient(userId, role, agreement);
        if (agreement.status !== PaymentAgreementStatus.ACTIVE) {
            throw new ConflictException('Both parties must confirm the payment agreement before payment initialization.');
        }
        const installment = agreement.installments[0];
        if (!installment) {
            throw new NotFoundException('The completion payment installment was not found.');
        }
        if (dto.provider === PaymentProvider.MANUAL) {
            throw new ConflictException('Manual payment initialization is not supported by this endpoint.');
        }
        if (dto.provider !== PaymentProvider.STRIPE &&
            dto.provider !== PaymentProvider.PAYPAL) {
            throw new BadRequestException('Only Stripe and PayPal are currently supported.');
        }
        if (installment.status !== PaymentInstallmentStatus.PENDING) {
            throw new ConflictException('The completion installment is not available for initialization.');
        }
        const amount = Number(installment.amount);
        if (!Number.isFinite(amount) || amount <= 0) {
            throw new BadRequestException('The installment amount is invalid.');
        }
        const currency = installment.currency.toLowerCase();
        let transaction = await this.prisma.paymentTransaction.findUnique({
            where: { idempotencyKey: dto.idempotencyKey },
        });
        if (transaction) {
            if (transaction.installmentId !== installment.id ||
                transaction.provider !== dto.provider) {
                throw new ConflictException('This idempotency key has already been used for a different payment.');
            }
            const savedResponse = transaction.responseData;
            if (savedResponse?.checkoutUrl) {
                return {
                    message: 'This payment initialization was already received.',
                    transaction,
                    checkoutUrl: savedResponse.checkoutUrl,
                    paymentRequestSent: true,
                };
            }
            if (transaction.status === PaymentTransactionStatus.SUCCEEDED ||
                transaction.status === PaymentTransactionStatus.CANCELLED ||
                transaction.status === PaymentTransactionStatus.REFUNDED) {
                throw new ConflictException('This payment transaction can no longer be initialized.');
            }
            if (transaction.status === PaymentTransactionStatus.PENDING &&
                !transaction.providerReference) {
                throw new ConflictException('This transaction is awaiting provider reconciliation. Please try again shortly.');
            }
        }
        else {
            const activeTransaction = await this.prisma.paymentTransaction.findFirst({
                where: {
                    installmentId: installment.id,
                    status: {
                        in: [
                            PaymentTransactionStatus.INITIATED,
                            PaymentTransactionStatus.PENDING,
                        ],
                    },
                },
            });
            if (activeTransaction) {
                throw new ConflictException('An active payment transaction already exists for this installment.');
            }
            try {
                transaction = await this.prisma.paymentTransaction.create({
                    data: {
                        installmentId: installment.id,
                        provider: dto.provider,
                        status: PaymentTransactionStatus.INITIATED,
                        amount: installment.amount,
                        currency: installment.currency,
                        idempotencyKey: dto.idempotencyKey,
                        requestData: {
                            agreementId,
                            installmentId: installment.id,
                            provider: dto.provider,
                        },
                    },
                });
            }
            catch (error) {
                const duplicate = await this.prisma.paymentTransaction.findUnique({
                    where: { idempotencyKey: dto.idempotencyKey },
                });
                if (!duplicate) {
                    throw error;
                }
                if (duplicate.installmentId !== installment.id ||
                    duplicate.provider !== dto.provider) {
                    throw new ConflictException('This idempotency key has already been used for a different payment.');
                }
                transaction = duplicate;
            }
        }
        const existingResponse = transaction.responseData;
        if (existingResponse?.checkoutUrl) {
            return {
                message: 'This payment initialization was already received.',
                transaction,
                checkoutUrl: existingResponse.checkoutUrl,
                paymentRequestSent: true,
            };
        }
        try {
            const checkout = dto.provider === PaymentProvider.STRIPE
                ? await this.createStripeCheckout(transaction.id, agreementId, installment.id, amount, currency, dto.idempotencyKey)
                : await this.createPayPalOrder(transaction.id, agreementId, installment.id, amount, currency, dto.idempotencyKey);
            const updatedTransaction = await this.prisma.paymentTransaction.update({
                where: { id: transaction.id },
                data: {
                    status: PaymentTransactionStatus.PENDING,
                    providerReference: checkout.providerReference,
                    failureCode: null,
                    failureMessage: null,
                    completedAt: null,
                    responseData: {
                        checkoutUrl: checkout.checkoutUrl,
                        providerStatus: checkout.providerStatus,
                    },
                },
            });
            return {
                message: 'Your completion payment checkout has been created.',
                transaction: updatedTransaction,
                checkoutUrl: checkout.checkoutUrl,
                paymentRequestSent: true,
            };
        }
        catch (error) {
            await this.prisma.paymentTransaction.updateMany({
                where: {
                    id: transaction.id,
                    status: {
                        in: [
                            PaymentTransactionStatus.INITIATED,
                            PaymentTransactionStatus.PENDING,
                        ],
                    },
                },
                data: {
                    status: PaymentTransactionStatus.FAILED,
                    failureCode: 'CHECKOUT_INITIALIZATION_FAILED',
                    failureMessage: error instanceof Error
                        ? error.message.substring(0, 500)
                        : 'Payment provider initialization failed.',
                    completedAt: new Date(),
                },
            });
            if (error instanceof BadRequestException ||
                error instanceof ConflictException ||
                error instanceof ForbiddenException ||
                error instanceof NotFoundException) {
                throw error;
            }
            throw new InternalServerErrorException('Unable to initialize checkout. You may retry using the same idempotency key.');
        }
    }
    async capturePayPalOrder(userId, role, transactionId) {
        if (role !== UserRole.COMPANY && role !== UserRole.INDIVIDUAL_CLIENT) {
            throw new ForbiddenException('Only client accounts can capture project payments.');
        }
        const transaction = await this.prisma.paymentTransaction.findUnique({
            where: { id: transactionId },
            include: {
                installment: {
                    include: {
                        agreement: true,
                    },
                },
            },
        });
        if (!transaction) {
            throw new NotFoundException('Payment transaction not found.');
        }
        if (transaction.provider !== PaymentProvider.PAYPAL) {
            throw new BadRequestException('This transaction does not use PayPal.');
        }
        const agreement = transaction.installment.agreement;
        await this.assertPaymentClient(userId, role, agreement);
        if (transaction.status === PaymentTransactionStatus.SUCCEEDED) {
            return {
                message: 'This PayPal payment has already been captured.',
                transaction,
                alreadyCaptured: true,
            };
        }
        if (transaction.installment.status !==
            PaymentInstallmentStatus.PENDING) {
            throw new ConflictException('This installment is not awaiting payment.');
        }
        const orderId = transaction.providerReference;
        if (!orderId) {
            throw new ConflictException('The PayPal order reference is missing.');
        }
        let lock = await this.prisma.paymentTransaction.updateMany({
            where: {
                id: transaction.id,
                status: PaymentTransactionStatus.PENDING,
            },
            data: {
                status: PaymentTransactionStatus.INITIATED,
            },
        });
        if (lock.count !== 1) {
            const current = await this.prisma.paymentTransaction.findUnique({
                where: { id: transaction.id },
            });
            if (current?.status === PaymentTransactionStatus.SUCCEEDED) {
                return {
                    message: 'This PayPal payment has already been captured.',
                    transaction: current,
                    alreadyCaptured: true,
                };
            }
            const staleBefore = new Date(Date.now() - 5 * 60 * 1000);
            if (current?.status === PaymentTransactionStatus.INITIATED &&
                current.providerReference &&
                current.updatedAt < staleBefore) {
                lock = await this.prisma.paymentTransaction.updateMany({
                    where: {
                        id: transaction.id,
                        status: PaymentTransactionStatus.INITIATED,
                        updatedAt: { lt: staleBefore },
                    },
                    data: {
                        status: PaymentTransactionStatus.INITIATED,
                    },
                });
            }
        }
        if (lock.count !== 1) {
            throw new ConflictException('A PayPal capture is already being processed for this transaction. Please wait and refresh.');
        }
        try {
            const clientId = process.env.PAYPAL_CLIENT_ID;
            const clientSecret = process.env.PAYPAL_CLIENT_SECRET;
            if (!clientId || !clientSecret) {
                throw new InternalServerErrorException('PayPal credentials are not configured.');
            }
            const environment = process.env.PAYPAL_ENVIRONMENT?.toLowerCase() || 'sandbox';
            if (environment !== 'sandbox' && environment !== 'live') {
                throw new InternalServerErrorException('PAYPAL_ENVIRONMENT must be sandbox or live.');
            }
            const baseUrl = environment === 'live'
                ? 'https://api-m.paypal.com'
                : 'https://api-m.sandbox.paypal.com';
            const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
            const tokenResponse = await fetch(`${baseUrl}/v1/oauth2/token`, {
                method: 'POST',
                headers: {
                    Authorization: `Basic ${credentials}`,
                    'Content-Type': 'application/x-www-form-urlencoded',
                },
                body: 'grant_type=client_credentials',
            });
            if (!tokenResponse.ok) {
                throw new InternalServerErrorException('Unable to authenticate with PayPal.');
            }
            const tokenData = (await tokenResponse.json());
            if (!tokenData.access_token) {
                throw new InternalServerErrorException('PayPal authentication did not return an access token.');
            }
            const orderResponse = await fetch(`${baseUrl}/v2/checkout/orders/${encodeURIComponent(orderId)}`, {
                headers: {
                    Authorization: `Bearer ${tokenData.access_token}`,
                    'Content-Type': 'application/json',
                },
            });
            if (!orderResponse.ok) {
                throw new ConflictException('Unable to retrieve the PayPal order. Please check its status.');
            }
            let order = (await orderResponse.json());
            if (order.id !== orderId) {
                throw new ConflictException('The PayPal order reference does not match this transaction.');
            }
            const purchaseUnit = order.purchase_units?.[0];
            if (purchaseUnit?.custom_id !== transaction.id ||
                purchaseUnit?.invoice_id !== transaction.id) {
                throw new ConflictException('The PayPal order does not belong to this transaction.');
            }
            const expectedAmount = this.formatAmount(Number(transaction.installment.amount), transaction.installment.currency);
            const expectedCurrency = transaction.installment.currency.toUpperCase();
            if (purchaseUnit.amount?.value !== expectedAmount ||
                purchaseUnit.amount?.currency_code !== expectedCurrency) {
                throw new ConflictException('The PayPal order amount or currency does not match the installment.');
            }
            if (order.status === 'APPROVED') {
                const captureResponse = await fetch(`${baseUrl}/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`, {
                    method: 'POST',
                    headers: {
                        Authorization: `Bearer ${tokenData.access_token}`,
                        'Content-Type': 'application/json',
                        Prefer: 'return=representation',
                    },
                    body: '{}',
                });
                if (!captureResponse.ok) {
                    throw new ConflictException('PayPal could not capture this order. Please check the PayPal order status before retrying.');
                }
                order = (await captureResponse.json());
            }
            else if (order.status !== 'COMPLETED') {
                throw new ConflictException('The PayPal order has not been approved or completed.');
            }
            const capture = order.purchase_units?.[0]?.payments?.captures?.find((item) => item.status === 'COMPLETED');
            if (order.status !== 'COMPLETED' ||
                !capture?.id ||
                capture.amount?.value !== expectedAmount ||
                capture.amount?.currency_code !== expectedCurrency) {
                throw new ConflictException('PayPal has not confirmed a completed capture for the expected amount.');
            }
            const now = new Date();
            const result = await this.prisma.$transaction(async (tx) => {
                const current = await tx.paymentTransaction.findUnique({
                    where: { id: transaction.id },
                });
                if (!current) {
                    throw new NotFoundException('Payment transaction not found.');
                }
                if (current.status === PaymentTransactionStatus.SUCCEEDED) {
                    const existingInstallment = await tx.paymentInstallment.findUnique({
                        where: { id: transaction.installmentId },
                    });
                    return {
                        transaction: current,
                        installment: existingInstallment,
                        alreadyCaptured: true,
                    };
                }
                const updated = await tx.paymentTransaction.updateMany({
                    where: {
                        id: transaction.id,
                        status: PaymentTransactionStatus.INITIATED,
                    },
                    data: {
                        status: PaymentTransactionStatus.SUCCEEDED,
                        completedAt: now,
                        failureCode: null,
                        failureMessage: null,
                        responseData: {
                            paypalOrderId: orderId,
                            paypalCaptureId: capture.id,
                            providerStatus: order.status,
                            capturedAmount: capture.amount?.value,
                            currencyCode: capture.amount?.currency_code,
                        },
                    },
                });
                if (updated.count !== 1) {
                    const latest = await tx.paymentTransaction.findUnique({
                        where: { id: transaction.id },
                    });
                    if (latest?.status === PaymentTransactionStatus.SUCCEEDED) {
                        const existingInstallment = await tx.paymentInstallment.findUnique({
                            where: { id: transaction.installmentId },
                        });
                        return {
                            transaction: latest,
                            installment: existingInstallment,
                            alreadyCaptured: true,
                        };
                    }
                    throw new ConflictException('The payment transaction changed during capture. Please refresh its status.');
                }
                const updatedTransaction = await tx.paymentTransaction.findUniqueOrThrow({
                    where: { id: transaction.id },
                });
                const updatedInstallment = await tx.paymentInstallment.updateMany({
                    where: {
                        id: transaction.installmentId,
                        status: PaymentInstallmentStatus.PENDING,
                    },
                    data: {
                        status: PaymentInstallmentStatus.HELD,
                        paidAt: now,
                    },
                });
                if (updatedInstallment.count !== 1) {
                    throw new ConflictException('The payment was captured, but the installment status changed. Reconciliation is required.');
                }
                const installment = await tx.paymentInstallment.findUniqueOrThrow({
                    where: { id: transaction.installmentId },
                });
                if (installment.stage === PaymentStage.UPFRONT_40) {
                    const deliveryUpdate = await tx.projectDelivery.updateMany({
                        where: {
                            agreementId: installment.agreementId,
                            status: 'WAITING_FOR_UPFRONT_PAYMENT',
                        },
                        data: {
                            status: 'IN_PROGRESS',
                            startedAt: now,
                        },
                    });
                    if (deliveryUpdate.count !== 1) {
                        const delivery = await tx.projectDelivery.findUnique({
                            where: {
                                agreementId: installment.agreementId,
                            },
                            select: {
                                status: true,
                            },
                        });
                        if (delivery?.status !== 'IN_PROGRESS') {
                            throw new ConflictException('The upfront payment was captured, but project delivery could not be started.');
                        }
                    }
                }
                return {
                    transaction: updatedTransaction,
                    installment,
                    alreadyCaptured: false,
                };
            });
            return {
                message: result.alreadyCaptured
                    ? 'This PayPal payment has already been captured.'
                    : 'PayPal upfront payment successfully captured.',
                transaction: result.transaction,
                installment: result.installment,
                alreadyCaptured: result.alreadyCaptured,
            };
        }
        catch (error) {
            await this.prisma.paymentTransaction.updateMany({
                where: {
                    id: transaction.id,
                    status: PaymentTransactionStatus.INITIATED,
                },
                data: {
                    status: PaymentTransactionStatus.PENDING,
                },
            });
            throw error;
        }
    }
    async getMyTransactions(userId, role, pageInput, limitInput) {
        const parsedPage = Number(pageInput ?? 1);
        const parsedLimit = Number(limitInput ?? 20);
        const page = Number.isInteger(parsedPage) && parsedPage > 0
            ? Math.min(parsedPage, 1000000)
            : 1;
        const limit = Number.isInteger(parsedLimit) && parsedLimit > 0
            ? Math.min(parsedLimit, 100)
            : 20;
        let where;
        if (role === UserRole.FREELANCER) {
            where = {
                installment: {
                    agreement: {
                        freelancerId: userId,
                    },
                },
            };
        }
        else if (role === UserRole.COMPANY) {
            const memberships = await this.prisma.organizationMember.findMany({
                where: {
                    userId,
                    status: OrganizationMemberStatus.ACTIVE,
                    role: {
                        in: [
                            OrganizationMemberRole.OWNER,
                            OrganizationMemberRole.ADMIN,
                        ],
                    },
                },
                select: {
                    organizationId: true,
                },
            });
            const organizationIds = memberships.map((membership) => membership.organizationId);
            if (organizationIds.length === 0) {
                return {
                    data: [],
                    pagination: {
                        page,
                        limit,
                        total: 0,
                        totalPages: 0,
                    },
                };
            }
            where = {
                installment: {
                    agreement: {
                        organizationId: {
                            in: organizationIds,
                        },
                    },
                },
            };
        }
        else {
            throw new ForbiddenException('You are not allowed to access payment transactions.');
        }
        const [transactions, total] = await this.prisma.$transaction([
            this.prisma.paymentTransaction.findMany({
                where,
                orderBy: {
                    createdAt: 'desc',
                },
                skip: (page - 1) * limit,
                take: limit,
                select: {
                    id: true,
                    provider: true,
                    status: true,
                    amount: true,
                    currency: true,
                    providerReference: true,
                    failureCode: true,
                    failureMessage: true,
                    initiatedAt: true,
                    completedAt: true,
                    createdAt: true,
                    updatedAt: true,
                    installment: {
                        select: {
                            id: true,
                            stage: true,
                            status: true,
                            amount: true,
                            currency: true,
                            paidAt: true,
                            releasedAt: true,
                            agreement: {
                                select: {
                                    id: true,
                                    status: true,
                                    organization: {
                                        select: {
                                            id: true,
                                            name: true,
                                        },
                                    },
                                    freelancer: {
                                        select: {
                                            id: true,
                                            firstName: true,
                                            lastName: true,
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
            }),
            this.prisma.paymentTransaction.count({
                where,
            }),
        ]);
        return {
            data: transactions,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        };
    }
    async requestRefund(userId, role, transactionId, dto) {
        if (role !== UserRole.COMPANY) {
            throw new ForbiddenException('Only company accounts can request payment refunds.');
        }
        const transaction = await this.prisma.paymentTransaction.findUnique({
            where: { id: transactionId },
            include: {
                installment: {
                    include: {
                        agreement: true,
                    },
                },
            },
        });
        if (!transaction) {
            throw new NotFoundException('Payment transaction not found.');
        }
        const agreement = transaction.installment.agreement;
        const activeDispute = await this.prisma.paymentDispute.findFirst({
            where: {
                agreementId: agreement.id,
                status: {
                    in: ['OPEN', 'UNDER_REVIEW', 'AWAITING_RESPONSE'],
                },
            },
            select: {
                id: true,
            },
        });
        if (activeDispute) {
            throw new ConflictException('A refund cannot be initiated while this payment agreement has an active dispute.');
        }
        const membership = await this.prisma.organizationMember.findFirst({
            where: {
                userId,
                organizationId: agreement.organizationId,
                status: OrganizationMemberStatus.ACTIVE,
                role: {
                    in: [
                        OrganizationMemberRole.OWNER,
                        OrganizationMemberRole.ADMIN,
                    ],
                },
            },
            select: { id: true },
        });
        if (!membership) {
            throw new ForbiddenException('Only organization owners and administrators can request refunds.');
        }
        if (transaction.provider !== PaymentProvider.STRIPE &&
            transaction.provider !== PaymentProvider.PAYPAL) {
            throw new BadRequestException('Refunds are currently supported only for Stripe and PayPal transactions.');
        }
        if (transaction.status !== PaymentTransactionStatus.SUCCEEDED) {
            throw new ConflictException('Only successfully completed payments can be refunded.');
        }
        if (transaction.installment.status !== PaymentInstallmentStatus.HELD &&
            transaction.installment.status !== PaymentInstallmentStatus.RELEASED) {
            throw new ConflictException('This installment is not currently eligible for a refund.');
        }
        const currency = transaction.currency.toLowerCase();
        const transactionAmountMinor = this.toMinorUnits(Number(transaction.amount), currency);
        if (transactionAmountMinor <= 0) {
            throw new ConflictException('The transaction amount is invalid.');
        }
        let reservation;
        try {
            reservation = await this.prisma.$transaction(async (tx) => {
                const existingRefunds = await tx.paymentRefund.findMany({
                    where: {
                        transactionId,
                        status: {
                            in: [
                                PaymentRefundStatus.REQUESTED,
                                PaymentRefundStatus.PROCESSING,
                                PaymentRefundStatus.SUCCEEDED,
                            ],
                        },
                    },
                    select: {
                        amount: true,
                    },
                });
                const alreadyReservedMinor = existingRefunds.reduce((total, refund) => total +
                    this.toMinorUnits(Number(refund.amount), currency), 0);
                const remainingMinor = transactionAmountMinor - alreadyReservedMinor;
                if (remainingMinor <= 0) {
                    throw new ConflictException('This transaction has no remaining refundable balance.');
                }
                const requestedMinor = dto.amount === undefined
                    ? remainingMinor
                    : this.toMinorUnits(Number(dto.amount), currency);
                if (requestedMinor <= 0) {
                    throw new BadRequestException('The refund amount must be greater than zero.');
                }
                if (requestedMinor > remainingMinor) {
                    throw new BadRequestException('The requested refund exceeds the remaining refundable balance.');
                }
                const refund = await tx.paymentRefund.create({
                    data: {
                        transactionId,
                        requestedById: userId,
                        provider: transaction.provider,
                        status: PaymentRefundStatus.PROCESSING,
                        amount: this.formatAmount(requestedMinor / (10 ** this.getCurrencyExponent(currency)), currency),
                        currency: transaction.currency,
                        idempotencyKey: randomUUID(),
                        reason: dto.reason?.trim() || null,
                    },
                });
                return {
                    refund,
                    requestedMinor,
                    remainingBeforeMinor: remainingMinor,
                };
            }, {
                isolationLevel: 'Serializable',
            });
        }
        catch (error) {
            if (error?.code === 'P2034') {
                throw new ConflictException('Another refund request is being processed. Please refresh and try again.');
            }
            throw error;
        }
        const refund = reservation.refund;
        let providerRefund;
        let providerStatus;
        let providerRefundId;
        let providerResponse;
        if (transaction.provider === PaymentProvider.STRIPE) {
            const secretKey = process.env.STRIPE_SECRET_KEY;
            if (!secretKey) {
                await this.prisma.paymentRefund.updateMany({
                    where: {
                        id: refund.id,
                        status: {
                            in: [
                                PaymentRefundStatus.REQUESTED,
                                PaymentRefundStatus.PROCESSING,
                            ],
                        },
                    },
                    data: {
                        status: PaymentRefundStatus.FAILED,
                        failureCode: 'STRIPE_NOT_CONFIGURED',
                        failureMessage: 'Stripe secret key is not configured.',
                        completedAt: new Date(),
                    },
                });
                throw new InternalServerErrorException('Stripe secret key is not configured.');
            }
            const stripe = new Stripe(secretKey);
            if (!transaction.providerReference) {
                throw new ConflictException('The original Stripe checkout reference is missing. Refund reconciliation is required.');
            }
            try {
                const session = await stripe.checkout.sessions.retrieve(transaction.providerReference);
                if (session.payment_status !== 'paid') {
                    throw new ConflictException('Stripe has not confirmed that the original checkout was paid.');
                }
                const paymentIntent = typeof session.payment_intent === 'string'
                    ? session.payment_intent
                    : session.payment_intent?.id;
                if (!paymentIntent) {
                    throw new ConflictException('The original Stripe payment intent could not be located.');
                }
                providerRefund = await stripe.refunds.create({
                    payment_intent: paymentIntent,
                    amount: reservation.requestedMinor,
                    metadata: {
                        transactionId,
                        refundId: refund.id,
                    },
                }, {
                    idempotencyKey: refund.idempotencyKey,
                });
                if (providerRefund.amount !== reservation.requestedMinor ||
                    providerRefund.currency.toLowerCase() !== currency) {
                    throw new ConflictException('Stripe returned a refund with an unexpected amount or currency. Reconciliation is required.');
                }
                providerRefundId = providerRefund.id;
                providerStatus = providerRefund.status;
                providerResponse = JSON.parse(JSON.stringify(providerRefund));
            }
            catch (error) {
                if (error instanceof ConflictException ||
                    error instanceof BadRequestException) {
                    throw error;
                }
                throw new InternalServerErrorException('Stripe refund processing could not be confirmed. The refund remains reserved for reconciliation; do not submit another refund for the same amount.');
            }
        }
        else {
            const clientId = process.env.PAYPAL_CLIENT_ID;
            const clientSecret = process.env.PAYPAL_CLIENT_SECRET;
            if (!clientId || !clientSecret) {
                await this.prisma.paymentRefund.updateMany({
                    where: {
                        id: refund.id,
                        status: {
                            in: [
                                PaymentRefundStatus.REQUESTED,
                                PaymentRefundStatus.PROCESSING,
                            ],
                        },
                    },
                    data: {
                        status: PaymentRefundStatus.FAILED,
                        failureCode: 'PAYPAL_NOT_CONFIGURED',
                        failureMessage: 'PayPal credentials are not configured.',
                        completedAt: new Date(),
                    },
                });
                throw new InternalServerErrorException('PayPal credentials are not configured.');
            }
            const environment = process.env.PAYPAL_ENVIRONMENT?.toLowerCase() || 'sandbox';
            if (environment !== 'sandbox' && environment !== 'live') {
                throw new InternalServerErrorException('PAYPAL_ENVIRONMENT must be sandbox or live.');
            }
            const baseUrl = environment === 'live'
                ? 'https://api-m.paypal.com'
                : 'https://api-m.sandbox.paypal.com';
            const savedResponse = transaction.responseData;
            const captureId = savedResponse?.paypalCaptureId;
            if (!captureId) {
                throw new ConflictException('The original PayPal capture reference is missing. Refund reconciliation is required.');
            }
            try {
                const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
                const tokenResponse = await fetch(`${baseUrl}/v1/oauth2/token`, {
                    method: 'POST',
                    headers: {
                        Authorization: `Basic ${credentials}`,
                        'Content-Type': 'application/x-www-form-urlencoded',
                    },
                    body: 'grant_type=client_credentials',
                });
                if (!tokenResponse.ok) {
                    throw new InternalServerErrorException('Unable to authenticate with PayPal.');
                }
                const tokenData = await tokenResponse.json();
                if (!tokenData.access_token) {
                    throw new InternalServerErrorException('PayPal did not return an access token.');
                }
                const paypalRequestId = createHash('sha256')
                    .update(refund.idempotencyKey)
                    .digest('hex');
                const refundResponse = await fetch(`${baseUrl}/v2/payments/captures/${encodeURIComponent(captureId)}/refund`, {
                    method: 'POST',
                    headers: {
                        Authorization: `Bearer ${tokenData.access_token}`,
                        'Content-Type': 'application/json',
                        'PayPal-Request-Id': paypalRequestId,
                        Prefer: 'return=representation',
                    },
                    body: JSON.stringify({
                        amount: {
                            value: this.formatAmount(reservation.requestedMinor /
                                (10 ** this.getCurrencyExponent(currency)), currency),
                            currency_code: currency.toUpperCase(),
                        },
                        invoice_id: refund.id,
                        note_to_payer: refund.reason || 'ZENTRIX project payment refund',
                    }),
                });
                providerResponse = await refundResponse.json();
                if (!refundResponse.ok) {
                    await this.prisma.paymentRefund.updateMany({
                        where: {
                            id: refund.id,
                            status: {
                                in: [
                                    PaymentRefundStatus.REQUESTED,
                                    PaymentRefundStatus.PROCESSING,
                                ],
                            },
                        },
                        data: {
                            status: PaymentRefundStatus.FAILED,
                            failureCode: String(providerResponse.name || 'PAYPAL_REFUND_FAILED').substring(0, 100),
                            failureMessage: String(providerResponse.message ||
                                'PayPal rejected the refund request.').substring(0, 1000),
                            responseData: providerResponse,
                            completedAt: new Date(),
                        },
                    });
                    const currentRefund = await this.prisma.paymentRefund.findUnique({
                        where: { id: refund.id },
                    });
                    return {
                        message: currentRefund?.status === PaymentRefundStatus.SUCCEEDED
                            ? 'The refund was successfully processed.'
                            : 'PayPal did not accept the refund request.',
                        refund: currentRefund,
                    };
                }
                providerRefundId = providerResponse.id;
                providerStatus = providerResponse.status;
                if (!providerRefundId) {
                    throw new InternalServerErrorException('PayPal did not return a refund reference. Reconciliation is required.');
                }
                if (providerResponse.amount?.value !== undefined &&
                    this.toMinorUnits(Number(providerResponse.amount.value), currency) !== reservation.requestedMinor) {
                    throw new ConflictException('PayPal returned a refund with an unexpected amount. Reconciliation is required.');
                }
                if (providerResponse.amount?.currency_code &&
                    providerResponse.amount.currency_code.toLowerCase() !== currency) {
                    throw new ConflictException('PayPal returned a refund with an unexpected currency. Reconciliation is required.');
                }
            }
            catch (error) {
                if (error instanceof ConflictException ||
                    error instanceof BadRequestException) {
                    throw error;
                }
                throw new InternalServerErrorException('PayPal refund processing could not be confirmed. The refund remains reserved for reconciliation; do not submit another refund for the same amount.');
            }
        }
        let finalStatus;
        if (providerStatus === 'succeeded' ||
            providerStatus === 'COMPLETED') {
            finalStatus = PaymentRefundStatus.SUCCEEDED;
        }
        else if (providerStatus === 'canceled' ||
            providerStatus === 'CANCELLED') {
            finalStatus = PaymentRefundStatus.CANCELLED;
        }
        else if (providerStatus === 'failed' ||
            providerStatus === 'DENIED') {
            finalStatus = PaymentRefundStatus.FAILED;
        }
        else {
            finalStatus = PaymentRefundStatus.PROCESSING;
        }
        const updatedRefund = await this.prisma.$transaction(async (tx) => {
            const statusUpdateWhere = finalStatus === PaymentRefundStatus.SUCCEEDED
                ? {
                    id: refund.id,
                    status: {
                        in: [
                            PaymentRefundStatus.REQUESTED,
                            PaymentRefundStatus.PROCESSING,
                        ],
                    },
                }
                : {
                    id: refund.id,
                    status: {
                        in: [
                            PaymentRefundStatus.REQUESTED,
                            PaymentRefundStatus.PROCESSING,
                        ],
                    },
                };
            await tx.paymentRefund.updateMany({
                where: statusUpdateWhere,
                data: {
                    status: finalStatus,
                    providerRefundId: providerRefundId || null,
                    responseData: providerResponse,
                    failureCode: finalStatus === PaymentRefundStatus.FAILED
                        ? String(providerRefund?.failure_reason || 'PROVIDER_REFUND_FAILED').substring(0, 100)
                        : null,
                    failureMessage: finalStatus === PaymentRefundStatus.FAILED
                        ? 'The payment provider reported that the refund failed.'
                        : null,
                    completedAt: finalStatus === PaymentRefundStatus.SUCCEEDED ||
                        finalStatus === PaymentRefundStatus.FAILED ||
                        finalStatus === PaymentRefundStatus.CANCELLED
                        ? new Date()
                        : null,
                },
            });
            const updated = await tx.paymentRefund.findUnique({
                where: { id: refund.id },
            });
            if (!updated) {
                throw new NotFoundException('Refund record was not found.');
            }
            if (finalStatus === PaymentRefundStatus.SUCCEEDED) {
                const successfulRefunds = await tx.paymentRefund.findMany({
                    where: {
                        transactionId,
                        status: PaymentRefundStatus.SUCCEEDED,
                    },
                    select: { amount: true },
                });
                const refundedMinor = successfulRefunds.reduce((total, item) => total +
                    this.toMinorUnits(Number(item.amount), currency), 0);
                if (refundedMinor >= transactionAmountMinor) {
                    await tx.paymentTransaction.updateMany({
                        where: {
                            id: transactionId,
                            status: PaymentTransactionStatus.SUCCEEDED,
                        },
                        data: {
                            status: PaymentTransactionStatus.REFUNDED,
                        },
                    });
                    await tx.paymentInstallment.updateMany({
                        where: {
                            id: transaction.installmentId,
                            status: {
                                in: [
                                    PaymentInstallmentStatus.HELD,
                                    PaymentInstallmentStatus.RELEASED,
                                ],
                            },
                        },
                        data: {
                            status: PaymentInstallmentStatus.REFUNDED,
                        },
                    });
                }
            }
            return updated;
        });
        return {
            message: updatedRefund.status === PaymentRefundStatus.SUCCEEDED
                ? 'The refund was successfully processed.'
                : updatedRefund.status === PaymentRefundStatus.PROCESSING
                    ? 'The refund request was accepted and is being processed.'
                    : updatedRefund.status === PaymentRefundStatus.FAILED
                        ? 'The payment provider did not complete the refund.'
                        : updatedRefund.status === PaymentRefundStatus.CANCELLED
                            ? 'The refund was cancelled.'
                            : 'The refund status is being reconciled.',
            refund: updatedRefund,
        };
    }
    async getTransactionDetails(userId, role, transactionId) {
        const transaction = await this.prisma.paymentTransaction.findUnique({
            where: {
                id: transactionId,
            },
            select: {
                id: true,
                provider: true,
                status: true,
                amount: true,
                currency: true,
                providerReference: true,
                failureCode: true,
                failureMessage: true,
                initiatedAt: true,
                completedAt: true,
                createdAt: true,
                updatedAt: true,
                installment: {
                    select: {
                        id: true,
                        stage: true,
                        status: true,
                        amount: true,
                        currency: true,
                        dueAt: true,
                        paidAt: true,
                        releasedAt: true,
                        agreement: {
                            select: {
                                id: true,
                                status: true,
                                totalAmount: true,
                                upfrontAmount: true,
                                completionAmount: true,
                                currency: true,
                                organizationId: true,
                                freelancerId: true,
                                organization: {
                                    select: {
                                        id: true,
                                        name: true,
                                    },
                                },
                                freelancer: {
                                    select: {
                                        id: true,
                                        firstName: true,
                                        lastName: true,
                                    },
                                },
                            },
                        },
                    },
                },
            },
        });
        if (!transaction) {
            throw new NotFoundException('Payment transaction not found.');
        }
        const agreement = transaction.installment.agreement;
        if (role === UserRole.FREELANCER) {
            if (agreement.freelancerId !== userId) {
                throw new ForbiddenException('You cannot access this payment transaction.');
            }
        }
        else if (role === UserRole.COMPANY) {
            const membership = await this.prisma.organizationMember.findFirst({
                where: {
                    userId,
                    organizationId: agreement.organizationId,
                    status: OrganizationMemberStatus.ACTIVE,
                    role: {
                        in: [
                            OrganizationMemberRole.OWNER,
                            OrganizationMemberRole.ADMIN,
                        ],
                    },
                },
                select: {
                    id: true,
                },
            });
            if (!membership) {
                throw new ForbiddenException('You cannot access this payment transaction.');
            }
        }
        else {
            throw new ForbiddenException('You cannot access this payment transaction.');
        }
        return transaction;
    }
    async getTransactionReceipt(userId, role, transactionId) {
        const transaction = await this.getTransactionDetails(userId, role, transactionId);
        if (transaction.status !== PaymentTransactionStatus.SUCCEEDED) {
            throw new ConflictException('A receipt is available only for successfully completed payments.');
        }
        const agreement = transaction.installment.agreement;
        return {
            receiptNumber: `ZTX-${transaction.id.toUpperCase()}`,
            receiptType: 'PAYMENT_RECEIPT',
            issuedAt: transaction.completedAt ?? transaction.createdAt,
            platform: 'ZENTRIX',
            transaction: {
                id: transaction.id,
                provider: transaction.provider,
                providerReference: transaction.providerReference,
                status: transaction.status,
                amount: transaction.amount,
                currency: transaction.currency,
                completedAt: transaction.completedAt,
            },
            payment: {
                installmentId: transaction.installment.id,
                stage: transaction.installment.stage,
                amount: transaction.installment.amount,
                currency: transaction.installment.currency,
                paidAt: transaction.installment.paidAt,
            },
            project: {
                agreementId: agreement.id,
                totalAgreedAmount: agreement.totalAmount,
                currency: agreement.currency,
            },
            company: agreement.organization,
            freelancer: agreement.freelancer,
            notice: 'This receipt confirms that the payment provider reported this transaction as successful. It does not represent a freelancer payout or proof of escrow release.',
        };
    }
    async createStripeCheckout(transactionId, agreementId, installmentId, amount, currency, idempotencyKey) {
        const secretKey = process.env.STRIPE_SECRET_KEY;
        const frontendUrl = this.getFrontendUrl();
        if (!secretKey) {
            throw new InternalServerErrorException('Stripe secret key is not configured.');
        }
        const stripe = new Stripe(secretKey);
        const unitAmount = this.toMinorUnits(amount, currency);
        const session = await stripe.checkout.sessions.create({
            mode: 'payment',
            line_items: [
                {
                    price_data: {
                        currency,
                        unit_amount: unitAmount,
                        product_data: {
                            name: 'ZENTRIX project upfront payment',
                            description: '40% upfront project installment',
                        },
                    },
                    quantity: 1,
                },
            ],
            client_reference_id: transactionId,
            metadata: {
                transactionId,
                agreementId,
                installmentId,
            },
            payment_intent_data: {
                metadata: {
                    transactionId,
                    agreementId,
                    installmentId,
                },
            },
            success_url: `${frontendUrl}/payments/success` +
                '?session_id={CHECKOUT_SESSION_ID}',
            cancel_url: `${frontendUrl}/payments/cancel` +
                `?transaction_id=${encodeURIComponent(transactionId)}`,
        }, {
            idempotencyKey,
        });
        if (!session.id || !session.url) {
            throw new Error('Stripe did not return a valid checkout URL.');
        }
        return {
            providerReference: session.id,
            checkoutUrl: session.url,
            providerStatus: session.status ?? 'open',
        };
    }
    async createPayPalOrder(transactionId, agreementId, installmentId, amount, currency, idempotencyKey) {
        const clientId = process.env.PAYPAL_CLIENT_ID;
        const clientSecret = process.env.PAYPAL_CLIENT_SECRET;
        const frontendUrl = this.getFrontendUrl();
        if (!clientId || !clientSecret) {
            throw new InternalServerErrorException('PayPal credentials are not configured.');
        }
        const environment = process.env.PAYPAL_ENVIRONMENT?.toLowerCase() || 'sandbox';
        if (environment !== 'sandbox' && environment !== 'live') {
            throw new InternalServerErrorException('PAYPAL_ENVIRONMENT must be sandbox or live.');
        }
        const baseUrl = environment === 'live'
            ? 'https://api-m.paypal.com'
            : 'https://api-m.sandbox.paypal.com';
        const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
        const tokenResponse = await fetch(`${baseUrl}/v1/oauth2/token`, {
            method: 'POST',
            headers: {
                Authorization: `Basic ${credentials}`,
                'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: 'grant_type=client_credentials',
        });
        if (!tokenResponse.ok) {
            throw new Error('PayPal authentication failed.');
        }
        const tokenData = (await tokenResponse.json());
        if (!tokenData.access_token) {
            throw new Error('PayPal did not return an access token.');
        }
        const requestId = createHash('sha256')
            .update(idempotencyKey)
            .digest('hex');
        const orderResponse = await fetch(`${baseUrl}/v2/checkout/orders`, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${tokenData.access_token}`,
                'Content-Type': 'application/json',
                'PayPal-Request-Id': requestId,
                Prefer: 'return=representation',
            },
            body: JSON.stringify({
                intent: 'CAPTURE',
                purchase_units: [
                    {
                        reference_id: installmentId,
                        custom_id: transactionId,
                        invoice_id: transactionId,
                        description: `ZENTRIX 40% upfront payment - ${agreementId}`,
                        amount: {
                            currency_code: currency.toUpperCase(),
                            value: this.formatAmount(amount, currency),
                        },
                    },
                ],
                application_context: {
                    brand_name: 'ZENTRIX',
                    user_action: 'PAY_NOW',
                    return_url: `${frontendUrl}/payments/paypal/return` +
                        `?transaction_id=${encodeURIComponent(transactionId)}`,
                    cancel_url: `${frontendUrl}/payments/cancel` +
                        `?transaction_id=${encodeURIComponent(transactionId)}`,
                },
            }),
        });
        const orderData = (await orderResponse.json());
        if (!orderResponse.ok || !orderData.id) {
            throw new Error(orderData.message ||
                orderData.name ||
                'PayPal order creation failed.');
        }
        const approvalLink = orderData.links?.find((link) => link.rel === 'approve' || link.rel === 'payer-action');
        if (!approvalLink?.href) {
            throw new Error('PayPal did not return an approval URL.');
        }
        return {
            providerReference: orderData.id,
            checkoutUrl: approvalLink.href,
            providerStatus: orderData.status ?? 'CREATED',
        };
    }
    getFrontendUrl() {
        const configuredUrl = process.env.FRONTEND_URL;
        if (!configuredUrl) {
            throw new InternalServerErrorException('FRONTEND_URL is not configured.');
        }
        let parsedUrl;
        try {
            parsedUrl = new URL(configuredUrl);
        }
        catch {
            throw new InternalServerErrorException('FRONTEND_URL must be a valid absolute URL.');
        }
        if (parsedUrl.protocol !== 'https:' &&
            parsedUrl.hostname !== 'localhost' &&
            parsedUrl.hostname !== '127.0.0.1') {
            throw new InternalServerErrorException('FRONTEND_URL must use HTTPS outside local development.');
        }
        return configuredUrl.replace(/\/+$/, '');
    }
    toMinorUnits(amount, currency) {
        const exponent = this.getCurrencyExponent(currency);
        const multiplier = 10 ** exponent;
        const result = Math.round(amount * multiplier);
        if (!Number.isSafeInteger(result) ||
            Math.abs(amount * multiplier - result) > 0.000001) {
            throw new BadRequestException('The installment amount cannot be represented in the selected currency.');
        }
        return result;
    }
    formatAmount(amount, currency) {
        const exponent = this.getCurrencyExponent(currency);
        return amount.toFixed(exponent);
    }
    getCurrencyExponent(currency) {
        const zeroDecimalCurrencies = [
            'bif',
            'clp',
            'djf',
            'gnf',
            'jpy',
            'kmf',
            'krw',
            'mga',
            'pyg',
            'rwf',
            'ugx',
            'vnd',
            'vuv',
            'xaf',
            'xof',
            'xpf',
        ];
        const threeDecimalCurrencies = [
            'bhd',
            'jod',
            'kwd',
            'omr',
            'tnd',
        ];
        if (zeroDecimalCurrencies.includes(currency)) {
            return 0;
        }
        if (threeDecimalCurrencies.includes(currency)) {
            return 3;
        }
        return 2;
    }
    async getMyActiveProjects(userId, role, pageInput, limitInput, searchInput) {
        if (role !== UserRole.FREELANCER) {
            throw new ForbiddenException('Only freelancers can access active projects.');
        }

        const parsedPage = Number(pageInput ?? 1);
        const parsedLimit = Number(limitInput ?? 20);

        const page = Number.isInteger(parsedPage) && parsedPage > 0
            ? Math.min(parsedPage, 1000000)
            : 1;

        const limit = Number.isInteger(parsedLimit) && parsedLimit > 0
            ? Math.min(parsedLimit, 100)
            : 20;

        const search = typeof searchInput === 'string'
            ? searchInput.trim().slice(0, 100)
            : '';

        const where = {
            freelancerId: userId,
            status: { in: [PaymentAgreementStatus.DRAFT, PaymentAgreementStatus.ACTIVE] },
            ...(search ? {
                application: {
                    is: {
                        job: {
                            is: {
                                OR: [
                                    {
                                        title: {
                                            contains: search,
                                            mode: 'insensitive',
                                        },
                                    },
                                    {
                                        organization: {
                                            is: {
                                                name: {
                                                    contains: search,
                                                    mode: 'insensitive',
                                                },
                                            },
                                        },
                                    },
                                    {
                                        individualClient: {
                                            is: {
                                                firstName: {
                                                    contains: search,
                                                    mode: 'insensitive',
                                                },
                                            },
                                        },
                                    },
                                    {
                                        individualClient: {
                                            is: {
                                                lastName: {
                                                    contains: search,
                                                    mode: 'insensitive',
                                                },
                                            },
                                        },
                                    },
                                ],
                            },
                        },
                    },
                },
            } : {}),
        };

        const [projects, total] = await this.prisma.$transaction([
            this.prisma.paymentAgreement.findMany({
                where,
                select: {
                    id: true,
                    applicationId: true,
                    organizationId: true,
                    individualClientId: true,
                    freelancerId: true,
                    totalAmount: true,
                    upfrontPercentage: true,
                    completionPercentage: true,
                    upfrontAmount: true,
                    completionAmount: true,
                    platformCommissionPercentage: true,
                    freelancerPercentage: true,
                    platformCommissionAmount: true,
                    freelancerGrossAmount: true,
                    currency: true,
                    status: true,
                    agreedAt: true,
                    completedAt: true,
                    createdAt: true,
                    updatedAt: true,
                    companyConfirmedAt: true,
                    freelancerConfirmedAt: true,
                    application: {
                        select: {
                            id: true,
                            job: {
                                select: {
                                    id: true,
                                    title: true,
                                    slug: true,
                                    summary: true,
                                    description: true,
                                    status: true,
                                    requiredSkills: {
                                        select: {
                                            id: true,
                                            name: true,
                                            requiredProficiency: true,
                                        },
                                    },
                                    organization: {
                                        select: {
                                            id: true,
                                            name: true,
                                            logoUrl: true,
                                            industry: true,
                                            website: true,
                                        },
                                    },
                                    individualClient: {
                                        select: {
                                            id: true,
                                            firstName: true,
                                            lastName: true,
                                        },
                                    },
                                },
                            },
                        },
                    },
                    projectDelivery: {
                        select: {
                            id: true,
                            status: true,
                            agreedDeadline: true,
                            startedAt: true,
                            lastSubmittedAt: true,
                            approvedAt: true,
                            completedAt: true,
                        },
                    },
                    installments: {
                        select: {
                            id: true,
                            stage: true,
                            amount: true,
                            currency: true,
                            status: true,
                            dueAt: true,
                            paidAt: true,
                            releasedAt: true,
                        },
                        orderBy: {
                            stage: 'asc',
                        },
                    },
                },
                orderBy: {
                    updatedAt: 'desc',
                },
                skip: (page - 1) * limit,
                take: limit,
            }),
            this.prisma.paymentAgreement.count({ where }),
        ]);

        return {
            data: projects,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        };
    }
}
;
PaymentService = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService])
], PaymentService);
export { PaymentService };
//# sourceMappingURL=payment.service.js.map

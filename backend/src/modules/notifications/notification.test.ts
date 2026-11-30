import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  NotificationChannel,
  NotificationStatus,
  NotificationType,
  UserRole,
  UserStatus,
} from '../../generated/prisma/index.js';
import { ForbiddenError, NotFoundError } from '../../lib/errors.js';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { ResendEmailProvider } from './notification.providers.js';
import {
  dispatchPendingEmailNotifications,
  emitNotificationEvent,
  listNotifications,
  markNotificationRead,
  setEmailProviderForTests,
} from './notification.service.js';

const mocks = vi.hoisted(() => ({
  userFindMany: vi.fn(),
  notificationCreateMany: vi.fn(),
  notificationFindMany: vi.fn(),
  notificationFindFirst: vi.fn(),
  notificationUpdate: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock('../../lib/db.js', () => ({
  getPrisma: () => ({
    user: { findMany: mocks.userFindMany },
    notification: {
      createMany: mocks.notificationCreateMany,
      findMany: mocks.notificationFindMany,
      findFirst: mocks.notificationFindFirst,
      update: mocks.notificationUpdate,
    },
    $transaction: mocks.transaction,
  }),
}));

const customer = {
  id: 'customer-1',
  name: 'Customer',
  email: 'customer@example.com',
  role: UserRole.CUSTOMER,
  status: UserStatus.ACTIVE,
} satisfies AuthenticatedUser;

describe('notifications', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setEmailProviderForTests(undefined);
    mocks.transaction.mockImplementation((callback: (tx: unknown) => unknown) => {
      const tx = { notification: { createMany: mocks.notificationCreateMany } };
      return callback(tx);
    });
  });

  it('persists in-app and email notification rows for an event', async () => {
    mocks.userFindMany.mockResolvedValue([{ id: 'customer-1', email: 'customer@example.com' }]);
    mocks.notificationCreateMany.mockResolvedValue({ count: 1 });
    mocks.notificationFindMany.mockResolvedValue([]);

    await emitNotificationEvent({
      orderId: 'order-1',
      type: NotificationType.ORDER_ACCEPTED,
      title: 'Order accepted',
      message: 'Your order was accepted.',
      recipientUserIds: ['customer-1'],
      emailRecipientIds: ['customer-1'],
    });

    expect(mocks.notificationCreateMany).toHaveBeenCalledTimes(2);
    expect(mocks.notificationCreateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: [
          expect.objectContaining({
            channel: NotificationChannel.IN_APP,
            eventKey: 'order-1:ORDER_ACCEPTED:IN_APP:customer-1',
            status: NotificationStatus.SENT,
          }),
        ],
        skipDuplicates: true,
      }),
    );
  });

  it('uses an idempotency event key to prevent duplicate notification rows', async () => {
    mocks.userFindMany.mockResolvedValue([{ id: 'customer-1', email: 'customer@example.com' }]);
    mocks.notificationCreateMany.mockResolvedValue({ count: 0 });
    mocks.notificationFindMany.mockResolvedValue([]);

    await emitNotificationEvent({
      orderId: 'order-1',
      type: NotificationType.ORDER_READY,
      title: 'Order ready',
      message: 'Your order is ready.',
      recipientUserIds: ['customer-1'],
    });

    expect(mocks.notificationCreateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: [
          expect.objectContaining({
            eventKey: 'order-1:ORDER_READY:IN_APP:customer-1',
          }),
        ],
        skipDuplicates: true,
      }),
    );
  });

  it('logs notification persistence failures without exposing error details', async () => {
    const stderrWrite = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    mocks.userFindMany.mockRejectedValue(new Error('database connection includes private details'));

    await expect(
      emitNotificationEvent({
        orderId: 'order-1',
        type: NotificationType.ORDER_ACCEPTED,
        title: 'Order accepted',
        message: 'Your order was accepted.',
        recipientUserIds: ['customer-1'],
      }),
    ).resolves.toBeUndefined();

    expect(stderrWrite).toHaveBeenCalledWith(
      '[notifications] Persisting or dispatching an event failed; details omitted.\n',
    );
    expect(stderrWrite.mock.calls.flat().join(' ')).not.toContain('private details');
    stderrWrite.mockRestore();
  });

  it('keeps in-app delivery independent of email failure', async () => {
    const provider = {
      send: vi.fn().mockResolvedValue({
        success: false,
        transient: false,
        reason: 'Email rejected',
      }),
    };
    setEmailProviderForTests(provider);
    mocks.notificationFindMany.mockResolvedValue([
      {
        id: 'email-1',
        title: 'Order accepted',
        message: 'Your order was accepted.',
        user: { email: 'customer@example.com' },
      },
    ]);
    mocks.notificationUpdate.mockResolvedValue({ id: 'email-1' });

    await dispatchPendingEmailNotifications();

    expect(provider.send).toHaveBeenCalledTimes(1);
    expect(mocks.notificationUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: NotificationStatus.FAILED,
          failedAt: expect.any(Date),
          failureReason: 'Email rejected',
        }),
      }),
    );
  });

  it('retries transient email failures up to 3 times with backoff', async () => {
    const provider = {
      send: vi
        .fn()
        .mockResolvedValueOnce({
          success: false,
          transient: true,
          reason: 'Temporary failure',
        })
        .mockResolvedValueOnce({
          success: false,
          transient: true,
          reason: 'Temporary failure',
        })
        .mockResolvedValueOnce({ success: true, transient: false }),
    };
    setEmailProviderForTests(provider);
    mocks.notificationFindMany.mockResolvedValue([
      {
        id: 'email-1',
        title: 'Order accepted',
        message: 'Your order was accepted.',
        user: { email: 'customer@example.com' },
      },
    ]);
    mocks.notificationUpdate.mockResolvedValue({ id: 'email-1' });

    await dispatchPendingEmailNotifications();

    expect(provider.send).toHaveBeenCalledTimes(3);
    expect(mocks.notificationUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: NotificationStatus.SENT,
          sentAt: expect.any(Date),
          failureReason: null,
        }),
      }),
    );
  });

  it('records thrown provider errors after the approved retry count', async () => {
    const provider = { send: vi.fn().mockRejectedValue(new Error('private provider response')) };
    setEmailProviderForTests(provider);
    mocks.notificationFindMany.mockResolvedValue([
      {
        id: 'email-1',
        title: 'Order accepted',
        message: 'Your order was accepted.',
        user: { email: 'customer@example.com' },
      },
    ]);
    mocks.notificationUpdate.mockResolvedValue({ id: 'email-1' });

    await dispatchPendingEmailNotifications();

    expect(provider.send).toHaveBeenCalledTimes(3);
    expect(mocks.notificationUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'email-1' },
        data: expect.objectContaining({
          status: NotificationStatus.FAILED,
          failureReason: 'Email provider request failed',
        }),
      }),
    );
  });

  it('does not send real email when the Resend key is absent', async () => {
    const provider = new ResendEmailProvider(undefined, 'Test <test@example.com>');
    const result = await provider.send({
      to: 'customer@example.com',
      subject: 'Test',
      text: 'Test',
    });
    expect(result).toMatchObject({
      success: false,
      transient: false,
      reason: expect.stringContaining('not configured'),
    });
  });

  it('lists only in-app notifications for the authenticated user', async () => {
    mocks.notificationFindMany.mockResolvedValue([{ id: 'notification-1', userId: 'customer-1' }]);

    await expect(listNotifications(customer)).resolves.toHaveLength(1);
    expect(mocks.notificationFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'customer-1', channel: NotificationChannel.IN_APP },
      }),
    );
  });

  it('prevents another user from reading or marking a notification', async () => {
    mocks.notificationFindFirst.mockResolvedValue(null);

    await expect(markNotificationRead(customer, 'notification-2')).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it('marks an owned in-app notification as read', async () => {
    mocks.notificationFindFirst.mockResolvedValue({
      id: 'notification-1',
      userId: 'customer-1',
      channel: NotificationChannel.IN_APP,
      status: NotificationStatus.SENT,
    });
    mocks.notificationUpdate.mockResolvedValue({
      id: 'notification-1',
      status: NotificationStatus.READ,
    });

    await expect(markNotificationRead(customer, 'notification-1')).resolves.toMatchObject({
      status: NotificationStatus.READ,
    });
  });

  it('allows duplicate read requests and does not change a read notification', async () => {
    mocks.notificationFindFirst.mockResolvedValue({
      id: 'notification-1',
      userId: 'customer-1',
      channel: NotificationChannel.IN_APP,
      status: NotificationStatus.READ,
    });

    await expect(markNotificationRead(customer, 'notification-1')).resolves.toMatchObject({
      status: NotificationStatus.READ,
    });
    expect(mocks.notificationUpdate).not.toHaveBeenCalled();
  });

  it('rejects failed notification rows for read access', async () => {
    mocks.notificationFindFirst.mockResolvedValue({
      id: 'notification-1',
      userId: 'customer-1',
      channel: NotificationChannel.IN_APP,
      status: NotificationStatus.FAILED,
    });

    await expect(markNotificationRead(customer, 'notification-1')).rejects.toBeInstanceOf(
      ForbiddenError,
    );
  });
});

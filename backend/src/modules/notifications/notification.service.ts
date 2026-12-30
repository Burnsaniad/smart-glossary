import {
  NotificationChannel,
  NotificationStatus,
  NotificationType,
  type Prisma,
} from '../../generated/prisma/index.js';
import { getPrisma } from '../../lib/db.js';
import { ForbiddenError, NotFoundError } from '../../lib/errors.js';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { ResendEmailProvider } from './notification.providers.js';
import type { EmailProvider, NotificationEvent } from './notification.types.js';

const MAX_EMAIL_ATTEMPTS = 3;
let emailProviderOverride: EmailProvider | undefined;

function logNotificationFailure(action: string): void {
  process.stderr.write(`[notifications] ${action} failed; details omitted.\n`);
}

export function setEmailProviderForTests(provider: EmailProvider | undefined) {
  emailProviderOverride = provider;
}

function getEmailProvider(): EmailProvider {
  if (emailProviderOverride) return emailProviderOverride;
  return new ResendEmailProvider(
    process.env.RESEND_API_KEY,
    process.env.RESEND_FROM_EMAIL ?? 'Smart Grocery Planner <onboarding@resend.dev>',
  );
}

function notificationEventKey(
  orderId: string | undefined,
  type: NotificationType,
  channel: NotificationChannel,
  userId: string,
  resourceId?: string,
) {
  return `${orderId ?? resourceId ?? 'system'}:${type}:${channel}:${userId}`;
}

async function persistNotificationRow(
  client: Prisma.TransactionClient | ReturnType<typeof getPrisma>,
  input: {
    userId: string;
    orderId?: string;
    resourceId?: string;
    type: NotificationType;
    channel: NotificationChannel;
    title: string;
    message: string;
  },
) {
  const eventKey = notificationEventKey(
    input.orderId,
    input.type,
    input.channel,
    input.userId,
    input.resourceId,
  );
  await client.notification.createMany({
    data: [
      {
        userId: input.userId,
        type: input.type,
        channel: input.channel,
        title: input.title,
        message: input.message,
        ...(input.orderId !== undefined && { orderId: input.orderId }),
        eventKey,
        status:
          input.channel === NotificationChannel.IN_APP
            ? NotificationStatus.SENT
            : NotificationStatus.PENDING,
      },
    ],
    skipDuplicates: true,
  });
}

export async function emitNotificationEvent(event: NotificationEvent): Promise<void> {
  try {
    const prisma = getPrisma();
    const inAppRecipientIds = [...new Set(event.recipientUserIds)];
    const emailRecipientIds = [...new Set(event.emailRecipientIds ?? [])];
    const recipientIds = [...new Set([...inAppRecipientIds, ...emailRecipientIds])];

    const users = await prisma.user.findMany({
      where: { id: { in: recipientIds }, status: 'ACTIVE' },
      select: { id: true, email: true },
    });
    const usersById = new Map(users.map((user) => [user.id, user]));

    await prisma.$transaction(async (tx) => {
      for (const userId of inAppRecipientIds) {
        if (!usersById.has(userId)) continue;
        await persistNotificationRow(tx, {
          userId,
          ...(event.orderId !== undefined && { orderId: event.orderId }),
          ...(event.resourceId !== undefined && { resourceId: event.resourceId }),
          type: event.type,
          channel: NotificationChannel.IN_APP,
          title: event.title,
          message: event.message,
        });
      }
      for (const userId of emailRecipientIds) {
        const user = usersById.get(userId);
        if (!user) continue;
        await persistNotificationRow(tx, {
          userId,
          ...(event.orderId !== undefined && { orderId: event.orderId }),
          ...(event.resourceId !== undefined && { resourceId: event.resourceId }),
          type: event.type,
          channel: NotificationChannel.EMAIL,
          title: event.title,
          message: event.message,
        });
      }
    });

    await dispatchPendingEmailNotifications();
  } catch {
    logNotificationFailure('Persisting or dispatching an event');
  }
}

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

export async function dispatchPendingEmailNotifications(): Promise<void> {
  const prisma = getPrisma();
  let pending;
  try {
    pending = await prisma.notification.findMany({
      where: { channel: NotificationChannel.EMAIL, status: NotificationStatus.PENDING },
      include: { user: { select: { email: true } } },
    });
  } catch {
    logNotificationFailure('Loading pending email notifications');
    return;
  }

  const provider = getEmailProvider();
  for (const notification of pending) {
    let delivered = false;
    let lastReason: string | undefined;

    for (let attempt = 1; attempt <= MAX_EMAIL_ATTEMPTS; attempt += 1) {
      let result: Awaited<ReturnType<EmailProvider['send']>>;
      try {
        result = await provider.send({
          to: notification.user.email,
          subject: notification.title,
          text: notification.message,
        });
      } catch {
        result = {
          success: false,
          transient: true,
          reason: 'Email provider request failed',
        };
      }
      if (result.success) {
        delivered = true;
        break;
      }

      lastReason = result.reason ?? 'Email delivery failed';
      if (!result.transient) break;
      if (attempt < MAX_EMAIL_ATTEMPTS) {
        await delay(100 * 2 ** (attempt - 1));
      }
    }

    try {
      await prisma.notification.update({
        where: { id: notification.id },
        data: delivered
          ? {
              status: NotificationStatus.SENT,
              sentAt: new Date(),
              failedAt: null,
              failureReason: null,
            }
          : {
              status: NotificationStatus.FAILED,
              failedAt: new Date(),
              failureReason: lastReason ?? 'Email delivery failed',
            },
      });
    } catch {
      logNotificationFailure('Updating email delivery status');
    }
  }
}

export async function listNotifications(user: AuthenticatedUser) {
  return getPrisma().notification.findMany({
    where: { userId: user.id, channel: NotificationChannel.IN_APP },
    orderBy: { createdAt: 'desc' },
  });
}

export async function markNotificationRead(user: AuthenticatedUser, notificationId: string) {
  const prisma = getPrisma();
  const notification = await prisma.notification.findFirst({
    where: {
      id: notificationId,
      userId: user.id,
      channel: NotificationChannel.IN_APP,
    },
  });
  if (!notification) throw new NotFoundError('Notification not found');
  if (notification.status === NotificationStatus.READ) return notification;

  if (notification.status === NotificationStatus.FAILED) {
    throw new ForbiddenError('Notification is not available');
  }

  return prisma.notification.update({
    where: { id: notificationId },
    data: { status: NotificationStatus.READ, readAt: new Date() },
  });
}

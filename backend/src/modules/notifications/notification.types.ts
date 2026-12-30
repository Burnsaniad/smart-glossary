import type { NotificationType } from '../../generated/prisma/index.js';

export interface NotificationEvent {
  orderId?: string;
  resourceId?: string;
  type: NotificationType;
  title: string;
  message: string;
  recipientUserIds: string[];
  emailRecipientIds?: string[];
}

export interface EmailSendResult {
  success: boolean;
  transient: boolean;
  reason?: string;
}

export interface EmailProvider {
  send(input: { to: string; subject: string; text: string }): Promise<EmailSendResult>;
}

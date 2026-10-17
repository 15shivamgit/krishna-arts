export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
}

export interface EmailTransport {
  readonly name: string;
  send(message: EmailMessage, from: string): Promise<void>;
}

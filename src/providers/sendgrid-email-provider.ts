import { EmailProvider, EmailParams } from "../interfaces/email-provider";
import { sendEmail } from "./sendgrid";
import { withRetry } from "../utils/retry";

export class SendGridEmailProvider implements EmailProvider {
	async send(params: EmailParams): Promise<boolean> {
		const response = await withRetry(() => sendEmail(params));
		return response.statusCode === 200;
	}
}

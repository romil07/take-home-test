export type EmailParams = {
	to: string;
	from: string;
	subject: string;
	body: string;
};

export interface EmailProvider {
	send(params: EmailParams): Promise<boolean>;
}

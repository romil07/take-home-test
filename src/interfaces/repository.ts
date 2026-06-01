import { TransformedFormSchema } from "../forms/schemas/transformed_schema";

export type FormRecord = TransformedFormSchema & { id: string };

export interface FormRepository {
	save(form: TransformedFormSchema): Promise<FormRecord>;
	findDuplicate(
		sessionId: string,
		applicationReference: string,
		email: string
	): Promise<FormRecord | null>;
}

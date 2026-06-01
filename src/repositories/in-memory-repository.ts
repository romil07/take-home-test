import { TransformedFormSchema } from "../forms/schemas/transformed_schema";
import { FormRecord, FormRepository } from "../interfaces/repository";

export class InMemoryFormRepository implements FormRepository {
	private store: FormRecord[] = [];

	async save(form: TransformedFormSchema): Promise<FormRecord> {
		const record: FormRecord = { id: crypto.randomUUID(), ...form };
		this.store.push(record);
		return record;
	}

	async findDuplicate(
		sessionId: string,
		applicationReference: string,
		email: string
	): Promise<FormRecord | null> {
		return (
			this.store.find(
				(r) =>
					r.sessionId === sessionId &&
					r.applicationReference === applicationReference &&
					r.email === email
			) ?? null
		);
	}

	clear(): void {
		this.store = [];
	}
}

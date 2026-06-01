import { ErrorDetail } from "../interfaces/error";
import { DeadLetterRecord, DeadLetterRepository } from "../interfaces/dead-letter-repository";

export class InMemoryDeadLetterRepository implements DeadLetterRepository {
	private store: DeadLetterRecord[] = [];

	async save(payload: unknown, errors: ErrorDetail[]): Promise<DeadLetterRecord> {
		const record: DeadLetterRecord = {
			id: crypto.randomUUID(),
			rawPayload: payload,
			errors,
			status: "pending",
			createdAt: new Date(),
		};
		this.store.push(record);
		return record;
	}

	async findPending(): Promise<DeadLetterRecord[]> {
		return this.store.filter((r) => r.status === "pending");
	}

	async resolve(id: string): Promise<void> {
		const record = this.store.find((r) => r.id === id);
		if (record) {
			record.status = "resolved";
			record.resolvedAt = new Date();
		}
	}

	clear(): void {
		this.store = [];
	}
}

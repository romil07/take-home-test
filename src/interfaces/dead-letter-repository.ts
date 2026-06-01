import { ErrorDetail } from "./error";

export type DeadLetterRecord = {
	id: string;
	rawPayload: unknown;
	errors: ErrorDetail[];
	status: "pending" | "resolved";
	createdAt: Date;
	resolvedAt?: Date;
};

export interface DeadLetterRepository {
	save(payload: unknown, errors: ErrorDetail[]): Promise<DeadLetterRecord>;
	findPending(): Promise<DeadLetterRecord[]>;
	resolve(id: string): Promise<void>;
}

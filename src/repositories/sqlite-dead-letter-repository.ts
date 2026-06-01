import Database from "better-sqlite3";
import { ErrorDetail } from "../interfaces/error";
import { DeadLetterRecord, DeadLetterRepository } from "../interfaces/dead-letter-repository";

export class SQLiteDeadLetterRepository implements DeadLetterRepository {
	private db: Database.Database;

	constructor(dbPath: string = "forms.db") {
		this.db = new Database(dbPath);
		this.migrate();
	}

	private migrate(): void {
		this.db.exec(`
			CREATE TABLE IF NOT EXISTS dead_letter_forms (
				id TEXT PRIMARY KEY,
				raw_payload TEXT NOT NULL,
				errors TEXT NOT NULL,
				status TEXT NOT NULL DEFAULT 'pending',
				created_at TEXT NOT NULL,
				resolved_at TEXT
			)
		`);
	}

	async save(payload: unknown, errors: ErrorDetail[]): Promise<DeadLetterRecord> {
		const id = crypto.randomUUID();
		const now = new Date();

		this.db
			.prepare(
				`INSERT INTO dead_letter_forms (id, raw_payload, errors, status, created_at)
				VALUES (@id, @raw_payload, @errors, 'pending', @created_at)`
			)
			.run({
				id,
				raw_payload: JSON.stringify(payload),
				errors: JSON.stringify(errors),
				created_at: now.toISOString(),
			});

		return { id, rawPayload: payload, errors, status: "pending", createdAt: now };
	}

	async findPending(): Promise<DeadLetterRecord[]> {
		const rows = this.db
			.prepare(`SELECT * FROM dead_letter_forms WHERE status = 'pending' ORDER BY created_at ASC`)
			.all() as Record<string, unknown>[];

		return rows.map((row) => ({
			id: row.id as string,
			rawPayload: JSON.parse(row.raw_payload as string),
			errors: JSON.parse(row.errors as string) as ErrorDetail[],
			status: "pending" as const,
			createdAt: new Date(row.created_at as string),
		}));
	}

	async resolve(id: string): Promise<void> {
		this.db
			.prepare(`UPDATE dead_letter_forms SET status = 'resolved', resolved_at = ? WHERE id = ?`)
			.run(new Date().toISOString(), id);
	}

	close(): void {
		this.db.close();
	}
}

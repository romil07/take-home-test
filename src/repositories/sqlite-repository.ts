import Database from "better-sqlite3";
import { TransformedFormSchema } from "../forms/schemas/transformed_schema";
import { FormRecord, FormRepository } from "../interfaces/repository";

export class SQLiteFormRepository implements FormRepository {
	private db: Database.Database;

	constructor(dbPath: string = "forms.db") {
		this.db = new Database(dbPath);
		this.migrate();
	}

	private migrate(): void {
		this.db.exec(`
			CREATE TABLE IF NOT EXISTS forms (
				id TEXT PRIMARY KEY,
				session_id TEXT NOT NULL,
				application_reference TEXT NOT NULL,
				email TEXT NOT NULL,
				first_name TEXT NOT NULL,
				last_name TEXT NOT NULL,
				gender TEXT NOT NULL,
				date_of_birth TEXT NOT NULL,
				phone_number TEXT,
				mobile_number TEXT NOT NULL,
				address_line_1 TEXT NOT NULL,
				address_line_2 TEXT NOT NULL,
				address_line_3 TEXT,
				postcode TEXT NOT NULL,
				country TEXT NOT NULL,
				longitude REAL NOT NULL,
				latitude REAL NOT NULL,
				created_at TEXT NOT NULL,
				UNIQUE(session_id, application_reference, email)
			)
		`);
	}

	async save(form: TransformedFormSchema): Promise<FormRecord> {
		const id = crypto.randomUUID();
		const now = new Date().toISOString();

		this.db
			.prepare(
				`INSERT INTO forms (
					id, session_id, application_reference, email,
					first_name, last_name, gender, date_of_birth,
					phone_number, mobile_number, address_line_1, address_line_2,
					address_line_3, postcode, country, longitude, latitude, created_at
				) VALUES (
					@id, @session_id, @application_reference, @email,
					@first_name, @last_name, @gender, @date_of_birth,
					@phone_number, @mobile_number, @address_line_1, @address_line_2,
					@address_line_3, @postcode, @country, @longitude, @latitude, @created_at
				)`
			)
			.run({
				id,
				session_id: form.sessionId,
				application_reference: form.applicationReference,
				email: form.email,
				first_name: form.firstName,
				last_name: form.lastName,
				gender: form.gender,
				date_of_birth: form.dateOfBirth.toISOString(),
				phone_number: form.phoneNumber ?? null,
				mobile_number: form.mobileNumber,
				address_line_1: form.addressLine1,
				address_line_2: form.addressLine2,
				address_line_3: form.addressLine3 ?? null,
				postcode: form.postcode,
				country: form.country,
				longitude: form.longitude,
				latitude: form.latitude,
				created_at: now,
			});

		return { id, ...form };
	}

	async findDuplicate(
		sessionId: string,
		applicationReference: string,
		email: string
	): Promise<FormRecord | null> {
		const row = this.db
			.prepare(
				`SELECT * FROM forms WHERE session_id = ? AND application_reference = ? AND email = ?`
			)
			.get(sessionId, applicationReference, email) as Record<string, unknown> | undefined;

		if (!row) return null;

		return {
			id: row.id as string,
			sessionId: row.session_id as string,
			applicationReference: row.application_reference as string,
			firstName: row.first_name as string,
			lastName: row.last_name as string,
			email: row.email as string,
			gender: row.gender as TransformedFormSchema["gender"],
			dateOfBirth: new Date(row.date_of_birth as string),
			phoneNumber: (row.phone_number as string) ?? undefined,
			mobileNumber: row.mobile_number as string,
			addressLine1: row.address_line_1 as string,
			addressLine2: row.address_line_2 as string,
			addressLine3: (row.address_line_3 as string) ?? undefined,
			postcode: row.postcode as string,
			country: row.country as string,
			longitude: row.longitude as number,
			latitude: row.latitude as number,
		};
	}

	close(): void {
		this.db.close();
	}
}

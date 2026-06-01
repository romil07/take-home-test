import { IngestedFormSchema } from "../forms/schemas/ingested_schema";
import { DuplicateCheckResult, DuplicateChecker } from "../interfaces/duplicate-checker";
import { FormRepository } from "../interfaces/repository";

export class RepositoryDuplicateChecker implements DuplicateChecker {
	constructor(private readonly repository: FormRepository) {}

	async check(form: IngestedFormSchema): Promise<DuplicateCheckResult> {
		const existing = await this.repository.findDuplicate(
			form.session_id,
			form.application_reference,
			form.email
		);

		if (!existing) {
			return { isDuplicate: false };
		}

		return { isDuplicate: true, matchedId: existing.id };
	}
}

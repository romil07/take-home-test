import { IngestedFormSchema } from "../forms/schemas/ingested_schema";

export type DuplicateCheckResult = {
	isDuplicate: boolean;
	matchedId?: string;
};

export interface DuplicateChecker {
	check(form: IngestedFormSchema): Promise<DuplicateCheckResult>;
}

import { ErrorDetail } from "./error";

export type ValidationResult<T> =
	| { success: true; data: T }
	| { success: false; errors: ErrorDetail[] };

export interface FormValidator<T> {
	validate(input: unknown): ValidationResult<T>;
}

import { z } from "zod";
import { FormValidator, ValidationResult } from "../interfaces/validator";
import { IngestedFormSchema } from "../forms/schemas/ingested_schema";

const TEN_DIGIT_NUMBER = /^\d{10}$/;
const UK_POSTCODE = /^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i;

const schema = z.object({
	session_id: z.string().uuid("Must be a valid UUID"),
	application_reference: z.string().min(1),
	name: z.string().min(1),
	email: z.email(),
	gender: z.enum(["male", "female", "other"]),
	date_of_birth: z.string().refine(
		(val) => !isNaN(new Date(val).getTime()),
		{ message: "Invalid date format" }
	),
	phone_number: z.string().regex(TEN_DIGIT_NUMBER, "Must be exactly 10 digits").optional(),
	mobile_number: z.string().regex(TEN_DIGIT_NUMBER, "Must be exactly 10 digits"),
	address: z.object({
		address_line_1: z.string().min(1),
		address_line_2: z.string().min(1),
		address_line_3: z.string().optional(),
		postcode: z.string().regex(UK_POSTCODE, "Invalid UK postcode"),
		country: z.string().min(1),
	}),
});

export class ZodIngestedFormValidator implements FormValidator<IngestedFormSchema> {
	validate(input: unknown): ValidationResult<IngestedFormSchema> {
		const result = schema.safeParse(input);

		if (result.success) {
			return { success: true, data: result.data as IngestedFormSchema };
		}

		return {
			success: false,
			errors: result.error.issues.map((issue) => ({
				path: issue.path.join("."),
				message: issue.message,
			})),
		};
	}
}

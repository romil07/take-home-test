import { IngestedFormSchema } from "../forms/schemas/ingested_schema";
import { TransformedFormSchema } from "../forms/schemas/transformed_schema";
import { ErrorDetail } from "./error";

export type TransformResult =
	| { success: true; data: TransformedFormSchema }
	| { success: false; errors: ErrorDetail[] };

export interface FormTransformer {
	transform(
		form: IngestedFormSchema,
		coords: { longitude: number; latitude: number }
	): TransformResult;
}

import { IngestedFormSchema } from "../forms/schemas/ingested_schema";
import { TransformedFormSchema } from "../forms/schemas/transformed_schema";
import { FormTransformer, TransformResult } from "../interfaces/transformer";

const GENDER_MAP: Record<IngestedFormSchema["gender"], TransformedFormSchema["gender"]> = {
	male: "male",
	female: "female",
	other: "prefer-not-to-say",
};

export class DefaultFormTransformer implements FormTransformer {
	transform(
		form: IngestedFormSchema,
		coords: { longitude: number; latitude: number }
	): TransformResult {
		const nameParts = form.name.trim().split(/\s+/);
		if (nameParts.length < 2) {
			return {
				success: false,
				errors: [{ path: "name", message: "Name must contain at least a first and last name" }],
			};
		}

		const firstName = nameParts.slice(0, -1).join(" ");
		const lastName = nameParts[nameParts.length - 1];
		const dateOfBirth = new Date(form.date_of_birth);

		return {
			success: true,
			data: {
				sessionId: form.session_id,
				applicationReference: form.application_reference,
				firstName,
				lastName,
				email: form.email,
				gender: GENDER_MAP[form.gender],
				dateOfBirth: dateOfBirth,
				phoneNumber: form.phone_number,
				mobileNumber: form.mobile_number,
				addressLine1: form.address.address_line_1,
				addressLine2: form.address.address_line_2,
				addressLine3: form.address.address_line_3,
				postcode: form.address.postcode,
				country: form.address.country,
				longitude: coords.longitude,
				latitude: coords.latitude,
			},
		};
	}
}

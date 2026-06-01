import { Request, Response } from "express";
import { IngestedFormSchema } from "../forms/schemas/ingested_schema";
import { DeadLetterRepository } from "../interfaces/dead-letter-repository";
import { DuplicateChecker } from "../interfaces/duplicate-checker";
import { EmailProvider } from "../interfaces/email-provider";
import { GeocodingProvider } from "../interfaces/geocoding-provider";
import { FormRepository } from "../interfaces/repository";
import { FormTransformer } from "../interfaces/transformer";
import { FormValidator } from "../interfaces/validator";

export type IngestHandlerDeps = {
	validator: FormValidator<IngestedFormSchema>;
	duplicateChecker: DuplicateChecker;
	transformer: FormTransformer;
	repository: FormRepository;
	deadLetterRepository: DeadLetterRepository;
	geocodingProvider: GeocodingProvider;
	emailProvider: EmailProvider;
};

export const createIngestHandler =
	({ validator, duplicateChecker, transformer, repository, deadLetterRepository, geocodingProvider, emailProvider }: IngestHandlerDeps) =>
	async (req: Request, res: Response): Promise<void> => {
		// 1. Validate
		const validation = validator.validate(req.body);
		if (!validation.success) {
			res.status(422).json({ errors: validation.errors });
			return;
		}

		const form = validation.data;

		// 2. Deduplicate
		const dupeCheck = await duplicateChecker.check(form);
		if (dupeCheck.isDuplicate) {
			res.status(200).json({ message: "Form already ingested", id: dupeCheck.matchedId });
			return;
		}

		// 3. Geocode
		const coords = await geocodingProvider.lookup(form.address.postcode);
		if (!coords) {
			res.status(503).json({ error: "Geocoding service unavailable" });
			return;
		}

		// 4. Transform
		const transform = transformer.transform(form, coords);
		if (!transform.success) {
			await deadLetterRepository.save(req.body, transform.errors);
			res.status(422).json({ errors: transform.errors });
			return;
		}

		// 5. Persist
		const saved = await repository.save(transform.data);

		// 6. Send email — form is already persisted so we log failure rather than rolling back
		const emailSent = await emailProvider.send({
			to: "happyforms@bots.com",
			from: "noreply@healthtech1.uk",
			subject: "New form ingested",
			body: `Form ${saved.applicationReference} for ${saved.email} has been ingested (id: ${saved.id})`,
		});

		if (!emailSent) {
			console.error(`Email notification failed for form ${saved.id} after all retries`);
		}

		res.status(200).json({ id: saved.id });
	};

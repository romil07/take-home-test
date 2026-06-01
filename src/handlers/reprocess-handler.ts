import { Request, Response } from "express";
import { IngestedFormSchema } from "../forms/schemas/ingested_schema";
import { DeadLetterRepository } from "../interfaces/dead-letter-repository";
import { DuplicateChecker } from "../interfaces/duplicate-checker";
import { EmailProvider } from "../interfaces/email-provider";
import { GeocodingProvider } from "../interfaces/geocoding-provider";
import { FormRepository } from "../interfaces/repository";
import { FormTransformer } from "../interfaces/transformer";
import { FormValidator } from "../interfaces/validator";

export type ReprocessHandlerDeps = {
	validator: FormValidator<IngestedFormSchema>;
	duplicateChecker: DuplicateChecker;
	transformer: FormTransformer;
	repository: FormRepository;
	deadLetterRepository: DeadLetterRepository;
	geocodingProvider: GeocodingProvider;
	emailProvider: EmailProvider;
};

export const createReprocessHandler =
	({ validator, duplicateChecker, transformer, repository, deadLetterRepository, geocodingProvider, emailProvider }: ReprocessHandlerDeps) =>
	async (_req: Request, res: Response): Promise<void> => {
		const pending = await deadLetterRepository.findPending();

		let succeeded = 0;
		let failed = 0;

		for (const record of pending) {
			const validation = validator.validate(record.rawPayload);
			if (!validation.success) {
				failed++;
				continue;
			}

			const form = validation.data;

			const dupeCheck = await duplicateChecker.check(form);
			if (dupeCheck.isDuplicate) {
				await deadLetterRepository.resolve(record.id);
				succeeded++;
				continue;
			}

			const coords = await geocodingProvider.lookup(form.address.postcode);
			if (!coords) {
				failed++;
				continue;
			}

			const transform = transformer.transform(form, coords);
			if (!transform.success) {
				failed++;
				continue;
			}

			const saved = await repository.save(transform.data);

			const emailSent = await emailProvider.send({
				to: "happyforms@bots.com",
				from: "noreply@healthtech1.uk",
				subject: "New form ingested",
				body: `Form ${saved.applicationReference} for ${saved.email} has been ingested (id: ${saved.id})`,
			});

			if (!emailSent) {
				console.error(`Email notification failed for reprocessed form ${saved.id} after all retries`);
			}

			await deadLetterRepository.resolve(record.id);
			succeeded++;
		}

		res.status(200).json({ processed: pending.length, succeeded, failed });
	};

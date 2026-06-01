import express from "express";
import { RepositoryDuplicateChecker } from "./duplicate-checkers/repository-duplicate-checker";
import { createIngestHandler } from "./handlers/ingest-handler";
import { createReprocessHandler } from "./handlers/reprocess-handler";
import { DeadLetterRepository } from "./interfaces/dead-letter-repository";
import { FormRepository } from "./interfaces/repository";
import { PostcodesGeocodingProvider } from "./providers/postcodes-geocoding-provider";
import { SendGridEmailProvider } from "./providers/sendgrid-email-provider";
import { InMemoryDeadLetterRepository } from "./repositories/in-memory-dead-letter-repository";
import { InMemoryFormRepository } from "./repositories/in-memory-repository";
import { SQLiteDeadLetterRepository } from "./repositories/sqlite-dead-letter-repository";
import { SQLiteFormRepository } from "./repositories/sqlite-repository";
import { DefaultFormTransformer } from "./transformers/default-transformer";
import { ZodIngestedFormValidator } from "./validators/zod-validator";

export function createApp(
	repository: FormRepository = new SQLiteFormRepository(),
	deadLetterRepository: DeadLetterRepository = new SQLiteDeadLetterRepository()
) {
	const app = express();
	app.use(express.json());

	const deps = {
		validator: new ZodIngestedFormValidator(),
		duplicateChecker: new RepositoryDuplicateChecker(repository),
		transformer: new DefaultFormTransformer(),
		repository,
		deadLetterRepository,
		geocodingProvider: new PostcodesGeocodingProvider(),
		emailProvider: new SendGridEmailProvider(),
	};

	app.post("/ingest", createIngestHandler(deps));
	// Note: in production this endpoint should be protected behind authentication
	app.post("/admin/reprocess", createReprocessHandler(deps));

	return app;
}

export default createApp();

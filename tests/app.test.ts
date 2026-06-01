import request from "supertest";
import { InMemoryFormRepository } from "../src/repositories/in-memory-repository";
import { InMemoryDeadLetterRepository } from "../src/repositories/in-memory-dead-letter-repository";
import { RepositoryDuplicateChecker } from "../src/duplicate-checkers/repository-duplicate-checker";
import { ZodIngestedFormValidator } from "../src/validators/zod-validator";
import { DefaultFormTransformer } from "../src/transformers/default-transformer";
import { createIngestHandler } from "../src/handlers/ingest-handler";
import { createReprocessHandler } from "../src/handlers/reprocess-handler";
import { GeocodingProvider } from "../src/interfaces/geocoding-provider";
import { EmailProvider } from "../src/interfaces/email-provider";
import express from "express";

const mockCoords = { longitude: 50.05, latitude: -5.05 };

const successfulGeocodingProvider: GeocodingProvider = {
	lookup: jest.fn().mockResolvedValue(mockCoords),
};

const failingGeocodingProvider: GeocodingProvider = {
	lookup: jest.fn().mockResolvedValue(null),
};

const successfulEmailProvider: EmailProvider = {
	send: jest.fn().mockResolvedValue(true),
};

const validForm = {
	session_id: "c8267b77-d796-451e-9948-e82f56412b56",
	application_reference: "GRU-123089-2026",
	name: "John Doe",
	email: "john.doe@example.com",
	gender: "male",
	date_of_birth: "1990-01-01",
	phone_number: "0712345678",
	mobile_number: "0712345678",
	address: {
		address_line_1: "Stratford Village Surgery",
		address_line_2: "50C Romford Road",
		address_line_3: "London",
		postcode: "E15 4BZ",
		country: "United Kingdom",
	},
};

function buildApp(geocodingProvider: GeocodingProvider = successfulGeocodingProvider) {
	const repository = new InMemoryFormRepository();
	const deadLetterRepository = new InMemoryDeadLetterRepository();

	const deps = {
		validator: new ZodIngestedFormValidator(),
		duplicateChecker: new RepositoryDuplicateChecker(repository),
		transformer: new DefaultFormTransformer(),
		repository,
		deadLetterRepository,
		geocodingProvider,
		emailProvider: successfulEmailProvider,
	};

	const app = express();
	app.use(express.json());
	app.post("/ingest", createIngestHandler(deps));
	app.post("/admin/reprocess", createReprocessHandler(deps));

	return { app, repository, deadLetterRepository };
}

describe("POST /ingest", () => {
	it("returns 200 and an id for a valid form", async () => {
		const { app } = buildApp();
		const res = await request(app).post("/ingest").send(validForm);
		expect(res.status).toBe(200);
		expect(res.body).toHaveProperty("id");
	});

	it("accepts a valid form without optional fields", async () => {
		const { app } = buildApp();
		const { phone_number, ...formWithoutPhone } = validForm;
		const res = await request(app).post("/ingest").send({
			...formWithoutPhone,
			session_id: "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
			application_reference: "GRU-111111-2026",
		});
		expect(res.status).toBe(200);
	});

	it("returns 422 when required fields are missing", async () => {
		const { app } = buildApp();
		const res = await request(app).post("/ingest").send({ session_id: "c8267b77-d796-451e-9948-e82f56412b56" });
		expect(res.status).toBe(422);
		expect(res.body.errors.length).toBeGreaterThan(0);
		expect(res.body.errors[0]).toHaveProperty("path");
		expect(res.body.errors[0]).toHaveProperty("message");
	});

	it("returns 422 when session_id is not a UUID", async () => {
		const { app } = buildApp();
		const res = await request(app).post("/ingest").send({ ...validForm, session_id: "not-a-uuid" });
		expect(res.status).toBe(422);
	});

	it("returns 422 when gender is an unrecognised value", async () => {
		const { app } = buildApp();
		const res = await request(app).post("/ingest").send({ ...validForm, gender: "unknown" });
		expect(res.status).toBe(422);
	});

	it("returns 422 when email is malformed", async () => {
		const { app } = buildApp();
		const res = await request(app).post("/ingest").send({ ...validForm, email: "not-an-email" });
		expect(res.status).toBe(422);
	});

	it("returns 422 when date_of_birth is not a valid date", async () => {
		const { app } = buildApp();
		const res = await request(app).post("/ingest").send({ ...validForm, date_of_birth: "not-a-date" });
		expect(res.status).toBe(422);
	});

	it("returns 422 when mobile_number is not 10 digits", async () => {
		const { app } = buildApp();
		const res = await request(app).post("/ingest").send({ ...validForm, mobile_number: "07123456789" });
		expect(res.status).toBe(422);
	});

	it("returns 422 when mobile_number contains non-numeric characters", async () => {
		const { app } = buildApp();
		const res = await request(app).post("/ingest").send({ ...validForm, mobile_number: "071234567X" });
		expect(res.status).toBe(422);
	});

	it("returns 422 when phone_number is present but not 10 digits", async () => {
		const { app } = buildApp();
		const res = await request(app).post("/ingest").send({ ...validForm, phone_number: "0001" });
		expect(res.status).toBe(422);
	});

	it("returns 422 when postcode is not a valid UK postcode", async () => {
		const { app } = buildApp();
		const res = await request(app).post("/ingest").send({
			...validForm,
			address: { ...validForm.address, postcode: "INVALID" },
		});
		expect(res.status).toBe(422);
	});

	it("returns 422 when name has only one word (transform fails)", async () => {
		const { app } = buildApp();
		const res = await request(app).post("/ingest").send({ ...validForm, name: "Cher" });
		expect(res.status).toBe(422);
	});

	it("deduplicates — returns 200 with the original id on a second identical submission", async () => {
		const { app } = buildApp();
		const first = await request(app).post("/ingest").send(validForm);
		expect(first.status).toBe(200);

		const second = await request(app).post("/ingest").send(validForm);
		expect(second.status).toBe(200);
		expect(second.body.id).toBe(first.body.id);
	});

	it("does not deduplicate forms with the same session_id but different application_reference", async () => {
		const { app } = buildApp();
		const first = await request(app).post("/ingest").send(validForm);
		const second = await request(app)
			.post("/ingest")
			.send({ ...validForm, application_reference: "GRU-999999-2026" });

		expect(first.status).toBe(200);
		expect(second.status).toBe(200);
		expect(second.body.id).not.toBe(first.body.id);
	});

	it("correctly maps gender 'other' to 'prefer-not-to-say'", async () => {
		const { app, repository } = buildApp();
		const res = await request(app).post("/ingest").send({ ...validForm, gender: "other" });
		expect(res.status).toBe(200);

		const saved = await repository.findDuplicate(
			validForm.session_id,
			validForm.application_reference,
			validForm.email
		);
		expect(saved?.gender).toBe("prefer-not-to-say");
	});

	it("correctly splits a hyphenated multi-part name", async () => {
		const { app, repository } = buildApp();
		const form = {
			...validForm,
			session_id: "f47ac10b-58cc-4372-a567-0e02b2c3d479",
			application_reference: "GRU-999998-2026",
			name: "Andy James Smith-Jones",
			email: "andy@example.com",
		};
		const res = await request(app).post("/ingest").send(form);
		expect(res.status).toBe(200);

		const saved = await repository.findDuplicate(
			form.session_id,
			form.application_reference,
			form.email
		);
		expect(saved?.firstName).toBe("Andy James");
		expect(saved?.lastName).toBe("Smith-Jones");
	});

	it("returns 503 when geocoding fails", async () => {
		const { app } = buildApp(failingGeocodingProvider);
		const res = await request(app).post("/ingest").send(validForm);
		expect(res.status).toBe(503);
	});
});

describe("dead letter", () => {
	it("does not save to dead letter on validation failure", async () => {
		const { app, deadLetterRepository } = buildApp();
		await request(app).post("/ingest").send({ ...validForm, email: "bad-email" });

		const pending = await deadLetterRepository.findPending();
		expect(pending).toHaveLength(0);
	});

	it("saves to dead letter on transform failure", async () => {
		const { app, deadLetterRepository } = buildApp();
		await request(app).post("/ingest").send({ ...validForm, name: "Cher" });

		const pending = await deadLetterRepository.findPending();
		expect(pending).toHaveLength(1);
		expect(pending[0].status).toBe("pending");
	});

	it("stores the original raw payload so it can be replayed", async () => {
		const { app, deadLetterRepository } = buildApp();
		const badForm = { ...validForm, name: "Cher" };
		await request(app).post("/ingest").send(badForm);

		const pending = await deadLetterRepository.findPending();
		expect(pending[0].rawPayload).toMatchObject(badForm);
	});

	it("does not save to dead letter on geocoding failure", async () => {
		const { app, deadLetterRepository } = buildApp(failingGeocodingProvider);
		await request(app).post("/ingest").send(validForm);

		const pending = await deadLetterRepository.findPending();
		expect(pending).toHaveLength(0);
	});
});

describe("POST /admin/reprocess", () => {
	it("successfully reprocesses a previously failing form and marks it resolved", async () => {
		const { app, deadLetterRepository } = buildApp();
		await deadLetterRepository.save(validForm, [{ path: "name", message: "old error" }]);

		const res = await request(app).post("/admin/reprocess").send();
		expect(res.status).toBe(200);
		expect(res.body).toEqual({ processed: 1, succeeded: 1, failed: 0 });

		const pending = await deadLetterRepository.findPending();
		expect(pending).toHaveLength(0);
	});

	it("leaves a record pending if it still fails after reprocessing", async () => {
		const { app, deadLetterRepository } = buildApp();
		await deadLetterRepository.save(
			{ ...validForm, email: "still-bad" },
			[{ path: "email", message: "Invalid email" }]
		);

		const res = await request(app).post("/admin/reprocess").send();
		expect(res.status).toBe(200);
		expect(res.body).toEqual({ processed: 1, succeeded: 0, failed: 1 });

		const pending = await deadLetterRepository.findPending();
		expect(pending).toHaveLength(1);
	});

	it("returns zero counts when there is nothing to reprocess", async () => {
		const { app } = buildApp();
		const res = await request(app).post("/admin/reprocess").send();
		expect(res.status).toBe(200);
		expect(res.body).toEqual({ processed: 0, succeeded: 0, failed: 0 });
	});
});

import { HttpResponse } from "../providers/httpresponse";

export async function withRetry<T>(
	fn: () => Promise<HttpResponse<T>>,
	maxAttempts: number = 3,
	delayMs: number = 500
): Promise<HttpResponse<T>> {
	let lastResponse: HttpResponse<T> = { statusCode: 500 };

	for (let attempt = 1; attempt <= maxAttempts; attempt++) {
		lastResponse = await fn();
		if (lastResponse.statusCode >= 200 && lastResponse.statusCode < 300) {
			return lastResponse;
		}
		if (attempt < maxAttempts) {
			await new Promise((resolve) => setTimeout(resolve, delayMs * attempt));
		}
	}

	return lastResponse;
}

import { GeocodingProvider } from "../interfaces/geocoding-provider";
import { lookupPostcode } from "./idealpostcodes";
import { withRetry } from "../utils/retry";

export class PostcodesGeocodingProvider implements GeocodingProvider {
	async lookup(postcode: string): Promise<{ longitude: number; latitude: number } | null> {
		const response = await withRetry(() => lookupPostcode(postcode));
		return response.statusCode === 200 && response.body ? response.body : null;
	}
}

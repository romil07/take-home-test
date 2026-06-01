export interface GeocodingProvider {
	lookup(postcode: string): Promise<{ longitude: number; latitude: number } | null>;
}

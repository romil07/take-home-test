# Overview 
The implementation revolves around the interfaces defined in the interfaces folder.
Since the logics may need to be updated given the requirements, it's important to abstract out as much as we can. Interfaces allow us to plug in new things with minimal changes and adhere to the open-close principle of object oriented development.


1. validator.ts - An abstraction for the validation logic. I have used an existing library(zod) to validate against the schema. The provided schema has been used as the base reference to validate against. If the validation fails, an error is reported containing the basic failure detail.

2. transformer.ts - Similar abstraction as validation. The transformation happens based on the transformed_schema.ts. The postcode lookup has been kept separate from transformation to keep it simple. Postcode lookup differs from other transformations in the sense that rest are static, but lookup is a network call. We lookup first and provide the geo data to transformer. If the transformation fails, we keep the request in a dead letter repository to be processed later based on how we want to handle it. 

3. repository.ts - A persistence layer to handle db operations. I have added 2 implementation - in-memory and sqlite. Contains 2 simple methods - save() and findDuplicate. findDuplicate is interesting. I have used a composite key of sessionId, accountReference and email as the unique identifier for a request. As per the README, the client may not always send the request once and we need to know if a request is coming as a new one or a retry of a previous one. The combination of these 3 fields should help us identify this. If it is a duplicate, we still send a 200 but without touching the existing record. If there is a correction from the user's side in their email, we should treat it as a new request. 

4. geocoding-provider.ts - This is an abstraction for the lookup logic. I am using the same lookup as provided in the base implementation but kept it open for extension with a new logic. 

5. email-provider.ts - An abstraction to send email once the data is transformed without any issues and persisted into the store. Since we want a guaranteed delivery, a retry mechanism has been employed with 3 reties. If the email still fails, we raise an error. We can employ a similar logic of dead letter records if we want to retry emails later. But it hasn't been implemented in this exercise. 

6. duplicate-checker.ts - An abstraction to check for duplicates using the above described uniqueness criteria. It allows to use a different logic for duplicate checks. 

7. dead-letter-repository.ts - Another abstraction just like repository.ts to handle the dead letter records. In the implementation, all the records are pulled once and retried but this logic can be changed. We might want to only retry a fixed number of records at a predefined time etc. 

8. ingest-handler.ts - Service layer for the ingestion. Contains the flow of execution and uses all the implementations of different interfaces.

9. reprocess-handler.ts - The retry handler. Follows a similar flow as ingestion but specific to dead letter records.


Rest of the classes are implementations of these interfaces or some basic data/model/util classes.

## Testing
A bunch of tests have been added to cover the happy and failing paths. 


## AI usage
1. AI has been used to a good extent for syntax. Typescript is not my active language and I didn't want to do Java because I want to make it easier for the assessors to assess my work.

2. Tests are all AI generated to save time. I only told AI what tests need to be covered. SQLite related code is AI generated. 

3. All interfaces are completely human work although syntax help was taken from AI. The implementation is largely(about 90%) human work.


## Other notes
Few other things could have been done as best practice but I couldn't do them due to time constraint.
1. String constants - All strings are in place for now. Helps with localisation etc.
2. Comments - Since I was going to write this document, I thought comments would be redundant due to time constraint.
3. Load and shared data management - There is no addressing of multiple requests working on the same data at the same, so no support of multi threading as such. I have also not considered how the app will scale in production scenario. I expect to discuss all these things during the readout. 
4. Configs - A few things could be configured like timeouts or number of retry attempts etc.
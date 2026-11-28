# Cloud Computing Lab - Serverless Stack

## Prerequisites

`aws`, `npm` and `cdk` must be installed.

## Instructions

Ensure you have `aws` CLI authenticated with your AWS account.

Clone the repository, and create `env.ts` in root with your account details and region:
```ts
export const SES_SENDER_EMAIL = "*your email*";
export const ACCOUNT = "*your AWS account ID*";
export const REGION = "*your preferred region*";
```

Run `npm install` and `npm run schema` to generate JSON schema for payload validation.

Run `cdk bootstrap` to create a minimal stack, required to deploy this stack. Do this only if you do not already have bootstrap set up.

Run `cdk deploy` (or `cdk deploy --require-approval never` to automatically skip permission prompts).

After it is deployed successfully, it prints out the API endpoint, which you can use in Bruno or another web API tool to send requests to the stack's gateway.

## Teardown

Run `cdk destroy` to delete the stack.
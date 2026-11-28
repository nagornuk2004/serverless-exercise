#!/usr/bin/env node
import "source-map-support/register";
import * as cdk from "aws-cdk-lib";
import { ServerlessStack } from "../lib/serverless-stack";
import { ACCOUNT, REGION } from "../env";

const app = new cdk.App();
new ServerlessStack(app, "ServerlessStack", {
  env: { account: ACCOUNT, region: REGION },
});

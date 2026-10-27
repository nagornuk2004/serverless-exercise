#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { RestAPIStack } from '../lib/rest-api-stack';

const app = new cdk.App();
new RestAPIStack(app, 'RestAPIStack', {
  env: { account: '851725545771', region: 'eu-north-1' },
});

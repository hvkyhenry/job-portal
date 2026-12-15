#!/usr/bin/env python3
import os

import aws_cdk as cdk

from backend.auth_stack import AuthStack


app = cdk.App()

cdk_env = cdk.Environment(
    account=os.getenv("CDK_DEFAULT_ACCOUNT"),
    region=os.getenv("CDK_DEFAULT_REGION"),
)

AuthStack(
    app,
    "JobPortalAuthStack",
    env=cdk_env,
)

app.synth()

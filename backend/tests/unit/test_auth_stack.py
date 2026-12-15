import aws_cdk as core
import aws_cdk.assertions as assertions
import pytest

from backend.auth_stack import AuthStack


@pytest.fixture(scope="module")
def auth_template() -> assertions.Template:
    app = core.App()
    stack = AuthStack(app, "TestAuthStack")
    return assertions.Template.from_stack(stack)


def test_user_pool_created_with_email_and_custom_role(
    auth_template: assertions.Template,
) -> None:
    auth_template.resource_count_is("AWS::Cognito::UserPool", 1)
    auth_template.has_resource_properties(
        "AWS::Cognito::UserPool",
        {
            "UserPoolName": "job-portal-user-pool",
            "UsernameAttributes": ["email"],
            "AutoVerifiedAttributes": ["email"],
            "UsernameConfiguration": {"CaseSensitive": False},
            "Schema": assertions.Match.array_with(
                [
                    assertions.Match.object_like(
                        {"Name": "email", "Required": True, "Mutable": True}
                    ),
                    assertions.Match.object_like(
                        {"Name": "name", "Required": True, "Mutable": True}
                    ),
                    assertions.Match.object_like(
                        {
                            "Name": "role",
                            "AttributeDataType": "String",
                            "Mutable": False,
                        }
                    ),
                ]
            ),
        },
    )


def test_user_pool_client_configured_for_spa(
    auth_template: assertions.Template,
) -> None:
    auth_template.resource_count_is("AWS::Cognito::UserPoolClient", 1)
    auth_template.has_resource_properties(
        "AWS::Cognito::UserPoolClient",
        {
            "ClientName": "job-portal-web-client",
            "GenerateSecret": False,
            "PreventUserExistenceErrors": "ENABLED",
            "ExplicitAuthFlows": assertions.Match.array_with(
                [
                    "ALLOW_USER_PASSWORD_AUTH",
                    "ALLOW_USER_SRP_AUTH",
                    "ALLOW_REFRESH_TOKEN_AUTH",
                ]
            ),
            "WriteAttributes": assertions.Match.array_with(
                ["custom:role", "email", "name"]
            ),
            "ReadAttributes": assertions.Match.array_with(
                ["custom:role", "email", "email_verified", "name"]
            ),
        },
    )


def test_user_pool_groups_created(auth_template: assertions.Template) -> None:
    auth_template.resource_count_is("AWS::Cognito::UserPoolGroup", 2)
    auth_template.has_resource_properties(
        "AWS::Cognito::UserPoolGroup",
        {"GroupName": "Recruiters", "Precedence": 1},
    )
    auth_template.has_resource_properties(
        "AWS::Cognito::UserPoolGroup",
        {"GroupName": "Applicants", "Precedence": 2},
    )


def test_post_confirmation_lambda_trigger_and_iam(
    auth_template: assertions.Template,
) -> None:
    auth_template.resource_count_is("AWS::Lambda::Function", 1)
    auth_template.has_resource_properties(
        "AWS::Lambda::Function",
        {
            "Handler": "handler.lambda_handler",
            "Runtime": "python3.13",
            "Timeout": 10,
        },
    )

    auth_template.has_resource_properties(
        "AWS::Cognito::UserPool",
        {
            "LambdaConfig": {
                "PostConfirmation": {
                    "Fn::GetAtt": [
                        assertions.Match.string_like_regexp(
                            r"^PostConfirmationTriggerFn"
                        ),
                        "Arn",
                    ]
                }
            }
        },
    )

    auth_template.has_resource_properties(
        "AWS::Lambda::Permission",
        {
            "Action": "lambda:InvokeFunction",
            "Principal": "cognito-idp.amazonaws.com",
        },
    )

    auth_template.has_resource_properties(
        "AWS::IAM::Policy",
        {
            "PolicyDocument": {
                "Statement": assertions.Match.array_with(
                    [
                        assertions.Match.object_like(
                            {
                                "Action": "cognito-idp:AdminAddUserToGroup",
                                "Effect": "Allow",
                            }
                        )
                    ]
                )
            }
        },
    )


def test_auth_stack_outputs(auth_template: assertions.Template) -> None:
    auth_template.has_output("UserPoolId", {})
    auth_template.has_output("UserPoolClientId", {})
    auth_template.has_output("AwsRegion", {})

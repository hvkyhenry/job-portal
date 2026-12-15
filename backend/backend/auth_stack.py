from aws_cdk import (
    CfnOutput,
    Duration,
    RemovalPolicy,
    Stack,
    aws_cognito as cognito,
)
from constructs import Construct


class AuthStack(Stack):
    """Cognito authentication resources: User Pool, SPA App Client, and role groups."""

    def __init__(self, scope: Construct, construct_id: str, **kwargs) -> None:
        super().__init__(scope, construct_id, **kwargs)

        self.user_pool = cognito.UserPool(
            self,
            "JobPortalUserPool",
            user_pool_name="job-portal-user-pool",
            self_sign_up_enabled=True,
            sign_in_aliases=cognito.SignInAliases(email=True),
            sign_in_case_sensitive=False,
            auto_verify=cognito.AutoVerifiedAttrs(email=True),
            standard_attributes=cognito.StandardAttributes(
                email=cognito.StandardAttribute(required=True, mutable=True),
                fullname=cognito.StandardAttribute(required=True, mutable=True),
            ),
            custom_attributes={
                # Immutable after sign-up so users cannot self-escalate roles later.
                "role": cognito.StringAttribute(min_len=1, max_len=32, mutable=False),
            },
            password_policy=cognito.PasswordPolicy(
                min_length=8,
                require_lowercase=True,
                require_uppercase=True,
                require_digits=True,
                require_symbols=False,
            ),
            account_recovery=cognito.AccountRecovery.EMAIL_ONLY,
            removal_policy=RemovalPolicy.DESTROY,
        )

        client_write_attributes = (
            cognito.ClientAttributes()
            .with_standard_attributes(email=True, fullname=True)
            .with_custom_attributes("role")
        )
        client_read_attributes = client_write_attributes.with_standard_attributes(
            email_verified=True
        )

        self.user_pool_client = self.user_pool.add_client(
            "WebClient",
            user_pool_client_name="job-portal-web-client",
            generate_secret=False,
            auth_flows=cognito.AuthFlow(
                user_srp=True,
                user_password=True,
            ),
            prevent_user_existence_errors=True,
            read_attributes=client_read_attributes,
            write_attributes=client_write_attributes,
            access_token_validity=Duration.hours(1),
            id_token_validity=Duration.hours(1),
            refresh_token_validity=Duration.days(30),
        )

        self.recruiters_group = self.user_pool.add_group(
            "RecruitersGroup",
            group_name="Recruiters",
            description="Hiring managers who create and manage job postings",
            precedence=1,
        )

        self.applicants_group = self.user_pool.add_group(
            "ApplicantsGroup",
            group_name="Applicants",
            description="Job seekers who upload resumes and apply to jobs",
            precedence=2,
        )

        CfnOutput(
            self,
            "UserPoolId",
            value=self.user_pool.user_pool_id,
            description="Cognito User Pool ID for frontend VITE_COGNITO_USER_POOL_ID",
        )
        CfnOutput(
            self,
            "UserPoolClientId",
            value=self.user_pool_client.user_pool_client_id,
            description="Cognito App Client ID for frontend VITE_COGNITO_CLIENT_ID",
        )
        CfnOutput(
            self,
            "AwsRegion",
            value=self.region,
            description="AWS Region for frontend VITE_AWS_REGION",
        )

import logging
from typing import Any

import boto3

logger = logging.getLogger(__name__)
logger.setLevel(logging.INFO)

ROLE_TO_GROUP: dict[str, str] = {
    "recruiter": "Recruiters",
    "applicant": "Applicants",
}

_cognito_client: Any = None


def _get_cognito_client() -> Any:
    """Lazily initialize and reuse the Cognito IDP client across warm invocations."""
    global _cognito_client
    if _cognito_client is None:
        _cognito_client = boto3.client("cognito-idp")
    return _cognito_client


def lambda_handler(event: dict[str, Any], context: Any) -> dict[str, Any]:
    """Assign confirmed Cognito users to Recruiters or Applicants based on custom:role."""
    trigger_source = event.get("triggerSource")
    if trigger_source != "PostConfirmation_ConfirmSignUp":
        logger.info("Skipping group assignment for triggerSource=%s", trigger_source)
        return event

    user_pool_id = event["userPoolId"]
    username = event["userName"]
    user_attributes = event.get("request", {}).get("userAttributes", {})
    raw_role = str(user_attributes.get("custom:role", "")).strip().lower()

    group_name = ROLE_TO_GROUP.get(raw_role)
    if group_name is None:
        logger.error("Unsupported custom:role=%r for user=%s", raw_role, username)
        raise ValueError(f"Unsupported custom:role value: {raw_role!r}")

    _get_cognito_client().admin_add_user_to_group(
        UserPoolId=user_pool_id,
        Username=username,
        GroupName=group_name,
    )
    logger.info("Added user=%s to group=%s", username, group_name)
    return event

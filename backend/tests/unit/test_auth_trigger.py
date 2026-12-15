from unittest.mock import MagicMock, patch

import pytest

from lambdas.auth_trigger import handler


@pytest.fixture(autouse=True)
def reset_cognito_client() -> None:
    handler._cognito_client = None


def _make_event(
    *,
    role: str | None = "applicant",
    trigger_source: str = "PostConfirmation_ConfirmSignUp",
) -> dict:
    user_attributes = {"sub": "user-123", "email": "user@example.com"}
    if role is not None:
        user_attributes["custom:role"] = role

    return {
        "version": "1",
        "triggerSource": trigger_source,
        "region": "eu-north-1",
        "userPoolId": "eu-north-1_TestPool",
        "userName": "user-123",
        "request": {"userAttributes": user_attributes},
        "response": {},
    }


@pytest.mark.parametrize(
    ("role_input", "expected_group"),
    [
        ("recruiter", "Recruiters"),
        ("Recruiter", "Recruiters"),
        ("applicant", "Applicants"),
        (" applicant ", "Applicants"),
    ],
)
def test_assigns_expected_cognito_group_on_signup(
    role_input: str, expected_group: str
) -> None:
    mock_client = MagicMock()
    event = _make_event(role=role_input)

    with patch.object(handler.boto3, "client", return_value=mock_client) as client_fn:
        result = handler.lambda_handler(event, None)

    client_fn.assert_called_once_with("cognito-idp")
    mock_client.admin_add_user_to_group.assert_called_once_with(
        UserPoolId="eu-north-1_TestPool",
        Username="user-123",
        GroupName=expected_group,
    )
    assert result is event


def test_skips_forgot_password_confirmation() -> None:
    mock_client = MagicMock()
    event = _make_event(trigger_source="PostConfirmation_ConfirmForgotPassword")

    with patch.object(handler.boto3, "client", return_value=mock_client):
        result = handler.lambda_handler(event, None)

    mock_client.admin_add_user_to_group.assert_not_called()
    assert result is event


@pytest.mark.parametrize("bad_role", [None, "", "admin", "superuser"])
def test_rejects_missing_or_invalid_role(bad_role: str | None) -> None:
    mock_client = MagicMock()
    event = _make_event(role=bad_role)

    with patch.object(handler.boto3, "client", return_value=mock_client):
        with pytest.raises(ValueError, match="Unsupported custom:role"):
            handler.lambda_handler(event, None)

    mock_client.admin_add_user_to_group.assert_not_called()

import { Amplify } from 'aws-amplify'

const { VITE_AWS_REGION, VITE_COGNITO_USER_POOL_ID, VITE_COGNITO_USER_POOL_CLIENT_ID } =
  import.meta.env

export const isCognitoConfigured = Boolean(
  VITE_AWS_REGION && VITE_COGNITO_USER_POOL_ID && VITE_COGNITO_USER_POOL_CLIENT_ID
)

if (VITE_AWS_REGION && VITE_COGNITO_USER_POOL_ID && VITE_COGNITO_USER_POOL_CLIENT_ID) {
  const poolRegion = VITE_COGNITO_USER_POOL_ID.split('_')[0]

  if (poolRegion !== VITE_AWS_REGION) {
    console.error('VITE_AWS_REGION does not match the region in VITE_COGNITO_USER_POOL_ID.')
  }

  Amplify.configure({
    Auth: {
      Cognito: {
        userPoolId: VITE_COGNITO_USER_POOL_ID,
        userPoolClientId: VITE_COGNITO_USER_POOL_CLIENT_ID,
        loginWith: { email: true },
        signUpVerificationMethod: 'code'
      }
    }
  })
}

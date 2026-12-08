export type AccountIssue =
  | 'unavailable'
  | 'email'
  | 'password'
  | 'credentials'
  | 'unconfirmed'
  | 'rateLimit'
  | 'network'
  | 'expired'
  | 'generic'
  | 'session'
  | 'mismatch';
export function validEmail(value: string) {
  return (
    value.trim().length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
  );
}
export function validPassword(value: string) {
  return value.length >= 8;
}
export class AccountFailure extends Error {
  issue: AccountIssue;
  constructor(issue: AccountIssue) {
    super(issue);
    this.issue = issue;
  }
}
export function accountIssue(error: unknown): AccountIssue {
  if (error instanceof AccountFailure) return error.issue;
  const value = error as {
    code?: string;
    status?: number;
    name?: string;
  } | null;
  if (value?.status === 429 || value?.code?.startsWith('over_'))
    return 'rateLimit';
  if (value?.code === 'invalid_credentials') return 'credentials';
  if (value?.code === 'email_not_confirmed') return 'unconfirmed';
  if (value?.code === 'weak_password') return 'password';
  if (
    value?.code === 'otp_expired' ||
    value?.code === 'flow_state_expired' ||
    value?.code === 'flow_state_not_found' ||
    value?.name === 'AuthPKCECodeVerifierMissingError' ||
    value?.code === 'bad_code_verifier'
  )
    return 'expired';
  if (
    value?.name === 'AuthRetryableFetchError' ||
    value?.name === 'TypeError' ||
    value?.name === 'AbortError'
  )
    return 'network';
  return 'generic';
}
export function callbackCode(
  params: Record<string, string | string[] | undefined>,
) {
  if (params.error || params.error_code) throw new AccountFailure('expired');
  if (
    typeof params.code !== 'string' ||
    !params.code ||
    params.code.length > 2048
  )
    throw new AccountFailure('expired');
  if (
    params.sb_flow_id !== undefined &&
    (typeof params.sb_flow_id !== 'string' || params.sb_flow_id.length > 256)
  )
    throw new AccountFailure('expired');
  return { code: params.code, flowId: params.sb_flow_id as string | undefined };
}

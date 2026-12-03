export type UserRole = "interested" | "publisher" | "admin";
export type AccountStatus = "active" | "disabled";
export type PublisherType = "individual" | "agency";
export interface PublisherProfile {
  publisherType: PublisherType;
  taxId: string;
  agencyName: string | null;
}

export interface AuthUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  role: UserRole;
  accountStatus: AccountStatus;
  emailVerifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UserFormValues {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  publisherType: PublisherType | "";
  taxId: string;
  agencyName: string;
  password: string;
  passwordConfirm: string;
}

export interface RegisterInput {
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  password: string;
  passwordConfirm: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface UpdateProfileInput {
  firstName?: string;
  lastName?: string;
  phone?: string | null;
}

export interface AuthResponse {
  user: AuthUser;
  token: string;
}
export interface RegisterResponse { user: AuthUser; verificationRequired: true; message: string; }
export interface MessageResponse { message: string; }
export interface PublisherPermissionChangeResponse extends MessageResponse {
  user: AuthUser;
  emailWarning?: string;
}
export interface ForgotPasswordInput { email: string; }
export interface ResetPasswordInput { token: string; password: string; passwordConfirm: string; }
export interface ChangePasswordInput { currentPassword: string; newPassword: string; newPasswordConfirm: string; }
export interface ChangeEmailInput { email: string; currentPassword: string; }
export interface VerifyEmailResponse extends MessageResponse { emailChanged?: true; }
